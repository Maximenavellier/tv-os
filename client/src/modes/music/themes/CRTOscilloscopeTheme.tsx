import { useEffect, useRef } from 'react';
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

function drawGraticule(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  primaryRgb: string,
  dpr: number,
) {
  ctx.strokeStyle = `rgba(${primaryRgb}, 0.10)`;
  ctx.lineWidth = 1 * dpr;
  for (let i = 1; i < 8; i++) {
    const x = (w / 8) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let j = 1; j < 6; j++) {
    const y = (h / 6) * j;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(${primaryRgb}, 0.22)`;
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.stroke();
}

function prepCanvas(canvas: HTMLCanvasElement | null): { ctx: CanvasRenderingContext2D; w: number; h: number; dpr: number } | null {
  if (!canvas) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const tw = Math.max(1, Math.floor(rect.width * dpr));
  const th = Math.max(1, Math.floor(rect.height * dpr));
  if (canvas.width !== tw || canvas.height !== th) {
    canvas.width = tw;
    canvas.height = th;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { ctx, w: canvas.width, h: canvas.height, dpr };
}

export function CRTOscilloscopeTheme() {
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

  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lissajousCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const radarAngleRef = useRef<number>(0);

  useEffect(() => {
    const unsubscribe = subscribe((metrics) => {
      const { frequencyData, timeDomainData, energy, bassKick, isActive } = metrics;

      if (isActive) {
        radarAngleRef.current = (radarAngleRef.current + 0.036 + energy * 0.05) % (Math.PI * 2);
      }

      // Quadrant 1 (Top-Left): RADAR POLAR
      const radar = prepCanvas(radarCanvasRef.current);
      if (radar) {
        const { ctx, w, h, dpr } = radar;
        ctx.fillStyle = 'rgba(2, 7, 5, 0.20)';
        ctx.fillRect(0, 0, w, h);
        drawGraticule(ctx, w, h, palette.primaryRgb, dpr);

        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.22;
        const maxBoost = Math.min(w, h) * 0.22;

        ctx.strokeStyle = `rgba(${palette.primaryRgb}, 0.18)`;
        ctx.lineWidth = 1 * dpr;
        [0.5, 1, 1.45, 1.88].forEach((m) => {
          ctx.beginPath();
          ctx.arc(cx, cy, baseR * m, 0, Math.PI * 2);
          ctx.stroke();
        });

        ctx.save();
        ctx.strokeStyle = palette.secondary;
        ctx.shadowColor = palette.secondary;
        ctx.shadowBlur = 12 * dpr;
        ctx.lineWidth = 2 * dpr;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(
          cx + Math.cos(radarAngleRef.current) * baseR * 1.9,
          cy + Math.sin(radarAngleRef.current) * baseR * 1.9,
        );
        ctx.stroke();

        const pts = 96;
        ctx.strokeStyle = palette.primary;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = (10 + bassKick * 14) * dpr;
        ctx.lineWidth = 2.2 * dpr;
        ctx.beginPath();
        for (let i = 0; i <= pts; i++) {
          const idx = i % pts;
          const angle = (idx / pts) * Math.PI * 2 - Math.PI / 2;
          const bin = Math.floor((idx / pts) * 140);
          const amp = (frequencyData[bin] || 0) / 255;
          const r = baseR + amp * maxBoost;
          const px = cx + Math.cos(angle) * r;
          const py = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Quadrant 2 (Top-Right): WAVEFORM
      const wave = prepCanvas(waveCanvasRef.current);
      if (wave) {
        const { ctx, w, h, dpr } = wave;
        ctx.fillStyle = 'rgba(2, 7, 5, 0.24)';
        ctx.fillRect(0, 0, w, h);
        drawGraticule(ctx, w, h, palette.primaryRgb, dpr);

        let triggerIdx = 0;
        for (let i = 1; i < timeDomainData.length / 2; i++) {
          if (timeDomainData[i - 1] < 128 && timeDomainData[i] >= 128) {
            triggerIdx = i;
            break;
          }
        }
        const samples = Math.min(185, timeDomainData.length - triggerIdx);

        ctx.save();
        ctx.strokeStyle = palette.primary;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = (10 + bassKick * 14) * dpr;
        ctx.lineWidth = 2.4 * dpr;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < samples; i++) {
          const v = (timeDomainData[triggerIdx + i] - 128) / 128;
          const x = (i / (samples - 1)) * w;
          const y = h / 2 + v * (h * 0.42);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(${palette.secondaryRgb}, 0.65)`;
        ctx.shadowColor = palette.secondary;
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        for (let i = 0; i < samples; i++) {
          const v = (timeDomainData[triggerIdx + i] - 128) / 128;
          const x = (i / (samples - 1)) * w;
          const y = h / 2 - v * (h * 0.22);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Quadrant 3 (Bottom-Left): LISSAJOUS XY
      const xy = prepCanvas(lissajousCanvasRef.current);
      if (xy) {
        const { ctx, w, h, dpr } = xy;
        ctx.fillStyle = 'rgba(2, 7, 5, 0.18)';
        ctx.fillRect(0, 0, w, h);
        drawGraticule(ctx, w, h, palette.primaryRgb, dpr);

        const cx = w / 2;
        const cy = h / 2;
        const scaleX = w * 0.36;
        const scaleY = h * 0.42;

        ctx.save();
        ctx.strokeStyle = palette.primary;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = (10 + bassKick * 14) * dpr;
        ctx.lineWidth = 2.1 * dpr;
        ctx.beginPath();
        const phaseLag = 14;
        for (let i = 0; i < timeDomainData.length - phaseLag; i++) {
          const vx = (timeDomainData[i] - 128) / 128;
          const vy = (timeDomainData[i + phaseLag] - 128) / 128;
          const px = cx + vx * scaleX;
          const py = cy + vy * scaleY;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.strokeStyle = palette.secondary;
        ctx.shadowColor = palette.secondary;
        ctx.lineWidth = 1.2 * dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(w, h) * (0.18 + bassKick * 0.08), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    });

    return unsubscribe;
  }, [palette, subscribe]);

  const active = isPlaying || isLiveCapture;
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#080a0c] px-4 pt-14 pb-4 text-white select-none md:px-6">
      {/* 4 Simultaneous CRT Quadrants */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2 md:grid-rows-2">
        {/* Q1: Top-Left — RADAR POLAR */}
        <div className="relative min-h-0 overflow-hidden rounded-[20px] border-[4px] border-[#1c2026] bg-[#020705] shadow-[inset_0_0_45px_rgba(0,0,0,0.95)]">
          <canvas ref={radarCanvasRef} className="h-full w-full" />
          <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-60" />
          <span
            className="pointer-events-none absolute top-3 left-4 font-retro-mono text-xs tracking-widest uppercase"
            style={{ color: palette.primary }}
          >
            CH1 // RADAR POLAR
          </span>
        </div>

        {/* Q2: Top-Right — WAVEFORM */}
        <div className="relative min-h-0 overflow-hidden rounded-[20px] border-[4px] border-[#1c2026] bg-[#020705] shadow-[inset_0_0_45px_rgba(0,0,0,0.95)]">
          <canvas ref={waveCanvasRef} className="h-full w-full" />
          <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-60" />
          <div className="pointer-events-none absolute top-3 right-4 left-4 flex justify-between font-retro-mono text-xs tracking-widest uppercase">
            <span style={{ color: palette.primary }}>CH2 // WAVEFORM</span>
            <span style={{ color: palette.secondary }}>
              {currentTrack?.bpm ? `${currentTrack.bpm} BPM` : ''}
            </span>
          </div>
        </div>

        {/* Q3: Bottom-Left — LISSAJOUS XY */}
        <div className="relative min-h-0 overflow-hidden rounded-[20px] border-[4px] border-[#1c2026] bg-[#020705] shadow-[inset_0_0_45px_rgba(0,0,0,0.95)]">
          <canvas ref={lissajousCanvasRef} className="h-full w-full" />
          <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-60" />
          <span
            className="pointer-events-none absolute top-3 left-4 font-retro-mono text-xs tracking-widest uppercase"
            style={{ color: palette.secondary }}
          >
            CH3 // LISSAJOUS XY
          </span>
        </div>

        {/* Q4: Bottom-Right — CRT Music Control Widget */}
        <div className="relative flex min-h-0 flex-col justify-between overflow-hidden rounded-[20px] border-[4px] border-[#1c2026] bg-[#070b09] p-5 shadow-[inset_0_0_45px_rgba(0,0,0,0.9)]">
          <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-45" />

          {/* Header & Track Info */}
          <div className="relative z-10 flex items-center justify-between font-retro-mono text-xs tracking-widest uppercase">
            <span style={{ color: palette.primary }}>
              CH4 // TRANSPORT {active ? 'LOCKED' : 'STANDBY'}
            </span>
            <span className="tabular-nums" style={{ color: palette.secondary }}>
              {duration > 0
                ? `${formatTime(currentTime)} / ${formatTime(duration)}`
                : isLiveCapture
                  ? 'LIVE INPUT'
                  : `${formatTime(currentTime)} / ${formatTime(duration)}`}
            </span>
          </div>

          <div className="relative z-10 my-2 flex items-center gap-4">
            {currentTrack?.coverUrl && (
              <div
                className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border bg-black sm:h-24 sm:w-24"
                style={{ borderColor: `rgba(${palette.primaryRgb}, 0.5)` }}
              >
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-retro-mono text-xs text-white/55 uppercase">
                {currentTrack?.album || (isLiveCapture ? 'Capture Web Audio' : '')}
              </p>
              <h1
                className="mt-1 truncate font-orbitron text-xl font-black tracking-wide text-white uppercase sm:text-2xl"
                style={{ textShadow: `0 0 14px rgba(${palette.primaryRgb}, 0.4)` }}
              >
                {currentTrack?.title ?? (isLiveCapture ? 'YouTube Music Live' : 'Signal Standby')}
              </h1>
              <p
                className="mt-0.5 truncate font-retro-mono text-sm uppercase"
                style={{ color: palette.secondary }}
              >
                {currentTrack?.artist ?? (isLiveCapture ? 'Analyseur 3 canaux' : '')}
              </p>
            </div>
          </div>

          {/* Seek & Controls */}
          <div className="relative z-10 space-y-3">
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
              className="h-2.5 w-full cursor-pointer overflow-hidden rounded border border-white/15 bg-black/80 p-0.5"
            >
              <div
                className="h-full rounded-xs transition-[width] duration-75"
                style={{
                  width: `${progress}%`,
                  background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                }}
              />
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div className="flex items-center justify-start gap-1.5">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className="cursor-pointer rounded border border-white/15 bg-black/50 p-2 hover:bg-white/10"
                  style={{ color: shuffle ? palette.primary : 'rgba(255,255,255,0.6)' }}
                >
                  <Shuffle className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  className="cursor-pointer rounded border border-white/15 bg-black/50 p-2 hover:bg-white/10"
                  style={{ color: repeat !== 'off' ? palette.secondary : 'rgba(255,255,255,0.6)' }}
                >
                  {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleLikeCurrentTrack()}
                  aria-label="Liker le titre"
                  title="Liker sur YouTube Music (L)"
                  className="cursor-pointer rounded border border-white/15 bg-black/50 p-2 hover:bg-white/10"
                  style={{ color: isCurrentTrackLiked ? '#fb7185' : 'rgba(255,255,255,0.6)' }}
                >
                  <Heart className={`h-4 w-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void prevTrack()}
                  className="cursor-pointer rounded border border-white/20 bg-white/5 px-3 py-2 hover:bg-white/15"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={isLoadingTrack}
                  onClick={() => void togglePlay()}
                  className="flex cursor-pointer items-center gap-2 rounded px-5 py-2 font-orbitron text-xs font-bold text-black uppercase shadow transition hover:brightness-110"
                  style={{ backgroundColor: palette.primary }}
                >
                  {active ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                  <span>{active ? 'PAUSE' : 'PLAY'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void nextTrack()}
                  className="cursor-pointer rounded border border-white/20 bg-white/5 px-3 py-2 hover:bg-white/15"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="cursor-pointer rounded border border-white/15 p-2 text-white/75 hover:text-white"
                  title="Muet"
                >
                  {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  aria-label="Volume"
                  className="h-1.5 w-20 cursor-pointer accent-current"
                  style={{ color: palette.primary }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
