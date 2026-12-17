import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import cors from 'cors';
import express from 'express';
import QRCode from 'qrcode';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const SECRETS_FILE = path.join(DATA_DIR, 'secrets.json');
const CLIENT_DIST = path.resolve(__dirname, '../client/dist');
const WINDOW_MANAGER_SCRIPT = path.join(__dirname, 'window-manager.ps1');
const PORT = Number(process.env.TV_OS_PORT || 4321);
const FINSCOPE_API_BASE = 'https://finscope-backend-od25.onrender.com';
const FINSCOPE_WEB_URL = 'https://finscope-blue.vercel.app/';

const STREMIO_CANDIDATES = [
  path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Stremio', 'stremio-shell-ng.exe'),
  path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'LNV', 'Stremio-4', 'stremio.exe'),
  'C:\\Program Files\\Stremio\\stremio-shell-ng.exe',
];

const BROWSER_CANDIDATES = [
  'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
  'C:\\Program Files (x86)\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
  path.join(os.homedir(), 'AppData', 'Local', 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

async function findExistingPath(candidates) {
  for (const p of candidates) {
    try {
      await fs.access(p);
      return p;
    } catch {
      // continue
    }
  }
  return null;
}

async function detectYtDlp() {
  try {
    const { stdout } = await execFileAsync('where.exe', ['yt-dlp'], { timeout: 2500 });
    const first = stdout.trim().split(/\r?\n/)[0];
    return first || null;
  } catch {
    return null;
  }
}

let cachedStremioPath = await findExistingPath(STREMIO_CANDIDATES);
let cachedBrowserPath = await findExistingPath(BROWSER_CANDIDATES);
let cachedYtDlpPath = await detectYtDlp();

// --- Continuous CPU Sampler (1.5s interval) ---
function readCpuTimes() {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total +=
      cpu.times.user +
      cpu.times.nice +
      cpu.times.sys +
      cpu.times.idle +
      cpu.times.irq;
  }
  return { idle, total };
}

let prevCpu = readCpuTimes();
let cpuPercent = 0;
setInterval(() => {
  const cur = readCpuTimes();
  const dIdle = cur.idle - prevCpu.idle;
  const dTotal = cur.total - prevCpu.total;
  prevCpu = cur;
  if (dTotal > 0) {
    cpuPercent = Math.max(0, Math.min(100, Math.round(((dTotal - dIdle) / dTotal) * 100)));
  }
}, 1500);

// --- Async Hardware Probe (GPU + Top RAM processes every 5s) ---
let gpuInfo = {
  available: false,
  name: null,
  tempC: null,
  loadPct: null,
  vramUsedMb: null,
  vramTotalMb: null,
};
let cpuTempC = null;
let topProcesses = [];

async function probeSystemDetails() {
  // 1) NVIDIA GPU via nvidia-smi
  try {
    const { stdout } = await execFileAsync(
      'nvidia-smi',
      [
        '--query-gpu=name,temperature.gpu,utilization.gpu,memory.used,memory.total',
        '--format=csv,noheader,nounits',
      ],
      { timeout: 2500 },
    );
    const line = stdout.trim().split(/\r?\n/)[0];
    if (line) {
      const [name, temp, util, memUsed, memTotal] = line.split(',').map((s) => s.trim());
      gpuInfo = {
        available: true,
        name,
        tempC: Number(temp) || null,
        loadPct: Number(util) || 0,
        vramUsedMb: Number(memUsed) || 0,
        vramTotalMb: Number(memTotal) || 0,
      };
    }
  } catch {
    // nvidia-smi not installed or no NVIDIA GPU
  }

  // 2) Top 4 RAM processes via PowerShell
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 4 Name,@{N="MemMb";E={[math]::Round($_.WorkingSet64/1MB)}} | ConvertTo-Json -Compress',
      ],
      { timeout: 3500 },
    );
    const parsed = JSON.parse(stdout.trim() || '[]');
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    topProcesses = arr.map((p) => ({
      name: String(p.Name || 'Process'),
      memMb: Number(p.MemMb) || 0,
    }));
  } catch {
    // ignore process probe failure
  }

  // 3) ACPI Thermal Zone CPU Temp fallback (if exposed without elevation)
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-Command',
        'Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty CurrentTemperature',
      ],
      { timeout: 2500 },
    );
    const raw = Number(stdout.trim());
    if (Number.isFinite(raw) && raw > 2000) {
      cpuTempC = Math.round(raw / 10 - 273.15);
    }
  } catch {
    // WMI thermal zone often restricted without admin on Windows
  }
}

void probeSystemDetails();
setInterval(() => {
  void probeSystemDetails();
}, 6000);

// --- Real Location Detection & Geocoding (30 min IP cache) ---
let ipLocationCache = { ts: 0, data: null };

