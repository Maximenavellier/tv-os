import type { Track } from '../../types/music';

type DemoKey = NonNullable<Track['demoKey']>;

const cachedAudioUrls = new Map<DemoKey, string>();

function encodeWavFromAudioBuffer(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 0.25): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function triggerKick(ctx: OfflineAudioContext, dest: AudioNode, time: number, punch = 145) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(punch, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.85, time + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.34);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.36);
}

function triggerSnare(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  time: number,
  level = 0.35,
) {
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1900, time);
  filter.Q.setValueAtTime(0.9, time);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(level, time);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(dest);
  noise.start(time);
  noise.stop(time + 0.21);

  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(185, time);
  body.frequency.exponentialRampToValueAtTime(95, time + 0.08);
  bodyGain.gain.setValueAtTime(level * 0.85, time);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
  body.connect(bodyGain);
  bodyGain.connect(dest);
  body.start(time);
  body.stop(time + 0.14);
}

function triggerHat(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  time: number,
  open = false,
  level = 0.14,
) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(6800, time);

  const gain = ctx.createGain();
  const decay = open ? 0.18 : 0.045;
  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

  src.connect(hp);
  hp.connect(gain);
  gain.connect(dest);
  src.start(time);
  src.stop(time + decay + 0.02);
}

function triggerNote(
  ctx: OfflineAudioContext,
  dest: AudioNode,
  freq: number,
  time: number,
  duration: number,
  type: OscillatorType,
  cutoff: number,
  level: number,
  detune = 0,
) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  if (detune !== 0) osc.detune.setValueAtTime(detune, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff * 1.4, time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.45), time + duration);
  filter.Q.setValueAtTime(2.4, time);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + duration + 0.03);
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

