import { useState, type DragEvent } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Image as ImageIcon,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ZoomOverlay, type ZoomOrigin } from '../../components/ZoomOverlay';
import { useAlbumColors } from '../../hooks/useAlbumColors';
import { DASHBOARD_PRESETS, useTvOsState } from '../../hooks/useTvOsState';
import type { WidgetId, WidgetLayoutItem } from '../../types/tvos';
import { AstroDetailModal, AstroWidget } from './widgets/AstroWidget';
import { ClockWidget } from './widgets/ClockWidget';
import { CountdownDetailModal, CountdownWidget } from './widgets/CountdownWidget';
import { FocusTimerWidget } from './widgets/FocusTimerWidget';
import { GoogleCalendarDetailModal, GoogleCalendarWidget } from './widgets/GoogleCalendarWidget';
import { ImageWidget, ImageWidgetModal } from './widgets/ImageWidget';
import { MasterDeadlinesDetailModal, MasterDeadlinesWidget } from './widgets/MasterDeadlinesWidget';
import { MasterHubDetailModal, MasterHubWidget } from './widgets/MasterHubWidget';
import { MotorsportDetailModal, MotorsportWidget } from './widgets/MotorsportWidget';
import { MusicWidget } from './widgets/MusicWidget';
import { NotesDetailModal, NotesWidget } from './widgets/NotesWidget';
import { PortfolioDetailModal, PortfolioWidget } from './widgets/PortfolioWidget';
import { StremioWidget } from './widgets/StremioWidget';
import { TelemetryDetailModal, TelemetryWidget } from './widgets/TelemetryWidget';
import { WeatherDetailModal, WeatherWidget } from './widgets/WeatherWidget';

interface DashboardViewProps {
  isEditing: boolean;
  drawer: 'none' | 'widgets' | 'wallpaper';
  onCloseDrawer: () => void;
}

const MODAL_TITLES: Partial<Record<WidgetId, string>> = {
  weather: 'Météo 5 Jours',
  astro: 'Astronomie, Lune & Ciel',
  deadlines: 'Master SIAD & Calendrier',
  portfolio: 'FinScope · Portefeuille Live',
  telemetry: 'PC Fixe · Ressources',
  countdown: 'Échéances personnelles',
  notes: 'Notes rapides',
  calendar: 'Google Agenda · Prochains événements',
  master: 'Master M1 SIAD · Portails & Stage',
  motorsport: 'Motorsport · Calendrier F1 & WRC',
  focus: 'Minuteur Focus SIAD',
  image: 'Image libre',
  stremio: 'Stremio',
};

