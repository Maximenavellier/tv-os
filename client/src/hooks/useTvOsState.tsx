import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  CalendarEventItem,
  CountdownItem,
  DashboardPresetId,
  DeadlineItem,
  DisplayInfo,
  FinScopeLiveState,
  LauncherAppItem,
  MasterLinksConfig,
  MasterStageStats,
  MotorsportEvent,
  NoteItem,
  ScreensaverConfig,
  TelemetryData,
  TvOsMode,
  WallpaperConfig,
  WeatherData,
  WeatherLocationConfig,
  WidgetId,
  WidgetLayoutItem,
} from '../types/tvos';

const ALL_WIDGET_META: Record<WidgetId, string> = {
  clock: 'Horloge & Date',
  stremio: 'Stremio',
  weather: 'Météo 5 Jours',
  astro: 'Astronomie',
  music: 'Lecteur Musique',
  deadlines: 'Master SIAD · Échéances',
  portfolio: 'FinScope',
  telemetry: 'PC Fixe',
  countdown: 'Échéances perso',
  notes: 'Notes',
  calendar: 'Google Agenda',
  master: 'Master Hub & Stage',
  motorsport: 'Motorsport F1 & WRC',
  focus: 'Minuteur Focus',
  image: 'Image libre',
};

function buildPresetLayout(
  specs: { id: WidgetId; colSpan: number; rowSpan: number; visible: boolean }[],
): WidgetLayoutItem[] {
  const present = new Set(specs.map((s) => s.id));
  const full = [...specs];
  (Object.keys(ALL_WIDGET_META) as WidgetId[]).forEach((id) => {
    if (!present.has(id)) {
      full.push({ id, colSpan: 3, rowSpan: 2, visible: false });
    }
  });
  return full.map((item) => ({ ...item, title: ALL_WIDGET_META[item.id] }));
}

export const DEFAULT_LAYOUT: WidgetLayoutItem[] = buildPresetLayout([
  { id: 'clock', colSpan: 4, rowSpan: 1, visible: true },
  { id: 'stremio', colSpan: 2, rowSpan: 1, visible: true },
  { id: 'weather', colSpan: 3, rowSpan: 2, visible: true },
  { id: 'astro', colSpan: 3, rowSpan: 2, visible: true },
  { id: 'music', colSpan: 6, rowSpan: 1, visible: true },
  { id: 'deadlines', colSpan: 4, rowSpan: 2, visible: true },
  { id: 'portfolio', colSpan: 4, rowSpan: 2, visible: true },
  { id: 'telemetry', colSpan: 4, rowSpan: 1, visible: true },
  { id: 'countdown', colSpan: 2, rowSpan: 1, visible: true },
  { id: 'notes', colSpan: 2, rowSpan: 1, visible: true },
  { id: 'calendar', colSpan: 4, rowSpan: 2, visible: false },
  { id: 'master', colSpan: 4, rowSpan: 2, visible: false },
  { id: 'motorsport', colSpan: 4, rowSpan: 1, visible: false },
  { id: 'focus', colSpan: 2, rowSpan: 1, visible: false },
  { id: 'image', colSpan: 3, rowSpan: 2, visible: false },
]);

export const DASHBOARD_PRESETS: {
  id: DashboardPresetId;
  label: string;
  description: string;
  layout: WidgetLayoutItem[];
}[] = [
  {
    id: 'daily',
    label: 'Quotidien',
    description: 'Vue complète FinScope, SIAD, Météo, Astro & PC',
    layout: DEFAULT_LAYOUT,
  },
  {
    id: 'master',
    label: 'Master SIAD',
    description: 'Hub Moodle/Zimbra, Stage M1, Agenda, Focus & Notes',
    layout: buildPresetLayout([
      { id: 'clock', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'focus', colSpan: 2, rowSpan: 1, visible: true },
      { id: 'notes', colSpan: 3, rowSpan: 1, visible: true },
      { id: 'weather', colSpan: 3, rowSpan: 1, visible: true },
      { id: 'music', colSpan: 6, rowSpan: 1, visible: true },
      { id: 'telemetry', colSpan: 6, rowSpan: 1, visible: true },
      { id: 'master', colSpan: 4, rowSpan: 2, visible: true },
      { id: 'deadlines', colSpan: 4, rowSpan: 2, visible: true },
      { id: 'calendar', colSpan: 4, rowSpan: 2, visible: true },
    ]),
  },
  {
    id: 'finance-auto',
    label: 'Bourse & Auto',
    description: 'FinScope, Calendrier F1/WRC, Agenda & Astronomie',
    layout: buildPresetLayout([
      { id: 'clock', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'motorsport', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'weather', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'music', colSpan: 6, rowSpan: 1, visible: true },
      { id: 'telemetry', colSpan: 6, rowSpan: 1, visible: true },
      { id: 'portfolio', colSpan: 4, rowSpan: 2, visible: true },
      { id: 'calendar', colSpan: 4, rowSpan: 2, visible: true },
      { id: 'astro', colSpan: 4, rowSpan: 2, visible: true },
    ]),
  },
  {
    id: 'cinema',
    label: 'Soirée Ciné',
    description: 'Stremio, Musique, Ciel & Échéances du soir',
    layout: buildPresetLayout([
      { id: 'clock', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'stremio', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'weather', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'music', colSpan: 6, rowSpan: 1, visible: true },
      { id: 'telemetry', colSpan: 6, rowSpan: 1, visible: true },
      { id: 'astro', colSpan: 4, rowSpan: 2, visible: true },
      { id: 'calendar', colSpan: 4, rowSpan: 2, visible: true },
      { id: 'motorsport', colSpan: 4, rowSpan: 1, visible: true },
      { id: 'countdown', colSpan: 4, rowSpan: 1, visible: true },
    ]),
  },
];

