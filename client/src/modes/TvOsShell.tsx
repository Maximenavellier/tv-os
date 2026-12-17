import { useRef, useState, type DragEvent } from 'react';
import {
  Check,
  Disc3,
  FolderPlus,
  Image as ImageIcon,
  LayoutGrid,
  ListMusic,
  Maximize2,
  Minimize2,
  Moon,
  Music2,
  Pencil,
  Radio,
  Search,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  Tv,
  Upload,
  X,
} from 'lucide-react';
import { QuickSearchModal } from '../components/QuickSearchModal';
import { RemoteQrModal } from '../components/RemoteQrModal';
import { ScreensaverOverlay } from '../components/ScreensaverOverlay';
import { useAlbumColors } from '../hooks/useAlbumColors';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { useTheme } from '../hooks/useTheme';
import { useTvOsState } from '../hooks/useTvOsState';
import { formatTime } from '../utils/formatTime';
import { DashboardView } from './dashboard/DashboardView';
import { TvLauncherView } from './launcher/TvLauncherView';
import { CRTOscilloscopeTheme } from './music/themes/CRTOscilloscopeTheme';
import { JDMStereoTheme } from './music/themes/JDMStereoTheme';
import { RetroVFDTheme } from './music/themes/RetroVFDTheme';
import { StudioMinimalTheme } from './music/themes/StudioMinimalTheme';
import { VinylTheme } from './music/themes/VinylTheme';