async function synthesizeDemoWav(demoKey: DemoKey): Promise<{ url: string; duration: number }> {
  const sampleRate = 44100;

  if (demoKey === 'neon-telemetry') {
    const bpm = 122;
    const step = 60 / bpm / 4; // 16th note
    const totalSteps = 128; // 8 bars (~15.7s)
    const duration = totalSteps * step;
    const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
    const master = ctx.createDynamicsCompressor();
    master.threshold.setValueAtTime(-10, 0);
    master.ratio.setValueAtTime(4, 0);
    master.connect(ctx.destination);

    const noise = createNoiseBuffer(ctx);
    const bassProg = [36, 36, 36, 36, 34, 34, 34, 34, 32, 32, 32, 32, 34, 34, 39, 39];
    const arpPattern = [60, 67, 72, 75, 67, 72, 79, 75];

    for (let s = 0; s < totalSteps; s++) {
      const t = s * step;
      const bar = Math.floor(s / 16);
      const stepInBar = s % 16;

      // 4-on-the-floor kick
      if (stepInBar % 4 === 0) triggerKick(ctx, master, t, 155);
      // Punchy electro snare on 2 and 4
      if (stepInBar === 4 || stepInBar === 12) triggerSnare(ctx, master, noise, t, 0.34);
      // Off-beat open hat + 16th closed hats
      if (stepInBar % 4 === 2) triggerHat(ctx, master, noise, t, true, 0.16);
      else if (stepInBar % 2 === 1) triggerHat(ctx, master, noise, t, false, 0.08);

      // Rolling French Electro / Synthwave bass
      const bassMidi = bassProg[Math.floor(s / 8) % bassProg.length];
      if (stepInBar % 2 === 0) {
        triggerNote(ctx, master, midiToFreq(bassMidi), t, step * 1.7, 'sawtooth', 880, 0.28);
        triggerNote(ctx, master, midiToFreq(bassMidi + 12), t, step * 1.3, 'square', 650, 0.09, 7);
      }

      // Bright arpeggio
      const arpNote = arpPattern[s % arpPattern.length] + (bar % 2 === 1 ? -2 : 0);
      triggerNote(ctx, master, midiToFreq(arpNote), t, step * 0.9, 'sawtooth', 3200, 0.12, -5);

      // Lead chord stab on bar start
      if (stepInBar === 0) {
        const root = bassMidi + 24;
        [0, 3, 7, 10].forEach((iv) => {
          triggerNote(ctx, master, midiToFreq(root + iv), t, step * 7, 'triangle', 2400, 0.075);
        });
      }
    }

    const rendered = await ctx.startRendering();
    const url = URL.createObjectURL(encodeWavFromAudioBuffer(rendered));
    return { url, duration };
  }

  if (demoKey === 'midnight-touge') {
    const bpm = 98;
    const step = 60 / bpm / 4;
    const totalSteps = 96; // 6 bars (~14.7s)
    const duration = totalSteps * step;
    const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);

    const noise = createNoiseBuffer(ctx);
    const chords = [
      [53, 57, 60, 64, 67], // Fmaj9
      [52, 55, 59, 62, 67], // Em9
      [50, 53, 57, 60, 64], // Dm9
      [55, 59, 62, 65, 69], // G13
    ];
    const leadNotes = [72, 74, 76, 79, 76, 74, 72, 69];

    for (let s = 0; s < totalSteps; s++) {
      const t = s * step;
      const stepInBar = s % 16;
      const chord = chords[Math.floor(s / 16) % chords.length];

      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        triggerKick(ctx, master, t, 125);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        triggerSnare(ctx, master, noise, t, 0.28);
      }
      if (stepInBar % 2 === 0) {
        triggerHat(ctx, master, noise, t, stepInBar === 14, 0.09);
      }

      if (stepInBar === 0 || stepInBar === 10) {
        triggerNote(ctx, master, midiToFreq(chord[0] - 12), t, step * 5, 'sine', 600, 0.34);
        chord.forEach((n, idx) => {
          triggerNote(
            ctx,
            master,
            midiToFreq(n),
            t + idx * 0.015,
            step * 7.5,
            'triangle',
            1900,
            0.09,
            idx % 2 === 0 ? 4 : -4,
          );
        });
      }

      if (stepInBar % 4 === 2) {
        const lead = leadNotes[Math.floor(s / 4) % leadNotes.length];
        triggerNote(ctx, master, midiToFreq(lead), t, step * 2.5, 'sine', 3400, 0.13);
      }
    }

    const rendered = await ctx.startRendering();
    const url = URL.createObjectURL(encodeWavFromAudioBuffer(rendered));
    return { url, duration };
  }

  if (demoKey === 'velvet-orbit') {
    const bpm = 86;
    const step = 60 / bpm / 4;
    const totalSteps = 96; // ~16.7s
    const duration = totalSteps * step;
    const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);

    const noise = createNoiseBuffer(ctx);
    const padRoots = [48, 44, 46, 43];
    const bellNotes = [72, 75, 79, 82, 79, 75];

    for (let s = 0; s < totalSteps; s++) {
      const t = s * step;
      const stepInBar = s % 16;
      const root = padRoots[Math.floor(s / 16) % padRoots.length];

      if (stepInBar === 0 || stepInBar === 11) {
        triggerKick(ctx, master, t, 108);
      }
      if (stepInBar === 8) {
        triggerSnare(ctx, master, noise, t, 0.22);
      }
      if (stepInBar % 4 === 2) {
        triggerHat(ctx, master, noise, t, false, 0.06);
      }

      if (stepInBar === 0) {
        triggerNote(ctx, master, midiToFreq(root - 12), t, step * 14, 'sine', 420, 0.36);
        [0, 3, 7, 10, 14].forEach((iv, i) => {
          triggerNote(
            ctx,
            master,
            midiToFreq(root + 12 + iv),
            t,
            step * 15,
            'sawtooth',
            1150,
            0.06,
            i * 3 - 6,
          );
        });
      }

      if (stepInBar % 3 === 0) {
        const bell = bellNotes[Math.floor(s / 3) % bellNotes.length];
        triggerNote(ctx, master, midiToFreq(bell), t, step * 3.5, 'sine', 4800, 0.11);
      }
    }

    const rendered = await ctx.startRendering();
    const url = URL.createObjectURL(encodeWavFromAudioBuffer(rendered));
    return { url, duration };
  }

  if (demoKey === 'turbo-drift') {
    const bpm = 138;
    const step = 60 / bpm / 4;
    const totalSteps = 128; // ~13.9s
    const duration = totalSteps * step;
    const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
    const master = ctx.createDynamicsCompressor();
    master.threshold.setValueAtTime(-12, 0);
    master.ratio.setValueAtTime(5, 0);
    master.connect(ctx.destination);

    const noise = createNoiseBuffer(ctx);
    const euroBass = [40, 40, 43, 45, 40, 40, 47, 45];
    const riff = [64, 67, 71, 76, 74, 71, 69, 67];

    for (let s = 0; s < totalSteps; s++) {
      const t = s * step;
      const stepInBar = s % 16;

      if (stepInBar % 4 === 0) triggerKick(ctx, master, t, 170);
      if (stepInBar === 4 || stepInBar === 12) triggerSnare(ctx, master, noise, t, 0.36);
      if (stepInBar % 2 === 1) triggerHat(ctx, master, noise, t, stepInBar % 4 === 2, 0.13);

      // Octave Eurobeat bass
      const bRoot = euroBass[Math.floor(s / 16) % euroBass.length];
      const octave = stepInBar % 2 === 0 ? 0 : 12;
      triggerNote(ctx, master, midiToFreq(bRoot + octave), t, step * 0.92, 'sawtooth', 1400, 0.24);

      // Energetic synth brass lead
      if (stepInBar % 2 === 0) {
        const lead = riff[(s / 2) % riff.length];
        triggerNote(ctx, master, midiToFreq(lead), t, step * 1.4, 'sawtooth', 3900, 0.13, 8);
        triggerNote(ctx, master, midiToFreq(lead + 12), t, step * 1.2, 'square', 2800, 0.06, -8);
      }
    }

    const rendered = await ctx.startRendering();
    const url = URL.createObjectURL(encodeWavFromAudioBuffer(rendered));
    return { url, duration };
  }

  if (demoKey === 'solar-flare') {
    const bpm = 112;
    const step = 60 / bpm / 4;
    const totalSteps = 112; // ~15s
    const duration = totalSteps * step;
    const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);

    const noise = createNoiseBuffer(ctx);
    const prog = [38, 45, 43, 40];
    const arp = [62, 69, 74, 77, 81, 77, 74, 69];

    for (let s = 0; s < totalSteps; s++) {
      const t = s * step;
      const stepInBar = s % 16;
      const root = prog[Math.floor(s / 16) % prog.length];

      if (stepInBar % 4 === 0) triggerKick(ctx, master, t, 140);
      if (stepInBar === 4 || stepInBar === 12) triggerSnare(ctx, master, noise, t, 0.3);
      if (stepInBar % 4 === 2) triggerHat(ctx, master, noise, t, true, 0.14);

      if (stepInBar % 4 === 0) {
        triggerNote(ctx, master, midiToFreq(root), t, step * 3.8, 'sawtooth', 980, 0.3);
      }
      if (stepInBar === 0) {
        [0, 4, 7, 11].forEach((iv) => {
          triggerNote(ctx, master, midiToFreq(root + 24 + iv), t, step * 10, 'triangle', 2600, 0.08);
        });
      }
      const note = arp[s % arp.length];
      triggerNote(ctx, master, midiToFreq(note), t, step * 0.85, 'triangle', 4200, 0.11, 4);
    }

    const rendered = await ctx.startRendering();
    const url = URL.createObjectURL(encodeWavFromAudioBuffer(rendered));
    return { url, duration };
  }

  // Tokyo Rain Tape
  const bpm = 84;
  const step = 60 / bpm / 4;
  const totalSteps = 96; // ~17.1s
  const duration = totalSteps * step;
  const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * duration), sampleRate);
  const master = ctx.createDynamicsCompressor();
  master.connect(ctx.destination);

  const noise = createNoiseBuffer(ctx);
  const lofiChords = [
    [55, 59, 62, 66],
    [52, 55, 59, 62],
    [57, 60, 64, 67],
    [50, 54, 57, 62],
  ];
  const mel = [74, 76, 79, 76, 71, 74, 69, 67];

  for (let s = 0; s < totalSteps; s++) {
    const t = s * step;
    const stepInBar = s % 16;
    const chord = lofiChords[Math.floor(s / 16) % lofiChords.length];

    if (stepInBar === 0 || stepInBar === 7 || stepInBar === 10) {
      triggerKick(ctx, master, t, 115);
    }
    if (stepInBar === 4 || stepInBar === 12) {
      triggerSnare(ctx, master, noise, t, 0.24);
    }
    if (stepInBar % 2 === 0) {
      triggerHat(ctx, master, noise, t, false, 0.06);
    }
    if (stepInBar === 0 || stepInBar === 10) {
      triggerNote(ctx, master, midiToFreq(chord[0] - 12), t, step * 6, 'sine', 480, 0.34);
      chord.forEach((n, idx) => {
        triggerNote(ctx, master, midiToFreq(n), t + idx * 0.02, step * 8, 'sine', 1500, 0.09);
      });
    }
    if (stepInBar % 4 === 2) {
      triggerNote(ctx, master, midiToFreq(mel[Math.floor(s / 4) % mel.length]), t, step * 2.8, 'triangle', 2200, 0.1);
    }
  }

  const rendered = await ctx.startRendering();
  const url = URL.createObjectURL(encodeWavFromAudioBuffer(rendered));
  return { url, duration };
}