const DEFAULT_DEADLINES: DeadlineItem[] = [
  {
    id: 'dl-1',
    course: 'SIAD · Data Mining',
    title: 'Rendu projet scoring & notebook Python',
    dueDateIso: '2026-12-21T23:59:00+01:00',
    source: 'master',
  },
  {
    id: 'dl-2',
    course: 'Zimbra · Économétrie',
    title: 'Partiel séries temporelles (Salle B204)',
    dueDateIso: '2027-01-08T09:00:00+01:00',
    source: 'zimbra',
  },
  {
    id: 'dl-3',
    course: 'SIAD · SQL / BI',
    title: 'Soutenance entrepôt décisionnel',
    dueDateIso: '2027-01-14T14:00:00+01:00',
    source: 'master',
  },
  {
    id: 'dl-4',
    course: 'Stage M1',
    title: 'Relance candidatures stage Data Analyst',
    dueDateIso: '2026-12-28T18:00:00+01:00',
    source: 'master',
  },
];

const DEFAULT_COUNTDOWNS: CountdownItem[] = [
  { id: 'cd-1', label: 'Noël', dateIso: '2026-12-25T00:00:00+01:00' },
  { id: 'cd-2', label: 'Partiels S1', dateIso: '2027-01-08T09:00:00+01:00' },
  { id: 'cd-3', label: 'Rallye Monte-Carlo', dateIso: '2027-01-21T08:00:00+01:00' },
];

const DEFAULT_NOTES: NoteItem[] = [
  { id: 'n-1', text: 'Vérifier nouveaux cours Moodle Data Mining', done: false },
  { id: 'n-2', text: 'Envoyer 3 candidatures stage SIAD', done: false },
  { id: 'n-3', text: 'Trier photos auto LightCraft', done: true },
];

const DEFAULT_LAUNCHER_APPS: LauncherAppItem[] = [
  {
    id: 'app-stremio',
    name: 'Stremio',
    subtitle: 'Films, séries & streaming 4K',
    target: 'stremio',
    accent: '#7c3aed',
  },
  {
    id: 'app-ytmusic',
    name: 'YouTube Music',
    subtitle: 'Playlists, mixes & nouveautés',
    target: 'ytmusic',
    accent: '#e11d48',
  },
  {
    id: 'app-music',
    name: 'Audio OS',
    subtitle: '5 thèmes audio-réactifs temps réel',
    target: 'music-mode',
    accent: '#10b981',
  },
  {
    id: 'app-finscope',
    name: 'FinScope',
    subtitle: 'Portefeuille PEA / CTO & radar live',
    target: 'finscope',
    url: 'https://finscope-blue.vercel.app/',
    accent: '#10b981',
  },
  {
    id: 'app-youtube',
    name: 'YouTube',
    subtitle: 'Interface salon grand écran',
    target: 'youtube',
    accent: '#dc2626',
  },
  {
    id: 'app-twitch',
    name: 'Twitch',
    subtitle: 'Streams & simracing en direct',
    target: 'twitch',
    accent: '#9146ff',
  },
];

const DEFAULT_WALLPAPER: WallpaperConfig = {
  mode: 'ambient',
  imageUrl: '',
};

const DEFAULT_MASTER_STAGE: MasterStageStats = {
  sent: 8,
  followups: 3,
  interviews: 1,
};

const DEFAULT_MASTER_LINKS: MasterLinksConfig = {
  moodleUrl: 'https://moodle.univ-lille.fr',
  zimbraUrl: 'https://zimbra.univ-lille.fr',
  adeUrl: 'https://planning.univ-lille.fr',
  driveUrl: 'https://drive.google.com',
};