async function detectIpLocation() {
  if (ipLocationCache.data && Date.now() - ipLocationCache.ts < 30 * 60 * 1000) {
    return ipLocationCache.data;
  }

  try {
    const r = await fetch('https://ipwho.is/', { signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const j = await r.json();
      if (j.success && Number.isFinite(Number(j.latitude)) && Number.isFinite(Number(j.longitude))) {
        const loc = {
          city: String(j.city || j.region || 'Ma position').trim(),
          lat: Number(j.latitude),
          lon: Number(j.longitude),
          source: 'ip',
        };
        ipLocationCache = { ts: Date.now(), data: loc };
        return loc;
      }
    }
  } catch {
    // fallback next
  }

  try {
    const r = await fetch('http://ip-api.com/json/?fields=status,city,regionName,lat,lon&lang=fr', {
      signal: AbortSignal.timeout(5000),
    });
    if (r.ok) {
      const j = await r.json();
      if (j.status === 'success' && Number.isFinite(Number(j.lat)) && Number.isFinite(Number(j.lon))) {
        const loc = {
          city: String(j.city || j.regionName || 'Ma position').trim(),
          lat: Number(j.lat),
          lon: Number(j.lon),
          source: 'ip',
        };
        ipLocationCache = { ts: Date.now(), data: loc };
        return loc;
      }
    }
  } catch {
    // fallback next
  }

  return { city: 'Paris', lat: 48.8566, lon: 2.3522, source: 'fallback' };
}

async function reverseGeocodeCity(lat, lon) {
  try {
    const r = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=fr`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (r.ok) {
      const j = await r.json();
      const name = String(j.city || j.locality || j.principalSubdivision || '').trim();
      if (name) return name;
    }
  } catch {
    // ignore
  }
  return 'Ma position';
}

// --- Weather Cache (Open-Meteo, 10 min TTL) ---
const weatherCache = new Map();

async function getWeather(lat, lon, locationName = 'Ma position') {
  const key = `${lat.toFixed(2)},${lon.toFixed(2)},${locationName}`;
  const hit = weatherCache.get(key);
  if (hit && Date.now() - hit.ts < 10 * 60 * 1000) {
    return hit.data;
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,cloud_cover` +
    `&hourly=cloud_cover,temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=5`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const json = await res.json();

  // Compute evening sky quality (19:00 to 23:00 today)
  const eveningClouds = [];
  const times = json.hourly?.time || [];
  const clouds = json.hourly?.cloud_cover || [];
  const todayStr = times[0]?.slice(0, 10);
  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (todayStr && t.startsWith(todayStr)) {
      const hr = Number(t.slice(11, 13));
      if (hr >= 19 && hr <= 23) {
        eveningClouds.push({ hour: `${String(hr).padStart(2, '0')}h`, cloudPct: clouds[i] ?? 0 });
      }
    }
  }
  const avgEveningCloud =
    eveningClouds.length > 0
      ? Math.round(eveningClouds.reduce((a, b) => a + b.cloudPct, 0) / eveningClouds.length)
      : json.current?.cloud_cover ?? 50;

  const data = {
    location: locationName,
    lat,
    lon,
    current: {
      tempC: Math.round(json.current?.temperature_2m ?? 0),
      feelsLikeC: Math.round(json.current?.apparent_temperature ?? 0),
      weatherCode: json.current?.weather_code ?? 0,
      windKmh: Math.round(json.current?.wind_speed_10m ?? 0),
      cloudCoverPct: Math.round(json.current?.cloud_cover ?? 0),
    },
    astroSky: {
      avgEveningCloudPct: avgEveningCloud,
      qualityLabel:
        avgEveningCloud <= 20
          ? 'Ciel dégagé · Idéal'
          : avgEveningCloud <= 50
            ? 'Voile léger · Correct'
            : 'Couvert · Difficile',
      eveningHours: eveningClouds,
    },
    daily: (json.daily?.time || []).map((date, idx) => ({
      date,
      weatherCode: json.daily.weather_code?.[idx] ?? 0,
      tempMax: Math.round(json.daily.temperature_2m_max?.[idx] ?? 0),
      tempMin: Math.round(json.daily.temperature_2m_min?.[idx] ?? 0),
      precipProb: json.daily.precipitation_probability_max?.[idx] ?? 0,
    })),
  };

  weatherCache.set(key, { ts: Date.now(), data });
  return data;
}

// --- FinScope Secrets & Live Proxy (5 min TTL) ---
let finscopeCache = { ts: 0, data: null };

async function readSecrets() {
  try {
    const raw = await fs.readFile(SECRETS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeSecrets(patch) {
  const prev = await readSecrets();
  const next = { ...prev, ...patch };
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(SECRETS_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

async function fetchFinscopeSummary(pinOverride = null, forceRefresh = false) {
  const secrets = await readSecrets();
  const pin = pinOverride !== null ? String(pinOverride).trim() : String(secrets.finscopePin || '').trim();

  if (!forceRefresh && pinOverride === null && finscopeCache.data && Date.now() - finscopeCache.ts < 5 * 60 * 1000) {
    return finscopeCache.data;
  }

  const headers = pin ? { 'X-App-Pin': pin } : {};

  try {
    const portfolioRes = await fetch(`${FINSCOPE_API_BASE}/api/portfolio`, {
      headers,
      signal: AbortSignal.timeout(15000),
    });

    if (portfolioRes.status === 401 || portfolioRes.status === 403) {
      const payload = { ok: false, connected: false, needsPin: true, webUrl: FINSCOPE_WEB_URL };
      if (pinOverride === null) {
        finscopeCache = { ts: Date.now(), data: payload };
      }
      return payload;
    }

    if (portfolioRes.status === 502 || portfolioRes.status === 503 || portfolioRes.status === 504) {
      return {
        ok: false,
        connected: false,
        wakingUp: true,
        webUrl: FINSCOPE_WEB_URL,
        error: 'Serveur FinScope en cours de réveil (Render)...',
      };
    }

    if (!portfolioRes.ok) {
      return {
        ok: false,
        connected: false,
        webUrl: FINSCOPE_WEB_URL,
        error: `FinScope HTTP ${portfolioRes.status}`,
      };
    }

    const portfolio = await portfolioRes.json();

    const [perfRes, watchlistRes] = await Promise.allSettled([
      fetch(`${FINSCOPE_API_BASE}/api/portfolio/performance?period=1M&currency=EUR&mode=real`, {
        headers,
        signal: AbortSignal.timeout(12000),
      }),
      fetch(`${FINSCOPE_API_BASE}/api/watchlist`, {
        headers,
        signal: AbortSignal.timeout(12000),
      }),
    ]);

    let perf = null;
    if (perfRes.status === 'fulfilled' && perfRes.value.ok) {
      perf = await perfRes.value.json().catch(() => null);
    }

    let watchlist = null;
    if (watchlistRes.status === 'fulfilled' && watchlistRes.value.ok) {
      watchlist = await watchlistRes.value.json().catch(() => null);
    }

    const stats = portfolio.stats || {};
    const rawPoints = Array.isArray(perf?.points) ? perf.points : [];
    const curve = rawPoints.slice(-14).map((p) => ({
      date: p.date,
      value: Number(p.portfolio_value ?? p.portfolio_base100 ?? 0),
      pct: Number(p.portfolio_pct ?? 0),
    }));

    const topPositions = (Array.isArray(portfolio.positions) ? portfolio.positions : [])
      .slice()
      .sort((a, b) => (b.current_value_eur || 0) - (a.current_value_eur || 0))
      .slice(0, 8)
      .map((p) => ({
        ticker: p.ticker,
        name: p.name,
        envelope: p.envelope,
        valueEur: p.current_value_eur,
        weightPct: p.weight_pct,
        pnlEur: p.pnl_eur,
        pnlPct: p.pnl_pct ?? 0,
        dayChangePct: p.day_change_pct ?? 0,
        scoreGlobal: p.score_global ?? null,
      }));

    const watchlistAlerts = (Array.isArray(watchlist?.items) ? watchlist.items : [])
      .filter((w) => w.alert_triggered)
      .slice(0, 4)
      .map((w) => ({
        ticker: w.ticker,
        name: w.name,
        currentPrice: w.current_price,
        targetPrice: w.target_price,
        currency: w.currency || 'EUR',
      }));

    const payload = {
      ok: true,
      connected: true,
      needsPin: false,
      webUrl: FINSCOPE_WEB_URL,
      data: {
        totalValueEur: stats.total_value_eur ?? 0,
        totalCostEur: stats.total_cost_eur ?? 0,
        cashEur: stats.cash_eur ?? 0,
        totalPnlEur: stats.total_pnl_eur ?? 0,
        totalPnlPct: stats.total_pnl_pct ?? 0,
        dayPnlEur: stats.day_pnl_eur ?? 0,
        dayPnlPct: stats.day_pnl_pct ?? 0,
        perf1mEur: stats.perf_1m_eur ?? 0,
        perf1mPct: stats.perf_1m_pct ?? 0,
        positionsCount: stats.positions_count ?? 0,
        eurUsdRate: portfolio.eurusd_rate ?? null,
        updatedAt: portfolio.updated_at || new Date().toISOString(),
        curve,
        topPositions,
        watchlistAlertsCount: watchlist?.alerts_count ?? watchlistAlerts.length,
        watchlistAlerts,
      },
    };

    finscopeCache = { ts: Date.now(), data: payload };
    return payload;
  } catch (err) {
    const isTimeoutOrNet =
      err && typeof err === 'object' && ('name' in err ? err.name === 'TimeoutError' || err.name === 'AbortError' : true);
    if (isTimeoutOrNet) {
      return {
        ok: false,
        connected: false,
        wakingUp: true,
        webUrl: FINSCOPE_WEB_URL,
        error: 'Serveur FinScope en cours de réveil (Render)...',
      };
    }
    return {
      ok: false,
      connected: false,
      webUrl: FINSCOPE_WEB_URL,
      error: err instanceof Error ? err.message : 'Erreur de connexion FinScope.',
    };
  }
}

// --- Multi-Monitor TV Window Helpers & Remote SSE Store ---
let displaysCache = { ts: 0, screens: [{ index: 0, device: 'DISPLAY1', primary: true, x: 0, y: 0, w: 1920, h: 1080 }] };

async function getDisplays(force = false) {
  if (!force && Date.now() - displaysCache.ts < 10000 && displaysCache.screens.length > 0) {
    return displaysCache.screens;
  }
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', WINDOW_MANAGER_SCRIPT, '-Action', 'list-screens'],
      { timeout: 5000, windowsHide: true },
    );
    const parsed = JSON.parse(stdout.trim() || '[]');
    const screens = Array.isArray(parsed) && parsed.length > 0 ? parsed : displaysCache.screens;
    displaysCache = { ts: Date.now(), screens };
    return screens;
  } catch {
    return displaysCache.screens;
  }
}

async function getTargetTvDisplay() {
  const screens = await getDisplays();
  const secrets = await readSecrets();
  if (typeof secrets.tvDisplayIndex === 'number') {
    const chosen = screens.find((s) => s.index === secrets.tvDisplayIndex);
    if (chosen) return chosen;
  }
  return screens.find((s) => !s.primary) || screens[0];
}

async function moveWindowToTv({ processName = '', titleMatch = '', waitSeconds = 10 } = {}) {
  const tv = await getTargetTvDisplay();
  const args = [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    WINDOW_MANAGER_SCRIPT,
    '-Action',
    'move-window',
    '-TargetX',
    String(tv.x),
    '-TargetY',
    String(tv.y),
    '-TargetW',
    String(tv.w),
    '-TargetH',
    String(tv.h),
    '-WaitSeconds',
    String(waitSeconds),
  ];
  if (processName) args.push('-ProcessName', processName);
  if (titleMatch) args.push('-TitleMatch', titleMatch);
  try {
    await execFileAsync('powershell.exe', args, { timeout: (waitSeconds + 4) * 1000, windowsHide: true });
  } catch {
    // ignore move timeout
  }
}

async function focusTvWindow() {
  const tv = await getTargetTvDisplay();
  try {
    await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        WINDOW_MANAGER_SCRIPT,
        '-Action',
        'focus-tv',
        '-TargetX',
        String(tv.x),
        '-TargetY',
        String(tv.y),
        '-TargetW',
        String(tv.w),
        '-TargetH',
        String(tv.h),
      ],
      { timeout: 5000, windowsHide: true },
    );
  } catch {
    // ignore
  }
}

async function sendWinMediaKey(key) {
  await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', WINDOW_MANAGER_SCRIPT, '-Action', 'media-key', '-Key', key],
    { timeout: 3500, windowsHide: true },
  );
}

let stremioWatchTimer = null;
function watchProcessExitAndRefocusTv(procPattern) {
  if (stremioWatchTimer) {
    clearInterval(stremioWatchTimer);
    stremioWatchTimer = null;
  }
  let seenRunning = false;
  let ticks = 0;
  stremioWatchTimer = setInterval(async () => {
    ticks += 1;
    if (ticks > 3600) {
      clearInterval(stremioWatchTimer);
      stremioWatchTimer = null;
      return;
    }
    try {
      const { stdout } = await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-Command', `@(Get-Process -Name '*${procPattern}*' -ErrorAction SilentlyContinue).Count`],
        { timeout: 2500, windowsHide: true },
      );
      const count = Number(stdout.trim()) || 0;
      if (count > 0) {
        seenRunning = true;
      } else if (seenRunning || ticks >= 5) {
        clearInterval(stremioWatchTimer);
        stremioWatchTimer = null;
        if (seenRunning) {
          await focusTvWindow();
        }
      }
    } catch {
      // ignore check error
    }
  }, 2000);
}

