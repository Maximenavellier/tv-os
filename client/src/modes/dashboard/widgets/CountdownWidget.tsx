import { useTvOsState } from '../../../hooks/useTvOsState';
import { daysRemaining, getWidgetShape, type WidgetProps } from './widgetUtils';

export function CountdownWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { data } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <span className="text-[11px] font-medium tracking-wide text-white/45">
        Échéances
      </span>

      <div
        className={`grid min-h-0 flex-1 gap-1.5 ${
          shape === 'tall' || shape === 'compact' ? 'grid-cols-1' : 'grid-cols-3'
        }`}
      >
        {data.countdowns.slice(0, 3).map((c) => {
          const left = daysRemaining(c.dateIso);
          return (
            <div
              key={c.id}
              className={`flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-1.5 ${
                shape === 'wide' || shape === 'large' ? 'sm:flex-col sm:items-start sm:py-2' : ''
              }`}
            >
              <span className="truncate text-xs text-white/70">{c.label}</span>
              <span className="shrink-0 font-mono text-xs font-semibold text-white tabular-nums">
                {!Number.isFinite(left) ? '--' : left < 0 ? 'Passé' : left === 0 ? 'Jour J' : `J-${left}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CountdownDetailModal() {
  const { data, updateCountdown } = useTvOsState();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <p className="text-sm text-white/65">
        Personnalise tes 3 dates clés affichées en permanence sur le Dashboard TV :
      </p>
      {data.countdowns.map((c, idx) => {
        const left = daysRemaining(c.dateIso);
        return (
          <div
            key={c.id}
            className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
          >
            <span className="font-tech-mono text-xs text-white/45">#{idx + 1}</span>
            <input
              type="text"
              value={c.label}
              onChange={(e) => updateCountdown(c.id, { label: e.target.value })}
              className="min-w-[160px] flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
            />
            <input
              type="date"
              value={/^\d{4}-\d{2}-\d{2}/.test(c.dateIso) ? c.dateIso.slice(0, 10) : ''}
              onChange={(e) => {
                if (e.target.value) {
                  updateCountdown(c.id, { dateIso: `${e.target.value}T09:00:00+01:00` });
                }
              }}
              className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
            />
            <span className="w-20 text-right font-mono text-base font-semibold text-white tabular-nums">
              {!Number.isFinite(left) ? '--' : left < 0 ? 'Passé' : left === 0 ? 'Jour J' : `J-${left}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}