const DEFAULT_SCREENSAVER: ScreensaverConfig = {
  idleMinutes: 3,
};

const FINSCOPE_WEB_URL = 'https://finscope-blue.vercel.app/';
const CURRENT_SCHEMA_VERSION = 4;

interface PersistedTvOsData {
  schemaVersion: number;
  layout: WidgetLayoutItem[];
  activePreset: DashboardPresetId | 'custom';
  deadlines: DeadlineItem[];
  icsUrl: string;
  moodleIcsUrl: string;
  calendarExamsOnly: boolean;
  countdowns: CountdownItem[];
  notes: NoteItem[];
  masterStage: MasterStageStats;
  masterLinks: MasterLinksConfig;
  screensaver: ScreensaverConfig;
  launcherApps: LauncherAppItem[];
  wallpaper: WallpaperConfig;
  weatherLocation: WeatherLocationConfig;
  customImageWidgetUrl: string;
}

const DEFAULT_WEATHER_LOCATION: WeatherLocationConfig = { mode: 'auto' };

const STORAGE_KEY = 'tvos_v4_state';

function sanitizePersistedData(rawObj: unknown, current?: PersistedTvOsData): PersistedTvOsData {
  const base: PersistedTvOsData = current ?? {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    layout: DEFAULT_LAYOUT,
    activePreset: 'daily',
    deadlines: DEFAULT_DEADLINES,
    icsUrl: '',
    moodleIcsUrl: '',
    calendarExamsOnly: true,
    countdowns: DEFAULT_COUNTDOWNS,
    notes: DEFAULT_NOTES,
    masterStage: DEFAULT_MASTER_STAGE,
    masterLinks: DEFAULT_MASTER_LINKS,
    screensaver: DEFAULT_SCREENSAVER,
    launcherApps: DEFAULT_LAUNCHER_APPS,
    wallpaper: DEFAULT_WALLPAPER,
    weatherLocation: DEFAULT_WEATHER_LOCATION,
    customImageWidgetUrl: '',
  };

  if (!rawObj || typeof rawObj !== 'object') return base;
  const parsed = rawObj as Partial<PersistedTvOsData>;

  const validIds = new Set<string>(Object.keys(ALL_WIDGET_META));
  let cleanedLayout = DEFAULT_LAYOUT;
  if (Array.isArray(parsed.layout) && parsed.layout.length >= 6) {
    const filtered = parsed.layout
      .filter((w) => validIds.has(w.id))
      .map((w) => ({ ...w, title: ALL_WIDGET_META[w.id] }));
    const existingIds = new Set(filtered.map((w) => w.id));
    for (const def of DEFAULT_LAYOUT) {
      if (!existingIds.has(def.id)) {
        filtered.push(def);
      }
    }
    cleanedLayout = filtered;
  }

  const cleanedApps =
    Array.isArray(parsed.launcherApps) && parsed.launcherApps.length > 0
      ? parsed.launcherApps
          .filter((a) => a.target !== 'lumina' && a.id !== 'app-lumina')
          .map((a) =>
            a.target === 'finscope' ? { ...a, url: FINSCOPE_WEB_URL } : a,
          )
      : DEFAULT_LAUNCHER_APPS;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    layout: cleanedLayout,
    activePreset: parsed.activePreset || base.activePreset,
    deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : base.deadlines,
    icsUrl: typeof parsed.icsUrl === 'string' ? parsed.icsUrl : base.icsUrl,
    moodleIcsUrl:
      typeof parsed.moodleIcsUrl === 'string' ? parsed.moodleIcsUrl : base.moodleIcsUrl,
    calendarExamsOnly:
      typeof parsed.calendarExamsOnly === 'boolean'
        ? parsed.calendarExamsOnly
        : base.calendarExamsOnly,
    countdowns: Array.isArray(parsed.countdowns) ? parsed.countdowns : base.countdowns,
    notes: Array.isArray(parsed.notes) ? parsed.notes : base.notes,
    masterStage: parsed.masterStage ? { ...base.masterStage, ...parsed.masterStage } : base.masterStage,
    masterLinks: parsed.masterLinks ? { ...base.masterLinks, ...parsed.masterLinks } : base.masterLinks,
    screensaver: parsed.screensaver ? { ...base.screensaver, ...parsed.screensaver } : base.screensaver,
    launcherApps: cleanedApps,
    wallpaper: parsed.wallpaper ? { ...base.wallpaper, ...parsed.wallpaper } : base.wallpaper,
    weatherLocation: parsed.weatherLocation
      ? { ...base.weatherLocation, ...parsed.weatherLocation }
      : base.weatherLocation,
    customImageWidgetUrl:
      typeof parsed.customImageWidgetUrl === 'string' ? parsed.customImageWidgetUrl : '',
  };
}