function getLocalLanIp() {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [iface, addrs] of Object.entries(nets)) {
    if (!addrs) continue;
    const isVirtual = /vEthernet|WSL|Hyper-V|VMware|VirtualBox|Loopback/i.test(iface);
    for (const addr of addrs) {
      if (addr.family === 'IPv4' && !addr.internal) {
        candidates.push({ ip: addr.address, isVirtual });
      }
    }
  }
  const preferred =
    candidates.find((c) => !c.isVirtual && /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(c.ip)) ||
    candidates.find((c) => !c.isVirtual) ||
    candidates[0];
  return preferred ? preferred.ip : '127.0.0.1';
}

const remoteSseClients = new Set();
function broadcastRemoteEvent(payload) {
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const client of remoteSseClients) {
    try {
      client.write(data);
    } catch {
      remoteSseClients.delete(client);
    }
  }
}

const PRESET_LAUNCH_URLS = {
  ytmusic: 'https://music.youtube.com',
  youtube: 'https://www.youtube.com/tv',
  twitch: 'https://www.twitch.tv',
  finscope: FINSCOPE_WEB_URL,
  moodle: 'https://moodle.univ-lille.fr',
  zimbra: 'https://zimbra.univ-lille.fr',
  ade: 'https://planning.univ-lille.fr',
  drive: 'https://drive.google.com',
};

