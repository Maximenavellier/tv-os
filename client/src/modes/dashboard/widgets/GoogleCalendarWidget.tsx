import { useState } from 'react';
import { CalendarDays, Check } from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import {
  daysRemaining,
  formatShortFrDate,
  getWidgetShape,
  isExamOrDeadlineEvent,
  type WidgetProps,
} from './widgetUtils';

function formatEventTime(dateIso: string, allDay?: boolean): string {
  if (allDay) return 'Journée';
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function GoogleCalendarWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { data, calendarEvents } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);
  const maxItems = shape === 'large' ? 5 : shape === 'tall' ? 4 : 2;
  const hasUrl = Boolean(data.icsUrl.trim());
  const visibleEvents = data.calendarExamsOnly
    ? calendarEvents.filter((ev) => isExamOrDeadlineEvent(ev.summary))
    : calendarEvents;

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2.5 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-white/45">
          {data.calendarExamsOnly ? 'Partiels & Rendus' : 'Google Agenda'}
        </span>
        <span className="text-[11px] text-white/35 tabular-nums">
          {hasUrl ? `${visibleEvents.length} événements` : 'Non relié'}
        </span>
      </div>

      {!hasUrl ? (
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-4">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <CalendarDays className="h-4 w-4 text-white/60" />
            <span>Connecter Google Agenda</span>
          </div>
          <p className="text-xs leading-relaxed text-white/45">
            Clique ici pour coller ton lien secret `.ics` Google Calendar et garder tes partiels et rendus.
          </p>
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-xs text-white/45">
          {data.calendarExamsOnly && calendarEvents.length > 0
            ? 'Aucun partiel ou devoir détecté (cours masqués).'
            : 'Aucun événement à venir sur ton agenda.'}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          {visibleEvents.slice(0, maxItems).map((ev, i) => {
            const left = daysRemaining(ev.dateIso);
            const dot = left === 0 ? 'bg-emerald-400' : left === 1 ? 'bg-amber-400' : 'bg-white/25';
            return (
              <div
                key={`${ev.dateIso}-${i}`}
                className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">{ev.summary}</p>
                    <p className="truncate text-[11px] text-white/45">
                      {left === 0 ? 'Aujourd’hui' : left === 1 ? 'Demain' : formatShortFrDate(ev.dateIso)}
                      {' · '}
                      {formatEventTime(ev.dateIso, ev.allDay)}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-medium text-white/70 tabular-nums">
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

export function GoogleCalendarDetailModal() {
  const { data, calendarEvents, setIcsUrl, setCalendarExamsOnly } = useTvOsState();
  const [draft, setDraft] = useState(data.icsUrl);
  const [saved, setSaved] = useState(false);

  const displayedEvents = data.calendarExamsOnly
    ? calendarEvents.filter((ev) => isExamOrDeadlineEvent(ev.summary))
    : calendarEvents;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setIcsUrl(draft.trim());
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-medium text-white">Synchroniser ton Google Agenda (.ics)</h4>
            <p className="mt-1 text-xs leading-relaxed text-white/55">
              Dans Google Calendar (PC) : Paramètres du calendrier → Intégrer l’agenda → copie « Adresse secrète au format iCal ».
            </p>
          </div>
          <div className="flex rounded-full border border-white/12 bg-black/40 p-1 text-xs">
            <button
              type="button"
              onClick={() => setCalendarExamsOnly(true)}
              className={`cursor-pointer rounded-full px-3 py-1 font-medium transition ${
                data.calendarExamsOnly ? 'bg-white text-black' : 'text-white/60 hover:text-white'
              }`}
            >
              Partiels & Devoirs
            </button>
            <button
              type="button"
              onClick={() => setCalendarExamsOnly(false)}
              className={`cursor-pointer rounded-full px-3 py-1 font-medium transition ${
                !data.calendarExamsOnly ? 'bg-white text-black' : 'text-white/60 hover:text-white'
              }`}
            >
              Tous les cours
            </button>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-4 flex flex-wrap gap-3">
          <input
            type="url"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
            className="min-w-[260px] flex-1 rounded-xl border border-white/15 bg-black/45 px-3.5 py-2.5 text-xs text-white outline-none focus:border-white/40"
          />
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:brightness-95"
          >
            {saved && <Check className="h-3.5 w-3.5" />}
            <span>{saved ? 'Synchronisé' : 'Enregistrer & Sync'}</span>
          </button>
        </form>
      </div>

      <div className="space-y-2">
        {displayedEvents.length === 0 ? (
          <p className="text-sm text-white/50">
            {data.icsUrl
              ? data.calendarExamsOnly && calendarEvents.length > 0
                ? 'Aucun partiel/devoir filtré — passe sur « Tous les cours » pour voir ton emploi du temps complet.'
                : 'Aucun événement trouvé prochainement.'
              : 'En attente de ton URL .ics Google Calendar.'}
          </p>
        ) : (
          displayedEvents.map((ev, idx) => {
            const left = daysRemaining(ev.dateIso);
            return (
              <div
                key={`${ev.dateIso}-${idx}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{ev.summary}</p>
                  <p className="text-xs text-white/50">
                    {formatShortFrDate(ev.dateIso)} · {formatEventTime(ev.dateIso, ev.allDay)}
                    {ev.location ? ` · ${ev.location}` : ''}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1 font-mono text-xs font-medium text-white/80 tabular-nums">
                  {left === 0 ? 'Aujourd’hui' : `J-${left}`}
                </span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