export function TvOsShell() {
  const { mode, setMode, setSearchOpen, setScreensaverOpen, setRemoteModalOpen } = useTvOsState();
  const {
    tracks,
    currentIndex,
    isPlaying,
    isLiveCapture,
    statusMessage,
    playTrackAt,
    addLocalFiles,
    removeTrack,
    startLiveCapture,
    stopLiveCapture,
    clearStatus,
  } = useAudioPlayer();

  const { activeTheme, themes, setTheme } = useTheme();
  const palette = useAlbumColors();

  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [isEditingGrid, setIsEditingGrid] = useState(false);
  const [dashboardDrawer, setDashboardDrawer] = useState<'none' | 'widgets' | 'wallpaper'>('none');
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragCounterRef = useRef(0);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingOver(true);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void addLocalFiles(e.dataTransfer.files);
    }
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Hidden local audio file picker */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void addLocalFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Top Floating Navigation Bar */}
      <header className="pointer-events-none fixed top-0 right-0 left-0 z-30 flex items-center justify-between gap-2 px-4 py-2.5 md:px-6">
        {/* Left: Active TV OS Mode Switcher (Lanceur TV / Dashboard / Musique) */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-[#101216]/75 p-1 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <button
            type="button"
            onClick={() => setMode('launcher')}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              mode === 'launcher'
                ? 'bg-white text-black shadow-sm'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Tv className="h-3.5 w-3.5" />
            <span>Lanceur</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('dashboard')}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              mode === 'dashboard'
                ? 'bg-white text-black shadow-sm'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('music')}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              mode === 'music'
                ? 'bg-white text-black shadow-sm'
                : 'text-white/65 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Music2 className="h-3.5 w-3.5" />
            <span>Musique</span>
          </button>
        </div>

        {/* Center Contextual Controls */}
        {mode === 'music' && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/15 bg-black/65 p-1 backdrop-blur-xl">
            {themes.map((t) => {
              const selected = t.id === activeTheme;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  title={`${t.name} (Touche ${t.shortcut})`}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'text-black shadow'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                  style={selected ? { backgroundColor: palette.primary } : undefined}
                >
                  <span>{t.shortName}</span>
                  {t.shortcut && (
                    <span
                      className={`ml-1.5 hidden text-[10px] sm:inline ${
                        selected ? 'text-black/70' : 'text-white/40'
                      }`}
                    >
                      [{t.shortcut}]
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {mode === 'dashboard' && (
          <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-[#101216]/75 p-1 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
            <button
              type="button"
              onClick={() => setIsEditingGrid((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                isEditingGrid
                  ? 'bg-white text-black'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              {isEditingGrid ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
              <span>{isEditingGrid ? 'Terminer' : 'Éditer'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setDashboardDrawer((d) => (d === 'widgets' ? 'none' : 'widgets'))
              }
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                dashboardDrawer === 'widgets'
                  ? 'bg-white text-black'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Widgets</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setDashboardDrawer((d) => (d === 'wallpaper' ? 'none' : 'wallpaper'))
              }
              className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                dashboardDrawer === 'wallpaper'
                  ? 'bg-white text-black'
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Fond</span>
            </button>
          </div>
        )}

        {/* Right: Discreet Search (/), Live Capture, Playlist, Remote QR, Screensaver & Fullscreen */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRemoteModalOpen(true)}
            title="Télécommande smartphone (QR)"
            aria-label="Télécommande smartphone"
            className="flex cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#101216]/75 p-2 text-white/70 backdrop-blur-2xl transition hover:border-white/25 hover:text-white"
          >
            <Smartphone className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setScreensaverOpen(true)}
            title="Écran de veille immédiat"
            aria-label="Écran de veille"
            className="flex cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#101216]/75 p-2 text-white/70 backdrop-blur-2xl transition hover:border-white/25 hover:text-white"
          >
            <Moon className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Recherche rapide (Touche /)"
            aria-label="Recherche rapide"
            className="flex cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#101216]/75 p-2 text-white/70 backdrop-blur-2xl transition hover:border-white/25 hover:text-white"
          >
            <Search className="h-3.5 w-3.5" />
          </button>

          {mode === 'music' && (
            <button
              type="button"
              onClick={() => {
                if (isLiveCapture) stopLiveCapture();
                else void startLiveCapture();
              }}
              title="Capturer l'audio d'un onglet (YouTube Music / Spotify Web)"
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-xl transition ${
                isLiveCapture
                  ? 'border-red-400/70 bg-red-500/25 text-red-200'
                  : 'border-white/15 bg-black/65 text-white/80 hover:border-white/35 hover:text-white'
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${isLiveCapture ? 'animate-pulse text-red-400' : ''}`} />
              <span className="hidden md:inline">
                {isLiveCapture ? 'Stop Live' : 'Capture YT Music'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPlaylistOpen((v) => !v)}
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-2xl transition ${
              playlistOpen
                ? 'border-white bg-white text-black'
                : 'border-white/10 bg-[#101216]/75 text-white/75 hover:border-white/25 hover:text-white'
            }`}
            title="Ouvrir la playlist et importer des fichiers"
          >
            <ListMusic className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Playlist ({tracks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="hidden cursor-pointer rounded-full border border-white/10 bg-[#101216]/75 p-2 text-white/75 backdrop-blur-2xl transition hover:border-white/25 hover:text-white sm:flex"
            title="Plein écran TV (F)"
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* Main Active Mode Viewport */}
      <main className="h-full w-full">
        {mode === 'dashboard' && (
          <DashboardView
            isEditing={isEditingGrid}
            drawer={dashboardDrawer}
            onCloseDrawer={() => setDashboardDrawer('none')}
          />
        )}
        {mode === 'launcher' && <TvLauncherView />}
        {mode === 'music' && (
          <>
            {activeTheme === 'retro-vfd' && <RetroVFDTheme />}
            {activeTheme === 'jdm-stereo' && <JDMStereoTheme />}
            {activeTheme === 'crt-oscilloscope' && <CRTOscilloscopeTheme />}
            {activeTheme === 'vinyl' && <VinylTheme />}
            {activeTheme === 'studio-minimal' && <StudioMinimalTheme />}
          </>
        )}
      </main>

      {/* Discreet Search Modal (Local Playlist + YouTube Music) */}
      <QuickSearchModal />
      <RemoteQrModal />
      <ScreensaverOverlay />

      {/* Status / Error Toast */}
      {statusMessage && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/20 bg-black/85 px-4 py-2 text-xs text-white shadow-2xl backdrop-blur-xl">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={clearStatus}
            className="cursor-pointer text-white/60 hover:text-white"
            aria-label="Fermer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Global Drag & Drop Overlay */}
      {isDraggingOver && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/80 backdrop-blur-md"
          style={{ border: `3px dashed ${palette.primary}` }}
        >
          <Upload className="h-14 w-14" style={{ color: palette.primary }} />
          <p className="text-2xl font-bold text-white">Dépose tes fichiers audio ici</p>
          <p className="text-sm text-white/65">
            MP3, WAV, OGG, FLAC, M4A · Lecture ID3 & pochette automatique
          </p>
        </div>
      )}

      {/* Playlist Slide-over Backdrop */}
      {playlistOpen && (
        <div
          onClick={() => setPlaylistOpen(false)}
          className="fixed inset-0 z-30 bg-black/50 backdrop-blur-xs"
        />
      )}

      {/* Playlist Drawer */}
      {playlistOpen && (
        <aside className="fixed top-0 right-0 bottom-0 z-40 flex w-full max-w-md flex-col border-l border-white/15 bg-[#0a0c10]/95 p-5 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2.5">
              <ListMusic className="h-5 w-5" style={{ color: palette.primary }} />
              <h2 className="text-lg font-bold text-white">Playlist & Fichiers</h2>
            </div>
            <button
              type="button"
              onClick={() => setPlaylistOpen(false)}
              className="cursor-pointer rounded-full p-1.5 text-white/65 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border border-dashed border-white/25 bg-white/[0.04] px-4 py-4 text-sm font-medium text-white transition hover:border-white/50 hover:bg-white/[0.08]"
          >
            <FolderPlus className="h-5 w-5" style={{ color: palette.primary }} />
            <span>Importer MP3 / WAV / FLAC / OGG (ou glisser-déposer)</span>
          </button>

          <div className="tv-scroll mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
            {tracks.map((track, idx) => {
              const isCurrent = idx === currentIndex && !isLiveCapture;
              return (
                <div
                  key={track.id}
                  onClick={() => void playTrackAt(idx)}
                  className={`group flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 transition ${
                    isCurrent
                      ? 'border-white/30 bg-white/12'
                      : 'border-transparent bg-white/[0.03] hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-white/10">
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Disc3 className="h-5 w-5 text-white/40" />
                      </div>
                    )}
                    {isCurrent && isPlaying && (
                      <span
                        className="absolute right-1 bottom-1 h-2.5 w-2.5 rounded-full shadow"
                        style={{
                          backgroundColor: palette.primary,
                          boxShadow: `0 0 8px ${palette.primary}`,
                        }}
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-white">{track.title}</p>
                      {track.isDemo && (
                        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/65">
                          DÉMO
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-white/60">
                      {track.artist} · {track.album}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-tech-mono text-xs text-white/50 tabular-nums">
                      {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                    </span>
                    {tracks.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeTrack(track.id);
                        }}
                        className="cursor-pointer rounded-lg p-1.5 text-white/40 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-red-400"
                        title="Retirer de la playlist"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}