async function launchOnTvScreen(target, customUrl) {
  const tv = await getTargetTvDisplay();

  if (target === 'stremio') {
    if (!cachedStremioPath) cachedStremioPath = await findExistingPath(STREMIO_CANDIDATES);
    if (cachedStremioPath) {
      const child = spawn(cachedStremioPath, [], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      });
      child.unref();
      void moveWindowToTv({ processName: 'stremio', waitSeconds: 12 });
      watchProcessExitAndRefocusTv('stremio');
      return { ok: true, launched: 'stremio-desktop', display: tv, path: cachedStremioPath };
    }
  }

  const resolvedUrl =
    target === 'stremio'
      ? 'https://web.stremio.com'
      : PRESET_LAUNCH_URLS[target] || customUrl;

  if (typeof resolvedUrl !== 'string' || !/^https?:\/\//i.test(resolvedUrl)) {
    throw new Error('Cible de lancement invalide.');
  }

  if (!cachedBrowserPath) cachedBrowserPath = await findExistingPath(BROWSER_CANDIDATES);
  if (cachedBrowserPath) {
    const child = spawn(
      cachedBrowserPath,
      [
        `--app=${resolvedUrl}`,
        `--window-position=${tv.x},${tv.y}`,
        `--window-size=${tv.w},${tv.h}`,
        '--start-fullscreen',
      ],
      { detached: true, stdio: 'ignore', windowsHide: false },
    );
    child.on('exit', () => {
      void focusTvWindow();
    });
    child.unref();
    const procHint = path.basename(cachedBrowserPath, '.exe');
    let hostHint = '';
    try {
      hostHint = new URL(resolvedUrl).hostname.replace(/^www\./, '').split('.')[0];
    } catch {
      // ignore
    }
    void moveWindowToTv({
      processName: procHint,
      titleMatch: hostHint === 'music' ? 'YouTube Music' : hostHint,
      waitSeconds: 6,
    });
    return { ok: true, launched: target || 'app-window', display: tv, url: resolvedUrl };
  }

  spawn('cmd.exe', ['/c', 'start', '', resolvedUrl], {
    detached: true,
    stdio: 'ignore',
  }).unref();
  return { ok: true, launched: target || 'url', display: tv, url: resolvedUrl };
}

// --- Lightweight ICS Calendar Parser ---
function parseIcsDate(raw) {
  if (!raw) return null;
  const clean = raw.replace(/^.*:/, '').trim();
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
  if (!m) return null;
  const [, y, mo, d, hh, mm, ss, isUtc] = m;
  const allDay = hh === undefined;
  const iso = `${y}-${mo}-${d}T${hh ?? '09'}:${mm ?? '00'}:${ss ?? '00'}${isUtc ? 'Z' : ''}`;
  const dt = new Date(iso);
  return Number.isNaN(dt.getTime()) ? null : { iso: dt.toISOString(), allDay };
}

function parseIcsEvents(icsText) {
  const unfolded = icsText.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const now = Date.now() - 4 * 3600 * 1000;
  const events = [];

  for (const block of blocks) {
    const endIdx = block.indexOf('END:VEVENT');
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const lines = body.split(/\r?\n/);

    let summary = '';
    let parsedDate = null;
    let location = '';

    for (const line of lines) {
      if (line.startsWith('SUMMARY')) {
        summary = line.slice(line.indexOf(':') + 1).replace(/\\,/g, ',').replace(/\\n/g, ' ').trim();
      } else if (line.startsWith('DTSTART')) {
        parsedDate = parseIcsDate(line);
      } else if (line.startsWith('LOCATION')) {
        location = line.slice(line.indexOf(':') + 1).replace(/\\,/g, ',').trim();
      }
    }

    if (summary && parsedDate && new Date(parsedDate.iso).getTime() >= now) {
      events.push({
        summary,
        dateIso: parsedDate.iso,
        allDay: parsedDate.allDay,
        location,
      });
    }
  }

  return events
    .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime())
    .slice(0, 40);
}

// --- Motorsport Calendar (F1 Jolpica Live + WRC Curated, 6h TTL) ---
let motorsportCache = { ts: 0, events: [] };

const WRC_SCHEDULE_EVENTS = [
  { id: 'wrc-2026-monza', series: 'WRC', name: 'Rallye Monte-Carlo', location: 'Gap / Monaco', circuit: 'Alpes-Maritimes', dateIso: '2027-01-21T08:00:00+01:00', timeText: '08:00' },
  { id: 'wrc-2027-sweden', series: 'WRC', name: 'Rally Sweden', location: 'Umeå, Suède', circuit: 'Neige & Glace', dateIso: '2027-02-11T08:00:00+01:00', timeText: '08:00' },
  { id: 'wrc-2027-kenya', series: 'WRC', name: 'Safari Rally Kenya', location: 'Naivasha, Kenya', circuit: 'Gravier & Savane', dateIso: '2027-03-18T07:00:00+01:00', timeText: '07:00' },
  { id: 'wrc-2027-croatia', series: 'WRC', name: 'Croatia Rally', location: 'Zagreb, Croatie', circuit: 'Asphalte', dateIso: '2027-04-22T08:00:00+02:00', timeText: '08:00' },
  { id: 'wrc-2027-portugal', series: 'WRC', name: 'Vodafone Rally de Portugal', location: 'Matosinhos, Portugal', circuit: 'Fafe Gravier', dateIso: '2027-05-13T09:00:00+02:00', timeText: '09:00' },
  { id: 'wrc-2027-sardinia', series: 'WRC', name: 'Rally Italia Sardegna', location: 'Alghero, Italie', circuit: 'Terre', dateIso: '2027-06-03T08:00:00+02:00', timeText: '08:00' },
  { id: 'wrc-2027-acropolis', series: 'WRC', name: 'EKO Acropolis Rally Greece', location: 'Lamia, Grèce', circuit: 'Rocaille', dateIso: '2027-06-24T08:00:00+02:00', timeText: '08:00' },
  { id: 'wrc-2027-finland', series: 'WRC', name: 'Secto Rally Finland', location: 'Jyväskylä, Finlande', circuit: 'Sauts haute vitesse', dateIso: '2027-07-29T08:00:00+02:00', timeText: '08:00' },
];

