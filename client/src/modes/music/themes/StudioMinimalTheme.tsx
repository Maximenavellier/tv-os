import { useState } from 'react';
import {
  Heart,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAlbumColors } from '../../../hooks/useAlbumColors';
import { useAudioPlayer } from '../../../hooks/useAudioPlayer';
import { formatTime } from '../../../utils/formatTime';

type MinimalMode = 'dark' | 'light' | 'ambient';

export function StudioMinimalTheme() {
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
  const [surfaceMode, setSurfaceMode] = useState<MinimalMode>('dark');

  const isLight = surfaceMode === 'light';
  const isAmbient = surfaceMode === 'ambient';
  const active = isPlaying || isLiveCapture;
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 pt-16 pb-8 transition-colors duration-500 select-none"
      style={{
        backgroundColor: isLight ? '#F7F7F5' : '#0D0D0F',
        color: isLight ? '#141416' : '#F3F3F1',
      }}
    >
      {/* Subtle Album-Tinted Soft Gradient Layer in 'Ambiance' mode */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
          isAmbient ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: `
            radial-gradient(circle at 28% 30%, rgba(${palette.primaryRgb}, 0.22), transparent 58%),
            radial-gradient(circle at 75% 72%, rgba(${palette.secondaryRgb}, 0.16), transparent 62%),
            linear-gradient(160deg, rgba(${palette.surfaceRgb}, 0.9), #0b0b0e)
          `,
        }}
      />

      {/* 3-Mode Selector Pill (Noir Mat / Clair / Ambiance) */}
      <div
        className={`fixed right-6 bottom-6 z-20 flex items-center gap-1 rounded-full border p-1 text-xs font-medium transition ${
          isLight
            ? 'border-black/15 bg-black/5 text-black/80'
            : 'border-white/15 bg-white/5 text-white/80 backdrop-blur-xl'
        }`}
      >
        {(
          [
            { id: 'dark', label: 'Noir Mat', icon: Moon },
            { id: 'light', label: 'Clair', icon: Sun },
            { id: 'ambient', label: 'Ambiance', icon: Sparkles },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const selected = surfaceMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSurfaceMode(id)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
                selected
                  ? isLight
                    ? 'bg-black text-white'
                    : 'bg-white text-black'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Pure Audiophile Centerpiece (larger album cover) */}
      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center">
        <div
          className={`h-64 w-64 overflow-hidden rounded-2xl border shadow-2xl transition-all duration-500 sm:h-80 sm:w-80 lg:h-[348px] lg:w-[348px] ${
            isLight ? 'border-black/10' : 'border-white/12'
          }`}
          style={
            isAmbient
              ? { boxShadow: `0 28px 80px rgba(${palette.primaryRgb}, 0.24)` }
              : undefined
          }
        >
          {currentTrack?.coverUrl ? (
            <img
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs opacity-40">
              AUDIO
            </div>
          )}
        </div>

        <h1 className="mt-7 w-full truncate text-3xl font-light tracking-tight sm:text-4xl">
          {currentTrack?.title ?? (isLiveCapture ? 'YouTube Music Live' : 'Aucune piste')}
        </h1>
        <p className="mt-2 w-full truncate text-base font-normal opacity-60">
          {currentTrack
            ? `${currentTrack.artist} — ${currentTrack.album}`
            : isLiveCapture
              ? 'Écoute flux externe'
              : ''}
        </p>

        {/* Hairline 2px Progress Bar (Only color accent) */}
        <div className="mt-7 w-full max-w-xl">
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
            className="relative h-[2px] w-full cursor-pointer py-2"
          >
            <div
              className={`h-[2px] w-full ${isLight ? 'bg-black/15' : 'bg-white/15'}`}
            >
              <div
                className="h-full transition-[width] duration-100"
                style={{
                  width: `${progress}%`,
                  backgroundColor: palette.primary,
                }}
              />
            </div>
          </div>
          <div className="mt-2 flex justify-between font-tech-mono text-xs opacity-50 tabular-nums">
            <span>{duration > 0 ? formatTime(currentTime) : isLiveCapture ? 'LIVE' : formatTime(currentTime)}</span>
            <span>{duration > 0 ? formatTime(duration) : isLiveCapture ? 'STREAM' : formatTime(duration)}</span>
          </div>
        </div>

        {/* Calm Minimal Transport */}
        <div className="mt-5 grid w-full max-w-xl grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={toggleShuffle}
              className="cursor-pointer p-2 opacity-60 transition hover:opacity-100"
              style={shuffle ? { color: palette.primary, opacity: 1 } : undefined}
              title="Aléatoire"
            >
              <Shuffle className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => void prevTrack()}
              className="cursor-pointer p-2 opacity-75 transition hover:opacity-100"
              title="Précédent"
            >
              <SkipBack className="h-5 w-5" />
            </button>

            <button
              type="button"
              disabled={isLoadingTrack}
              onClick={() => void togglePlay()}
              className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border transition hover:scale-105 ${
                isLight ? 'border-black/25 hover:border-black' : 'border-white/25 hover:border-white'
              }`}
              style={active ? { borderColor: palette.primary, color: palette.primary } : undefined}
              title="Lecture / Pause"
            >
              {active ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>

            <button
              type="button"
              onClick={() => void nextTrack()}
              className="cursor-pointer p-2 opacity-75 transition hover:opacity-100"
              title="Suivant"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={cycleRepeat}
              className="cursor-pointer p-2 opacity-60 transition hover:opacity-100"
              style={repeat !== 'off' ? { color: palette.primary, opacity: 1 } : undefined}
              title="Répétition"
            >
              {repeat === 'one' ? <Repeat1 className="h-4 w-4" /> : <Repeat className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => void toggleLikeCurrentTrack()}
              aria-label="Liker le titre"
              title="Liker sur YouTube Music (L)"
              className="cursor-pointer p-2 opacity-60 transition hover:opacity-100"
              style={isCurrentTrackLiked ? { color: '#fb7185', opacity: 1 } : undefined}
            >
              <Heart className={`h-4 w-4 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Quiet Volume */}
        <div className="mt-5 flex w-48 items-center gap-3 opacity-60 transition hover:opacity-100">
          <button type="button" onClick={toggleMute} className="cursor-pointer">
            {muted || volume === 0 ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            aria-label="Volume"
            className="h-1 flex-1 cursor-pointer accent-current"
            style={{ color: palette.primary }}
          />
        </div>
      </div>
    </div>
  );
}
