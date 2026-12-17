export type TvOsMode = 'dashboard' | 'launcher' | 'music';

export type WidgetId =
  | 'clock'
  | 'weather'
  | 'astro'
  | 'deadlines'
  | 'portfolio'
  | 'telemetry'
  | 'countdown'
  | 'notes'
  | 'music'
  | 'stremio'
  | 'calendar'
  | 'master'
  | 'motorsport'
  | 'focus'
  | 'image';

export type DashboardPresetId = 'daily' | 'master' | 'finance-auto' | 'cinema';

export interface MasterStageStats {
  sent: number;
  followups: number;
  interviews: number;
}

export interface MasterLinksConfig {
  moodleUrl: string;
  zimbraUrl: string;
  adeUrl: string;
  driveUrl: string;
}

export interface CalendarEventItem {
  summary: string;
  dateIso: string;
  allDay?: boolean;
  location: string;
}

export interface MotorsportEvent {
  id: string;
  series: 'F1' | 'WRC';
  name: string;
  location: string;
  circuit: string;
  dateIso: string;
  timeText: string;
}

export interface DisplayInfo {
  index: number;
  device: string;
  primary: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ScreensaverConfig {
  idleMinutes: number; // 0 = disabled
}

export interface WidgetLayoutItem {
  id: WidgetId;
  title: string;
  colSpan: number; // out of 12 columns
  rowSpan: number; // grid rows (1 row ~ 92px)
  visible: boolean;
}

export interface DeadlineItem {
  id: string;
  course: string;
  title: string;
  dueDateIso: string;
  source: 'master' | 'zimbra' | 'calendar';
}

export interface CountdownItem {
  id: string;
  label: string;
  dateIso: string;
}

export interface NoteItem {
  id: string;
  text: string;
  done: boolean;
}

export interface FinScopeCurvePoint {
  date: string;
  value: number;
  pct: number;
}

export interface FinScopePosition {
  ticker: string;
  name: string;
  envelope: string;
  valueEur: number;
  weightPct: number;
  pnlEur: number;
  pnlPct: number;
  dayChangePct: number;
  scoreGlobal: number | null;
}

export interface FinScopeWatchlistAlert {
  ticker: string;
  name: string;
  currentPrice: number | null;
  targetPrice: number | null;
  currency: string;
}

export interface FinScopeSummaryData {
  totalValueEur: number;
  totalCostEur: number;
  cashEur: number;
  totalPnlEur: number;
  totalPnlPct: number;
  dayPnlEur: number;
  dayPnlPct: number;
  perf1mEur: number;
  perf1mPct: number;
  positionsCount: number;
  eurUsdRate: number | null;
  updatedAt: string;
  curve: FinScopeCurvePoint[];
  topPositions: FinScopePosition[];
  watchlistAlertsCount: number;
  watchlistAlerts: FinScopeWatchlistAlert[];
}

export interface FinScopeLiveState {
  status: 'loading' | 'connected' | 'needs_pin' | 'waking' | 'error';
  webUrl: string;
  data: FinScopeSummaryData | null;
  error?: string;
}

export interface LauncherAppItem {
  id: string;
  name: string;
  subtitle: string;
  target: string; // 'stremio' | 'ytmusic' | 'youtube' | 'twitch' | 'finscope' | 'music-mode' | 'url'
  url?: string;
  accent: string;
}

export interface WeatherLocationConfig {
  mode: 'auto' | 'manual';
  name?: string;
  lat?: number;
  lon?: number;
}

export interface WallpaperConfig {
  mode: 'ambient' | 'album' | 'custom';
  imageUrl: string;
}

export interface WeatherData {
  location: string;
  lat?: number;
  lon?: number;
  current: {
    tempC: number;
    feelsLikeC: number;
    weatherCode: number;
    windKmh: number;
    cloudCoverPct: number;
  };
  astroSky: {
    avgEveningCloudPct: number;
    qualityLabel: string;
    eveningHours: { hour: string; cloudPct: number }[];
  };
  daily: {
    date: string;
    weatherCode: number;
    tempMax: number;
    tempMin: number;
    precipProb: number;
  }[];
}

export interface TelemetryData {
  hostname: string;
  cpuPct: number;
  cpuCores: number;
  cpuTempC: number | null;
  ramUsedGb: number;
  ramTotalGb: number;
  ramPct: number;
  gpu: {
    available: boolean;
    name: string | null;
    tempC: number | null;
    loadPct: number | null;
    vramUsedMb: number | null;
    vramTotalMb: number | null;
  };
  topProcesses: { name: string; memMb: number }[];
}
