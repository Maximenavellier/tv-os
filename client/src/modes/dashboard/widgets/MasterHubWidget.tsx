import { useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { useTvOsState } from '../../../hooks/useTvOsState';
import { getWidgetShape, type WidgetProps } from './widgetUtils';

export function MasterHubWidget({ colSpan, rowSpan, isEditing, onExpand }: WidgetProps) {
  const { data, updateMasterStage, launchTarget } = useTvOsState();
  const shape = getWidgetShape(colSpan, rowSpan);
  const { masterStage, masterLinks } = data;

  const quickLinks = [
    { id: 'moodle', label: 'Moodle SIAD', sub: 'Cours & TP', url: masterLinks.moodleUrl },
    { id: 'zimbra', label: 'Zimbra Lille', sub: 'Messagerie univ', url: masterLinks.zimbraUrl },
    { id: 'ade', label: 'Planning ADE', sub: 'Emploi du temps', url: masterLinks.adeUrl },
    { id: 'drive', label: 'Google Drive', sub: 'Fiches & Sheets', url: masterLinks.driveUrl },
  ];

  const counters = [
    { key: 'sent' as const, label: 'Candidatures', val: masterStage.sent },
    { key: 'followups' as const, label: 'Relances', val: masterStage.followups },
    { key: 'interviews' as const, label: 'Entretiens', val: masterStage.interviews },
  ];

  return (
    <div
      onClick={(e) => {
        if (!isEditing) onExpand?.(e.currentTarget.getBoundingClientRect());
      }}
      className={`flex h-full flex-col gap-2.5 p-4 ${!isEditing ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-medium tracking-wide text-white/45">Master M1 SIAD</span>
        <span className="text-[11px] text-white/35">Lille · Stage</span>
      </div>

      {/* Quick Portals */}
      <div className={`grid min-h-0 flex-1 gap-2 ${shape === 'compact' ? 'grid-cols-2' : 'grid-cols-2'}`}>
        {quickLinks.map((link) => (
          <button
            key={link.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!isEditing) void launchTarget(link.id, link.url);
            }}
            className="group flex cursor-pointer items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-left transition hover:border-white/20 hover:bg-white/[0.06]"
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-white">{link.label}</p>
              <p className="truncate text-[10px] text-white/40">{link.sub}</p>
            </div>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-white/35 transition group-hover:text-white" />
          </button>
        ))}
      </div>

      {/* Stage M1 Prospection Strip */}
      {rowSpan >= 2 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-2.5"
        >
          {counters.map((c) => (
            <div
              key={c.key}
              className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-[10px] text-white/45">{c.label}</p>
                <p className="text-lg font-light text-white tabular-nums">{c.val}</p>
              </div>
              <button
                type="button"
                onClick={() => updateMasterStage({ [c.key]: c.val + 1 })}
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 hover:bg-white/15 hover:text-white"
                title={`+1 ${c.label}`}
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MasterHubDetailModal() {
  const { data, updateMasterStage, updateMasterLinks, launchTarget } = useTvOsState();
  const [links, setLinks] = useState(data.masterLinks);

  const counters = [
    { key: 'sent' as const, label: 'Candidatures envoyées', val: data.masterStage.sent },
    { key: 'followups' as const, label: 'Relances effectuées', val: data.masterStage.followups },
    { key: 'interviews' as const, label: 'Entretiens décrochés', val: data.masterStage.interviews },
  ];

  const saveLinks = (e: React.FormEvent) => {
    e.preventDefault();
    updateMasterLinks(links);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {counters.map((c) => (
          <div
            key={c.key}
            className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5"
          >
            <div>
              <p className="text-xs text-white/50">{c.label}</p>
              <p className="mt-1 text-4xl font-light text-white tabular-nums">{c.val}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => updateMasterStage({ [c.key]: c.val + 1 })}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-black hover:brightness-90"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateMasterStage({ [c.key]: Math.max(0, c.val - 1) })}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 hover:bg-white/15"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={saveLinks} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h4 className="text-sm font-medium text-white">Portails Master M1 SIAD (ouvrables sur la télé)</h4>
        {(
          [
            { key: 'moodleUrl', label: 'URL Moodle' },
            { key: 'zimbraUrl', label: 'URL Zimbra' },
            { key: 'adeUrl', label: 'URL Emploi du temps (ADE)' },
            { key: 'driveUrl', label: 'URL Google Drive / Sheets' },
          ] as const
        ).map((item) => (
          <div key={item.key} className="flex flex-wrap items-center gap-2">
            <span className="w-44 text-xs text-white/55">{item.label}</span>
            <input
              type="url"
              value={links[item.key]}
              onChange={(e) => setLinks((prev) => ({ ...prev, [item.key]: e.target.value }))}
              className="min-w-[220px] flex-1 rounded-xl border border-white/12 bg-black/45 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => void launchTarget('url', links[item.key])}
              className="cursor-pointer rounded-full border border-white/12 bg-white/[0.05] px-3 py-2 text-xs text-white/80 hover:bg-white/15"
            >
              Ouvrir
            </button>
          </div>
        ))}
        <div className="pt-2">
          <button
            type="submit"
            className="cursor-pointer rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:brightness-95"
          >
            Enregistrer les liens
          </button>
        </div>
      </form>
    </div>
  );
}
