import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Lock,
  Pause,
  Play,
  Plus,
  SkipForward,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { ZoomOverlay, type ZoomOrigin } from '../../components/ZoomOverlay';
import { useAlbumColors } from '../../hooks/useAlbumColors';
import { useAudioPlayer } from '../../hooks/useAudioPlayer';
import { useTvOsState } from '../../hooks/useTvOsState';
import type { FinScopeCurvePoint, LauncherAppItem } from '../../types/tvos';
import { formatTime } from '../../utils/formatTime';
import { daysRemaining, getWeatherMeta } from '../dashboard/widgets/widgetUtils';

function getCategoryLabel(app: LauncherAppItem, serverOnline: boolean): string {
  switch (app.target) {
    case 'stremio':
      return serverOnline ? 'Cinéma & Séries · App Desktop PC' : 'Cinéma & Séries · Web 4K';
    case 'ytmusic':
      return 'Streaming Audio · YouTube Music';
    case 'music-mode':
      return 'Expérience Audio · 5 Thèmes Temps Réel';
    case 'finscope':
      return 'Portefeuille & Marchés · finscope-blue.vercel.app';
    case 'youtube':
      return 'Vidéos · Interface Salon TV';
    case 'twitch':
      return 'Direct & Simracing · Twitch';
    default:
      return 'Application Web TV';
  }
}

function MiniSpotlightCurve({ points, positive }: { points: FinScopeCurvePoint[]; positive: boolean }) {
  const gradId = useId();
  if (points.length < 2) return null;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.01, max - min);
  const w = 260;
  const h = 58;
  const coords = values.map((v, i) => ({
    x: (i / (values.length - 1)) * w,
    y: h - 4 - ((v - min) / span) * (h - 8),
  }));
  const pts = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = `M 0,${h} L ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L ')} L ${w},${h} Z`;
  const stroke = positive ? '#34d399' : '#fb7185';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-14 w-full overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.24" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <polyline fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

function PosterBrandMark({ app }: { app: LauncherAppItem }) {
  switch (app.target) {
    case 'stremio':
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#231942] via-[#131120] to-[#090a0e] p-3.5">
          <div className="flex items-center justify-between">
            <svg viewBox="0 0 32 32" className="h-5 w-5 text-violet-300" fill="none">
              <path d="M16 3L29 16L16 29L3 16L16 3Z" stroke="currentColor" strokeWidth="1.75" />
              <path d="M13 11.5L21 16L13 20.5V11.5Z" fill="currentColor" />
            </svg>
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">4K HDR</span>
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">Stremio</p>
            <p className="truncate text-[11px] text-white/50">Films & Séries</p>
          </div>
        </div>
      );

    case 'ytmusic':
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#2c121b] via-[#160d12] to-[#090a0d] p-3.5">
          <div className="flex items-center justify-between">
            <svg viewBox="0 0 32 32" className="h-5 w-5 text-rose-400" fill="none">
              <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="1.75" />
              <circle cx="16" cy="16" r="7.5" stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
              <path d="M13.5 12L20.5 16L13.5 20V12Z" fill="currentColor" />
            </svg>
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">Audio</span>
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">YouTube Music</p>
            <p className="truncate text-[11px] text-white/50">Mix & Playlists</p>
          </div>
        </div>
      );

    case 'music-mode':
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#10241f] via-[#0d1514] to-[#080a0c] p-3.5">
          <div className="flex items-center justify-between">
            <svg viewBox="0 0 32 32" className="h-5 w-5 text-emerald-300" fill="none">
              <rect x="4" y="13" width="2.5" height="10" rx="1.25" fill="currentColor" />
              <rect x="9.5" y="8" width="2.5" height="15" rx="1.25" fill="currentColor" />
              <rect x="15" y="5" width="2.5" height="18" rx="1.25" fill="currentColor" />
              <rect x="20.5" y="10" width="2.5" height="13" rx="1.25" fill="currentColor" />
              <rect x="26" y="14" width="2.5" height="9" rx="1.25" fill="currentColor" />
            </svg>
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">5 Thèmes</span>
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">Audio OS</p>
            <p className="truncate text-[11px] text-white/50">VFD · Vinyle · JDM</p>
          </div>
        </div>
      );

    case 'finscope':
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#0f241f] via-[#0d1515] to-[#080a0c] p-3.5">
          <div className="flex items-center justify-between">
            <svg viewBox="0 0 32 32" className="h-5 w-5 text-emerald-400" fill="none">
              <path
                d="M4 22L11.5 14.5L16.5 18.5L27.5 7.5"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M21 7.5H27.5V14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">PEA · CTO</span>
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">FinScope</p>
            <p className="truncate text-[11px] text-white/50">Marchés & Bourse</p>
          </div>
        </div>
      );

    case 'youtube':
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#291215] via-[#150e0f] to-[#090a0c] p-3.5">
          <div className="flex items-center justify-between">
            <svg viewBox="0 0 32 32" className="h-5 w-5 text-red-400" fill="none">
              <rect x="3" y="7" width="26" height="18" rx="5" stroke="currentColor" strokeWidth="1.75" />
              <path d="M13.5 12.2L20.5 16L13.5 19.8V12.2Z" fill="currentColor" />
            </svg>
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">TV</span>
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">YouTube</p>
            <p className="truncate text-[11px] text-white/50">Mode Grand Écran</p>
          </div>
        </div>
      );

    case 'twitch':
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#211533] via-[#120f1c] to-[#090a0c] p-3.5">
          <div className="flex items-center justify-between">
            <svg viewBox="0 0 32 32" className="h-5 w-5 text-purple-300" fill="none">
              <path
                d="M6 5H27V19.5L22 24.5H17L13.5 28V24.5H6V5Z"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinejoin="round"
              />
              <path d="M15 11V16.5M21 11V16.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span className="text-[10px] font-medium tracking-widest text-white/40 uppercase">Live</span>
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">Twitch</p>
            <p className="truncate text-[11px] text-white/50">Streams & Motorsport</p>
          </div>
        </div>
      );

    default:
      return (
        <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#191d26] via-[#111318] to-[#08090c] p-3.5">
          <div className="flex items-center justify-between">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: app.accent || '#e5e7eb' }}
            />
            <ArrowUpRight className="h-4 w-4 text-white/40" />
          </div>
          <div>
            <p className="truncate text-base font-semibold tracking-tight text-white">{app.name}</p>
            <p className="truncate text-[11px] text-white/50">{app.subtitle}</p>
          </div>
        </div>
      );
  }
}

