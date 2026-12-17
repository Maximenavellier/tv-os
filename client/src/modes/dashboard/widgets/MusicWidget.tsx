import { Maximize2, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useAlbumColors } from '../../../hooks/useAlbumColors';
import { useAudioPlayer } from '../../../hooks/useAudioPlayer';
import { useTvOsState } from '../../../hooks/useTvOsState';
import { formatTime } from '../../../utils/formatTime';
import { getWidgetShape, type WidgetProps } from './widgetUtils';

export function MusicWidget({ colSpan, rowSpan, isEditing }: WidgetProps) {
  const {
    currentTrack,
    isPlaying,
    isLiveCapture,
    currentTime,
    duration,
    togglePlay,
    nextTrack,
    prevTrack,
  } = useAudioPlayer();
  const palette = useAlbumColors();
  const { setMode } = useTvOsState();

  const shape = getWidgetShape(colSpan, rowSpan);
  const active = isPlaying || isLiveCapture;
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const openFullPlayer = () => {
    if (!isEditing) setMode('music');
  };

  // Layout 1: Compact / Square -> Blurred faded cover background with title, time & controls in front
  if (shape === 'compact') {
    return (
      <div
        onClick={openFullPlayer}
        className={`relative flex h-full flex-col justify-between overflow-hidden p-4 ${
          !isEditing ? 'cursor-pointer' : ''
        }`}
      >
        {currentTrack?.coverUrl && (
          <img
            src={currentTrack.coverUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-[2px]"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/35" />

        <div className="relative z-10 flex items-center justify-between">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: active ? palette.primary : 'rgba(255,255,255,0.4)' }}
          />
          <Maximize2 className="h-3.5 w-3.5 text-white/60" />
        </div>

        <div className="relative z-10">
          <p className="truncate text-sm font-bold text-white">
            {currentTrack?.title ?? (isLiveCapture ? 'YT Music Live' : 'Aucune piste')}
          </p>
          <p className="truncate text-[11px] text-white/70">{currentTrack?.artist}</p>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-tech-mono text-[10px] text-white/75 tabular-nums">
              {duration > 0 ? formatTime(currentTime) : isLiveCapture ? 'LIVE' : formatTime(currentTime)}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void togglePlay();
              }}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-black shadow"
            >
              {active ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Layout 2: Tall / Vertical -> Cover on top + title & controls underneath
  if (shape === 'tall') {
    return (
      <div
        onClick={openFullPlayer}
        className={`flex h-full flex-col justify-between p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
      >
        <div className="relative aspect-square w-full max-h-[120px] overflow-hidden rounded-xl border border-white/15 bg-black">
          {currentTrack?.coverUrl && (
            <img
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="h-full w-full object-cover"
            />
          )}
        </div>

        <div className="mt-2 min-w-0">
          <p className="truncate text-sm font-bold text-white">
            {currentTrack?.title ?? (isLiveCapture ? 'YT Music Live' : 'Aucune piste')}
          </p>
          <p className="truncate text-xs text-white/60">{currentTrack?.artist}</p>
        </div>

        <div className="mt-2 space-y-2">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/15">
            <div className="h-full" style={{ width: `${progress}%`, backgroundColor: palette.primary }} />
          </div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void prevTrack();
              }}
              className="cursor-pointer p-1 text-white/75 hover:text-white"
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void togglePlay();
              }}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-black"
            >
              {active ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void nextTrack();
              }}
              className="cursor-pointer p-1 text-white/75 hover:text-white"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Layout 3: Wide / Large Horizontal -> Cover on left + Title, time & controls on right
  return (
    <div
      onClick={openFullPlayer}
      className={`flex h-full items-center gap-5 px-5 py-3 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black shadow-md sm:h-[78px] sm:w-[78px]">
        {currentTrack?.coverUrl && (
          <img
            src={currentTrack.coverUrl}
            alt={currentTrack.title}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-base font-medium text-white sm:text-lg">
              {currentTrack?.title ?? (isLiveCapture ? 'YouTube Music Live' : 'Aucune piste')}
            </p>
            <p className="truncate text-xs text-white/50">
              {currentTrack
                ? `${currentTrack.artist} · ${currentTrack.album}`
                : isLiveCapture
                  ? 'Capture onglet actif'
                  : ''}
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs text-white/45 tabular-nums">
            {duration > 0
              ? `${formatTime(currentTime)} / ${formatTime(duration)}`
              : isLiveCapture
                ? 'LIVE'
                : `${formatTime(currentTime)} / ${formatTime(duration)}`}
          </span>
        </div>

        <div className="h-1 w-full overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full rounded-full transition-[width] duration-100"
            style={{ width: `${progress}%`, backgroundColor: palette.primary }}
          />
        </div>
      </div>

      <div
        className="flex shrink-0 items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => void prevTrack()}
          className="cursor-pointer rounded-full p-2 text-white/65 hover:bg-white/10 hover:text-white"
        >
          <SkipBack className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => void togglePlay()}
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-black shadow transition hover:scale-105"
        >
          {active ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
        </button>
        <button
          type="button"
          onClick={() => void nextTrack()}
          className="cursor-pointer rounded-full p-2 text-white/65 hover:bg-white/10 hover:text-white"
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
