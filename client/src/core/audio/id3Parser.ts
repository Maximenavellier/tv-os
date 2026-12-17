export interface ParsedTags {
  title: string;
  artist: string;
  album: string;
  coverUrl: string | null;
}

function cleanFileName(fileName: string): { title: string; artist: string } {
  const base = fileName.replace(/\.[^/.]+$/, '').trim();
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0) {
    return {
      artist: base.slice(0, dashIdx).trim() || 'Artiste inconnu',
      title: base.slice(dashIdx + 3).trim() || base,
    };
  }
  return { title: base || 'Piste locale', artist: 'Fichier local' };
}

function readSynchsafeInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function decodeText(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) return '';
  let decoded = '';
  try {
    if (encoding === 0) {
      decoded = new TextDecoder('iso-8859-1').decode(bytes);
    } else if (encoding === 1) {
      // UTF-16 with BOM
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        decoded = new TextDecoder('utf-16le').decode(bytes.subarray(2));
      } else if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        decoded = new TextDecoder('utf-16be').decode(bytes.subarray(2));
      } else {
        decoded = new TextDecoder('utf-16le').decode(bytes);
      }
    } else if (encoding === 2) {
      decoded = new TextDecoder('utf-16be').decode(bytes);
    } else {
      decoded = new TextDecoder('utf-8').decode(bytes);
    }
  } catch {
    decoded = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return decoded.replace(/\0+$/g, '').trim();
}

function findNullTerminator(bytes: Uint8Array, start: number, encoding: number): number {
  const isUtf16 = encoding === 1 || encoding === 2;
  if (isUtf16) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
    return bytes.length;
  }
  for (let i = start; i < bytes.length; i++) {
    if (bytes[i] === 0) return i;
  }
  return bytes.length;
}

function parseApicFrame(payload: Uint8Array): string | null {
  if (payload.length < 4) return null;
  const encoding = payload[0];
  let cursor = 1;

  // MIME type is always ASCII null-terminated
  let mimeEnd = cursor;
  while (mimeEnd < payload.length && payload[mimeEnd] !== 0) {
    mimeEnd++;
  }
  const mimeRaw = new TextDecoder('iso-8859-1')
    .decode(payload.subarray(cursor, mimeEnd))
    .trim();
  const mime = mimeRaw && mimeRaw.includes('/') ? mimeRaw : 'image/jpeg';
  cursor = mimeEnd + 1;
  if (cursor >= payload.length) return null;

  // Picture type (1 byte)
  cursor += 1;
  if (cursor >= payload.length) return null;

  // Description (null-terminated according to encoding)
  const descEnd = findNullTerminator(payload, cursor, encoding);
  const step = encoding === 1 || encoding === 2 ? 2 : 1;
  cursor = descEnd + step;
  if (cursor >= payload.length) return null;

  const imageBytes = payload.slice(cursor);
  if (imageBytes.length < 16) return null;
  const blob = new Blob([imageBytes], { type: mime });
  return URL.createObjectURL(blob);
}

export async function parseAudioTags(file: File): Promise<ParsedTags> {
  const fallback = cleanFileName(file.name);
  const result: ParsedTags = {
    title: fallback.title,
    artist: fallback.artist,
    album: 'Bibliothèque locale',
    coverUrl: null,
  };

  try {
    // Read header up to 4 MB (covers ID3 + embedded album art)
    const sliceEnd = Math.min(file.size, 4 * 1024 * 1024);
    const buffer = await file.slice(0, sliceEnd).arrayBuffer();
    const bytes = new Uint8Array(buffer);

    if (
      bytes.length < 10 ||
      bytes[0] !== 0x49 || // 'I'
      bytes[1] !== 0x44 || // 'D'
      bytes[2] !== 0x33    // '3'
    ) {
      return result;
    }

    const majorVersion = bytes[3];
    if (majorVersion < 3 || majorVersion > 4) {
      return result;
    }

    const flags = bytes[5];
    const tagSize = readSynchsafeInt(bytes, 6);
    const tagEnd = Math.min(bytes.length, 10 + tagSize);
    let offset = 10;

    // Skip extended header if present
    if ((flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
      const extSize =
        majorVersion === 4
          ? readSynchsafeInt(bytes, offset)
          : readUint32BE(bytes, offset);
      offset += extSize;
    }

    while (offset + 10 <= tagEnd) {
      // Padding reached
      if (bytes[offset] === 0) break;

      const frameId = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3],
      );
      const frameSize =
        majorVersion === 4
          ? readSynchsafeInt(bytes, offset + 4)
          : readUint32BE(bytes, offset + 4);

      if (frameSize <= 0 || offset + 10 + frameSize > tagEnd) break;

      const payload = bytes.subarray(offset + 10, offset + 10 + frameSize);

      if (frameId === 'TIT2' && payload.length > 1) {
        const text = decodeText(payload.subarray(1), payload[0]);
        if (text) result.title = text;
      } else if (frameId === 'TPE1' && payload.length > 1) {
        const text = decodeText(payload.subarray(1), payload[0]);
        if (text) result.artist = text;
      } else if (frameId === 'TALB' && payload.length > 1) {
        const text = decodeText(payload.subarray(1), payload[0]);
        if (text) result.album = text;
      } else if (frameId === 'APIC' && !result.coverUrl) {
        result.coverUrl = parseApicFrame(payload);
      }

      offset += 10 + frameSize;
    }
  } catch {
    // Keep clean filename fallback
  }

  return result;
}