async function fetchF1Season(year) {
  try {
    const r = await fetch(`https://api.jolpi.ca/ergast/f1/${year}.json`, {
      headers: { 'User-Agent': 'TV-OS/1.0' },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const j = await r.json();
    const races = j?.MRData?.RaceTable?.Races || [];
    return races.map((race) => {
      const timeRaw = (race.time || '14:00:00Z').replace(/Z$/, '');
      const dateIso = `${race.date}T${timeRaw}Z`;
      return {
        id: `f1-${year}-${race.round}`,
        series: 'F1',
        name: race.raceName,
        location: `${race.Circuit?.Location?.locality || ''}, ${race.Circuit?.Location?.country || ''}`.replace(/^,\s*/, ''),
        circuit: race.Circuit?.circuitName || '',
        dateIso,
        timeText: new Date(dateIso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      };
    });
  } catch {
    return [];
  }
}

async function getMotorsportEvents() {
  if (Date.now() - motorsportCache.ts < 6 * 3600 * 1000 && motorsportCache.events.length > 0) {
    return motorsportCache.events;
  }
  const nowYear = new Date().getFullYear();
  const [f1Cur, f1Next] = await Promise.all([fetchF1Season(nowYear), fetchF1Season(nowYear + 1)]);
  const cutoff = Date.now() - 12 * 3600 * 1000;
  const combined = [...f1Cur, ...f1Next, ...WRC_SCHEDULE_EVENTS]
    .filter((ev) => new Date(ev.dateIso).getTime() >= cutoff)
    .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime())
    .slice(0, 24);
  motorsportCache = { ts: Date.now(), events: combined };
  return combined;
}

// --- YouTube Music Innertube Search (WEB_REMIX) ---
function extractYtMusicResults(json) {
  const results = [];
  const seen = new Set();

  function walk(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }

    const renderer = node.musicResponsiveListItemRenderer;
    if (renderer) {
      const videoId =
        renderer.playlistItemData?.videoId ||
        renderer.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
          ?.playNavigationEndpoint?.watchEndpoint?.videoId;

      if (videoId && !seen.has(videoId)) {
        seen.add(videoId);
        const flexCols = renderer.flexColumns || [];
        const titleRuns =
          flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
        const metaRuns =
          flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];

        const title = titleRuns.map((r) => r.text).join('').trim() || 'Titre inconnu';
        const metaText = metaRuns.map((r) => r.text).join('').trim();
        const parts = metaText.split(' • ').map((s) => s.trim()).filter(Boolean);

        // Typical WEB_REMIX metadata: "Song • Artist • Album • 3:42" or "Artist • 3:42"
        let artist = 'YouTube Music';
        let durationText = '';
        if (parts.length > 0) {
          const last = parts[parts.length - 1];
          if (/^\d+:\d{2}$/.test(last)) {
            durationText = last;
            parts.pop();
          }
          const filtered = parts.filter((p) => !/^(Song|Video|Titre|Vidéo|Single|EP)$/i.test(p));
          if (filtered.length > 0) artist = filtered[0];
        }

        const thumbs =
          renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const thumb = thumbs[thumbs.length - 1]?.url || null;

        results.push({
          videoId,
          title,
          artist,
          durationText,
          thumbnail: thumb,
          watchUrl: `https://music.youtube.com/watch?v=${videoId}`,
        });
      }
    }

    for (const val of Object.values(node)) {
      if (val && typeof val === 'object') walk(val);
    }
  }

  walk(json);
  return results.slice(0, 12);
}

async function searchYouTubeMusic(query) {
  const res = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Origin: 'https://music.youtube.com',
      Referer: 'https://music.youtube.com/',
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'WEB_REMIX',
          clientVersion: '1.20241201.01.00',
          hl: 'fr',
          gl: 'FR',
        },
      },
      query,
      params: 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D',
    }),
  });

  if (!res.ok) {
    throw new Error(`YouTube Music HTTP ${res.status}`);
  }
  const json = await res.json();
  return extractYtMusicResults(json);
}

// --- Express App ---
const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

// --- Persistent Windows SMTC Now-Playing Watcher & Cover Store ---
const SMTC_WATCHER_SCRIPT = path.join(__dirname, 'smtc-watcher.ps1');
const SMTC_CONTROL_SCRIPT = path.join(__dirname, 'smtc-control.ps1');

let nowPlayingState = {
  active: false,
  title: '',
  artist: '',
  album: '',
  app: '',
  status: 'Stopped',
  posSec: 0,
  durSec: 0,
  updatedAt: Date.now(),
};
let nowPlayingCoverBuffer = null;
let nowPlayingCoverMime = 'image/png';
let nowPlayingCoverRev = 0;
let lastSmtcTrackKey = '';
let smtcProc = null;

// --- YouTube Music MV3 Extension Bridge State ---
let ytmBridgeLastSeen = 0;
let ytmLiked = false;
const bridgeWaiters = [];
const queuedBridgeCommands = [];
const pendingCmdResolvers = new Map();

function isBridgeConnected() {
  return Date.now() - ytmBridgeLastSeen < 35000;
}