function drawCoverNeonTelemetry(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#050807';
  ctx.fillRect(0, 0, 512, 512);

  // Glow radial
  const glow = ctx.createRadialGradient(256, 200, 20, 256, 210, 220);
  glow.addColorStop(0, 'rgba(255, 115, 0, 0.92)');
  glow.addColorStop(0.45, 'rgba(255, 90, 0, 0.25)');
  glow.addColorStop(1, 'rgba(0, 255, 136, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  // Outrun sun with scanline cuts
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 198, 108, 0, Math.PI * 2);
  ctx.clip();
  const sunGrad = ctx.createLinearGradient(0, 90, 0, 306);
  sunGrad.addColorStop(0, '#ffae00');
  sunGrad.addColorStop(1, '#ff3d00');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(140, 90, 232, 220);
  ctx.fillStyle = '#050807';
  for (let y = 195; y < 310; y += 18) {
    ctx.fillRect(140, y, 232, (y - 180) * 0.08 + 3);
  }
  ctx.restore();

  // Perspective neon green wireframe grid
  ctx.strokeStyle = '#00ff88';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#00ff88';
  ctx.shadowBlur = 10;

  const horizonY = 304;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(256 + i * 16, horizonY);
    ctx.lineTo(256 + i * 95, 512);
    ctx.stroke();
  }
  for (let r = 0; r < 9; r++) {
    const y = horizonY + Math.pow(r / 8, 1.8) * 208;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Wireframe diamond accent
  ctx.strokeStyle = '#00ff88';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(256, 56);
  ctx.lineTo(392, 198);
  ctx.lineTo(256, 340);
  ctx.lineTo(120, 198);
  ctx.closePath();
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

function drawCoverMidnightTouge(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#040a18');
  bg.addColorStop(0.6, '#081b38');
  bg.addColorStop(1, '#120824');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Cyan OEL mountain ridges
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 2.2;
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 12;
  for (let layer = 0; layer < 4; layer++) {
    ctx.beginPath();
    const baseY = 230 + layer * 36;
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= 512; x += 32) {
      const y = baseY - Math.sin(x * 0.015 + layer * 1.3) * 34 - Math.cos(x * 0.04) * 14;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Magenta tail-light streaks
  ctx.shadowColor = '#ff2a85';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ff2a85';
  ctx.fillRect(92, 368, 128, 16);
  ctx.fillRect(292, 368, 128, 16);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(108, 372, 38, 8);
  ctx.fillRect(366, 372, 38, 8);

  // Pioneer dot-matrix scanlines
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (let y = 0; y < 512; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  return canvas.toDataURL('image/png');
}

function drawCoverVelvetOrbit(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(290, 210, 30, 256, 256, 380);
  bg.addColorStop(0, '#4c1d95');
  bg.addColorStop(0.55, '#1e1035');
  bg.addColorStop(1, '#090612');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Planet orb
  const orb = ctx.createLinearGradient(160, 140, 340, 350);
  orb.addColorStop(0, '#f472b6');
  orb.addColorStop(0.5, '#a855f7');
  orb.addColorStop(1, '#f59e0b');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(256, 256, 112, 0, Math.PI * 2);
  ctx.fill();

  // Orbital rings
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 3;
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-0.38);
  ctx.beginPath();
  ctx.ellipse(0, 0, 200, 52, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 137.5) % 512;
    const y = (i * 293.3) % 512;
    const r = (i % 3) + 0.8;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas.toDataURL('image/png');
}

function drawCoverTurboDrift(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 512, 512);
  bg.addColorStop(0, '#1a0408');
  bg.addColorStop(0.55, '#450a14');
  bg.addColorStop(1, '#0d0407');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Diagonal speed streaks
  ctx.strokeStyle = '#ff2a3c';
  ctx.lineWidth = 10;
  ctx.shadowColor = '#ff2a3c';
  ctx.shadowBlur = 16;
  for (let i = -2; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 90 - 60, 512);
    ctx.lineTo(i * 90 + 260, 0);
    ctx.stroke();
  }

  // Yellow tachometer arc
  ctx.strokeStyle = '#facc15';
  ctx.shadowColor = '#facc15';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 266, 138, Math.PI * 0.82, Math.PI * 2.1);
  ctx.stroke();

  // Redline zone
  ctx.strokeStyle = '#ff1e42';
  ctx.beginPath();
  ctx.arc(256, 266, 138, Math.PI * 1.78, Math.PI * 2.18);
  ctx.stroke();

  // Tach needle
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 266);
  ctx.lineTo(356, 180);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

