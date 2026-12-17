import { Play } from 'lucide-react';
import { getWidgetShape, type WidgetProps } from './widgetUtils';

export function StremioWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const shape = getWidgetShape(colSpan, rowSpan);

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`group relative flex h-full items-center justify-between overflow-hidden bg-gradient-to-br from-[#191624] via-[#121418] to-[#0B0C10] p-4 ${
        !isEditing ? 'cursor-pointer' : ''
      }`}
    >
      <div className="min-w-0">
        <span className="text-[11px] font-medium tracking-wide text-white/45">Cinéma & Séries</span>
        <h3 className="mt-1 text-xl font-semibold tracking-tight text-white">Stremio</h3>
        {shape !== 'compact' && (
          <p className="truncate text-xs text-white/45">App Desktop</p>
        )}
      </div>

      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-black shadow-md transition duration-200 group-hover:scale-105">
        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
      </div>
    </div>
  );
}