export function DashboardView({ isEditing, drawer, onCloseDrawer }: DashboardViewProps) {
  const {
    data,
    updateLayoutItem,
    reorderLayout,
    applyPreset,
    resetLayout,
    setIdleMinutes,
    setWallpaper,
    launchTarget,
  } = useTvOsState();
  const palette = useAlbumColors();

  const [draggedId, setDraggedId] = useState<WidgetId | null>(null);
  const [expanded, setExpanded] = useState<{ id: WidgetId; origin: ZoomOrigin } | null>(null);
  const [launchStatus, setLaunchStatus] = useState<string | null>(null);

  const visibleWidgets = data.layout.filter((w) => w.visible);

  const handleOpenWidget = (id: WidgetId, rect: DOMRect) => {
    const origin: ZoomOrigin = {
      rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
      accent: id === 'stremio' ? 'rgba(139, 92, 246, 0.55)' : `rgba(${palette.primaryRgb}, 0.35)`,
    };

    if (id === 'stremio') {
      setLaunchStatus('Lancement de Stremio...');
      setExpanded({ id, origin });
      void launchTarget('stremio').then((res) => {
        setLaunchStatus(
          res.ok
            ? 'Stremio ouvert sur le PC.'
            : res.error || 'Ouverture web Stremio.',
        );
        window.setTimeout(() => {
          setExpanded(null);
          setLaunchStatus(null);
        }, 1250);
      });
      return;
    }

    setExpanded({ id, origin });
  };

  const renderWidget = (item: WidgetLayoutItem) => {
    const props = {
      colSpan: item.colSpan,
      rowSpan: item.rowSpan,
      isEditing,
      onExpand: (rect: DOMRect) => handleOpenWidget(item.id, rect),
    };

    switch (item.id) {
      case 'clock':
        return <ClockWidget {...props} />;
      case 'weather':
        return <WeatherWidget {...props} />;
      case 'astro':
        return <AstroWidget {...props} />;
      case 'deadlines':
        return <MasterDeadlinesWidget {...props} />;
      case 'portfolio':
        return <PortfolioWidget {...props} />;
      case 'telemetry':
        return <TelemetryWidget {...props} />;
      case 'countdown':
        return <CountdownWidget {...props} />;
      case 'notes':
        return <NotesWidget {...props} />;
      case 'music':
        return <MusicWidget {...props} />;
      case 'stremio':
        return <StremioWidget {...props} />;
      case 'calendar':
        return <GoogleCalendarWidget {...props} />;
      case 'master':
        return <MasterHubWidget {...props} />;
      case 'motorsport':
        return <MotorsportWidget {...props} />;
      case 'focus':
        return <FocusTimerWidget {...props} />;
      case 'image':
        return <ImageWidget {...props} />;
    }
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setWallpaper({ mode: 'custom', imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#07080A] px-4 pt-14 pb-4 md:px-6">
      {/* Custom / Album / Ambient Wallpaper Layer */}
      {data.wallpaper.mode === 'custom' && data.wallpaper.imageUrl && (
        <img
          src={data.wallpaper.imageUrl}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
      )}
      {data.wallpaper.mode === 'album' && (
        <div
          className="pointer-events-none absolute inset-0 transition-colors duration-700"
          style={{
            background: `radial-gradient(ellipse 75% 55% at 50% 0%, rgba(${palette.primaryRgb}, 0.14), transparent 65%), #07080A`,
          }}
        />
      )}
      {data.wallpaper.mode === 'ambient' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(255, 255, 255, 0.045), transparent 65%), #07080A',
          }}
        />
      )}

      {/* 12-Column Responsive Free-Grid Dashboard */}
      <div className="tv-scroll relative z-10 min-h-0 flex-1 overflow-y-auto pr-0.5">
        <div className="grid min-h-full grid-cols-1 gap-3 sm:grid-cols-6 lg:h-full lg:grid-cols-12 lg:grid-rows-[repeat(4,minmax(0,1fr))] lg:auto-rows-[minmax(165px,1fr)] grid-flow-dense">
          {visibleWidgets.map((item) => (
            <div
              key={item.id}
              draggable={isEditing}
              onDragStart={() => setDraggedId(item.id)}
              onDragOver={(e: DragEvent<HTMLDivElement>) => {
                if (isEditing) e.preventDefault();
              }}
              onDrop={() => {
                if (isEditing && draggedId) {
                  reorderLayout(draggedId, item.id);
                  setDraggedId(null);
                }
              }}
              className={`group relative flex min-h-0 flex-col overflow-hidden rounded-[22px] border bg-[#121418]/78 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition duration-200 ${
                isEditing
                  ? 'border-dashed border-white/45 ring-1 ring-white/20'
                  : 'border-white/[0.08] hover:border-white/[0.18] hover:bg-[#171A20]/88'
              }`}
              style={{
                gridColumn: `span ${Math.min(12, Math.max(2, item.colSpan))} / span ${Math.min(12, Math.max(2, item.colSpan))}`,
                gridRow: `span ${Math.min(4, Math.max(1, item.rowSpan))} / span ${Math.min(4, Math.max(1, item.rowSpan))}`,
              }}
            >
              {isEditing && (
                <div className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-1 border-b border-white/10 bg-black/80 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5 text-white/75">
                    <GripVertical className="h-3.5 w-3.5 cursor-grab" />
                    <span className="max-w-[95px] truncate font-medium text-white">
                      {item.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateLayoutItem(item.id, { colSpan: Math.max(2, item.colSpan - 1) })
                      }
                      className="cursor-pointer rounded bg-white/10 px-1.5 py-0.5 hover:bg-white/20"
                      title="Réduire largeur"
                    >
                      -W
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayoutItem(item.id, { colSpan: Math.min(12, item.colSpan + 1) })
                      }
                      className="cursor-pointer rounded bg-white/10 px-1.5 py-0.5 hover:bg-white/20"
                      title="Agrandir largeur"
                    >
                      +W
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayoutItem(item.id, { rowSpan: Math.max(1, item.rowSpan - 1) })
                      }
                      className="cursor-pointer rounded bg-white/10 px-1.5 py-0.5 hover:bg-white/20"
                      title="Réduire hauteur"
                    >
                      -H
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateLayoutItem(item.id, { rowSpan: Math.min(4, item.rowSpan + 1) })
                      }
                      className="cursor-pointer rounded bg-white/10 px-1.5 py-0.5 hover:bg-white/20"
                      title="Agrandir hauteur"
                    >
                      +H
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayoutItem(item.id, { colSpan: 6, rowSpan: 2 })}
                      className="cursor-pointer rounded bg-white/20 px-1.5 py-0.5 text-white hover:bg-white/30"
                      title="Quart d'écran"
                    >
                      1/4
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLayoutItem(item.id, { visible: false })}
                      className="cursor-pointer rounded bg-white/10 p-1 text-white/60 hover:bg-rose-500/25 hover:text-rose-200"
                      title="Masquer ce widget"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}

              <div className="min-h-0 flex-1">{renderWidget(item)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Drawers Backdrop */}
      {drawer !== 'none' && (
        <div
          onClick={onCloseDrawer}
          className="fixed inset-0 z-30 bg-black/55 backdrop-blur-xs"
        />
      )}

      {/* Widget Catalog & Visibility Drawer */}
      {drawer === 'widgets' && (
        <aside className="fixed top-0 right-0 bottom-0 z-40 flex w-full max-w-md flex-col border-l border-white/10 bg-[#0E1014]/95 p-5 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-white/70" />
              <h2 className="text-base font-semibold text-white">Catalogue des Widgets</h2>
            </div>
            <button
              type="button"
              onClick={onCloseDrawer}
              className="cursor-pointer rounded-full p-1.5 text-white/55 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Presets Dashboard 1-Clic */}
          <div className="mt-3 border-b border-white/10 pb-3">
            <p className="mb-2 text-[11px] font-medium tracking-wide text-white/45 uppercase">
              Presets de Dashboard
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DASHBOARD_PRESETS.map((preset) => {
                const active = data.activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    title={preset.description}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-white/50 bg-white text-black'
                        : 'border-white/[0.08] bg-white/[0.03] text-white/80 hover:bg-white/[0.08]'
                    }`}
                  >
                    <p className="text-xs font-semibold">{preset.label}</p>
                    <p className={`mt-0.5 truncate text-[10px] ${active ? 'text-black/65' : 'text-white/45'}`}>
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-3 text-xs text-white/50">
            Active ou masque les widgets du Dashboard. En mode Éditer, glisse-dépose pour réorganiser ou ajuste leur taille.
          </p>

          <div className="tv-scroll mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
            {data.layout.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-white">{w.title}</p>
                  <p className="font-mono text-[11px] text-white/45">
                    {w.colSpan}×{w.rowSpan}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => updateLayoutItem(w.id, { visible: !w.visible })}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                    w.visible
                      ? 'bg-white text-black'
                      : 'bg-white/10 text-white/60 hover:bg-white/20'
                  }`}
                >
                  {w.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>{w.visible ? 'Affiché' : 'Masqué'}</span>
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={resetLayout}
            className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.06] py-2.5 text-xs font-medium text-white hover:bg-white/12"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Réinitialiser la grille par défaut</span>
          </button>
        </aside>
      )}

      {/* Custom Wallpaper Drawer */}
      {drawer === 'wallpaper' && (
        <aside className="fixed top-0 right-0 bottom-0 z-40 flex w-full max-w-md flex-col border-l border-white/10 bg-[#0E1014]/95 p-5 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-white/70" />
              <h2 className="text-base font-semibold text-white">Fond du Dashboard</h2>
            </div>
            <button
              type="button"
              onClick={onCloseDrawer}
              className="cursor-pointer rounded-full p-1.5 text-white/55 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {(
              [
                { id: 'ambient', label: 'Obsidienne sombre (par défaut)' },
                { id: 'album', label: 'Halo subtil synchronisé à la musique' },
                { id: 'custom', label: 'Image personnalisée (Noël, photo auto...)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWallpaper({ mode: opt.id })}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                  data.wallpaper.mode === opt.id
                    ? 'border-white/45 bg-white/10 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-white/70 hover:bg-white/[0.07]'
                }`}
              >
                <span>{opt.label}</span>
                {data.wallpaper.mode === opt.id && <Check className="h-4 w-4 text-white" />}
              </button>
            ))}

            <div className="space-y-3 border-t border-white/10 pt-4">
              <input
                type="url"
                value={data.wallpaper.imageUrl.startsWith('data:') ? '' : data.wallpaper.imageUrl}
                onChange={(e) => setWallpaper({ mode: 'custom', imageUrl: e.target.value })}
                placeholder="Coller une URL d'image de fond..."
                className="w-full rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-xs text-white"
              />
              <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/25 bg-white/[0.04] px-4 py-4 text-xs font-medium text-white hover:border-white/50">
                <span>Importer une image locale depuis le PC</span>
                <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="hidden" />
              </label>
            </div>

            <div className="space-y-2 border-t border-white/10 pt-4">
              <p className="text-[11px] font-medium tracking-wide text-white/45 uppercase">
                Écran de veille automatique
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {[0, 1, 3, 5, 10].map((mins) => {
                  const selected = (data.screensaver?.idleMinutes ?? 3) === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setIdleMinutes(mins)}
                      className={`cursor-pointer rounded-lg border py-1.5 text-xs font-medium transition ${
                        selected
                          ? 'border-white/50 bg-white text-black'
                          : 'border-white/[0.08] bg-white/[0.03] text-white/70 hover:bg-white/[0.08]'
                      }`}
                    >
                      {mins === 0 ? 'Off' : `${mins}m`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Netflix-Style Full-Screen Zoom Detail Overlay */}
      <ZoomOverlay
        origin={expanded?.origin ?? null}
        title={expanded ? MODAL_TITLES[expanded.id] : ''}
        onClose={() => setExpanded(null)}
      >
        {expanded?.id === 'weather' && <WeatherDetailModal />}
        {expanded?.id === 'astro' && <AstroDetailModal />}
        {expanded?.id === 'deadlines' && <MasterDeadlinesDetailModal />}
        {expanded?.id === 'portfolio' && <PortfolioDetailModal />}
        {expanded?.id === 'telemetry' && <TelemetryDetailModal />}
        {expanded?.id === 'countdown' && <CountdownDetailModal />}
        {expanded?.id === 'notes' && <NotesDetailModal />}
        {expanded?.id === 'calendar' && <GoogleCalendarDetailModal />}
        {expanded?.id === 'master' && <MasterHubDetailModal />}
        {expanded?.id === 'motorsport' && <MotorsportDetailModal />}
        {expanded?.id === 'focus' && (
          <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <FocusTimerWidget colSpan={4} rowSpan={2} isEditing={false} />
          </div>
        )}
        {expanded?.id === 'image' && <ImageWidgetModal />}
        {expanded?.id === 'stremio' && (
          <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-violet-500/20 text-violet-300 shadow-[0_0_60px_rgba(139,92,246,0.45)]">
              <Film className="h-12 w-12" />
            </div>
            <h3 className="text-4xl font-extrabold text-white">Stremio</h3>
            <p className="text-sm text-white/70">{launchStatus}</p>
          </div>
        )}
      </ZoomOverlay>
    </div>
  );
}