function sendCommandToBridge(cmd) {
  const id = `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const payload = { id, cmd };

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      pendingCmdResolvers.delete(id);
      resolve({ ok: false, liked: ytmLiked, error: 'Délai extension YouTube Music dépassé.' });
    }, 3500);

    pendingCmdResolvers.set(id, { resolve, timer });

    if (bridgeWaiters.length > 0) {
      const waiter = bridgeWaiters.shift();
      waiter.resolve(payload);
    } else {
      queuedBridgeCommands.push(payload);
      if (queuedBridgeCommands.length > 5) queuedBridgeCommands.shift();
    }
  });
}

async function upgradeCoverViaYtMusic(trackKey, title, artist) {
  const query = `${title} ${artist}`.trim();
  if (!query) return;
  try {
    const results = await searchYouTubeMusic(query);
    if (lastSmtcTrackKey !== trackKey) return;
    const rawThumb = results.find((r) => r.thumbnail)?.thumbnail;
    if (!rawThumb) return;
    const hdUrl = rawThumb.replace(/=w\d+-h\d+[^&]*/i, '=w544-h544-l90-rj');
    const imgRes = await fetch(hdUrl, { signal: AbortSignal.timeout(5000) });
    if (!imgRes.ok) return;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (buf.length > 500 && lastSmtcTrackKey === trackKey) {
      nowPlayingCoverBuffer = buf;
      nowPlayingCoverMime = imgRes.headers.get('content-type') || 'image/jpeg';
      nowPlayingCoverRev += 1;
    }
  } catch {
    // keep SMTC thumbnail fallback cleanly
  }
}

function startSmtcWatcher() {
  if (process.platform !== 'win32') return;
  const child = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SMTC_WATCHER_SCRIPT],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  smtcProc = child;

  const rl = readline.createInterface({ input: child.stdout });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) return;
    try {
      const msg = JSON.parse(trimmed);
      const trackKey = msg.active ? `${msg.title || ''}|${msg.artist || ''}|${msg.album || ''}` : '';
      const trackChanged = trackKey !== lastSmtcTrackKey;
      lastSmtcTrackKey = trackKey;

      if (!msg.active) {
        nowPlayingCoverBuffer = null;
        ytmLiked = false;
      } else if (trackChanged) {
        ytmLiked = false;
        if (msg.thumbB64) {
          nowPlayingCoverBuffer = Buffer.from(msg.thumbB64, 'base64');
          nowPlayingCoverMime = msg.thumbMime || 'image/png';
          nowPlayingCoverRev += 1;
        } else {
          nowPlayingCoverBuffer = null;
          nowPlayingCoverRev += 1;
        }
        void upgradeCoverViaYtMusic(trackKey, msg.title || '', msg.artist || '');
      }

      nowPlayingState = {
        active: Boolean(msg.active),
        title: String(msg.title || ''),
        artist: String(msg.artist || ''),
        album: String(msg.album || ''),
        app: String(msg.app || ''),
        status: String(msg.status || 'Stopped'),
        posSec: Number(msg.posSec) || 0,
        durSec: Number(msg.durSec) || 0,
        updatedAt: Date.now(),
      };
    } catch {
      // ignore malformed line
    }
  });

  child.on('exit', () => {
    rl.close();
    if (smtcProc === child) {
      smtcProc = null;
      setTimeout(startSmtcWatcher, 3000);
    }
  });
}

startSmtcWatcher();
process.on('exit', () => {
  try {
    smtcProc?.kill();
  } catch {
    // ignore
  }
});

app.get('/api/health', async (_req, res) => {
  if (!cachedStremioPath) cachedStremioPath = await findExistingPath(STREMIO_CANDIDATES);
  if (!cachedYtDlpPath) cachedYtDlpPath = await detectYtDlp();
  res.json({
    ok: true,
    hostname: os.hostname(),
    uptimeSec: Math.round(os.uptime()),
    stremioInstalled: Boolean(cachedStremioPath),
    ytDlpInstalled: Boolean(cachedYtDlpPath),
  });
});

app.get('/api/telemetry', (_req, res) => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = totalMem - freeMem;
  res.json({
    hostname: os.hostname(),
    cpuPct: cpuPercent,
    cpuCores: os.cpus().length,
    cpuTempC,
    ramUsedGb: Number((usedMem / 1024 ** 3).toFixed(1)),
    ramTotalGb: Number((totalMem / 1024 ** 3).toFixed(1)),
    ramPct: Math.round((usedMem / totalMem) * 100),
    gpu: gpuInfo,
    topProcesses,
  });
});

app.post('/api/launch', async (req, res) => {
  const { target, url } = req.body || {};

  try {
    const result = await launchOnTvScreen(target, url);
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Échec du lancement.',
    });
  }
});

app.get('/api/displays', async (_req, res) => {
  const screens = await getDisplays(true);
  const target = await getTargetTvDisplay();
  res.json({ ok: true, screens, selectedIndex: target.index });
});

app.post('/api/displays/select', async (req, res) => {
  const idx = Number(req.body?.index);
  const screens = await getDisplays();
  if (!Number.isFinite(idx) || !screens.some((s) => s.index === idx)) {
    return res.status(400).json({ ok: false, error: 'Écran invalide.' });
  }
  await writeSecrets({ tvDisplayIndex: idx });
  res.json({ ok: true, selectedIndex: idx });
});

app.get('/api/motorsport', async (_req, res) => {
  const events = await getMotorsportEvents();
  res.json({ ok: true, events });
});

app.get('/api/remote/info', async (req, res) => {
  const lanIp = getLocalLanIp();
  const hostFromReq = req.headers.host || `${lanIp}:${PORT}`;
  const isLocalHost = /^localhost|^127\./i.test(hostFromReq);
  const remoteUrl = isLocalHost ? `http://${lanIp}:${PORT}/remote` : `http://${hostFromReq}/remote`;
  let qrSvg = '';
  try {
    qrSvg = await QRCode.toString(remoteUrl, {
      type: 'svg',
      margin: 1,
      width: 220,
      color: { dark: '#ffffff', light: '#00000000' },
    });
  } catch {
    qrSvg = '';
  }
  res.json({
    ok: true,
    lanIp,
    port: PORT,
    remoteUrl,
    qrSvg,
    clientsCount: remoteSseClients.size,
  });
});

app.get('/api/remote/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`data: ${JSON.stringify({ type: 'hello', ts: Date.now() })}\n\n`);

  remoteSseClients.add(res);
  const ping = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(ping);
      remoteSseClients.delete(res);
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(ping);
    remoteSseClients.delete(res);
  });
});

