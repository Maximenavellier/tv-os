import { useId, useState } from 'react';
import {
  ArrowUpRight,
  Lock,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Unplug,
} from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import type { FinScopeCurvePoint } from '../../../types/tvos';
import { getWidgetShape, type WidgetProps } from './widgetUtils';

function FinScopeCurve({
  points,
  positive,
  height = 78,
}: {
  points: FinScopeCurvePoint[];
  positive: boolean;
  height?: number;
}) {
  const gradId = useId();
  if (points.length < 2) return null;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(0.01, max - min);
  const w = 360;
  const h = height;

  const coords = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - 6 - ((v - min) / span) * (h - 12);
    return { x, y };
  });

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath = `M 0,${h} L ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' L ')} L ${w},${h} Z`;
  const stroke = positive ? '#34d399' : '#fb7185';

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="h-full w-full overflow-visible"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={linePoints}
      />
    </svg>
  );
}

function formatEur(val: number, decimals = 0): string {
  return `${val.toLocaleString('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} €`;
}

export function PortfolioWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { finscope, refreshFinscope, submitFinscopePin } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);

  const [pinInput, setPinInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!pinInput.trim() || submitting) return;
    setSubmitting(true);
    setPinError(null);
    const res = await submitFinscopePin(pinInput.trim());
    setSubmitting(false);
    if (!res.ok) {
      setPinError(res.error || 'PIN invalide.');
    } else {
      setPinInput('');
    }
  };

  if (finscope.status === 'loading' || finscope.status === 'waking') {
    return (
      <div
        onClick={(e) => {
          if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
        }}
        className={`flex h-full flex-col justify-between p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium tracking-wide text-white/45">FinScope</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void refreshFinscope(true);
            }}
            className="cursor-pointer rounded-full p-1 text-white/40 hover:bg-white/10 hover:text-white"
            title="Actualiser FinScope"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="h-7 w-32 animate-pulse rounded-lg bg-white/[0.07]" />
          <p className="text-xs text-white/45">
            {finscope.status === 'waking'
              ? 'Réveil du backend Render FinScope...'
              : 'Connexion à FinScope...'}
          </p>
        </div>

        <div className="h-8 w-full animate-pulse rounded-lg bg-white/[0.04]" />
      </div>
    );
  }

  if (finscope.status === 'needs_pin' || finscope.status === 'error' || !finscope.data) {
    return (
      <div
        onClick={(e) => {
          if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
        }}
        className={`flex h-full flex-col justify-between p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
      >
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium tracking-wide text-white/45">FinScope</span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/50">
            <Lock className="h-2.5 w-2.5" />
            PIN requis
          </span>
        </div>

        <div className="my-auto space-y-2">
          <p className="text-sm font-medium text-white">Connecter FinScope Live</p>
          <p className="text-xs leading-relaxed text-white/50">
            {finscope.error
              ? finscope.error
              : 'Entre ton code PIN une fois pour synchroniser ton portefeuille.'}
          </p>

          <form
            onSubmit={(e) => void handlePinSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Code PIN"
              className="min-w-0 flex-1 rounded-lg border border-white/12 bg-black/45 px-2.5 py-1.5 text-xs text-white outline-none focus:border-white/35"
            />
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-black transition hover:brightness-90 disabled:opacity-50"
            >
              {submitting ? '...' : 'Connecter'}
            </button>
          </form>
          {pinError && <p className="text-[11px] text-rose-400">{pinError}</p>}
        </div>

        <span className="text-[11px] text-white/35">finscope-blue.vercel.app</span>
      </div>
    );
  }

  const live = finscope.data;
  const dayPositive = live.dayPnlPct >= 0;
  const monthPositive = live.perf1mPct >= 0;
  const totalPositive = live.totalPnlPct >= 0;

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2.5 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium tracking-wide text-white/45">FinScope</span>
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="Live connecté" />
          {live.watchlistAlertsCount > 0 && (
            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-white/75">
              {live.watchlistAlertsCount} alerte{live.watchlistAlertsCount > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[11px] font-medium tabular-nums ${totalPositive ? 'text-emerald-400/80' : 'text-rose-400/80'}`}>
            P&L {totalPositive ? '+' : ''}{formatEur(live.totalPnlEur)}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void refreshFinscope(true);
            }}
            className="cursor-pointer rounded-full p-1 text-white/35 transition hover:bg-white/10 hover:text-white"
            title="Actualiser"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Hero Valuation Row */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="text-4xl font-light tracking-tight text-white tabular-nums">
          {formatEur(live.totalValueEur)}
        </div>
        <div className="flex items-center gap-3 text-xs tabular-nums">
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              dayPositive ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {dayPositive ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )}
            {dayPositive ? '+' : ''}
            {live.dayPnlPct.toFixed(2)}% auj.
          </span>
          <span className={monthPositive ? 'text-emerald-400/85' : 'text-rose-400/85'}>
            {monthPositive ? '+' : ''}
            {live.perf1mPct.toFixed(1)}% 1M
          </span>
        </div>
      </div>

      {/* Full-Width Performance Curve */}
      {live.curve.length >= 2 && (
        <div className="flex min-h-[58px] flex-1 flex-col justify-center">
          <div className={rowSpan >= 2 ? 'h-20 w-full' : 'h-12 w-full'}>
            <FinScopeCurve points={live.curve} positive={monthPositive} height={rowSpan >= 2 ? 80 : 48} />
          </div>
          {rowSpan >= 2 && (
            <div className="mt-1 flex items-center justify-between text-[10px] text-white/35 tabular-nums">
              <span>{live.curve[0].date.slice(5)}</span>
              <span>{live.positionsCount} positions · Cash {formatEur(live.cashEur)}</span>
              <span>{live.curve[live.curve.length - 1].date.slice(5)}</span>
            </div>
          )}
        </div>
      )}

      {/* Top Positions List */}
      {rowSpan >= 2 && live.topPositions.length > 0 && (
        <div className="space-y-1.5 border-t border-white/[0.06] pt-2.5">
          {live.topPositions.slice(0, shape === 'large' ? 4 : 3).map((pos) => {
            const posUp = pos.dayChangePct >= 0;
            return (
              <div key={`${pos.ticker}-${pos.envelope}`} className="flex items-center justify-between text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="w-16 shrink-0 font-mono font-semibold text-white">{pos.ticker}</span>
                  <span className="truncate text-white/45">{pos.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-3 tabular-nums">
                  <span className="text-white/70">{formatEur(pos.valueEur)}</span>
                  <span className="w-8 text-right text-white/45">{pos.weightPct.toFixed(0)}%</span>
                  <span className={`w-14 text-right font-medium ${posUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {posUp ? '+' : ''}
                    {pos.dayChangePct.toFixed(2)}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PortfolioDetailModal() {
  const { finscope, refreshFinscope, submitFinscopePin, disconnectFinscope, launchTarget } =
    useTvOsState();
  const [pinInput, setPinInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || submitting) return;
    setSubmitting(true);
    setPinError(null);
    const res = await submitFinscopePin(pinInput.trim());
    setSubmitting(false);
    if (!res.ok) {
      setPinError(res.error || 'Code PIN incorrect.');
    } else {
      setPinInput('');
    }
  };

  if (finscope.status !== 'connected' || !finscope.data) {
    return (
      <div className="mx-auto max-w-lg space-y-6">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-semibold text-white">Connexion FinScope Live</h3>
            <button
              type="button"
              onClick={() => void launchTarget('finscope', finscope.webUrl)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/12"
            >
              <span>Ouvrir FinScope</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-2 text-sm text-white/55">
            Saisis ton code PIN FinScope pour afficher en temps réel la valeur de ton portefeuille, ta courbe 1M, tes positions et tes alertes. Le PIN reste stocké uniquement sur ton serveur local.
          </p>

          <form onSubmit={(e) => void handlePinSubmit(e)} className="mt-5 flex gap-3">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Code PIN FinScope"
              className="flex-1 rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-sm text-white outline-none focus:border-white/40"
            />
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:brightness-90 disabled:opacity-50"
            >
              {submitting ? 'Connexion...' : 'Connecter'}
            </button>
          </form>

          {pinError && <p className="mt-3 text-xs text-rose-400">{pinError}</p>}
          {finscope.error && !pinError && (
            <p className="mt-3 text-xs text-white/55">{finscope.error}</p>
          )}

          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => void refreshFinscope(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-white/55 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Réessayer la synchronisation</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const live = finscope.data;
  const totalUp = live.totalPnlEur >= 0;
  const dayUp = live.dayPnlPct >= 0;
  const monthUp = live.perf1mPct >= 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header Metrics Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-white/45">
              Portefeuille PEA / CTO · {live.positionsCount} positions
            </p>
            <p className="mt-1 text-5xl font-light tracking-tight text-white tabular-nums">
              {formatEur(live.totalValueEur)}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm tabular-nums">
              <span className={dayUp ? 'text-emerald-400' : 'text-rose-400'}>
                Jour : {dayUp ? '+' : ''}
                {live.dayPnlPct.toFixed(2)}% ({dayUp ? '+' : ''}
                {formatEur(live.dayPnlEur)})
              </span>
              <span className={monthUp ? 'text-emerald-400' : 'text-rose-400'}>
                1M : {monthUp ? '+' : ''}
                {live.perf1mPct.toFixed(2)}%
              </span>
              <span className={totalUp ? 'text-emerald-400' : 'text-rose-400'}>
                P&L total : {totalUp ? '+' : ''}
                {formatEur(live.totalPnlEur)} ({totalUp ? '+' : ''}
                {live.totalPnlPct.toFixed(1)}%)
              </span>
              <span className="text-white/50">Cash : {formatEur(live.cashEur)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshFinscope(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white hover:bg-white/12"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Actualiser</span>
            </button>
            <button
              type="button"
              onClick={() => void launchTarget('finscope', finscope.webUrl)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black hover:brightness-90"
            >
              <span>Ouvrir FinScope</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {live.curve.length >= 2 && (
          <div className="mt-6">
            <FinScopeCurve points={live.curve} positive={monthUp} height={110} />
          </div>
        )}
      </div>

      {/* Positions & Watchlist Alerts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 lg:col-span-2">
          <h4 className="mb-3 text-xs font-medium tracking-wide text-white/45 uppercase">
            Principales positions
          </h4>
          <div className="space-y-2">
            {live.topPositions.map((pos) => {
              const pUp = pos.dayChangePct >= 0;
              const totUp = pos.pnlPct >= 0;
              return (
                <div
                  key={`${pos.ticker}-${pos.envelope}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-white">{pos.ticker}</span>
                      <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] text-white/60">
                        {pos.envelope}
                      </span>
                    </div>
                    <p className="truncate text-xs text-white/50">{pos.name}</p>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="font-medium text-white">{formatEur(pos.valueEur)}</p>
                    <p className="text-xs">
                      <span className={pUp ? 'text-emerald-400' : 'text-rose-400'}>
                        {pUp ? '+' : ''}
                        {pos.dayChangePct.toFixed(2)}% j
                      </span>
                      <span className="mx-1.5 text-white/25">·</span>
                      <span className={totUp ? 'text-white/65' : 'text-rose-400/80'}>
                        {totUp ? '+' : ''}
                        {pos.pnlPct.toFixed(1)}%
                      </span>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <div>
            <h4 className="mb-3 text-xs font-medium tracking-wide text-white/45 uppercase">
              Alertes Watchlist
            </h4>
            {live.watchlistAlerts.length === 0 ? (
              <p className="text-xs text-white/45">Aucune alerte de prix déclenchée.</p>
            ) : (
              <div className="space-y-2">
                {live.watchlistAlerts.map((al) => (
                  <div
                    key={al.ticker}
                    className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium text-white">
                      <span className="font-mono">{al.ticker}</span>
                      <span className="text-emerald-400">
                        {al.currentPrice ?? '--'} {al.currency}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-white/50">
                      Cible : {al.targetPrice ?? '--'} {al.currency} · {al.name}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void disconnectFinscope()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/55 hover:bg-white/10 hover:text-white"
          >
            <Unplug className="h-3.5 w-3.5" />
            <span>Déconnecter le PIN FinScope</span>
          </button>
        </div>
      </div>
    </div>
  );
}
