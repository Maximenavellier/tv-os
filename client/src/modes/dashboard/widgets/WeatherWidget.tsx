import { useEffect, useState } from 'react';
import { Droplets, LocateFixed, MapPin, Search, Wind } from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import { formatShortFrDate, getWeatherMeta, getWidgetShape, type WidgetProps } from './widgetUtils';

interface GeoSearchItem {
  name: string;
  admin1: string;
  country: string;
  lat: number;
  lon: number;
}

export function WeatherWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { weather } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);

  if (!weather) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-xs text-white/50">
        Chargement météo...
      </div>
    );
  }

  const { Icon, label, color } = getWeatherMeta(weather.current.weatherCode);

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col justify-between gap-2 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-medium tracking-wide text-white/45">{weather.location}</span>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className={`${rowSpan <= 1 ? 'text-4xl' : 'text-5xl'} font-light tracking-tight text-white tabular-nums`}>
              {weather.current.tempC}°
            </span>
            <span className="text-xs text-white/55">{label}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <Icon className="h-8 w-8 opacity-90" style={{ color }} />
        </div>
      </div>

      {/* Middle 3-Metric Strip (Fills vertical space with real data) */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-center">
        <div>
          <p className="text-[10px] text-white/40">Ressenti</p>
          <p className="text-xs font-medium text-white tabular-nums">{weather.current.feelsLikeC}°</p>
        </div>
        <div className="border-x border-white/[0.06]">
          <p className="text-[10px] text-white/40">Vent</p>
          <p className="flex items-center justify-center gap-1 text-xs font-medium text-white tabular-nums">
            <Wind className="h-3 w-3 text-white/45" />
            {weather.current.windKmh}
          </p>
        </div>
        <div>
          <p className="text-[10px] text-white/40">Nuages</p>
          <p className="text-xs font-medium text-white tabular-nums">{weather.current.cloudCoverPct}%</p>
        </div>
      </div>

      {/* Adapt forecast density to widget height/width */}
      {(shape === 'tall' || shape === 'large') && (() => {
        const days = weather.daily.slice(0, 5);
        const absMin = Math.min(...days.map((d) => d.tempMin));
        const absMax = Math.max(...days.map((d) => d.tempMax));
        const span = Math.max(1, absMax - absMin);
        return (
          <div className="flex min-h-0 flex-1 flex-col justify-between border-t border-white/[0.06] pt-2.5">
            {days.map((day, i) => {
              const dMeta = getWeatherMeta(day.weatherCode);
              const DIcon = dMeta.Icon;
              const leftPct = ((day.tempMin - absMin) / span) * 100;
              const widthPct = Math.max(14, ((day.tempMax - day.tempMin) / span) * 100);
              return (
                <div key={day.date} className="flex items-center gap-2 text-xs">
                  <span className="w-[74px] shrink-0 truncate capitalize text-white/65">
                    {i === 0 ? 'Aujourd’hui' : formatShortFrDate(day.date)}
                  </span>
                  <div className="flex w-14 shrink-0 items-center gap-1.5">
                    <DIcon className="h-3.5 w-3.5 opacity-85" style={{ color: dMeta.color }} />
                    <span className="flex items-center gap-0.5 text-[10px] text-white/45 tabular-nums">
                      <Droplets className="h-2.5 w-2.5" />
                      {day.precipProb}%
                    </span>
                  </div>
                  <span className="w-6 shrink-0 text-right font-mono text-[11px] text-white/45 tabular-nums">
                    {day.tempMin}°
                  </span>
                  <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-400/75 to-amber-300/85"
                      style={{ left: `${leftPct}%`, width: `${Math.min(100 - leftPct, widthPct)}%` }}
                    />
                  </div>
                  <span className="w-7 shrink-0 text-right font-mono text-[11px] font-medium text-white tabular-nums">
                    {day.tempMax}°
                  </span>
                </div>
              );
            })}
          </div>
        );
      })()}

      {shape === 'wide' && rowSpan >= 2 && (
        <div className="mt-1 grid grid-cols-5 gap-2 border-t border-white/[0.06] pt-2">
          {weather.daily.slice(0, 5).map((day, i) => {
            const dMeta = getWeatherMeta(day.weatherCode);
            const DIcon = dMeta.Icon;
            return (
              <div key={day.date} className="flex flex-col items-center text-[11px]">
                <span className="text-white/45">
                  {i === 0 ? 'Auj' : new Date(day.date).toLocaleDateString('fr-FR', { weekday: 'short' })}
                </span>
                <DIcon className="my-1 h-4 w-4 opacity-85" style={{ color: dMeta.color }} />
                <span className="font-mono text-white/80 tabular-nums">{day.tempMax}°</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function WeatherDetailModal() {
  const { weather, weatherLocation, setWeatherLocation, detectBrowserLocation } = useTvOsState();
  const [cityQuery, setCityQuery] = useState('');
  const [results, setResults] = useState<GeoSearchItem[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const q = cityQuery.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let active = true;
    setSearching(true);
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/location/search?q=${encodeURIComponent(q)}`);
        if (res.ok && active) {
          const j = await res.json();
          setResults(Array.isArray(j.results) ? j.results : []);
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 260);
    return () => {
      active = false;
      window.clearTimeout(id);
    };
  }, [cityQuery]);

  if (!weather) return <p className="text-sm text-white/60">Météo indisponible.</p>;

  const cur = getWeatherMeta(weather.current.weatherCode);
  const CurIcon = cur.Icon;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Real Location Controls (Auto GPS/IP or Manual City) */}
      <div className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <MapPin className="h-4 w-4 text-white/65" />
            <span className="font-medium text-white">{weather.location}</span>
            <span className="rounded-full border border-white/12 bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/65">
              {weatherLocation?.mode === 'manual' ? 'Manuel' : 'Auto'}
            </span>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => void detectBrowserLocation()}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white transition hover:border-white/25 hover:bg-white/[0.1]"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>Ma position</span>
            </button>

            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Changer de ville..."
                className="w-full rounded-xl border border-white/10 bg-[#0A0C10] py-1.5 pr-3 pl-8 text-xs text-white placeholder-white/35 outline-none focus:border-white/30"
              />
            </div>
          </div>
        </div>

        {(results.length > 0 || searching) && cityQuery.trim().length >= 2 && (
          <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-white/12 bg-[#0C0E13] p-1">
            {searching && results.length === 0 ? (
              <p className="px-3 py-2 text-xs text-white/45">Recherche...</p>
            ) : (
              results.map((item) => (
                <button
                  key={`${item.name}-${item.lat}-${item.lon}`}
                  type="button"
                  onClick={() => {
                    setWeatherLocation({
                      mode: 'manual',
                      name: item.name,
                      lat: item.lat,
                      lon: item.lon,
                    });
                    setCityQuery('');
                    setResults([]);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-white/85 transition hover:bg-white/10"
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="text-[11px] text-white/45">
                    {[item.admin1, item.country].filter(Boolean).join(', ')}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <div>
          <p className="text-sm text-white/55">{weather.location} · Conditions actuelles</p>
          <div className="mt-2 flex items-baseline gap-4">
            <span className="text-6xl font-extrabold text-white">{weather.current.tempC}°C</span>
            <span className="text-lg text-white/70">{cur.label}</span>
          </div>
          <p className="mt-2 text-sm text-white/60">
            Ressenti {weather.current.feelsLikeC}°C · Vent {weather.current.windKmh} km/h · Couverture nuageuse {weather.current.cloudCoverPct}%
          </p>
        </div>
        <CurIcon className="h-20 w-20" style={{ color: cur.color }} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
        {weather.daily.map((day, i) => {
          const m = getWeatherMeta(day.weatherCode);
          const Icon = m.Icon;
          return (
            <div
              key={day.date}
              className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center"
            >
              <span className="text-sm font-semibold capitalize text-white">
                {i === 0 ? 'Aujourd’hui' : formatShortFrDate(day.date)}
              </span>
              <Icon className="h-10 w-10" style={{ color: m.color }} />
              <span className="text-xs text-white/60">{m.label}</span>
              <div className="font-tech-mono text-sm">
                <span className="text-white/55">{day.tempMin}°</span> /{' '}
                <strong className="text-white">{day.tempMax}°</strong>
              </div>
              <span className="text-xs text-sky-300">Pluie {day.precipProb}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