function drawCoverSolarFlare(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(256, 256, 24, 256, 256, 360);
  bg.addColorStop(0, '#fde047');
  bg.addColorStop(0.32, '#f97316');
  bg.addColorStop(0.65, '#312e81');
  bg.addColorStop(1, '#090d24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  for (let r = 80; r <= 220; r += 45) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

function drawCoverTokyoRain(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#041f1e');
  bg.addColorStop(0.6, '#0b3a36');
  bg.addColorStop(1, '#180c24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Neon shop signs reflections
  ctx.shadowBlur = 22;
  ctx.shadowColor = '#10b981';
  ctx.fillStyle = '#10b981';
  ctx.fillRect(72, 110, 44, 180);
  ctx.shadowColor = '#f43f5e';
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(374, 138, 52, 145);
  ctx.fillStyle = '#38bdf8';
  ctx.shadowColor = '#38bdf8';
  ctx.fillRect(178, 170, 144, 34);

  // Rain streaks
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 60; i++) {
    const x = (i * 53.7) % 512;
    const y = (i * 97.3) % 512;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10, y + 32);
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

export function createInitialDemoTracks(): Track[] {
  return [
    {
      id: 'demo-neon-telemetry',
      title: 'Neon Telemetry',
      artist: 'Daft Circuit',
      album: 'Cassette Futurism Vol. 01',
      duration: 15.74,
      src: '',
      coverUrl: drawCoverNeonTelemetry(),
      isDemo: true,
      demoKey: 'neon-telemetry',
      bpm: 122,
    },
    {
      id: 'demo-midnight-touge',
      title: "Midnight Touge '96",
      artist: 'Carrozzeria Crew',
      album: 'Akagi OEL Sessions',
      duration: 14.69,
      src: '',
      coverUrl: drawCoverMidnightTouge(),
      isDemo: true,
      demoKey: 'midnight-touge',
      bpm: 98,
    },
    {
      id: 'demo-velvet-orbit',
      title: 'Velvet Orbit',
      artist: 'Lille Observatory',
      album: 'Lunar Phase LP',
      duration: 16.74,
      src: '',
      coverUrl: drawCoverVelvetOrbit(),
      isDemo: true,
      demoKey: 'velvet-orbit',
      bpm: 86,
    },
    {
      id: 'demo-turbo-drift',
      title: 'Turbo Drift 2000',
      artist: 'Akina Night Stage',
      album: 'Redline Eurobeat',
      duration: 13.91,
      src: '',
      coverUrl: drawCoverTurboDrift(),
      isDemo: true,
      demoKey: 'turbo-drift',
      bpm: 138,
    },
    {
      id: 'demo-solar-flare',
      title: 'Solar Flare',
      artist: 'Discovery Unit',
      album: 'Orbital French Touch',
      duration: 15.0,
      src: '',
      coverUrl: drawCoverSolarFlare(),
      isDemo: true,
      demoKey: 'solar-flare',
      bpm: 112,
    },
    {
      id: 'demo-tokyo-rain',
      title: 'Tokyo Rain Tape',
      artist: 'Shibuya K7',
      album: 'Cassette Club 94',
      duration: 17.14,
      src: '',
      coverUrl: drawCoverTokyoRain(),
      isDemo: true,
      demoKey: 'tokyo-rain',
      bpm: 84,
    },
  ];
}

export async function ensureDemoTrackSrc(demoKey: DemoKey): Promise<{ url: string; duration: number }> {
  const existing = cachedAudioUrls.get(demoKey);
  if (existing) {
    return { url: existing, duration: 0 };
  }
  const generated = await synthesizeDemoWav(demoKey);
  cachedAudioUrls.set(demoKey, generated.url);
  return generated;
}
