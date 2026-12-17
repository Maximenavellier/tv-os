import { useState } from 'react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import { daysRemaining, formatShortFrDate, getWidgetShape, type WidgetProps } from './widgetUtils';

export function MotorsportWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { motorsport } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);

  const nextF1 = motorsport.find((e) => e.series === 'F1');
  const nextWrc = motorsport.find((e) => e.series === 'WRC');
  const featured = [nextF1, nextWrc].filter((x): x is NonNullable<typeof x> => Boolean(x));
  const list = shape === 'large' || shape === 'tall' ? motorsport.slice(0, 4) : featured;

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-white/45">
          Motorsport · F1 & WRC
        </span>
        <span className="text-[11px] text-white/35">Prochaines manches</span>
      </div>

      {list.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center text-xs text-white/45">
          Chargement calendrier F1 & WRC...
        </div>
      ) : (
        <div
          className={`grid min-h-0 flex-1 gap-2 ${
            shape === 'wide' ? 'grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {list.map((ev) => {
            const left = daysRemaining(ev.dateIso);
            const badgeColor = ev.series === 'F1' ? 'text-rose-400' : 'text-amber-300';
            return (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[10px] font-semibold ${badgeColor}`}>
                      {ev.series}
                    </span>
                    <span className="truncate text-xs font-medium text-white">{ev.name}</span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-white/45">
                    {ev.location} · {formatShortFrDate(ev.dateIso)} ({ev.timeText})
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium text-white tabular-nums">
                  {left === 0 ? 'Auj.' : `J-${left}`}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MotorsportDetailModal() {
  const { motorsport } = useTvOsState();
  const [filter, setFilter] = useState<'ALL' | 'F1' | 'WRC'>('ALL');
  const filtered = motorsport.filter((e) => filter === 'ALL' || e.series === filter);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center gap-2">
        {(['ALL', 'F1', 'WRC'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition ${
              filter === tab
                ? 'bg-white text-black'
                : 'border border-white/12 bg-white/[0.04] text-white/70 hover:bg-white/10'
            }`}
          >
            {tab === 'ALL' ? 'Tout (F1 + WRC)' : tab === 'F1' ? 'Formule 1' : 'WRC Rallye'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {filtered.map((ev) => {
          const left = daysRemaining(ev.dateIso);
          return (
            <div
              key={ev.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      ev.series === 'F1' ? 'text-rose-400' : 'text-amber-300'
                    }`}
                  >
                    {ev.series}
                  </span>
                  <p className="truncate font-medium text-white">{ev.name}</p>
                </div>
                <p className="mt-1 truncate text-xs text-white/50">
                  {ev.circuit} · {ev.location} · {formatShortFrDate(ev.dateIso)} à {ev.timeText}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 font-mono text-xs font-medium text-white tabular-nums">
                {left === 0 ? 'Aujourd’hui' : `J-${left}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
