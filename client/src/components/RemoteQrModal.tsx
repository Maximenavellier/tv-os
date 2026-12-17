import { useEffect, useState } from 'react';
import { Monitor, Smartphone, Wifi, X } from 'lucide-react';
import { useTvOsState } from '../hooks/useTvOsState';

interface RemoteInfoPayload {
  lanIp: string;
  port: number;
  remoteUrl: string;
  qrSvg: string;
  clientsCount: number;
}

export function RemoteQrModal() {
  const {
    remoteModalOpen,
    setRemoteModalOpen,
    serverOnline,
    displays,
    selectedDisplayIndex,
    selectDisplay,
  } = useTvOsState();
  const [info, setInfo] = useState<RemoteInfoPayload | null>(null);

  useEffect(() => {
    if (!remoteModalOpen || !serverOnline) return;
    let active = true;
    void fetch('/api/remote/info')
      .then((r) => r.json())
      .then((j) => {
        if (active && j.ok) setInfo(j);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [remoteModalOpen, serverOnline]);

  useEffect(() => {
    if (!remoteModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRemoteModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [remoteModalOpen, setRemoteModalOpen]);

  if (!remoteModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="w-full max-w-lg rounded-3xl border border-white/12 bg-[#101216] p-6 text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-white/75" />
            <h3 className="text-base font-semibold">Télécommande Smartphone & Écran TV</h3>
          </div>
          <button
            type="button"
            onClick={() => setRemoteModalOpen(false)}
            className="cursor-pointer rounded-full p-1.5 text-white/55 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Scannable QR Code */}
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.08] bg-[#07080A] p-4">
            {info?.qrSvg ? (
              <div
                className="h-36 w-36 shrink-0 overflow-hidden [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={{ __html: info.qrSvg }}
              />
            ) : (
              <div className="flex h-36 w-36 items-center justify-center text-xs text-white/40">
                {serverOnline ? 'Génération QR...' : 'Serveur Node (:4321) requis'}
              </div>
            )}
            <p className="flex items-center gap-1.5 text-[11px] text-white/50">
              <Wifi className="h-3.5 w-3.5 text-emerald-400" />
              <span>Même Wi-Fi requis</span>
            </p>
          </div>

          {/* Info & TV Display Selector */}
          <div className="flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-white/50">Adresse directe téléphone</p>
              <a
                href={info?.remoteUrl || '/remote'}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block break-all rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-xs text-white hover:border-white/30"
              >
                {info?.remoteUrl || 'http://<IP_PC>:4321/remote'}
              </a>
              <p className="mt-2 text-xs leading-relaxed text-white/50">
                Scanne avec l’appareil photo de ton téléphone : contrôle lecture, volume, Like YT Music, Stremio et navigation depuis ton lit.
              </p>
            </div>

            <div className="border-t border-white/10 pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-white/60">
                <Monitor className="h-3.5 w-3.5" />
                <span>Écran TV cible (lancement d’apps)</span>
              </div>
              {displays.length === 0 ? (
                <p className="text-xs text-white/40">Détection des écrans...</p>
              ) : (
                <div className="space-y-1.5">
                  {displays.map((d) => {
                    const selected = d.index === selectedDisplayIndex;
                    return (
                      <button
                        key={d.index}
                        type="button"
                        onClick={() => void selectDisplay(d.index)}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          selected
                            ? 'border-white/45 bg-white text-black font-semibold'
                            : 'border-white/[0.08] bg-white/[0.03] text-white/75 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span>
                          Écran {d.index + 1} {d.primary ? '(Principal)' : '(Télé / Secondaire)'}
                        </span>
                        <span className="font-mono text-[10px] opacity-70">
                          {d.w}×{d.h}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
