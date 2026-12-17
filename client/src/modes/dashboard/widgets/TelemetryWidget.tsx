import { useTvOsState } from '../../../hooks/useTvOsState';
import { getWidgetShape, type WidgetProps } from './widgetUtils';

function MeterBar({ pct, warnAt = 85 }: { pct: number; warnAt?: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const fill =
    clamped >= warnAt
      ? 'bg-rose-400'
      : clamped >= warnAt - 15
        ? 'bg-amber-400'
        : 'bg-white/80';

  return (
    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
      <div className={`h-full rounded-full transition-all duration-300 ${fill}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function TelemetryWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { telemetry, serverOnline } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);

  if (!serverOnline || !telemetry) {
    return (
      <div className="flex h-full flex-col justify-between p-4">
        <span className="text-[11px] font-medium tracking-wide text-white/45">PC Fixe</span>
        <p className="text-xs text-white/45">
          Serveur local Node (`:4321`) non détecté.
        </p>
      </div>
    );
  }

  const tempVal = telemetry.gpu.tempC ?? telemetry.cpuTempC;
  const hot = tempVal !== null && tempVal >= 78;
  const topProc = telemetry.topProcesses[0];

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2.5 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between text-xs">
        <span className="truncate text-[11px] font-medium tracking-wide text-white/45">
          PC Fixe · {telemetry.hostname}
        </span>
        <div className="flex items-center gap-2.5">
          {topProc && (
            <span className="hidden truncate text-[11px] text-white/35 sm:inline">
              Top : {topProc.name} ({topProc.memMb} Mo)
            </span>
          )}
          {tempVal !== null && (
            <span
              className={`shrink-0 font-mono text-[11px] font-medium tabular-nums ${
                hot ? 'text-rose-400' : 'text-white/75'
              }`}
            >
              {tempVal}°C
            </span>
          )}
        </div>
      </div>

      <div className={`grid min-h-0 flex-1 gap-2.5 ${shape === 'wide' ? 'grid-cols-3' : 'grid-cols-2'}`}>
        <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
          <div className="flex items-center justify-between text-[11px] text-white/45">
            <span>CPU</span>
            <span>{telemetry.cpuCores} threads</span>
          </div>
          <p className="text-2xl font-light text-white tabular-nums">{telemetry.cpuPct}%</p>
          <MeterBar pct={telemetry.cpuPct} />
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
          <div className="flex items-center justify-between text-[11px] text-white/45">
            <span>RAM</span>
            <span>{telemetry.ramTotalGb} Go</span>
          </div>
          <p className="text-2xl font-light text-white tabular-nums">{telemetry.ramPct}%</p>
          <MeterBar pct={telemetry.ramPct} />
        </div>

        {shape === 'wide' && (
          <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
            <div className="flex items-center justify-between text-[11px] text-white/45">
              <span>{telemetry.gpu.available ? 'GPU' : 'Mémoire'}</span>
              <span>{telemetry.gpu.available ? `${telemetry.gpu.tempC ?? '--'}°C` : 'Utilisée'}</span>
            </div>
            <p className="text-2xl font-light text-white tabular-nums">
              {telemetry.gpu.available ? `${telemetry.gpu.loadPct ?? 0}%` : `${telemetry.ramUsedGb} Go`}
            </p>
            <MeterBar
              pct={
                telemetry.gpu.available
                  ? telemetry.gpu.loadPct ?? 0
                  : telemetry.ramPct
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function TelemetryDetailModal() {
  const { telemetry } = useTvOsState();
  if (!telemetry) {
    return <p className="text-sm text-white/60">Serveur télémétrie local hors ligne.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-xs text-white/45">Processeur ({telemetry.cpuCores} threads)</p>
          <p className="mt-2 text-4xl font-light text-white tabular-nums">
            {telemetry.cpuPct}%
          </p>
          {telemetry.cpuTempC !== null && (
            <p className="mt-1 text-xs text-white/55">Température : {telemetry.cpuTempC}°C</p>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-xs text-white/45">Mémoire vive (RAM)</p>
          <p className="mt-2 text-4xl font-light text-white tabular-nums">
            {telemetry.ramPct}%
          </p>
          <p className="mt-1 text-xs text-white/55">
            {telemetry.ramUsedGb} Go / {telemetry.ramTotalGb} Go
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className="text-xs text-white/45">Carte graphique (GPU)</p>
          <p className="mt-2 text-4xl font-light text-white tabular-nums">
            {telemetry.gpu.available ? `${telemetry.gpu.tempC ?? '--'}°C` : 'N/A'}
          </p>
          <p className="mt-1 truncate text-xs text-white/55">
            {telemetry.gpu.available
              ? `${telemetry.gpu.name} · Charge ${telemetry.gpu.loadPct}%`
              : 'nvidia-smi non détecté'}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h3 className="mb-3 text-xs font-medium tracking-wider text-white/45 uppercase">
          Processus les plus gourmands en RAM
        </h3>
        {telemetry.topProcesses.length === 0 ? (
          <p className="text-xs text-white/50">Collecte en cours...</p>
        ) : (
          <div className="space-y-2">
            {telemetry.topProcesses.map((proc, idx) => (
              <div
                key={`${proc.name}-${idx}`}
                className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-white">{proc.name}</span>
                <span className="font-mono text-xs text-white/70 tabular-nums">
                  {proc.memMb} Mo
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
