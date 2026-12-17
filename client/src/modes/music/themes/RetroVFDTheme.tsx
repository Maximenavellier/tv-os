import { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAlbumColors } from '../../../hooks/useAlbumColors';
import { useAudioAnalyser } from '../../../hooks/useAudioAnalyser';
import { useAudioPlayer } from '../../../hooks/useAudioPlayer';
import { formatTime } from '../../../utils/formatTime';

const BAND_COUNT = 32;
const SEGMENTS_PER_BAR = 20;
type VectorShape = 'sphere' | 'torus' | 'pyramid';

export function RetroVFDTheme() {
  const {
    currentTrack,
    isPlaying,
    isLoadingTrack,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    isLiveCapture,
    isCurrentTrackLiked,
    ytmBridgeConnected,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleLikeCurrentTrack,
  } = useAudioPlayer();

  const palette = useAlbumColors();
  const { subscribe } = useAudioAnalyser();

  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sphereCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgTunnelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  const [shapeMode, setShapeMode] = useState<VectorShape>('sphere');
  const shapeModeRef = useRef<VectorShape>(shapeMode);
  shapeModeRef.current = shapeMode;

  const peaksRef = useRef<Float32Array>(new Float32Array(BAND_COUNT));
  const peakHoldTimersRef = useRef<Float32Array>(new Float32Array(BAND_COUNT));
  const smoothedBarsRef = useRef<Float32Array>(new Float32Array(BAND_COUNT));
  const sphereAngleRef = useRef<number>(0);
  const tunnelPhaseRef = useRef<number>(0);

  useEffect(() => {
    const unsubscribe = subscribe((metrics) => {
      const { frequencyData, bands, energy, bassKick, isActive } = metrics;

      if (glowRef.current) {
        glowRef.current.style.opacity = String(0.14 + bassKick * 0.55);
        glowRef.current.style.transform = `scale(${1 + bassKick * 0.08})`;
      }

      // 0) Subtle background 3D vector tunnel reacting to real audio energy
      const bgCanvas = bgTunnelCanvasRef.current;
      if (bgCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const rect = bgCanvas.getBoundingClientRect();
        const tw = Math.max(1, Math.floor(rect.width * dpr));
        const th = Math.max(1, Math.floor(rect.height * dpr));
        if (bgCanvas.width !== tw || bgCanvas.height !== th) {
          bgCanvas.width = tw;
          bgCanvas.height = th;
        }
        const bctx = bgCanvas.getContext('2d');
        if (bctx) {
          bctx.clearRect(0, 0, tw, th);
          if (isActive) {
            tunnelPhaseRef.current = (tunnelPhaseRef.current + 0.008 + energy * 0.025) % 1;
          }
          const cx = tw * 0.62;
          const cy = th * 0.46;
          const maxR = Math.hypot(tw, th) * 0.55;

          bctx.lineWidth = 1 * dpr;
          for (let i = 0; i < 8; i++) {
            const p = (i / 8 + tunnelPhaseRef.current) % 1;
            const scale = Math.pow(p, 1.9);
            const rw = maxR * scale;
            const rh = maxR * 0.62 * scale;
            bctx.strokeStyle = `rgba(${palette.primaryRgb}, ${(0.04 + bassKick * 0.14) * p})`;
            bctx.strokeRect(cx - rw, cy - rh, rw * 2, rh * 2);
          }

          bctx.strokeStyle = `rgba(${palette.secondaryRgb}, ${0.06 + bands.treble * 0.12})`;
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            bctx.beginPath();
            bctx.moveTo(cx, cy);
            bctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
            bctx.stroke();
          }
        }
      }

      // 1) Draw 32-band VFD segmented spectrum with peak hold
      const canvas = spectrumCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.max(1, Math.floor(rect.width * dpr));
        const targetH = Math.max(1, Math.floor(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          const padX = 8 * dpr;
          const padY = 8 * dpr;
          const usableW = w - padX * 2;
          const usableH = h - padY * 2;
          const gapX = Math.max(3 * dpr, usableW * 0.009);
          const barW = (usableW - gapX * (BAND_COUNT - 1)) / BAND_COUNT;
          const segGap = Math.max(2 * dpr, usableH * 0.015);
          const segH = (usableH - segGap * (SEGMENTS_PER_BAR - 1)) / SEGMENTS_PER_BAR;

          const maxBin = Math.min(frequencyData.length - 1, 185);
          const peaks = peaksRef.current;
          const hold = peakHoldTimersRef.current;
          const smoothed = smoothedBarsRef.current;

          for (let b = 0; b < BAND_COUNT; b++) {
            // Logarithmic distribution: more precision in bass/low-mids, crisp treble right
            const startRatio = Math.pow(b / BAND_COUNT, 1.55);
            const endRatio = Math.pow((b + 1) / BAND_COUNT, 1.55);
            const binStart = Math.floor(startRatio * maxBin);
            const binEnd = Math.max(binStart + 1, Math.floor(endRatio * maxBin));

            let sum = 0;
            let count = 0;
            for (let k = binStart; k <= binEnd && k < frequencyData.length; k++) {
              sum += frequencyData[k];
              count++;
            }
            const rawVal = count > 0 ? sum / (count * 255) : 0;
            // Subtle high-frequency gain compensation so treble bars look balanced
            const compensated = Math.min(1, rawVal * (0.94 + (b / BAND_COUNT) * 0.42));

            smoothed[b] =
              compensated > smoothed[b]
                ? compensated
                : smoothed[b] * 0.76 + compensated * 0.24;

            const activeSegs = Math.round(smoothed[b] * SEGMENTS_PER_BAR);

            if (activeSegs >= peaks[b]) {
              peaks[b] = activeSegs;
              hold[b] = 16; // hold ~16 frames before falling
            } else if (hold[b] > 0) {
              hold[b] -= 1;
            } else if (peaks[b] > 0) {
              peaks[b] = Math.max(0, peaks[b] - 0.35);
            }

            const x = padX + b * (barW + gapX);
            const peakSeg = Math.round(peaks[b]) - 1;

            for (let s = 0; s < SEGMENTS_PER_BAR; s++) {
              const y = h - padY - (s + 1) * segH - s * segGap;
              const isLit = s < activeSegs;
              const isPeak = s === peakSeg && peakSeg >= 0;

              if (isPeak) {
                ctx.shadowColor = palette.secondary;
                ctx.shadowBlur = 12 * dpr;
                ctx.fillStyle = palette.secondary;
              } else if (isLit) {
                const isTopZone = s >= SEGMENTS_PER_BAR - 4;
                const color = isTopZone ? palette.secondary : palette.primary;
                ctx.shadowColor = color;
                ctx.shadowBlur = (7 + bassKick * 8) * dpr;
                ctx.fillStyle = color;
              } else {
                ctx.shadowBlur = 0;
                ctx.fillStyle = `rgba(${palette.primaryRgb}, 0.08)`;
              }

              ctx.fillRect(x, y, barW, segH);
            }
          }
          ctx.shadowBlur = 0;
        }
      }

      // 2) Draw rotating Wireframe Telemetry Sphere (references images 3 & 4)
      const sCanvas = sphereCanvasRef.current;
      if (sCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = sCanvas.getBoundingClientRect();
        const targetW = Math.max(1, Math.floor(rect.width * dpr));
        const targetH = Math.max(1, Math.floor(rect.height * dpr));
        if (sCanvas.width !== targetW || sCanvas.height !== targetH) {
          sCanvas.width = targetW;
          sCanvas.height = targetH;
        }
        const ctx = sCanvas.getContext('2d');
        if (ctx) {
          const w = sCanvas.width;
          const h = sCanvas.height;
          ctx.clearRect(0, 0, w, h);

          if (isActive) {
            sphereAngleRef.current += 0.012 + bands.mid * 0.035;
          }
          const angle = sphereAngleRef.current;
          const cx = w / 2;
          const cy = h / 2;
          const r = Math.min(w, h) * (0.33 + bassKick * 0.045);

          // Crosshair laser lines
          ctx.strokeStyle = `rgba(${palette.primaryRgb}, ${0.35 + bassKick * 0.5})`;
          ctx.lineWidth = 1.2 * dpr;
          ctx.beginPath();
          ctx.moveTo(0, cy);
          ctx.lineTo(w, cy);
          ctx.moveTo(cx, 0);
          ctx.lineTo(cx, h);
          ctx.stroke();

          // Diagonal laser line
          ctx.strokeStyle = `rgba(${palette.secondaryRgb}, ${0.28 + bands.treble * 0.5})`;
          ctx.beginPath();
          ctx.moveTo(cx - r * 1.35, cy + r * 1.1);
          ctx.lineTo(cx + r * 1.35, cy - r * 1.1);
          ctx.stroke();

          // Wireframe 3D shape (SPHERE / TORUS / PYRAMID)
          ctx.shadowColor = palette.secondary;
          ctx.shadowBlur = (6 + bassKick * 12) * dpr;
          ctx.strokeStyle = palette.secondary;
          ctx.lineWidth = 1.35 * dpr;

          const shape = shapeModeRef.current;
          if (shape === 'sphere') {
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();

            for (let m = 0; m < 4; m++) {
              const phase = angle + (m * Math.PI) / 4;
              const rx = Math.abs(Math.cos(phase)) * r;
              ctx.beginPath();
              ctx.ellipse(cx, cy, Math.max(2, rx), r, 0, 0, Math.PI * 2);
              ctx.stroke();
            }

            for (let p = -2; p <= 2; p++) {
              if (p === 0) continue;
              const py = cy + (p / 3) * r;
              const pr = Math.sqrt(Math.max(0, r * r - Math.pow((p / 3) * r, 2)));
              ctx.beginPath();
              ctx.ellipse(cx, py, pr, pr * 0.22, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (shape === 'torus') {
            // Hyperboloid / Torus rings inspired by reference 3
            const rings = 9;
            for (let i = 0; i < rings; i++) {
              const t = i / (rings - 1) - 0.5;
              const yOff = t * r * 1.65;
              const rx = r * (0.42 + t * t * 2.1);
              const ry = rx * 0.26;
              ctx.strokeStyle = i % 2 === 0 ? palette.primary : palette.secondary;
              ctx.beginPath();
              ctx.ellipse(cx, cy + yOff, rx, ry, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            for (let s = 0; s < 8; s++) {
              const phi = angle + (s * Math.PI) / 4;
              const xTop = cx + Math.cos(phi) * r * 0.95;
              const xBot = cx + Math.cos(phi + 1.1) * r * 0.95;
              ctx.strokeStyle = `rgba(${palette.primaryRgb}, 0.72)`;
              ctx.beginPath();
              ctx.moveTo(xTop, cy - r * 0.82);
              ctx.quadraticCurveTo(cx + Math.cos(phi + 0.55) * r * 0.35, cy, xBot, cy + r * 0.82);
              ctx.stroke();
            }
          } else {
            // Daft Punk Alive Wireframe Pyramid + audio shockwave rings
            const apexX = cx;
            const apexY = cy - r * 0.92;
            const basePts: [number, number][] = [];
            for (let k = 0; k < 4; k++) {
              const a = angle + (k * Math.PI) / 2;
              basePts.push([cx + Math.cos(a) * r * 1.05, cy + r * 0.62 + Math.sin(a) * r * 0.32]);
            }
            ctx.strokeStyle = palette.primary;
            ctx.beginPath();
            basePts.forEach(([px, py], i) => {
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.stroke();

            ctx.strokeStyle = palette.secondary;
            basePts.forEach(([px, py]) => {
              ctx.beginPath();
              ctx.moveTo(apexX, apexY);
              ctx.lineTo(px, py);
              ctx.stroke();
            });

            // Inner pulsing wireframe triangle tier
            ctx.strokeStyle = `rgba(${palette.primaryRgb}, ${0.4 + bassKick * 0.6})`;
            ctx.beginPath();
            basePts.forEach(([px, py], i) => {
              const mx = (apexX + px) / 2;
              const my = (apexY + py) / 2;
              if (i === 0) ctx.moveTo(mx, my);
              else ctx.lineTo(mx, my);
            });
            ctx.closePath();
            ctx.stroke();
          }
          ctx.shadowBlur = 0;
        }
      }
    });

    return unsubscribe;
  }, [palette, subscribe]);

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#040608] text-white select-none">
      {/* Background Dot Grid, 3D Vector Tunnel & CRT Scanlines */}
      <div className="vfd-dot-grid pointer-events-none absolute inset-0 opacity-75" />
      <canvas ref={bgTunnelCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="crt-scanlines pointer-events-none absolute inset-0 z-20 opacity-70" />

      {/* Bass-reactive phosphor radial glow */}
      <div
        ref={glowRef}
        className="pointer-events-none absolute inset-0 transition-opacity duration-75"
        style={{
          background: `radial-gradient(circle at 60% 48%, rgba(${palette.primaryRgb}, 0.28), rgba(${palette.secondaryRgb}, 0.08) 45%, transparent 72%)`,
          opacity: 0.16,
        }}
      />

      {/* Main Telemetry Grid — strictly fits 100vh TV screen without scroll */}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-[1600px] flex-col justify-between gap-3 px-5 pt-16 pb-4 md:px-8">
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Column: Cover Viewport + Wireframe Globe */}
          <div className="flex min-h-0 flex-col lg:col-span-4">
            <div
              className="relative flex h-full flex-col justify-between gap-3 border bg-black/75 p-4"
              style={{
                borderColor: `rgba(${palette.primaryRgb}, 0.55)`,
                boxShadow: `0 0 24px rgba(${palette.primaryRgb}, 0.12)`,
              }}
            >
              <div className="flex items-center justify-between font-retro-mono text-xs tracking-widest uppercase">
                <span style={{ color: palette.primary }}>
                  {isLiveCapture ? '// SIGNAL LIVE CAPTURE' : '// TERMINAL AUDIO 01'}
                </span>
                <span
                  className="border px-2 py-0.5 font-bold"
                  style={{
                    color: palette.secondary,
                    borderColor: `rgba(${palette.secondaryRgb}, 0.45)`,
                  }}
                >
                  {currentTrack?.bpm ? `${currentTrack.bpm} BPM` : '44.1 KHZ'}
                </span>
              </div>

              <div className="hazard-stripes h-1.5 w-full shrink-0 opacity-80" />

              {/* Cover + Wireframe Sphere */}
              <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 lg:grid-cols-1 lg:grid-rows-[minmax(0,1fr)_minmax(0,0.8fr)]">
                <div
                  className="relative h-full min-h-[110px] w-full overflow-hidden border bg-black"
                  style={{ borderColor: `rgba(${palette.primaryRgb}, 0.5)` }}
                >
                  {currentTrack?.coverUrl ? (
                    <img
                      src={currentTrack.coverUrl}
                      alt={currentTrack.title}
                      className="h-full w-full object-cover contrast-110"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-retro-mono text-xs text-white/50">
                      NO ARTWORK
                    </div>
                  )}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      boxShadow: `inset 0 0 22px rgba(${palette.primaryRgb}, 0.25)`,
                    }}
                  />
                </div>

                <div
                  onClick={() =>
                    setShapeMode((m) =>
                      m === 'sphere' ? 'torus' : m === 'torus' ? 'pyramid' : 'sphere',
                    )
                  }
                  title="Cliquer pour changer la forme 3D"
                  className="group relative h-full min-h-[110px] w-full cursor-pointer overflow-hidden border bg-[#030507] transition"
                  style={{
                    borderColor: `rgba(${palette.secondaryRgb}, 0.55)`,
                    boxShadow: `inset 0 0 18px rgba(${palette.secondaryRgb}, 0.12)`,
                  }}
                >
                  <canvas ref={sphereCanvasRef} className="h-full w-full" />
                  <div className="pointer-events-none absolute right-2.5 bottom-1.5 left-2.5 flex items-center justify-between font-retro-mono text-[10px] tracking-widest">
                    <span
                      style={{
                        color: palette.secondary,
                        textShadow: `0 0 8px rgba(${palette.secondaryRgb}, 0.7)`,
                      }}
                    >
                      VECTOR // {shapeMode.toUpperCase()}
                    </span>
                    <span
                      className="opacity-70 transition group-hover:opacity-100"
                      style={{ color: palette.primary }}
                    >
                      [CYCLE]
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Track Header + Hero 32-Band VFD Spectrum */}
          <div className="flex min-h-0 flex-col gap-3 lg:col-span-8">
            {/* VFD Track Readout */}
            <div
              className="flex shrink-0 flex-wrap items-end justify-between gap-4 border bg-black/75 px-5 py-3.5"
              style={{
                borderColor: `rgba(${palette.primaryRgb}, 0.55)`,
                boxShadow: `0 0 28px rgba(${palette.primaryRgb}, 0.1)`,
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-3 font-retro-mono text-xs tracking-widest uppercase">
                  <span
                    className="px-2 py-0.5 font-bold text-black"
                    style={{ backgroundColor: isPlaying || isLiveCapture ? palette.primary : palette.secondary }}
                  >
                    {isLiveCapture ? 'LIVE CAPTURE' : isPlaying ? 'ACTIVE' : 'STANDBY'}
                  </span>
                  <span className="truncate text-white/60">
                    {currentTrack?.album || (isLiveCapture ? 'FLUX EXTERNE WEB AUDIO' : '')}
                  </span>
                </div>
                <h1
                  className="truncate font-orbitron text-2xl font-black tracking-wide uppercase md:text-4xl"
                  style={{
                    color: '#ffffff',
                    textShadow: `0 0 18px rgba(${palette.primaryRgb}, 0.45)`,
                  }}
                >
                  {currentTrack?.title ?? (isLiveCapture ? 'YouTube Music / Onglet Live' : 'Aucune piste')}
                </h1>
                <p
                  className="mt-0.5 truncate font-retro-mono text-sm tracking-wider uppercase md:text-base"
                  style={{ color: palette.secondary }}
                >
                  {currentTrack?.artist ?? (isLiveCapture ? 'Analyseur temps réel activé' : 'Glisse un fichier audio')}
                </p>
              </div>

              <div className="text-right font-orbitron">
                <div className="text-2xl font-bold tabular-nums md:text-3xl" style={{ color: palette.primary }}>
                  {duration > 0 ? formatTime(currentTime) : isLiveCapture ? 'LIVE' : formatTime(currentTime)}
                </div>
                <div className="font-retro-mono text-xs text-white/55 tabular-nums">
                  {duration > 0 ? `/ ${formatTime(duration)}` : isLiveCapture ? 'STREAM' : `/ ${formatTime(duration)}`}
                </div>
              </div>
            </div>

            {/* Hero 32-Band Segmented VFD Spectrum Canvas */}
            <div
              className="relative min-h-[150px] flex-1 border bg-[#030507]/90 p-3"
              style={{
                borderColor: `rgba(${palette.primaryRgb}, 0.55)`,
                boxShadow: `inset 0 0 40px rgba(${palette.primaryRgb}, 0.08)`,
              }}
            >
              <div className="pointer-events-none absolute top-2 right-4 left-4 flex justify-between font-retro-mono text-[10px] tracking-widest text-white/40">
                <span>20 HZ // SUB</span>
                <span>VFD SPECTRUM ANALYSER // 32-CH PEAK HOLD</span>
                <span>16 KHZ // AIR</span>
              </div>
              <canvas ref={spectrumCanvasRef} className="mt-3 h-[calc(100%-0.75rem)] w-full" />
            </div>
          </div>
        </div>

        {/* Bottom Hardware Transport Deck */}
        <div
          className="shrink-0 border bg-black/80 px-5 py-3"
          style={{ borderColor: `rgba(${palette.primaryRgb}, 0.45)` }}
        >
          {/* Clickable Segmented Seek Track */}
          <div className="mb-3 flex items-center gap-3">
            <span className="font-retro-mono text-xs tabular-nums" style={{ color: palette.primary }}>
              {formatTime(currentTime)}
            </span>
            <div
              role="slider"
              aria-label="Position de lecture"
              aria-valuemin={0}
              aria-valuemax={duration || 100}
              aria-valuenow={currentTime}
              tabIndex={0}
              onClick={(e) => {
                if (duration <= 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                seek(ratio * duration);
              }}
              className="relative h-3 flex-1 cursor-pointer border border-white/20 bg-black p-0.5"
            >
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${progress}%`,
                  background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                  boxShadow: `0 0 12px rgba(${palette.primaryRgb}, 0.6)`,
                }}
              />
            </div>
            <span className="font-retro-mono text-xs text-white/60 tabular-nums">
              {formatTime(duration)}
            </span>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div className="flex items-center justify-start gap-2">
              <button
                type="button"
                onClick={toggleShuffle}
                title="Lecture aléatoire"
                className="cursor-pointer border px-2.5 py-2 font-retro-mono text-xs transition active:translate-y-0.5"
                style={{
                  borderColor: shuffle ? palette.primary : 'rgba(255,255,255,0.2)',
                  color: shuffle ? palette.primary : 'rgba(255,255,255,0.65)',
                }}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={cycleRepeat}
                title={`Répétition : ${repeat}`}
                className="cursor-pointer border px-2.5 py-2 font-retro-mono text-xs transition active:translate-y-0.5"
                style={{
                  borderColor: repeat !== 'off' ? palette.secondary : 'rgba(255,255,255,0.2)',
                  color: repeat !== 'off' ? palette.secondary : 'rgba(255,255,255,0.65)',
                }}
              >
                {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void toggleLikeCurrentTrack()}
                title={
                  isLiveCapture
                    ? ytmBridgeConnected
                      ? 'Liker sur YouTube Music (L)'
                      : 'Liker (L · Extension YT Music)'
                    : 'Liker (L)'
                }
                aria-label="Liker le titre"
                className="cursor-pointer border px-2.5 py-2 font-retro-mono text-xs transition active:translate-y-0.5"
                style={{
                  borderColor: isCurrentTrackLiked ? '#fb7185' : 'rgba(255,255,255,0.2)',
                  color: isCurrentTrackLiked ? '#fb7185' : 'rgba(255,255,255,0.65)',
                  boxShadow: isCurrentTrackLiked ? '0 0 14px rgba(251,113,133,0.4)' : undefined,
                }}
              >
                <Heart className={`h-4 w-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void prevTrack()}
                title="Piste précédente (P)"
                className="cursor-pointer border border-white/25 bg-white/5 px-3.5 py-2.5 text-white transition hover:border-white/60 active:translate-y-0.5"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => void togglePlay()}
                disabled={isLoadingTrack}
                title="Lecture / Pause (Espace)"
                className="flex cursor-pointer items-center gap-2 border px-6 py-2.5 font-orbitron text-sm font-bold tracking-wider text-black uppercase transition hover:brightness-110 active:translate-y-0.5 disabled:opacity-60"
                style={{
                  backgroundColor: palette.primary,
                  borderColor: palette.primary,
                  boxShadow: `0 0 20px rgba(${palette.primaryRgb}, 0.45)`,
                }}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-5 w-5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-5 w-5 fill-current" />
                    <span>{isLoadingTrack ? 'Synthèse...' : 'Play'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void nextTrack()}
                title="Piste suivante (N)"
                className="cursor-pointer border border-white/25 bg-white/5 px-3.5 py-2.5 text-white transition hover:border-white/60 active:translate-y-0.5"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={toggleMute}
                className="cursor-pointer text-white/75 hover:text-white"
                title="Muet"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" style={{ color: palette.secondary }} />
                ) : (
                  <Volume2 className="h-4 w-4" style={{ color: palette.primary }} />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                aria-label="Volume"
                className="h-1.5 w-24 cursor-pointer accent-current"
                style={{ color: palette.primary }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