export function TvLauncherView() {
  const {
    data,
    setMode,
    serverOnline,
    weather,
    finscope,
    calendarEvents,
    searchOpen,
    addLauncherApp,
    removeLauncherApp,
    launchTarget,
  } = useTvOsState();
  const { currentTrack, isPlaying, isLiveCapture, currentTime, duration, togglePlay, nextTrack } =
    useAudioPlayer();
  const palette = useAlbumColors();

  const [focusedIndex, setFocusedIndex] = useState(0);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  );
  const [zoomLaunch, setZoomLaunch] = useState<{
    app: LauncherAppItem;
    origin: ZoomOrigin;
    status: string;
  } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [url, setUrl] = useState('https://');
  const [accent, setAccent] = useState('#e5e7eb');

  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const apps = data.launcherApps;
  const safeFocusedIndex = apps.length > 0 ? Math.min(focusedIndex, apps.length - 1) : 0;
  const focusedApp = apps[safeFocusedIndex] ?? apps[0];

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const handleLaunch = useCallback(
    (app: LauncherAppItem, rect: DOMRect) => {
      if (app.target === 'music-mode') {
        void launchTarget('music-mode');
        return;
      }

      setZoomLaunch({
        app,
        origin: {
          rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
          accent: app.accent,
        },
        status: `Ouverture de ${app.name}...`,
      });

      void launchTarget(app.target, app.url).then((res) => {
        setZoomLaunch((prev) =>
          prev
            ? {
                ...prev,
                status: res.ok
                  ? `${app.name} lancé.`
                  : res.error || 'Ouverture dans le navigateur.',
              }
            : null,
        );
        window.setTimeout(() => setZoomLaunch(null), 1150);
      });
    },
    [launchTarget],
  );

  // Remote / Keyboard spatial navigation (ArrowLeft / ArrowRight / Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (searchOpen || showAdd || apps.length === 0) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev + 1) % apps.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusedIndex((prev) => (prev - 1 + apps.length) % apps.length);
      } else if (e.key === 'Enter' && focusedApp) {
        e.preventDefault();
        const el = cardRefs.current[safeFocusedIndex];
        const rect =
          el?.getBoundingClientRect() ??
          new DOMRect(window.innerWidth / 2 - 120, window.innerHeight * 0.55, 240, 135);
        handleLaunch(focusedApp, rect);
      }
    };
    const onRemoteNav = (e: Event) => {
      if (searchOpen || showAdd || apps.length === 0) return;
      const dir = (e as CustomEvent<string>).detail;
      if (dir === 'right') {
        setFocusedIndex((prev) => (prev + 1) % apps.length);
      } else if (dir === 'left') {
        setFocusedIndex((prev) => (prev - 1 + apps.length) % apps.length);
      } else if (dir === 'enter' && focusedApp) {
        const el = cardRefs.current[safeFocusedIndex];
        const rect =
          el?.getBoundingClientRect() ??
          new DOMRect(window.innerWidth / 2 - 120, window.innerHeight * 0.55, 240, 135);
        handleLaunch(focusedApp, rect);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('tvos:remote-nav', onRemoteNav);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('tvos:remote-nav', onRemoteNav);
    };
  }, [apps.length, focusedApp, safeFocusedIndex, handleLaunch, searchOpen, showAdd]);

  const handleAddApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    addLauncherApp({
      name: name.trim(),
      subtitle: subtitle.trim() || 'Raccourci Web TV',
      target: 'url',
      url: url.trim(),
      accent,
    });
    setName('');
    setSubtitle('');
    setUrl('https://');
    setShowAdd(false);
  };

  const nextDeadline = useMemo(() => {
    return [
      ...data.deadlines.map((d) => ({ title: d.title, course: d.course, dateIso: d.dueDateIso })),
      ...calendarEvents.map((e) => ({ title: e.summary, course: e.location || 'Agenda', dateIso: e.dateIso })),
    ]
      .filter((x) => daysRemaining(x.dateIso) >= 0)
      .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime())[0];
  }, [data.deadlines, calendarEvents]);

  const trackProgress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const activeAudio = isPlaying || isLiveCapture;
  const weatherMeta = weather ? getWeatherMeta(weather.current.weatherCode) : null;
  const clarityPct =
    weather?.astroSky.avgEveningCloudPct !== undefined
      ? Math.max(0, 100 - weather.astroSky.avgEveningCloudPct)
      : null;

  return (
    <div className="relative flex h-full w-full flex-col justify-between gap-4 overflow-hidden bg-[#07080A] px-6 pt-14 pb-5 text-white select-none md:px-10">
      {/* Subtle Background Ambient Gradient */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(255, 255, 255, 0.045), transparent 65%), #07080A',
        }}
      />

      {/* Section 1: Framed Cinematic Hero Stage (Left Editorial + Right Live Preview Card) */}
      <section className="relative z-10 grid min-h-0 flex-1 grid-cols-1 overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#101218]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] lg:grid-cols-12">
        {/* Dynamic Focused App Backdrop Inside Stage */}
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-500">
          {focusedApp?.target === 'music-mode' && currentTrack?.coverUrl ? (
            <>
              <img
                src={currentTrack.coverUrl}
                alt=""
                aria-hidden="true"
                className="h-full w-full scale-110 object-cover opacity-25 blur-2xl"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 76% 45%, rgba(${palette.primaryRgb}, 0.2), transparent 60%)`,
                }}
              />
            </>
          ) : (
            <div
              className="absolute inset-0 transition-all duration-700"
              style={{
                background:
                  focusedApp?.target === 'stremio'
                    ? 'radial-gradient(ellipse 65% 80% at 78% 45%, rgba(124, 58, 237, 0.2), transparent 65%)'
                    : focusedApp?.target === 'finscope'
                      ? 'radial-gradient(ellipse 65% 80% at 78% 45%, rgba(16, 185, 129, 0.16), transparent 65%)'
                      : focusedApp?.target === 'ytmusic' || focusedApp?.target === 'youtube'
                        ? 'radial-gradient(ellipse 65% 80% at 78% 45%, rgba(225, 29, 72, 0.16), transparent 65%)'
                        : 'radial-gradient(ellipse 65% 80% at 78% 45%, rgba(145, 70, 255, 0.16), transparent 65%)',
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D12]/95 via-[#0B0D12]/65 to-transparent" />
        </div>

        {/* Left: Editorial Headline & Primary Action */}
        <div className="relative z-10 flex flex-col justify-center gap-3.5 p-7 md:p-10 lg:col-span-7">
          {focusedApp && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-medium tracking-wide text-white/50">
                  {getCategoryLabel(focusedApp, serverOnline)}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-white/70">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${serverOnline ? 'bg-emerald-400' : 'bg-white/35'}`}
                  />
                  <span>{weather ? `${weather.location} ${weather.current.tempC}°` : 'TV OS'}</span>
                  <span className="text-white/25">·</span>
                  <span className="tabular-nums text-white/90">{clockText}</span>
                </span>
              </div>

              <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                {focusedApp.name}
              </h1>

              <p className="max-w-lg text-sm leading-relaxed text-white/65 sm:text-base">
                {focusedApp.subtitle}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={(e) => handleLaunch(focusedApp, e.currentTarget.getBoundingClientRect())}
                  className="flex cursor-pointer items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-[0_10px_28px_rgba(255,255,255,0.14)] transition hover:scale-[1.03] active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Ouvrir {focusedApp.name}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('dashboard')}
                  className="cursor-pointer rounded-full border border-white/12 bg-white/[0.05] px-4 py-2.5 text-xs font-medium text-white/80 transition hover:bg-white/12 hover:text-white"
                >
                  Voir le Dashboard
                </button>

                <span className="hidden text-xs text-white/35 xl:inline">
                  ← → naviguer · Entrée lancer
                </span>
              </div>
            </>
          )}
        </div>

        {/* Right: Dynamic Live App Preview Card (Fills Right Half Purposefully) */}
        <div className="relative z-10 hidden items-center justify-center p-6 lg:col-span-5 lg:flex">
          {focusedApp?.target === 'finscope' && (
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0B0D12]/80 p-5 backdrop-blur-xl">
              {finscope.status === 'connected' && finscope.data ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white/50">FinScope Live</span>
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Synchronisé
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-3xl font-light tracking-tight text-white tabular-nums">
                      {Math.round(finscope.data.totalValueEur).toLocaleString('fr-FR')} €
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium tabular-nums ${
                        finscope.data.dayPnlPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {finscope.data.dayPnlPct >= 0 ? (
                        <TrendingUp className="h-3.5 w-3.5" />
                      ) : (
                        <TrendingDown className="h-3.5 w-3.5" />
                      )}
                      {finscope.data.dayPnlPct >= 0 ? '+' : ''}
                      {finscope.data.dayPnlPct.toFixed(2)}% auj.
                    </span>
                  </div>
                  <MiniSpotlightCurve
                    points={finscope.data.curve}
                    positive={finscope.data.perf1mPct >= 0}
                  />
                  <div className="space-y-1 border-t border-white/[0.06] pt-2">
                    {finscope.data.topPositions.slice(0, 3).map((p) => (
                      <div key={`${p.ticker}-${p.envelope}`} className="flex items-center justify-between text-xs tabular-nums">
                        <span className="font-mono font-medium text-white/85">{p.ticker}</span>
                        <span className={p.dayChangePct >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                          {p.dayChangePct >= 0 ? '+' : ''}
                          {p.dayChangePct.toFixed(2)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 py-4">
                  <div>
                    <p className="text-sm font-medium text-white">FinScope · Connexion</p>
                    <p className="mt-1 text-xs text-white/50">
                      Entre ton code PIN dans le Dashboard pour afficher ton portefeuille réel ici.
                    </p>
                  </div>
                  <Lock className="h-6 w-6 shrink-0 text-white/35" />
                </div>
              )}
            </div>
          )}

          {(focusedApp?.target === 'music-mode' || focusedApp?.target === 'ytmusic') && (
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0B0D12]/80 p-5 backdrop-blur-xl">
              <div className="flex items-center gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black">
                  {currentTrack?.coverUrl && (
                    <img
                      src={currentTrack.coverUrl}
                      alt={currentTrack.title}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-medium tracking-wider text-white/45 uppercase">
                    {focusedApp.target === 'ytmusic' ? 'Capture & Streaming' : 'Lecture audio'}
                  </span>
                  <p className="mt-0.5 truncate text-base font-semibold text-white">
                    {currentTrack?.title ?? (isLiveCapture ? 'YouTube Music Live' : 'Aucune piste')}
                  </p>
                  <p className="truncate text-xs text-white/55">{currentTrack?.artist}</p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full rounded-full transition-[width] duration-150"
                    style={{ width: `${trackProgress}%`, backgroundColor: palette.primary }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-white/45 tabular-nums">
                  <span>
                    {duration > 0
                      ? `${formatTime(currentTime)} / ${formatTime(duration)}`
                      : isLiveCapture
                        ? 'LIVE'
                        : `${formatTime(currentTime)} / ${formatTime(duration)}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void togglePlay()}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-black hover:scale-105"
                    >
                      {activeAudio ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void nextTrack()}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/80 hover:bg-white/15"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
                {['VFD Rétro', 'JDM OEL', 'CRT Quad', 'Vinyle', 'Minimal'].map((th) => (
                  <span
                    key={th}
                    className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] text-white/65"
                  >
                    {th}
                  </span>
                ))}
              </div>
            </div>
          )}

          {focusedApp?.target !== 'finscope' &&
            focusedApp?.target !== 'music-mode' &&
            focusedApp?.target !== 'ytmusic' &&
            focusedApp && (
              <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-[#0B0D12]/80 backdrop-blur-xl">
                <div className="aspect-video w-full">
                  <PosterBrandMark app={focusedApp} />
                </div>
                <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5 text-xs text-white/60">
                  <span>
                    {focusedApp.target === 'stremio'
                      ? serverOnline
                        ? 'Exécutable local Stremio prêt'
                        : 'Fallback web.stremio.com'
                      : 'Lancement direct grand écran'}
                  </span>
                  <span className="font-medium text-white/85">Prêt</span>
                </div>
              </div>
            )}
        </div>
      </section>

      {/* Section 2: Unclipped Full-Width Applications Grid */}
      <section className="relative z-10 shrink-0 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-medium tracking-wide text-white/45">Applications</span>
            <span className="text-[11px] text-white/30 tabular-nums">
              {safeFocusedIndex + 1} / {apps.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-white/75 transition hover:border-white/25 hover:bg-white/10 hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Ajouter une app</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {apps.map((app, index) => {
            const isFocused = index === safeFocusedIndex;
            const isCustom = !app.id.startsWith('app-') || app.target === 'url';
            return (
              <button
                key={app.id}
                ref={(el) => {
                  cardRefs.current[index] = el;
                }}
                type="button"
                onMouseEnter={() => setFocusedIndex(index)}
                onFocus={() => setFocusedIndex(index)}
                onClick={(e) => {
                  setFocusedIndex(index);
                  handleLaunch(app, e.currentTarget.getBoundingClientRect());
                }}
                className={`group relative h-[116px] cursor-pointer overflow-hidden rounded-2xl text-left transition-all duration-200 outline-none ${
                  isFocused
                    ? 'z-10 scale-[1.03] opacity-100 ring-2 ring-white/95 shadow-[0_18px_42px_rgba(0,0,0,0.75)]'
                    : 'border border-white/[0.08] opacity-75 hover:opacity-100'
                }`}
              >
                <PosterBrandMark app={app} />

                {isCustom && (
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeLauncherApp(app.id);
                    }}
                    className="absolute top-2 right-2 rounded-full bg-black/65 p-1 text-white/60 opacity-0 transition group-hover:opacity-100 hover:bg-black hover:text-white"
                    title="Supprimer ce raccourci"
                  >
                    <X className="h-3 w-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Bottom Live Shelf ("En ce moment") */}
      <section className="relative z-10 grid shrink-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Music Now Playing */}
        <div
          onClick={() => setMode('music')}
          className="flex cursor-pointer items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#121418]/75 p-3 transition hover:border-white/20 hover:bg-[#171A20]"
        >
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black">
            {currentTrack?.coverUrl && (
              <img src={currentTrack.coverUrl} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-medium tracking-wide text-white/40 uppercase">
              En ce moment
            </p>
            <p className="truncate text-xs font-medium text-white">
              {currentTrack?.title ?? (isLiveCapture ? 'YT Music Live' : 'Aucune piste')}
            </p>
            <p className="truncate text-[11px] text-white/50">{currentTrack?.artist}</p>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void togglePlay();
            }}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-black hover:scale-105"
          >
            {activeAudio ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
            )}
          </button>
        </div>

        {/* 2. FinScope Live */}
        <div
          onClick={() => setMode('dashboard')}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121418]/75 px-4 py-3 transition hover:border-white/20 hover:bg-[#171A20]"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-medium tracking-wide text-white/40 uppercase">
              FinScope Live
            </p>
            {finscope.status === 'connected' && finscope.data ? (
              <>
                <p className="text-sm font-medium text-white tabular-nums">
                  {Math.round(finscope.data.totalValueEur).toLocaleString('fr-FR')} €
                </p>
                <p
                  className={`text-[11px] font-medium tabular-nums ${
                    finscope.data.dayPnlPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {finscope.data.dayPnlPct >= 0 ? '+' : ''}
                  {finscope.data.dayPnlPct.toFixed(2)}% auj.
                </p>
              </>
            ) : (
              <p className="mt-0.5 text-xs text-white/60">Connecter via PIN</p>
            )}
          </div>
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400/80" />
        </div>

        {/* 3. Weather & Night Sky */}
        <div
          onClick={() => setMode('dashboard')}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121418]/75 px-4 py-3 transition hover:border-white/20 hover:bg-[#171A20]"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-medium tracking-wide text-white/40 uppercase">
              Météo & Ciel{weather?.location ? ` · ${weather.location}` : ''}
            </p>
            {weather ? (
              <>
                <p className="text-sm font-medium text-white tabular-nums">
                  {weather.current.tempC}° · {weatherMeta?.label}
                </p>
                <p className="text-[11px] text-white/50">
                  Ciel ce soir {clarityPct ?? '--'}% clair
                </p>
              </>
            ) : (
              <p className="mt-0.5 text-xs text-white/50">Chargement météo...</p>
            )}
          </div>
          {weatherMeta && <weatherMeta.Icon className="h-6 w-6 shrink-0 opacity-85" style={{ color: weatherMeta.color }} />}
        </div>

        {/* 4. Next Master Deadline */}
        <div
          onClick={() => setMode('dashboard')}
          className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#121418]/75 px-4 py-3 transition hover:border-white/20 hover:bg-[#171A20]"
        >
          <div className="min-w-0">
            <p className="text-[10px] font-medium tracking-wide text-white/40 uppercase">
              Prochaine échéance
            </p>
            {nextDeadline ? (
              <>
                <p className="truncate text-xs font-medium text-white">{nextDeadline.title}</p>
                <p className="truncate text-[11px] text-white/50">{nextDeadline.course}</p>
              </>
            ) : (
              <p className="mt-0.5 text-xs text-white/50">Aucune échéance</p>
            )}
          </div>
          {nextDeadline && (
            <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
              J-{daysRemaining(nextDeadline.dateIso)}
            </span>
          )}
        </div>
      </section>

      {/* Add Custom App Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <form
            onSubmit={handleAddApp}
            className="w-full max-w-md space-y-4 rounded-2xl border border-white/12 bg-[#101216] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Nouveau raccourci TV</h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="cursor-pointer rounded-full p-1 text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nom (ex: Plex, Formula 1 TV...)"
              className="w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-white/35"
            />
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Description courte"
              className="w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-white/35"
            />
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-white/12 bg-black/45 px-3.5 py-2.5 text-sm text-white outline-none focus:border-white/35"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-white/55">Accent visuel</span>
              <input
                type="color"
                value={accent}
                onChange={(e) => setAccent(e.target.value)}
                className="h-8 w-14 cursor-pointer rounded bg-transparent"
              />
            </div>
            <button
              type="submit"
              className="w-full cursor-pointer rounded-full bg-white py-2.5 text-sm font-semibold text-black hover:brightness-95"
            >
              Ajouter au Lanceur
            </button>
          </form>
        </div>
      )}

      {/* Netflix-Style App Launch Zoom Overlay */}
      <ZoomOverlay
        origin={zoomLaunch?.origin ?? null}
        title={zoomLaunch?.app.name ?? ''}
        onClose={() => setZoomLaunch(null)}
      >
        {zoomLaunch && (
          <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
            <div className="aspect-video w-72 overflow-hidden rounded-2xl border border-white/15 shadow-2xl">
              <PosterBrandMark app={zoomLaunch.app} />
            </div>
            <p className="text-sm text-white/65">{zoomLaunch.status}</p>
          </div>
        )}
      </ZoomOverlay>
    </div>
  );
}
