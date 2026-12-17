import { getMoonInfo, getUpcomingAstroEvents } from '../../../core/astronomy/astroCalc';
import { useTvOsState } from '../../../hooks/useTvOsState';
import { daysRemaining, formatShortFrDate, getWidgetShape, type WidgetProps } from './widgetUtils';

function MoonSvg({ phaseRatio, size = 44 }: { phaseRatio: number; size?: number }) {
  // Crisp pale-silver lunar illumination depiction
  const litOnRight = phaseRatio <= 0.5;
  const rx = Math.abs(Math.cos(phaseRatio * Math.PI * 2)) * 20;
  const sweep = phaseRatio < 0.25 || (phaseRatio > 0.5 && phaseRatio < 0.75) ? 0 : 1;

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className="shrink-0">
      <circle cx="24" cy="24" r="20" fill="#161922" stroke="rgba(255,255,255,0.16)" strokeWidth="1.25" />
      <path
        d={
          litOnRight
            ? `M 24 4 A 20 20 0 0 1 24 44 A ${rx} 20 0 0 ${sweep} 24 4 Z`
            : `M 24 4 A 20 20 0 0 0 24 44 A ${rx} 20 0 0 ${sweep === 1 ? 0 : 1} 24 4 Z`
        }
        fill="#EAEFF7"
      />
    </svg>
  );
}

export function AstroWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { weather } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);
  const moon = getMoonInfo();
  const events = getUpcomingAstroEvents().slice(0, shape === 'tall' || shape === 'large' ? 3 : 1);

  const cloudPct = weather?.astroSky.avgEveningCloudPct ?? weather?.current.cloudCoverPct ?? null;
  const clarityPct = cloudPct !== null ? Math.max(0, 100 - cloudPct) : null;
  const skyLabel = weather?.astroSky.qualityLabel ?? 'En attente météo';

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-3 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[11px] font-medium tracking-wide text-white/45">
            Astronomie{weather?.location ? ` · ${weather.location}` : ''}
          </span>
          <p className="mt-0.5 truncate text-lg font-medium text-white">{moon.phaseName}</p>
          <p className="text-xs text-white/50 tabular-nums">
            {moon.illuminationPct}% · Pleine Lune {formatShortFrDate(moon.nextFullMoon.toISOString())}
          </p>
        </div>
        <MoonSvg phaseRatio={moon.phaseRatio} size={46} />
      </div>

      {/* Evening Sky Clarity + 19h-23h Cloud Timeline */}
      <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-white/55">Ciel ce soir</span>
          <span className="font-medium text-white tabular-nums">
            {clarityPct !== null ? `${clarityPct}% clair` : skyLabel}
          </span>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-white/80 transition-all"
            style={{ width: `${clarityPct ?? 0}%` }}
          />
        </div>
        {(shape === 'tall' || shape === 'large') && weather?.astroSky.eveningHours && weather.astroSky.eveningHours.length > 0 && (
          <div className="mt-2.5 grid grid-cols-5 gap-1.5 border-t border-white/[0.06] pt-2 text-center">
            {weather.astroSky.eveningHours.map((h) => (
              <div key={h.hour}>
                <p className="text-[10px] text-white/40">{h.hour}</p>
                <p className="font-mono text-[11px] font-medium text-white/80 tabular-nums">
                  {100 - h.cloudPct}%
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Upcoming Astro Events */}
      {(shape === 'tall' || shape === 'large' || shape === 'wide') && (
        <div className="flex min-h-0 flex-1 flex-col justify-between border-t border-white/[0.06] pt-2.5">
          {events.map((ev) => {
            const dLeft = daysRemaining(ev.dateIso);
            return (
              <div key={ev.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-white/75">{ev.title}</span>
                <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] font-medium text-white/75 tabular-nums">
                  {dLeft === 0 ? 'Auj.' : `J-${dLeft}`}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AstroDetailModal() {
  const { weather } = useTvOsState();
  const moon = getMoonInfo();
  const events = getUpcomingAstroEvents();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-white/10 bg-white/[0.04] p-6">
        <div className="flex items-center gap-5">
          <MoonSvg phaseRatio={moon.phaseRatio} size={76} />
          <div>
            <p className="text-xs font-medium text-white/45">Cycle lunaire actuel</p>
            <h3 className="mt-1 text-3xl font-semibold text-white">{moon.phaseName}</h3>
            <p className="mt-1 text-sm text-white/60">
              Illumination {moon.illuminationPct}% · Prochaine Pleine Lune le {formatShortFrDate(moon.nextFullMoon.toISOString())}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/35 px-4 py-3 text-right">
          <p className="text-xs text-white/45">
            Qualité du ciel ce soir{weather?.location ? ` (${weather.location})` : ''}
          </p>
          <p className="mt-1 text-lg font-medium text-white">
            {weather?.astroSky.qualityLabel ?? 'Données météo indisponibles'}
          </p>
          {weather && (
            <p className="text-xs text-white/55">
              Couverture nuageuse moyenne : {weather.astroSky.avgEveningCloudPct}%
            </p>
          )}
        </div>
      </div>

      {weather && weather.astroSky.eveningHours.length > 0 && (
        <div className="grid grid-cols-5 gap-2">
          {weather.astroSky.eveningHours.map((h) => (
            <div
              key={h.hour}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center"
            >
              <p className="font-tech-mono text-xs text-white/60">{h.hour}</p>
              <p className="mt-1 text-lg font-bold text-white">{h.cloudPct}%</p>
              <p className="text-[11px] text-white/50">nuages</p>
            </div>
          ))}
        </div>
      )}

      <div>
        <h4 className="mb-3 text-sm font-bold tracking-wider text-white/65 uppercase">
          Prochains événements astronomiques & passages ISS
        </h4>
        <div className="space-y-2.5">
          {events.map((ev) => {
            const dLeft = daysRemaining(ev.dateIso);
            return (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
              >
                <div>
                  <p className="font-semibold text-white">{ev.title}</p>
                  <p className="text-xs text-white/60">
                    {formatShortFrDate(ev.dateIso)} · {ev.detail}
                  </p>
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 font-mono text-xs font-medium text-white/80">
                  {dLeft === 0 ? 'Aujourd’hui' : `J-${dLeft}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
