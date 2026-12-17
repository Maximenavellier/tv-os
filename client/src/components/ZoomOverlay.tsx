import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ZoomOrigin {
  rect: { left: number; top: number; width: number; height: number };
  accent?: string;
}

interface ZoomOverlayProps {
  origin: ZoomOrigin | null;
  title?: string;
  onClose: () => void;
  children: ReactNode;
}

export function ZoomOverlay({ origin, title, onClose, children }: ZoomOverlayProps) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!origin) {
      setExpanded(false);
      return;
    }
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setExpanded(true));
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [origin, onClose]);

  if (!origin) return null;

  const { rect, accent } = origin;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop fade */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/80 backdrop-blur-xl transition-opacity duration-300 ${
          expanded ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Netflix-style morphing expansion container from exact widget DOMRect */}
      <div
        className="fixed flex flex-col overflow-hidden border border-white/15 bg-[#090b10]/95 shadow-[0_32px_100px_rgba(0,0,0,0.9)] transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={
          expanded
            ? {
                left: 0,
                top: 0,
                width: '100vw',
                height: '100vh',
                borderRadius: 0,
                opacity: 1,
              }
            : {
                left: `${rect.left}px`,
                top: `${rect.top}px`,
                width: `${rect.width}px`,
                height: `${rect.height}px`,
                borderRadius: '20px',
                opacity: 0.92,
                boxShadow: accent ? `0 0 40px ${accent}` : undefined,
              }
        }
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <span>Fermer</span>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className={`tv-scroll min-h-0 flex-1 overflow-y-auto p-6 transition-opacity duration-200 ${
            expanded ? 'opacity-100 delay-100' : 'opacity-0'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
