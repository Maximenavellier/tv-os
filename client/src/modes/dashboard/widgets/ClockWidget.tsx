import { useEffect, useState } from 'react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import { getWidgetShape, type WidgetProps } from './widgetUtils';

export function ClockWidget({ colSpan, rowSpan }: WidgetProps) {
  const { weather } = useTvOsState();
  const [now, setNow] = useState(() => new Date());
  const shape = getWidgetShape(colSpan, rowSpan);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeStr = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const secsStr = String(now.getSeconds()).padStart(2, '0');
  const dateStr = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  if (shape === 'wide' || shape === 'large') {
    return (
      <div className="flex h-full items-center justify-between gap-4 px-5 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-5xl font-light tracking-[-0.03em] text-white tabular-nums xl:text-[56px]">
            {timeStr}
          </span>
          <span className="font-mono text-sm text-white/35 tabular-nums">:{secsStr}</span>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium capitalize text-white/85">{dateStr}</p>
          {weather?.location && <p className="text-xs text-white/45">{weather.location}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="flex items-baseline gap-1.5">
        <span className="text-4xl font-light tracking-[-0.03em] text-white tabular-nums xl:text-[44px]">
          {timeStr}
        </span>
        <span className="font-mono text-xs text-white/35 tabular-nums">:{secsStr}</span>
      </div>
      <p className="truncate text-xs font-medium capitalize text-white/55">{dateStr}</p>
    </div>
  );
}