app.post('/api/remote/command', async (req, res) => {
  const { type, value, url } = req.body || {};
  try {
    if (['mode', 'theme', 'nav', 'screensaver', 'preset'].includes(type)) {
      broadcastRemoteEvent({ type, value, ts: Date.now() });
      return res.json({ ok: true, forwarded: true });
    }

    if (type === 'media_toggle') {
      if (nowPlayingState.active) {
        await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SMTC_CONTROL_SCRIPT, '-Action', 'toggle'],
          { timeout: 4000, windowsHide: true },
        );
      } else {
        await sendWinMediaKey('playpause');
      }
      broadcastRemoteEvent({ type: 'wake', ts: Date.now() });
      return res.json({ ok: true });
    }

    if (type === 'media_next') {
      if (nowPlayingState.active) {
        await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SMTC_CONTROL_SCRIPT, '-Action', 'next'],
          { timeout: 4000, windowsHide: true },
        );
      } else {
        await sendWinMediaKey('next');
      }
      return res.json({ ok: true });
    }

    if (type === 'media_prev') {
      if (nowPlayingState.active) {
        await execFileAsync(
          'powershell.exe',
          ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SMTC_CONTROL_SCRIPT, '-Action', 'prev'],
          { timeout: 4000, windowsHide: true },
        );
      } else {
        await sendWinMediaKey('prev');
      }
      return res.json({ ok: true });
    }

    if (type === 'volume_up') {
      await sendWinMediaKey('volup');
      return res.json({ ok: true });
    }
    if (type === 'volume_down') {
      await sendWinMediaKey('voldown');
      return res.json({ ok: true });
    }
    if (type === 'volume_mute') {
      await sendWinMediaKey('mute');
      return res.json({ ok: true });
    }

    if (type === 'media_like') {
      if (!isBridgeConnected() && bridgeWaiters.length === 0) {
        return res.json({ ok: false, bridgeConnected: false, error: 'Extension YT Music non connectée.' });
      }
      const outcome = await sendCommandToBridge('toggle_like');
      return res.json({ ok: Boolean(outcome.ok), bridgeConnected: true, liked: Boolean(outcome.liked) });
    }

    if (type === 'launch') {
      const result = await launchOnTvScreen(value, url);
      return res.json(result);
    }

    if (type === 'focus_tv') {
      await focusTvWindow();
      broadcastRemoteEvent({ type: 'wake', ts: Date.now() });
      return res.json({ ok: true });
    }

    return res.status(400).json({ ok: false, error: 'Commande inconnue.' });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur commande télécommande.',
    });
  }
});

app.get('/api/location/auto', async (_req, res) => {
  try {
    const loc = await detectIpLocation();
    res.json({ ok: true, ...loc });
  } catch {
    res.status(502).json({ ok: false, error: 'Géolocalisation indisponible.' });
  }
});

app.get('/api/location/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    return res.json({ ok: true, results: [] });
  }
  try {
    const r = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=fr&format=json`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!r.ok) {
      return res.status(502).json({ ok: false, results: [] });
    }
    const j = await r.json();
    const results = (j.results || []).map((item) => ({
      name: item.name,
      admin1: item.admin1 || '',
      country: item.country || '',
      lat: item.latitude,
      lon: item.longitude,
    }));
    res.json({ ok: true, results });
  } catch {
    res.status(502).json({ ok: false, results: [] });
  }
});

app.get('/api/weather', async (req, res) => {
  try {
    const rawLat = req.query.lat;
    const rawLon = req.query.lon;
    const rawName = String(req.query.name || '').trim();
    const parsedLat = rawLat !== undefined ? Number(rawLat) : NaN;
    const parsedLon = rawLon !== undefined ? Number(rawLon) : NaN;

    if (Number.isFinite(parsedLat) && Number.isFinite(parsedLon)) {
      const city = rawName || (await reverseGeocodeCity(parsedLat, parsedLon));
      const data = await getWeather(parsedLat, parsedLon, city);
      return res.json(data);
    }

    const loc = await detectIpLocation();
    const data = await getWeather(loc.lat, loc.lon, loc.city);
    res.json(data);
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur météo.',
    });
  }
});

app.get('/api/calendar', async (req, res) => {
  const icsUrl = String(req.query.icsUrl || '').trim();
  if (!/^https?:\/\//i.test(icsUrl)) {
    return res.status(400).json({ ok: false, error: 'URL .ics invalide.' });
  }
  try {
    const r = await fetch(icsUrl);
    if (!r.ok) throw new Error(`ICS HTTP ${r.status}`);
    const text = await r.text();
    const events = parseIcsEvents(text);
    return res.json({ ok: true, events });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Impossible de lire le calendrier.',
    });
  }
});

app.get('/api/ytmusic/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ ok: true, results: [] });

  try {
    const results = await searchYouTubeMusic(q);
    res.json({
      ok: true,
      ytDlpInstalled: Boolean(cachedYtDlpPath),
      results,
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Recherche YouTube Music indisponible.',
      results: [],
    });
  }
});

app.get('/api/ytmusic/stream/:videoId', async (req, res) => {
  const videoId = String(req.params.videoId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!videoId) return res.status(400).json({ ok: false, error: 'videoId invalide.' });

  if (!cachedYtDlpPath) cachedYtDlpPath = await detectYtDlp();
  if (!cachedYtDlpPath) {
    return res.status(501).json({
      ok: false,
      needsYtDlp: true,
      watchUrl: `https://music.youtube.com/watch?v=${videoId}`,
      error: 'yt-dlp absent : ouverture sur music.youtube.com + Capture YT Music recommandée.',
    });
  }

  try {
    const { stdout } = await execFileAsync(
      cachedYtDlpPath,
      ['-f', 'bestaudio', '-g', `https://music.youtube.com/watch?v=${videoId}`],
      { timeout: 10000 },
    );
    const streamUrl = stdout.trim().split(/\r?\n/)[0];
    if (!streamUrl) throw new Error('Flux audio introuvable.');
    const upstream = await fetch(streamUrl);
    if (!upstream.ok || !upstream.body) throw new Error(`Stream HTTP ${upstream.status}`);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'audio/webm');
    res.setHeader('Access-Control-Allow-Origin', '*');
    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (err) {
    if (!res.headersSent) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Erreur flux YT Music.',
      });
    } else {
      res.end();
    }
  }
});

app.get('/api/state', async (_req, res) => {
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf-8');
    res.json({ ok: true, state: JSON.parse(raw) });
  } catch {
    res.json({ ok: true, state: null });
  }
});

app.put('/api/state', async (req, res) => {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(STATE_FILE, JSON.stringify(req.body ?? {}, null, 2), 'utf-8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : 'Save failed' });
  }
});

