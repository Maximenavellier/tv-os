import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import {
  daysRemaining,
  formatShortFrDate,
  getWidgetShape,
  isExamOrDeadlineEvent,
  type WidgetProps,
} from './widgetUtils';

export function MasterDeadlinesWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { data, calendarEvents, moodleEvents } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);

  const filteredCalendar = data.calendarExamsOnly
    ? calendarEvents.filter((e) => isExamOrDeadlineEvent(e.summary))
    : calendarEvents;

  const combined = [
    ...data.deadlines.map((d) => ({
      id: d.id,
      title: d.title,
      course: d.course,
      dateIso: d.dueDateIso,
    })),
    ...moodleEvents.map((e, i) => ({
      id: `moodle-${i}`,
      title: e.summary,
      course: e.location || 'Moodle',
      dateIso: e.dateIso,
    })),
    ...filteredCalendar.map((e, i) => ({
      id: `cal-${i}`,
      title: e.summary,
      course: e.location || 'Google Calendar',
      dateIso: e.dateIso,
    })),
  ]
    .filter((x) => daysRemaining(x.dateIso) >= 0)
    .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());

  const maxItems = shape === 'large' ? 5 : shape === 'tall' ? 4 : 2;

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2.5 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-white/45">
          Master SIAD
        </span>
        <span className="text-[11px] text-white/35 tabular-nums">{combined.length} à venir</span>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        {combined.slice(0, maxItems).map((item) => {
          const left = daysRemaining(item.dateIso);
          const dotColor =
            left <= 3 ? 'bg-rose-400' : left <= 7 ? 'bg-amber-400' : 'bg-white/25';
          return (
            <div
              key={item.id}
              className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">{item.title}</p>
                  <p className="truncate text-[11px] text-white/45">
                    {item.course} · {formatShortFrDate(item.dateIso)}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium text-white/80 tabular-nums">
                {left === 0 ? 'Auj.' : `J-${left}`}
              </span>
            </div>
          );
        })}
        {combined.length === 0 && (
          <p className="text-xs text-white/45">Aucune échéance à venir.</p>
        )}
      </div>
    </div>
  );
}

export function MasterDeadlinesDetailModal() {
  const { data, calendarEvents, moodleEvents, addDeadline, removeDeadline, setMoodleIcsUrl } =
    useTvOsState();
  const [course, setCourse] = useState('SIAD');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2026-12-22');
  const [moodleDraft, setMoodleDraft] = useState(data.moodleIcsUrl);

  const filteredCalendar = data.calendarExamsOnly
    ? calendarEvents.filter((e) => isExamOrDeadlineEvent(e.summary))
    : calendarEvents;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addDeadline({
      course: course.trim() || 'Master SIAD',
      title: title.trim(),
      dueDateIso: `${date}T18:00:00+01:00`,
      source: 'master',
    });
    setTitle('');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <form
        onSubmit={handleAdd}
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4"
      >
        <div className="w-40">
          <label className="text-xs text-white/55">Matière / Source</label>
          <input
            type="text"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="min-w-[200px] flex-1">
          <label className="text-xs text-white/55">Travail à rendre / Examen</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: DM Économétrie, Partiel Python..."
            className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </div>
        <div>
          <label className="text-xs text-white/55">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          type="submit"
          className="flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black hover:brightness-95"
        >
          <Plus className="h-4 w-4" />
          <span>Ajouter</span>
        </button>
      </form>

      {/* Moodle .ics Link */}
      <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <p className="text-xs text-white/60">
          Devoirs & rendus Moodle auto : dans Moodle → Calendrier → Exporter le calendrier → Tous les cours → Obtenir l’URL
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="url"
            value={moodleDraft}
            onChange={(e) => setMoodleDraft(e.target.value)}
            placeholder="https://moodle.univ-lille.fr/calendar/export_execute.php?..."
            className="min-w-[240px] flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => setMoodleIcsUrl(moodleDraft.trim())}
            className="cursor-pointer rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
          >
            Synchroniser Moodle
          </button>
        </div>
      </div>

      {/* Full sorted list */}
      <div className="space-y-2.5">
        {data.deadlines
          .slice()
          .sort((a, b) => new Date(a.dueDateIso).getTime() - new Date(b.dueDateIso).getTime())
          .map((d) => {
            const left = daysRemaining(d.dueDateIso);
            return (
              <div
                key={d.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
              >
                <div>
                  <p className="font-semibold text-white">{d.title}</p>
                  <p className="text-xs text-white/60">
                    {d.course} · {formatShortFrDate(d.dueDateIso)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 font-mono text-xs font-medium text-white/80 tabular-nums">
                    {left < 0 ? 'Passé' : left === 0 ? 'Aujourd’hui' : `J-${left}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeDeadline(d.id)}
                    className="cursor-pointer rounded-lg p-1.5 text-white/45 hover:bg-white/10 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}

        {moodleEvents.map((ev, idx) => (
          <div
            key={`moodle-${idx}`}
            className="flex items-center justify-between gap-4 rounded-xl border border-amber-400/20 bg-amber-500/5 px-4 py-3"
          >
            <div>
              <p className="font-semibold text-white">{ev.summary}</p>
              <p className="text-xs text-amber-200/70">
                Moodle · {formatShortFrDate(ev.dateIso)} {ev.location ? `· ${ev.location}` : ''}
              </p>
            </div>
            <span className="rounded-full bg-amber-500/20 px-3 py-1 font-tech-mono text-xs font-bold text-amber-200">
              J-{daysRemaining(ev.dateIso)}
            </span>
          </div>
        ))}

        {filteredCalendar.map((ev, idx) => (
          <div
            key={`ics-${idx}`}
            className="flex items-center justify-between gap-4 rounded-xl border border-sky-400/20 bg-sky-500/5 px-4 py-3"
          >
            <div>
              <p className="font-semibold text-white">{ev.summary}</p>
              <p className="text-xs text-sky-200/70">
                Google Calendar · {formatShortFrDate(ev.dateIso)} {ev.location ? `· ${ev.location}` : ''}
              </p>
            </div>
            <span className="rounded-full bg-sky-500/20 px-3 py-1 font-tech-mono text-xs font-bold text-sky-200">
              J-{daysRemaining(ev.dateIso)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
