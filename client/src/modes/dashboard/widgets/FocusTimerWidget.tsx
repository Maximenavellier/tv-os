import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { formatTime } from '../../../utils/formatTime';
import type { WidgetProps } from './widgetUtils';

const FOCUS_PRESETS = [
  { id: '25', label: '25m', seconds: 25 * 60 },
  { id: '50', label: '50m', seconds: 50 * 60 },
  { id: '5', label: 'Pause', seconds: 5 * 60 },
] as const;

export function FocusTimerWidget({ isEditing, onExpand }: WidgetProps) {
  const [presetSecs, setPresetSecs] = useState(25 * 60);
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessionsDone, setSessionsDone] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false);
          setSessionsDone((s) => s + 1);
          return presetSecs;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, presetSecs]);

  const progress = presetSecs > 0 ? Math.min(100, ((presetSecs - remaining) / presetSecs) * 100) : 0;

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col justify-between p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-white/45">Focus SIAD</span>
        <span className="text-[11px] text-white/35 tabular-nums">{sessionsDone} faites</span>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-3xl font-light tracking-tight text-white tabular-nums">
          {formatTime(remaining)}
        </span>

        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-black transition hover:scale-105"
            title={running ? 'Pause' : 'Démarrer'}
          >
            {running ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setRemaining(presetSecs);
            }}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white/70 hover:bg-white/12 hover:text-white"
            title="Réinitialiser"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
        <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-white/80 transition-all" style={{ width: `${progress}%` }} />
        </div>
        <div className="flex items-center gap-1">
          {FOCUS_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setRunning(false);
                setPresetSecs(p.seconds);
                setRemaining(p.seconds);
              }}
              className={`flex-1 cursor-pointer rounded-md py-0.5 text-[10px] font-medium transition ${
                presetSecs === p.seconds
                  ? 'bg-white/15 text-white'
                  : 'text-white/45 hover:bg-white/[0.06] hover:text-white/75'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