function loadLocalData(): PersistedTvOsData {
  const fallback = sanitizePersistedData(null);
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('tvos_v3_state');
    if (!raw) return fallback;
    return sanitizePersistedData(JSON.parse(raw), fallback);
  } catch {
    return fallback;
  }
}

interface TvOsContextValue {
  mode: TvOsMode;
  setMode: (m: TvOsMode) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  screensaverOpen: boolean;
  setScreensaverOpen: (open: boolean) => void;
  remoteModalOpen: boolean;
  setRemoteModalOpen: (open: boolean) => void;
  serverOnline: boolean;
  weather: WeatherData | null;
  telemetry: TelemetryData | null;
  calendarEvents: CalendarEventItem[];
  moodleEvents: CalendarEventItem[];
  motorsport: MotorsportEvent[];
  displays: DisplayInfo[];
  selectedDisplayIndex: number;
  selectDisplay: (index: number) => Promise<void>;
  finscope: FinScopeLiveState;
  refreshFinscope: (force?: boolean) => Promise<void>;
  submitFinscopePin: (pin: string) => Promise<{ ok: boolean; error?: string }>;
  disconnectFinscope: () => Promise<void>;
  data: PersistedTvOsData;
  updateLayoutItem: (id: WidgetId, patch: Partial<WidgetLayoutItem>) => void;
  reorderLayout: (fromId: WidgetId, toId: WidgetId) => void;
  applyPreset: (presetId: DashboardPresetId) => void;
  resetLayout: () => void;
  addDeadline: (item: Omit<DeadlineItem, 'id'>) => void;
  removeDeadline: (id: string) => void;
  setIcsUrl: (url: string) => void;
  setMoodleIcsUrl: (url: string) => void;
  setCalendarExamsOnly: (examsOnly: boolean) => void;
  updateCountdown: (id: string, patch: Partial<CountdownItem>) => void;
  addNote: (text: string) => void;
  toggleNote: (id: string) => void;
  removeNote: (id: string) => void;
  updateMasterStage: (patch: Partial<MasterStageStats>) => void;
  updateMasterLinks: (patch: Partial<MasterLinksConfig>) => void;
  setIdleMinutes: (minutes: number) => void;
  setWallpaper: (patch: Partial<WallpaperConfig>) => void;
  weatherLocation: WeatherLocationConfig;
  setWeatherLocation: (loc: WeatherLocationConfig) => void;
  detectBrowserLocation: () => Promise<boolean>;
  setCustomImageWidgetUrl: (url: string) => void;
  addLauncherApp: (app: Omit<LauncherAppItem, 'id'>) => void;
  removeLauncherApp: (id: string) => void;
  launchTarget: (target: string, url?: string) => Promise<{ ok: boolean; error?: string }>;
}

const TvOsContext = createContext<TvOsContextValue | null>(null);