app.get('/api/finscope/summary', async (req, res) => {
  const refresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const result = await fetchFinscopeSummary(null, refresh);
  res.json(result);
});

app.post('/api/finscope/pin', async (req, res) => {
  const pin = String(req.body?.pin || '').trim();
  if (!pin) {
    return res.status(400).json({ ok: false, needsPin: true, error: 'Code PIN requis.' });
  }
  const result = await fetchFinscopeSummary(pin, true);
  if (result.ok) {
    await writeSecrets({ finscopePin: pin });
    return res.json(result);
  }
  if (result.needsPin) {
    return res.status(401).json({ ok: false, needsPin: true, error: 'Code PIN FinScope incorrect.' });
  }
  return res.status(result.wakingUp ? 503 : 502).json(result);
});

app.delete('/api/finscope/pin', async (_req, res) => {
  await writeSecrets({ finscopePin: '' });
  finscopeCache = { ts: 0, data: null };
  res.json({ ok: true });
});

app.get('/api/now-playing', (_req, res) => {
  let livePos = Number(nowPlayingState.posSec) || 0;
  if (nowPlayingState.active && nowPlayingState.status === 'Playing') {
    livePos += Math.max(0, (Date.now() - nowPlayingState.updatedAt) / 1000);
    if (nowPlayingState.durSec > 0) {
      livePos = Math.min(nowPlayingState.durSec, livePos);
    }
  }
  res.json({
    ok: true,
    ...nowPlayingState,
    posSec: Number(livePos.toFixed(1)),
    liked: ytmLiked,
    bridgeConnected: isBridgeConnected(),
    coverUrl: nowPlayingCoverBuffer ? `/api/now-playing/cover?v=${nowPlayingCoverRev}` : null,
  });
});

app.get('/api/ytmusic/bridge/next-command', (req, res) => {
  ytmBridgeLastSeen = Date.now();

  if (queuedBridgeCommands.length > 0) {
    const nextCmd = queuedBridgeCommands.shift();
    return res.json(nextCmd);
  }

  let finished = false;
  const finish = (data) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    const idx = bridgeWaiters.indexOf(entry);
    if (idx >= 0) bridgeWaiters.splice(idx, 1);
    res.json(data);
  };

  const entry = { resolve: finish };
  const timer = setTimeout(() => finish({ cmd: null }), 20000);
  bridgeWaiters.push(entry);

  req.on('close', () => {
    finished = true;
    clearTimeout(timer);
    const idx = bridgeWaiters.indexOf(entry);
    if (idx >= 0) bridgeWaiters.splice(idx, 1);
  });
});

app.post('/api/ytmusic/bridge/state', (req, res) => {
  ytmBridgeLastSeen = Date.now();
  ytmLiked = Boolean(req.body?.liked);
  res.json({ ok: true, liked: ytmLiked });
});

app.post('/api/ytmusic/bridge/result', (req, res) => {
  ytmBridgeLastSeen = Date.now();
  const { id, ok, liked, error } = req.body || {};
  if (ok) {
    ytmLiked = Boolean(liked);
  }
  const pending = id ? pendingCmdResolvers.get(id) : null;
  if (pending) {
    clearTimeout(pending.timer);
    pendingCmdResolvers.delete(id);
    pending.resolve({ ok: Boolean(ok), liked: Boolean(liked), error });
  }
  res.json({ ok: true });
});

app.post('/api/now-playing/like', async (_req, res) => {
  if (!isBridgeConnected() && bridgeWaiters.length === 0) {
    return res.json({
      ok: false,
      bridgeConnected: false,
      liked: ytmLiked,
      error: 'Extension YT Music non connectée.',
    });
  }

  const outcome = await sendCommandToBridge('toggle_like');
  return res.json({
    ok: Boolean(outcome.ok),
    bridgeConnected: true,
    liked: Boolean(outcome.liked),
    error: outcome.error,
  });
});

app.get('/api/now-playing/cover', (_req, res) => {
  if (!nowPlayingCoverBuffer) {
    return res.status(404).end();
  }
  res.setHeader('Content-Type', nowPlayingCoverMime || 'image/png');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.send(nowPlayingCoverBuffer);
});

app.post('/api/now-playing/control', async (req, res) => {
  const action = String(req.body?.action || '').trim();
  if (!['toggle', 'next', 'prev', 'seek'].includes(action)) {
    return res.status(400).json({ ok: false, error: 'Action invalide.' });
  }
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SMTC_CONTROL_SCRIPT, '-Action', action];
  let seekPos = null;
  if (action === 'seek') {
    const rawPos = Number(req.body?.positionSec);
    if (!Number.isFinite(rawPos) || rawPos < 0) {
      return res.status(400).json({ ok: false, error: 'positionSec invalide.' });
    }
    seekPos = Math.max(0, rawPos);
    if (nowPlayingState.durSec > 0) {
      seekPos = Math.min(nowPlayingState.durSec, seekPos);
    }
    args.push('-PositionSec', String(seekPos));
  }
  try {
    await execFileAsync('powershell.exe', args, { timeout: 5000, windowsHide: true });
    if (action === 'seek' && seekPos !== null) {
      nowPlayingState = {
        ...nowPlayingState,
        posSec: seekPos,
        updatedAt: Date.now(),
      };
    }
    return res.json({ ok: true, posSec: seekPos ?? nowPlayingState.posSec });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur contrôle SMTC.',
    });
  }
});

// Serve compiled client/dist for standalone TV OS & /remote hosting
app.use(express.static(CLIENT_DIST));
app.get(/^\/(?!api\/).*/, async (req, res, next) => {
  try {
    await fs.access(path.join(CLIENT_DIST, 'index.html'));
    res.sendFile('index.html', { root: CLIENT_DIST });
  } catch {
    next();
  }
});

app.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalLanIp();
  console.log(`[TV OS Server] running on http://0.0.0.0:${PORT} (LAN: http://${ip}:${PORT})`);
  console.log(`[TV OS Server] Remote phone UI: http://${ip}:${PORT}/remote`);
  console.log(`[TV OS Server] Stremio desktop: ${cachedStremioPath || 'not found (web fallback)'}`);
  console.log(`[TV OS Server] Browser app host: ${cachedBrowserPath || 'system default'}`);
  console.log(`[TV OS Server] yt-dlp: ${cachedYtDlpPath || 'not found'}`);
});
