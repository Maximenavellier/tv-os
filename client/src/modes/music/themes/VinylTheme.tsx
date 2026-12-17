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
import { audioEngine } from '../../../core/audio/AudioEngine';
import { useAlbumColors } from '../../../hooks/useAlbumColors';
import { useAudioAnalyser } from '../../../hooks/useAudioAnalyser';
import { useAudioPlayer } from '../../../hooks/useAudioPlayer';
import type { Track } from '../../../types/music';
import { formatTime } from '../../../utils/formatTime';

const RADIAL_BARS = 72;

export function VinylTheme() {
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

  const discRef = useRef<HTMLDivElement | null>(null);
  const platterGlowRef = useRef<HTMLDivElement | null>(null);
  const radialCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const angleRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const smoothedRadialRef = useRef<Float32Array>(new Float32Array(RADIAL_BARS));
  const hueShiftRef = useRef<number>(0);

  // Short vinyl swap animation state on track change
  const [displayedTrack, setDisplayedTrack] = useState<Track | null>(currentTrack);
  const [swapPhase, setSwapPhase] = useState<'idle' | 'eject' | 'insert'>('idle');
  const prevTrackIdRef = useRef<string | undefined>(currentTrack?.id);
  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    const newId = currentTrack?.id;
    if (!newId) {
      setDisplayedTrack(null);
      return;
    }
    if (prevTrackIdRef.current === newId) {
      setDisplayedTrack(currentTrack);
      return;
    }
    prevTrackIdRef.current = newId;

    const cancelCue = isPlayingRef.current ? audioEngine.cueNeedleDrop(500) : () => {};
    setSwapPhase('eject');

    const insertTimer = window.setTimeout(() => {
      setDisplayedTrack(currentTrack);
      setSwapPhase('insert');
    }, 210);

    const idleTimer = window.setTimeout(() => {
      setSwapPhase('idle');
    }, 470);

    return () => {
      window.clearTimeout(insertTimer);
      window.clearTimeout(idleTimer);
      cancelCue();
    };
  }, [currentTrack]);

  const active = isPlaying || isLiveCapture;

  useEffect(() => {
    lastFrameRef.current = performance.now();
    const unsubscribe = subscribe((metrics) => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const targetVel = metrics.isActive ? 74 : 0;
      velocityRef.current += (targetVel - velocityRef.current) * 0.08;
      if (velocityRef.current > 0.1) {
        angleRef.current = (angleRef.current + velocityRef.current * dt) % 360;
        if (discRef.current) {
          discRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
        }
      }

      if (metrics.isActive) {
        hueShiftRef.current = (hueShiftRef.current + 38 * dt + metrics.bassKick * 3.5) % 360;
      }

      if (platterGlowRef.current) {
        platterGlowRef.current.style.opacity = String(0.2 + metrics.bassKick * 0.5);
        platterGlowRef.current.style.transform = `scale(${1 + metrics.bassKick * 0.05})`;
      }

      // 1) Color-shifting rounded radial visualizer bars around the vinyl platter
      const rCanvas = radialCanvasRef.current;
      if (rCanvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = rCanvas.getBoundingClientRect();
        const tw = Math.max(1, Math.floor(rect.width * dpr));
        const th = Math.max(1, Math.floor(rect.height * dpr));
        if (rCanvas.width !== tw || rCanvas.height !== th) {
          rCanvas.width = tw;
          rCanvas.height = th;
        }
        const ctx = rCanvas.getContext('2d');
        if (ctx) {
          const w = rCanvas.width;
          const h = rCanvas.height;
          ctx.clearRect(0, 0, w, h);

          const cx = w / 2;
          const cy = h / 2;
          const baseR = Math.min(w, h) * 0.405;
          const maxExtend = Math.min(w, h) * 0.088;
          const smoothed = smoothedRadialRef.current;

          ctx.lineCap = 'round';
          for (let i = 0; i < RADIAL_BARS; i++) {
            const ang = (i / RADIAL_BARS) * Math.PI * 2 - Math.PI / 2;
            const bin = Math.floor(Math.pow(i / RADIAL_BARS, 1.25) * 145);
            const raw = (metrics.frequencyData[bin] || 0) / 255;
            smoothed[i] =
              raw > smoothed[i]
                ? smoothed[i] * 0.35 + raw * 0.65
                : smoothed[i] * 0.8 + raw * 0.2;

            const amp = smoothed[i];
            const barLen = (4 + amp * maxExtend) * dpr * 0.55 + amp * maxExtend * 0.45;
            const hue = (hueShiftRef.current + (i / RADIAL_BARS) * 210 + amp * 45) % 360;
            const lightness = 56 + amp * 16;
            const strokeColor = `hsl(${hue.toFixed(0)}, 92%, ${lightness.toFixed(0)}%)`;

            ctx.strokeStyle = strokeColor;
            ctx.shadowColor = strokeColor;
            ctx.shadowBlur = amp > 0.22 ? (6 + metrics.bassKick * 10) * dpr : 0;
            ctx.globalAlpha = 0.28 + amp * 0.72;
            ctx.lineWidth = Math.max(2.6 * dpr, (w / 145) * 0.95);

            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * baseR, cy + Math.sin(ang) * baseR);
            ctx.lineTo(
              cx + Math.cos(ang) * (baseR + barLen),
              cy + Math.sin(ang) * (baseR + barLen),
            );
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.shadowBlur = 0;
        }
      }

      // 2) Subtle warm VU level strip on control card
      const canvas = miniCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const rect = canvas.getBoundingClientRect();
        const tw = Math.max(1, Math.floor(rect.width * dpr));
        const th = Math.max(1, Math.floor(rect.height * dpr));
        if (canvas.width !== tw || canvas.height !== th) {
          canvas.width = tw;
          canvas.height = th;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const bars = 24;
          const gap = 3 * dpr;
          const bw = (canvas.width - gap * (bars - 1)) / bars;
          for (let i = 0; i < bars; i++) {
            const bin = Math.floor(Math.pow(i / bars, 1.4) * 140);
            const val = (metrics.frequencyData[bin] || 0) / 255;
            const bh = Math.max(2 * dpr, val * canvas.height);
            ctx.fillStyle = i < 8 ? palette.primary : palette.secondary;
            ctx.globalAlpha = 0.35 + val * 0.65;
            ctx.fillRect(i * (bw + gap), canvas.height - bh, bw, bh);
          }
          ctx.globalAlpha = 1;
        }
      }
    });

    return unsubscribe;
  }, [palette, subscribe]);

  const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  // Lift tonearm to rest whenever ejecting/inserting a new disc, or paused
  const needleOnDisc = active && swapPhase === 'idle';
  const tonearmAngle = needleOnDisc ? 11.5 + progress * 19 : -6;

  // Vinyl disc flight transform during short track swap
  const discSwapClass =
    swapPhase === 'eject'
      ? '-translate-x-24 -translate-y-24 scale-75 -rotate-12 opacity-0'
      : 'translate-x-0 translate-y-0 scale-100 rotate-0 opacity-100';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a090d] text-white select-none">
      {/* Blurred album cover backdrop */}
      {displayedTrack?.coverUrl && (
        <img
          src={displayedTrack.coverUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-35 blur-[76px] saturate-150 transition-all duration-700"
        />
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 35% 50%, rgba(${palette.surfaceRgb}, 0.52), rgba(6, 6, 9, 0.92) 75%)`,
        }}
      />

      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col items-center justify-center gap-8 px-6 pt-16 pb-6 lg:flex-row lg:gap-16 lg:px-10">
        {/* Turntable Plinth + Color-Shifting Radial Halo */}
        <div className="relative flex items-center justify-center">
          <div
            ref={platterGlowRef}
            className="pointer-events-none absolute -inset-8 rounded-full blur-3xl transition-opacity duration-100"
            style={{
              background: `radial-gradient(circle, rgba(${palette.primaryRgb}, 0.35), rgba(${palette.secondaryRgb}, 0.16) 55%, transparent 72%)`,
              opacity: 0.2,
            }}
          />

          <div
            className="relative flex h-[340px] w-[390px] items-center justify-center overflow-visible rounded-[30px] border border-white/15 bg-gradient-to-br from-[#1f2127] via-[#131418] to-[#0b0c0f] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.75)] sm:h-[420px] sm:w-[490px] lg:h-[500px] lg:w-[575px]"
          >
            <div className="pointer-events-none absolute inset-2 rounded-[24px] border border-white/5" />

            {/* Platter + Outer Color-Shifting Radial Bar Canvas */}
            <div className="relative mr-6 flex h-[270px] w-[270px] items-center justify-center sm:h-[335px] sm:w-[335px] lg:h-[405px] lg:w-[405px]">
              {/* Surrounding Rounded Color Bars Canvas */}
              <canvas
                ref={radialCanvasRef}
                className="pointer-events-none absolute -inset-10 h-[calc(100%+5rem)] w-[calc(100%+5rem)]"
              />

              {/* Strobe platter ring */}
              <div
                className="relative flex h-full w-full items-center justify-center rounded-full border-4 border-[#272a33] bg-[#0e0f13]"
                style={{
                  boxShadow: `0 12px 35px rgba(0,0,0,0.85), inset 0 0 18px rgba(0,0,0,0.9)`,
                }}
              >
                {/* Animated Vinyl Disc Container (ejects & inserts on track change) */}
                <div
                  className={`relative flex h-[95%] w-[95%] items-center justify-center transition-all duration-200 ease-out ${discSwapClass}`}
                >
                  {/* Spinning Vinyl Disc */}
                  <div
                    ref={discRef}
                    className="relative flex h-full w-full items-center justify-center rounded-full will-change-transform"
                    style={{
                      background: `
                        repeating-radial-gradient(
                          circle at center,
                          #0b0b0e 0px,
                          #0b0b0e 2px,
                          #17181f 3px,
                          #0c0c10 4px
                        )
                      `,
                      boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.06)',
                    }}
                  >
                    {/* Center Album / Single Label (Macaron) */}
                    <div
                      className="relative flex h-[34%] w-[34%] items-center justify-center overflow-hidden rounded-full border-[5px] border-[#0a0a0c] shadow-[0_0_16px_rgba(0,0,0,0.9)]"
                      style={{ backgroundColor: palette.primary }}
                    >
                      {displayedTrack?.coverUrl ? (
                        <img
                          src={displayedTrack.coverUrl}
                          alt={displayedTrack.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neutral-800 to-black text-[10px] font-bold tracking-widest text-white/70 uppercase">
                          {displayedTrack?.title?.slice(0, 8) || 'VINYL'}
                        </div>
                      )}
                      <div className="pointer-events-none absolute inset-1.5 rounded-full border border-white/25" />
                      <div className="absolute h-4 w-4 rounded-full border border-white/50 bg-[#d4d4d8] shadow-md" />
                    </div>
                  </div>
                </div>

                {/* Fixed specular sheen over spinning grooves */}
                <div
                  className="pointer-events-none absolute inset-[2.5%] rounded-full"
                  style={{
                    background:
                      'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.12) 22deg, transparent 52deg, transparent 180deg, rgba(255,255,255,0.1) 202deg, transparent 234deg, transparent 360deg)',
                  }}
                />
              </div>
            </div>

            {/* Tonearm Rest Cradle */}
            <div className="pointer-events-none absolute right-9 bottom-32 h-5 w-3 rounded-sm border border-white/20 bg-[#272a33] shadow" />

            {/* Articulated Tonearm */}
            <div
              className="pointer-events-none absolute top-7 right-6 h-16 w-16 rounded-full border border-white/20 bg-gradient-to-b from-[#3b3f4a] to-[#1a1c22] shadow-lg"
            >
              <div
                className="absolute top-1/2 left-1/2 h-[215px] w-4 -translate-x-1/2 origin-[50%_0px] transition-transform duration-300 ease-out sm:h-[252px] lg:h-[285px]"
                style={{
                  transform: `translate(-50%, 0) rotate(${tonearmAngle}deg)`,
                }}
              >
                <div className="mx-auto -mt-8 h-7 w-7 rounded-md border border-white/25 bg-gradient-to-r from-[#525866] via-[#8b92a3] to-[#3f4451] shadow" />
                <div className="mx-auto -mt-1.5 h-5 w-5 rounded-full border border-white/40 bg-[#d4d4d8] shadow" />
                <div className="mx-auto h-[165px] w-1.5 rounded-full bg-gradient-to-r from-[#9ca3af] via-[#f3f4f6] to-[#6b7280] shadow-md sm:h-[196px] lg:h-[222px]" />
                <div className="-ml-1.5 -mt-1 h-8 w-5 rotate-[14deg] rounded-sm border border-white/25 bg-[#18181b] shadow-lg">
                  <div
                    className="mx-auto mt-1 h-1.5 w-3 rounded-full"
                    style={{
                      backgroundColor: needleOnDisc ? palette.primary : 'rgba(255,255,255,0.25)',
                      boxShadow: needleOnDisc ? `0 0 8px ${palette.primary}` : 'none',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Plinth Power / RPM Indicator */}
            <div className="absolute bottom-4 left-5 flex items-center gap-2 font-tech-mono text-[11px] tracking-widest text-white/55">
              <span
                className="h-2 w-2 rounded-full transition-all"
                style={{
                  backgroundColor: needleOnDisc ? palette.primary : '#52525b',
                  boxShadow: needleOnDisc ? `0 0 10px ${palette.primary}` : 'none',
                }}
              />
              <span>33⅓ RPM</span>
            </div>
          </div>
        </div>

        {/* Audiophile Info & Control Card */}
        <div className="glass-panel flex w-full max-w-md flex-col gap-5 rounded-3xl p-6 shadow-2xl">
          <div>
            <div className="flex items-center justify-between text-xs font-medium tracking-wider text-white/55 uppercase">
              <span>{isLiveCapture ? 'Capture Audio Live' : 'Lecture Analogique'}</span>
              <span style={{ color: palette.primary }}>
                {currentTrack?.album || 'Vinyle'}
              </span>
            </div>
            <h1 className="mt-2 truncate text-2xl font-bold tracking-tight text-white md:text-3xl">
              {currentTrack?.title ?? (isLiveCapture ? 'YouTube Music / Onglet Live' : 'Aucune piste')}
            </h1>
            <p className="mt-1 truncate text-base text-white/70">
              {currentTrack?.artist ?? (isLiveCapture ? 'Signal temps réel' : '')}
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/35 px-3 py-2">
            <canvas ref={miniCanvasRef} className="h-9 w-full" />
          </div>

          <div>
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
              className="group relative h-2 w-full cursor-pointer overflow-hidden rounded-full bg-white/15"
            >
              <div
                className="h-full rounded-full transition-[width] duration-75"
                style={{
                  width: `${progress * 100}%`,
                  background: `linear-gradient(90deg, ${palette.primary}, ${palette.secondary})`,
                }}
              />
            </div>
            <div className="mt-2 flex justify-between font-tech-mono text-xs text-white/55 tabular-nums">
              <span>{duration > 0 ? formatTime(currentTime) : isLiveCapture ? 'LIVE' : formatTime(currentTime)}</span>
              <span>{duration > 0 ? formatTime(duration) : isLiveCapture ? 'STREAM' : formatTime(duration)}</span>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <div className="flex items-center justify-start">
              <button
                type="button"
                onClick={toggleShuffle}
                className="cursor-pointer rounded-full p-2.5 transition hover:bg-white/10"
                style={{ color: shuffle ? palette.primary : 'rgba(255,255,255,0.6)' }}
                title="Aléatoire"
              >
                <Shuffle className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void prevTrack()}
                className="cursor-pointer rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20 active:scale-95"
                title="Précédent"
              >
                <SkipBack className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => void togglePlay()}
                disabled={isLoadingTrack}
                className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full text-black shadow-lg transition hover:scale-105 active:scale-95 disabled:opacity-60"
                style={{
                  backgroundColor: palette.primary,
                  boxShadow: `0 8px 28px rgba(${palette.primaryRgb}, 0.45)`,
                }}
                title="Lecture / Pause"
              >
                {active ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void nextTrack()}
                className="cursor-pointer rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20 active:scale-95"
                title="Suivant"
              >
                <SkipForward className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={cycleRepeat}
                className="cursor-pointer rounded-full p-2.5 transition hover:bg-white/10"
                style={{ color: repeat !== 'off' ? palette.secondary : 'rgba(255,255,255,0.6)' }}
                title={`Répétition : ${repeat}`}
              >
                {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void toggleLikeCurrentTrack()}
                aria-label="Liker le titre"
                title="Liker sur YouTube Music (L)"
                className="cursor-pointer rounded-full p-2.5 transition hover:bg-white/10"
                style={{ color: isCurrentTrackLiked ? '#fb7185' : 'rgba(255,255,255,0.6)' }}
              >
                <Heart className={`h-4 w-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={toggleMute}
              className="cursor-pointer text-white/70 hover:text-white"
              title="Muet"
            >
              {muted || volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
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
              className="h-1.5 flex-1 cursor-pointer accent-white"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
