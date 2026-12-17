import { useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import type { WidgetProps } from './widgetUtils';

export function NotesWidget({ isEditing, onExpand }: WidgetProps) {
  const { data, toggleNote } = useTvOsState();
  const activeNotes = data.notes.slice(0, 3);

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-white/45">Notes</span>
        <span className="text-[11px] text-white/35 tabular-nums">
          {data.notes.filter((n) => !n.done).length} actives
        </span>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-1.5 overflow-hidden">
        {activeNotes.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!isEditing) toggleNote(n.id);
            }}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-1 text-left text-xs transition hover:border-white/15"
          >
            {n.done ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-white/50" />
            ) : (
              <Circle className="h-3.5 w-3.5 shrink-0 text-white/35" />
            )}
            <span className={`truncate ${n.done ? 'text-white/35 line-through' : 'text-white/85'}`}>
              {n.text}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function NotesDetailModal() {
  const { data, addNote, toggleNote, removeNote } = useTvOsState();
  const [draft, setDraft] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    addNote(draft);
    setDraft('');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <form onSubmit={handleAdd} className="flex gap-3">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Ajouter un pense-bête..."
          className="flex-1 rounded-xl border border-white/15 bg-black/45 px-4 py-2.5 text-sm text-white"
        />
        <button
          type="submit"
          className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black hover:brightness-95"
        >
          <Plus className="h-4 w-4" />
          <span>Ajouter</span>
        </button>
      </form>

      <div className="space-y-2">
        {data.notes.map((n) => (
          <div
            key={n.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
          >
            <button
              type="button"
              onClick={() => toggleNote(n.id)}
              className="flex flex-1 cursor-pointer items-center gap-3 text-left"
            >
              {n.done ? (
                <CheckCircle2 className="h-5 w-5 text-white/55" />
              ) : (
                <Circle className="h-5 w-5 text-white/35" />
              )}
              <span className={`text-sm ${n.done ? 'text-white/45 line-through' : 'text-white'}`}>
                {n.text}
              </span>
            </button>
            <button
              type="button"
              onClick={() => removeNote(n.id)}
              className="cursor-pointer rounded-lg p-1.5 text-white/40 hover:bg-white/10 hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