export function TvOsProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<TvOsMode>('launcher');
  const [searchOpen, setSearchOpen] = useState(false);
  const [screensaverOpen, setScreensaverOpen] = useState(false);
  const [remoteModalOpen, setRemoteModalOpen] = useState(false);
  const [serverOnline, setServerOnline] = useState(false);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [moodleEvents, setMoodleEvents] = useState<CalendarEventItem[]>([]);
  const [motorsport, setMotorsport] = useState<MotorsportEvent[]>([]);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [selectedDisplayIndex, setSelectedDisplayIndex] = useState<number>(0);
  const [finscope, setFinscope] = useState<FinScopeLiveState>({
    status: 'loading',
    webUrl: FINSCOPE_WEB_URL,
    data: null,
  });
  const [data, setData] = useState<PersistedTvOsData>(() => loadLocalData());
  const hydratedFromServer = useRef(false);

  // Persist locally & to Node server
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
    if (hydratedFromServer.current && serverOnline) {
      void fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).catch(() => {});
    }
  }, [data, serverOnline]);

  // Initial server sync + health
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const health = await fetch('/api/health');
        if (health.ok && active) setServerOnline(true);

        const stateRes = await fetch('/api/state');
        if (stateRes.ok && active) {
          const json = await stateRes.json();
          if (json.state && typeof json.state === 'object') {
            setData((prev) => sanitizePersistedData(json.state, prev));
          }
        }
        hydratedFromServer.current = true;
      } catch {
        if (active) setServerOnline(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  const fetchWeatherDirect = useCallback(async (lat?: number, lon?: number, name?: string) => {
    let useLat = lat;
    let useLon = lon;
    let useName = name;
    if (useLat === undefined || useLon === undefined) {
      try {
        const g = await fetch('https://ipwho.is/');
        if (g.ok) {
          const gj = await g.json();
          if (gj.success && Number.isFinite(Number(gj.latitude)) && Number.isFinite(Number(gj.longitude))) {
            useLat = Number(gj.latitude);
            useLon = Number(gj.longitude);
            useName = String(gj.city || gj.region || 'Ma position').trim();
          }
        }
      } catch {
        // ignore
      }
    }
    if (useLat === undefined || useLon === undefined) {
      useLat = 48.8566;
      useLon = 2.3522;
      useName = useName || 'Paris';
    }
    const direct = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${useLat}&longitude=${useLon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,cloud_cover&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`,
    );
    if (!direct.ok) return;
    const j = await direct.json();
    const cloud = Math.round(j.current?.cloud_cover ?? 40);
    setWeather({
      location: useName || 'Ma position',
      lat: useLat,
      lon: useLon,
      current: {
        tempC: Math.round(j.current?.temperature_2m ?? 0),
        feelsLikeC: Math.round(j.current?.apparent_temperature ?? 0),
        weatherCode: j.current?.weather_code ?? 0,
        windKmh: Math.round(j.current?.wind_speed_10m ?? 0),
        cloudCoverPct: cloud,
      },
      astroSky: {
        avgEveningCloudPct: cloud,
        qualityLabel:
          cloud <= 20 ? 'Ciel dégagé · Idéal' : cloud <= 50 ? 'Voile léger' : 'Couvert',
        eveningHours: [],
      },
      daily: (j.daily?.time || []).map((date: string, i: number) => ({
        date,
        weatherCode: j.daily.weather_code?.[i] ?? 0,
        tempMax: Math.round(j.daily.temperature_2m_max?.[i] ?? 0),
        tempMin: Math.round(j.daily.temperature_2m_min?.[i] ?? 0),
        precipProb: j.daily.precipitation_probability_max?.[i] ?? 0,
      })),
    });
  }, []);

  const fetchWeatherByCoords = useCallback(
    async (lat?: number, lon?: number, name?: string) => {
      try {
        const params = new URLSearchParams();
        if (lat !== undefined && lon !== undefined && Number.isFinite(lat) && Number.isFinite(lon)) {
          params.set('lat', String(lat));
          params.set('lon', String(lon));
          if (name) params.set('name', name);
        }
        const qs = params.toString();
        const wRes = await fetch(`/api/weather${qs ? `?${qs}` : ''}`);
        if (wRes.ok) {
          const wJson = await wRes.json();
          if (wJson.current) {
            setWeather(wJson);
            return;
          }
        }
      } catch {
        // fallback below
      }
      try {
        await fetchWeatherDirect(lat, lon, name);
      } catch {
        // ignore
      }
    },
    [fetchWeatherDirect],
  );

  // Reactive real-location weather fetch (IP immediate + non-blocking browser geolocation upgrade)
  useEffect(() => {
    let active = true;
    const loc = data.weatherLocation;
    const isManual =
      loc?.mode === 'manual' &&
      typeof loc.lat === 'number' &&
      typeof loc.lon === 'number' &&
      Number.isFinite(loc.lat) &&
      Number.isFinite(loc.lon);

    if (isManual) {
      void fetchWeatherByCoords(loc.lat, loc.lon, loc.name);
      return () => {
        active = false;
      };
    }

    void fetchWeatherByCoords();
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (active) {
            void fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
          }
        },
        () => {
          // Denied or unavailable -> keep IP-detected real city
        },
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 600000 },
      );
    }

    return () => {
      active = false;
    };
  }, [data.weatherLocation, fetchWeatherByCoords]);

  // Poll telemetry every 3s when server is online and mode is dashboard
  useEffect(() => {
    if (!serverOnline) return;
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/telemetry');
        if (res.ok && active) {
          setTelemetry(await res.json());
        }
      } catch {
        // ignore
      }
    };
    void load();
    const id = window.setInterval(() => void load(), mode === 'dashboard' ? 3000 : 12000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [serverOnline, mode]);

  // Fetch optional Google Calendar .ics events
  useEffect(() => {
    if (!data.icsUrl.trim() || !serverOnline) {
      setCalendarEvents([]);
      return;
    }
    let active = true;
    void fetch(`/api/calendar?icsUrl=${encodeURIComponent(data.icsUrl.trim())}`)
      .then((r) => r.json())
      .then((j) => {
        if (active && j.ok && Array.isArray(j.events)) {
          setCalendarEvents(j.events);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data.icsUrl, serverOnline]);

  // Fetch optional Moodle .ics calendar events (devoirs, rendus, examens)
  useEffect(() => {
    if (!data.moodleIcsUrl.trim() || !serverOnline) {
      setMoodleEvents([]);
      return;
    }
    let active = true;
    void fetch(`/api/calendar?icsUrl=${encodeURIComponent(data.moodleIcsUrl.trim())}`)
      .then((r) => r.json())
      .then((j) => {
        if (active && j.ok && Array.isArray(j.events)) {
          setMoodleEvents(j.events);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data.moodleIcsUrl, serverOnline]);

  const refreshFinscope = useCallback(async (force = false) => {
    try {
      const res = await fetch(`/api/finscope/summary${force ? '?refresh=1' : ''}`);
      const json = await res.json();
      if (json.ok && json.data) {
        setFinscope({
          status: 'connected',
          webUrl: json.webUrl || FINSCOPE_WEB_URL,
          data: json.data,
        });
      } else if (json.needsPin) {
        setFinscope({
          status: 'needs_pin',
          webUrl: json.webUrl || FINSCOPE_WEB_URL,
          data: null,
        });
      } else if (json.wakingUp) {
        setFinscope({
          status: 'waking',
          webUrl: json.webUrl || FINSCOPE_WEB_URL,
          data: null,
          error: json.error,
        });
      } else {
        setFinscope({
          status: 'error',
          webUrl: json.webUrl || FINSCOPE_WEB_URL,
          data: null,
          error: json.error || 'FinScope indisponible.',
        });
      }
    } catch {
      setFinscope({
        status: 'error',
        webUrl: FINSCOPE_WEB_URL,
        data: null,
        error: 'Serveur local TV OS requis pour synchroniser FinScope.',
      });
    }
  }, []);

  const submitFinscopePin = useCallback(
    async (pin: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/finscope/pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin }),
        });
        const json = await res.json();
        if (res.ok && json.ok && json.data) {
          setFinscope({
            status: 'connected',
            webUrl: json.webUrl || FINSCOPE_WEB_URL,
            data: json.data,
          });
          return { ok: true };
        }
        return { ok: false, error: json.error || 'Code PIN incorrect.' };
      } catch {
        return { ok: false, error: 'Impossible de contacter le serveur local.' };
      }
    },
    [],
  );

  const disconnectFinscope = useCallback(async () => {
    try {
      await fetch('/api/finscope/pin', { method: 'DELETE' });
    } catch {
      // ignore
    }
    setFinscope({
      status: 'needs_pin',
      webUrl: FINSCOPE_WEB_URL,
      data: null,
    });
  }, []);

  // Load FinScope, Motorsport & Displays when server is online
  useEffect(() => {
    if (!serverOnline) return;
    void refreshFinscope(false);
    const id = window.setInterval(() => void refreshFinscope(false), 5 * 60 * 1000);

    void fetch('/api/motorsport')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok && Array.isArray(j.events)) setMotorsport(j.events);
      })
      .catch(() => {});

    void fetch('/api/displays')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok && Array.isArray(j.screens)) {
          setDisplays(j.screens);
          if (typeof j.selectedIndex === 'number') setSelectedDisplayIndex(j.selectedIndex);
        }
      })
      .catch(() => {});

    return () => window.clearInterval(id);
  }, [serverOnline, refreshFinscope]);

  // Auto-Screensaver inactivity tracker
  const lastActivityRef = useRef(Date.now());
  const markActivity = useCallback((wake = true) => {
    lastActivityRef.current = Date.now();
    if (wake) setScreensaverOpen(false);
  }, []);

  useEffect(() => {
    const mins = data.screensaver?.idleMinutes ?? 3;
    if (mins <= 0) return;

    let lastMouseX = -1;
    let lastMouseY = -1;
    const onMouseMove = (e: MouseEvent) => {
      if (lastMouseX < 0) {
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        return;
      }
      if (Math.hypot(e.clientX - lastMouseX, e.clientY - lastMouseY) > 14) {
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        markActivity(true);
      }
    };
    const onWakeEvent = () => markActivity(true);

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onWakeEvent);
    window.addEventListener('keydown', onWakeEvent);
    window.addEventListener('touchstart', onWakeEvent);

    const checkId = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current >= mins * 60 * 1000) {
        setScreensaverOpen(true);
      }
    }, 5000);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', onWakeEvent);
      window.removeEventListener('keydown', onWakeEvent);
      window.removeEventListener('touchstart', onWakeEvent);
      window.clearInterval(checkId);
    };
  }, [data.screensaver?.idleMinutes, markActivity]);

  // Global '/' shortcut for quick search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const updateLayoutItem = useCallback((id: WidgetId, patch: Partial<WidgetLayoutItem>) => {
    setData((prev) => ({
      ...prev,
      activePreset: 'custom',
      layout: prev.layout.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }, []);

  const reorderLayout = useCallback((fromId: WidgetId, toId: WidgetId) => {
    if (fromId === toId) return;
    setData((prev) => {
      const next = [...prev.layout];
      const fromIdx = next.findIndex((w) => w.id === fromId);
      const toIdx = next.findIndex((w) => w.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, activePreset: 'custom', layout: next };
    });
  }, []);

  const applyPreset = useCallback((presetId: DashboardPresetId) => {
    const found = DASHBOARD_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setData((prev) => ({
      ...prev,
      activePreset: presetId,
      layout: found.layout,
    }));
  }, []);

  // Live SSE Listener for Smartphone Remote Commands (skipped on /remote itself)
  useEffect(() => {
    if (!serverOnline || window.location.pathname.startsWith('/remote')) return;
    const es = new EventSource('/api/remote/events');
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type?: string; value?: string };
        if (msg.type === 'screensaver') {
          setScreensaverOpen((prev) => (msg.value === 'on' ? true : msg.value === 'off' ? false : !prev));
          lastActivityRef.current = Date.now();
          return;
        }
        markActivity(true);
        if (msg.type === 'mode' && (msg.value === 'launcher' || msg.value === 'dashboard' || msg.value === 'music')) {
          setMode(msg.value);
        } else if (msg.type === 'preset' && msg.value) {
          applyPreset(msg.value as DashboardPresetId);
          setMode('dashboard');
        } else if (msg.type === 'theme' && msg.value) {
          window.dispatchEvent(new CustomEvent('tvos:remote-theme', { detail: msg.value }));
        } else if (msg.type === 'nav' && msg.value) {
          setMode('launcher');
          window.dispatchEvent(new CustomEvent('tvos:remote-nav', { detail: msg.value }));
        }
      } catch {
        // ignore malformed SSE event
      }
    };
    return () => es.close();
  }, [serverOnline, applyPreset, markActivity]);

  const resetLayout = useCallback(() => {
    setData((prev) => ({ ...prev, activePreset: 'daily', layout: DEFAULT_LAYOUT }));
  }, []);

  const selectDisplay = useCallback(async (index: number) => {
    try {
      const res = await fetch('/api/displays/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setSelectedDisplayIndex(index);
      }
    } catch {
      // ignore
    }
  }, []);

  const updateMasterStage = useCallback((patch: Partial<MasterStageStats>) => {
    setData((prev) => ({
      ...prev,
      masterStage: { ...prev.masterStage, ...patch },
    }));
  }, []);

  const updateMasterLinks = useCallback((patch: Partial<MasterLinksConfig>) => {
    setData((prev) => ({
      ...prev,
      masterLinks: { ...prev.masterLinks, ...patch },
    }));
  }, []);

  const setIdleMinutes = useCallback((idleMinutes: number) => {
    setData((prev) => ({
      ...prev,
      screensaver: { idleMinutes: Math.max(0, idleMinutes) },
    }));
  }, []);

  const addDeadline = useCallback((item: Omit<DeadlineItem, 'id'>) => {
    setData((prev) => ({
      ...prev,
      deadlines: [...prev.deadlines, { ...item, id: `dl-${crypto.randomUUID()}` }],
    }));
  }, []);

  const removeDeadline = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      deadlines: prev.deadlines.filter((d) => d.id !== id),
    }));
  }, []);

  const setIcsUrl = useCallback((icsUrl: string) => {
    setData((prev) => ({ ...prev, icsUrl }));
  }, []);

  const setMoodleIcsUrl = useCallback((moodleIcsUrl: string) => {
    setData((prev) => ({ ...prev, moodleIcsUrl }));
  }, []);

  const setCalendarExamsOnly = useCallback((calendarExamsOnly: boolean) => {
    setData((prev) => ({ ...prev, calendarExamsOnly }));
  }, []);

  const updateCountdown = useCallback((id: string, patch: Partial<CountdownItem>) => {
    setData((prev) => ({
      ...prev,
      countdowns: prev.countdowns.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  const addNote = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setData((prev) => ({
      ...prev,
      notes: [{ id: `n-${crypto.randomUUID()}`, text: clean, done: false }, ...prev.notes],
    }));
  }, []);

  const toggleNote = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => (n.id === id ? { ...n, done: !n.done } : n)),
    }));
  }, []);

  const removeNote = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
  }, []);

  const setWallpaper = useCallback((patch: Partial<WallpaperConfig>) => {
    setData((prev) => ({
      ...prev,
      wallpaper: { ...prev.wallpaper, ...patch },
    }));
  }, []);

  const setWeatherLocation = useCallback((weatherLocation: WeatherLocationConfig) => {
    setData((prev) => ({ ...prev, weatherLocation }));
  }, []);

  const detectBrowserLocation = useCallback(async (): Promise<boolean> => {
    setData((prev) => ({ ...prev, weatherLocation: { mode: 'auto' } }));
    if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      const gpsOk = await new Promise<boolean>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            void fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
            resolve(true);
          },
          () => resolve(false),
          { enableHighAccuracy: false, timeout: 5000 },
        );
      });
      if (gpsOk) return true;
    }
    await fetchWeatherByCoords();
    return true;
  }, [fetchWeatherByCoords]);

  const setCustomImageWidgetUrl = useCallback((customImageWidgetUrl: string) => {
    setData((prev) => ({ ...prev, customImageWidgetUrl }));
  }, []);

  const addLauncherApp = useCallback((app: Omit<LauncherAppItem, 'id'>) => {
    setData((prev) => ({
      ...prev,
      launcherApps: [...prev.launcherApps, { ...app, id: `app-${crypto.randomUUID()}` }],
    }));
  }, []);

  const removeLauncherApp = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      launcherApps: prev.launcherApps.filter((a) => a.id !== id),
    }));
  }, []);

  const launchTarget = useCallback(
    async (target: string, url?: string): Promise<{ ok: boolean; error?: string }> => {
      if (target === 'music-mode') {
        setMode('music');
        return { ok: true };
      }
      if (serverOnline) {
        try {
          const res = await fetch('/api/launch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ target, url }),
          });
          const json = await res.json();
          if (res.ok && json.ok) return { ok: true };
          return { ok: false, error: json.error || 'Échec du lancement.' };
        } catch {
          // fallback to browser tab
        }
      }
      const FALLBACK_URLS: Record<string, string> = {
        stremio: 'https://web.stremio.com',
        ytmusic: 'https://music.youtube.com',
        youtube: 'https://www.youtube.com/tv',
        twitch: 'https://www.twitch.tv',
        finscope: FINSCOPE_WEB_URL,
        moodle: data.masterLinks.moodleUrl,
        zimbra: data.masterLinks.zimbraUrl,
        ade: data.masterLinks.adeUrl,
        drive: data.masterLinks.driveUrl,
      };
      const dest = url || FALLBACK_URLS[target];
      if (dest) {
        window.open(dest, '_blank', 'noopener,noreferrer');
        return { ok: true };
      }
      return { ok: false, error: 'Serveur local hors ligne.' };
    },
    [serverOnline, data.masterLinks],
  );

  const value = useMemo<TvOsContextValue>(
    () => ({
      mode,
      setMode,
      searchOpen,
      setSearchOpen,
      screensaverOpen,
      setScreensaverOpen,
      remoteModalOpen,
      setRemoteModalOpen,
      serverOnline,
      weather,
      telemetry,
      calendarEvents,
      moodleEvents,
      motorsport,
      displays,
      selectedDisplayIndex,
      selectDisplay,
      finscope,
      refreshFinscope,
      submitFinscopePin,
      disconnectFinscope,
      data,
      updateLayoutItem,
      reorderLayout,
      applyPreset,
      resetLayout,
      addDeadline,
      removeDeadline,
      setIcsUrl,
      setMoodleIcsUrl,
      setCalendarExamsOnly,
      updateCountdown,
      addNote,
      toggleNote,
      removeNote,
      updateMasterStage,
      updateMasterLinks,
      setIdleMinutes,
      setWallpaper,
      weatherLocation: data.weatherLocation,
      setWeatherLocation,
      detectBrowserLocation,
      setCustomImageWidgetUrl,
      addLauncherApp,
      removeLauncherApp,
      launchTarget,
    }),
    [
      mode,
      searchOpen,
      screensaverOpen,
      remoteModalOpen,
      serverOnline,
      weather,
      telemetry,
      calendarEvents,
      moodleEvents,
      motorsport,
      displays,
      selectedDisplayIndex,
      selectDisplay,
      finscope,
      refreshFinscope,
      submitFinscopePin,
      disconnectFinscope,
      data,
      updateLayoutItem,
      reorderLayout,
      applyPreset,
      resetLayout,
      addDeadline,
      removeDeadline,
      setIcsUrl,
      setMoodleIcsUrl,
      setCalendarExamsOnly,
      updateCountdown,
      addNote,
      toggleNote,
      removeNote,
      updateMasterStage,
      updateMasterLinks,
      setIdleMinutes,
      setWallpaper,
      setWeatherLocation,
      detectBrowserLocation,
      setCustomImageWidgetUrl,
      addLauncherApp,
      removeLauncherApp,
      launchTarget,
    ],
  );

  return <TvOsContext.Provider value={value}>{children}</TvOsContext.Provider>;
}

export function useTvOsState(): TvOsContextValue {
  const ctx = useContext(TvOsContext);
  if (!ctx) throw new Error('useTvOsState must be used within TvOsProvider');
  return ctx;
}
