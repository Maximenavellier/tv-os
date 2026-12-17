import type { AlbumPalette } from '../../types/music';

export const DEFAULT_PALETTE: AlbumPalette = {
  primary: '#00ff88',
  secondary: '#ff6b00',
  surface: '#070c0a',
  primaryRgb: '0, 255, 136',
  secondaryRgb: '255, 107, 0',
  surfaceRgb: '7, 12, 10',
};

interface HSL {
  h: number;
  s: number;
  l: number;
}

function rgbToHsl(r: number, g: number, b: number): HSL {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    case bn:
      h = (rn - gn) / d + 4;
      break;
  }
  return { h: (h / 6) * 360, s: s * 100, l: l * 100 };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  if (sn === 0) {
    const val = Math.round(ln * 255);
    return [val, val, val];
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };

  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return [
    Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, hn) * 255),
    Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0'))
      .join('')
  );
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export async function extractPaletteFromImage(coverUrl: string | null): Promise<AlbumPalette> {
  if (!coverUrl) return DEFAULT_PALETTE;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Image load failed'));
      image.src = coverUrl;
    });

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return DEFAULT_PALETTE;

    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    // Bucket hues into 24 bins (15 deg each) weighted by saturation and vibrancy
    const bins = Array.from({ length: 24 }, () => ({
      weight: 0,
      rSum: 0,
      gSum: 0,
      bSum: 0,
      count: 0,
    }));

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const hsl = rgbToHsl(r, g, b);
      // Skip near-black, near-white, and flat greys
      if (hsl.l < 10 || hsl.l > 92 || hsl.s < 16) continue;

      const binIdx = Math.floor(hsl.h / 15) % 24;
      const vibrancyWeight = (hsl.s / 100) * (1 - Math.abs(hsl.l - 52) / 60);
      bins[binIdx].weight += Math.max(0.1, vibrancyWeight);
      bins[binIdx].rSum += r;
      bins[binIdx].gSum += g;
      bins[binIdx].bSum += b;
      bins[binIdx].count += 1;
    }

    const candidates = bins
      .filter((b) => b.count > 0)
      .map((b) => {
        const r = Math.round(b.rSum / b.count);
        const g = Math.round(b.gSum / b.count);
        const bl = Math.round(b.bSum / b.count);
        return {
          weight: b.weight,
          hsl: rgbToHsl(r, g, bl),
        };
      })
      .sort((a, b) => b.weight - a.weight);

    if (candidates.length === 0) return DEFAULT_PALETTE;

    const rawPrimary = candidates[0].hsl;
    // Contrast guard for dark TV backgrounds
    const primaryHsl: HSL = {
      h: rawPrimary.h,
      s: clamp(rawPrimary.s, 70, 96),
      l: clamp(rawPrimary.l, 56, 68),
    };

    const distinctCandidate = candidates.find(
      (c) => hueDistance(c.hsl.h, primaryHsl.h) >= 38,
    );
    const secondaryHsl: HSL = distinctCandidate
      ? {
          h: distinctCandidate.hsl.h,
          s: clamp(distinctCandidate.hsl.s, 68, 95),
          l: clamp(distinctCandidate.hsl.l, 55, 68),
        }
      : {
          h: (primaryHsl.h + 150) % 360,
          s: 84,
          l: 60,
        };

    const surfaceHsl: HSL = {
      h: primaryHsl.h,
      s: clamp(primaryHsl.s * 0.35, 18, 34),
      l: 7.5,
    };

    const pRgb = hslToRgb(primaryHsl.h, primaryHsl.s, primaryHsl.l);
    const sRgb = hslToRgb(secondaryHsl.h, secondaryHsl.s, secondaryHsl.l);
    const bgRgb = hslToRgb(surfaceHsl.h, surfaceHsl.s, surfaceHsl.l);

    return {
      primary: rgbToHex(...pRgb),
      secondary: rgbToHex(...sRgb),
      surface: rgbToHex(...bgRgb),
      primaryRgb: pRgb.join(', '),
      secondaryRgb: sRgb.join(', '),
      surfaceRgb: bgRgb.join(', '),
    };
  } catch {
    return DEFAULT_PALETTE;
  }
}
