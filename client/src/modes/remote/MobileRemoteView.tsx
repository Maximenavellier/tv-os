import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  Heart,
  Home,
  LayoutGrid,
  Moon,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface RemoteNowPlaying {
  active: boolean;
  title: string;
  artist: string;
  status: string;
  liked: boolean;
  bridgeConnected: boolean;
  coverUrl: string | null;
}

export function MobileRemoteView() {
  const [np, setNp] = useState<RemoteNowPlaying | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadNowPlaying = () => {
    void fetch('/api/now-playing')
      .then((r) => r.json())
      .then((j) => {
        if (j.ok) setNp(j);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadNowPlaying();
    const id = window.setInterval(loadNowPlaying, 2000);
    return () => window.clearInterval(id);
  }, []);

  const send = async (type: string, value?: string) => {
    try {
      const res = await fetch('/api/remote/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, value }),
      });
      const json = await res.json();
      if (!json.ok && json.error) {
        setToast(json.error);
        window.setTimeout(() => setToast(null), 2200);
      } else if (type === 'media_like' && typeof json.liked === 'boolean') {
        setNp((prev) => (prev ? { ...prev, liked: json.liked } : prev));
      } else if (type.startsWith('media_')) {
        window.setTimeout(loadNowPlaying, 300);
      }
    } catch {
      setToast('PC hors ligne');
      window.setTimeout(() => setToast(null), 2000);
    }
  };

  const apps = [
    { id: 'stremio', label: 'Stremio' },
    { id: 'ytmusic', label: 'YT Music' },
    { id: 'youtube', label: 'YouTube' },
    { id: 'finscope', label: 'FinScope' },
    { id: 'twitch', label: 'Twitch' },
  ];

  const themes = [
    { id: 'retro-vfd', label: 'VFD' },
    { id: 'jdm-stereo', label: 'JDM' },
    { id: 'crt-oscilloscope', label: 'CRT' },
    { id: 'vinyl', label: 'Vinyle' },
    { id: 'studio-minimal', label: 'Minimal' },
  ];

  const presets = [
    { id: 'daily', label: 'Quotidien' },
    { id: 'master', label: 'Master SIAD' },
    { id: 'finance-auto', label: 'Bourse & Auto' },
    { id: 'cinema', label: 'Soirée Ciné' },
  ];

  const isPlaying = np?.active && np?.status === 'Playing';

  return (
    <div className="min-h-screen w-full bg-[#07080A] px-4 py-5 text-white select-none">
      <div className="mx-auto max-w-md space-y-5">
        {/* Top Bar */}
        <header className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-medium tracking-wider text-white/45 uppercase">
              TV OS · Télécommande
            </p>
            <h1 className="text-lg font-semibold tracking-tight">Contrôle à distance</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void send('focus_tv')}
              className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white active:scale-95"
            >
              Focus TV
            </button>
            <button
              type="button"
              onClick={() => void send('screensaver', 'toggle')}
              className="rounded-full border border-white/12 bg-white/[0.06] p-2 text-white/80 active:scale-95"
              title="Veille"
            >
              <Moon className="h-4 w-4" />
            </button>
          </div>
        </header>

        {toast && (
          <div className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-center text-xs text-white">
            {toast}
          </div>
        )}

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.08] bg-[#121418] p-1.5">
          <button
            type="button"
            onClick={() => void send('mode', 'launcher')}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium text-white/85 active:bg-white active:text-black"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Lanceur</span>
          </button>
          <button
            type="button"
            onClick={() => void send('mode', 'dashboard')}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium text-white/85 active:bg-white active:text-black"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => void send('mode', 'music')}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium text-white/85 active:bg-white active:text-black"
          >
            <Music2 className="h-3.5 w-3.5" />
            <span>Musique</span>
          </button>
        </div>

        {/* Now Playing & Universal Media Controls */}
        <section className="space-y-4 rounded-3xl border border-white/[0.08] bg-[#121418] p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black">
              {np?.coverUrl ? (
                <img src={np.coverUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <Disc3 className="h-5 w-5 text-white/40" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-white">
                {np?.active && np.title ? np.title : 'Média PC / Stremio / YT Music'}
              </p>
              <p className="truncate text-xs text-white/50">
                {np?.active && np.artist ? np.artist : 'Contrôles multimédia globaux'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void send('media_like')}
              className={`rounded-full border p-2.5 active:scale-95 ${
                np?.liked
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-400'
                  : 'border-white/12 bg-white/[0.04] text-white/65'
              }`}
              title="Liker sur YouTube Music"
            >
              <Heart className={`h-4 w-4 ${np?.liked ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => void send('media_prev')}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.05] active:scale-95"
            >
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => void send('media_toggle')}
              className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white text-black shadow-lg active:scale-95"
            >
              {isPlaying ? <Pause className="h-6 w-6 fill-current" /> : <Play className="ml-0.5 h-6 w-6 fill-current" />}
            </button>
            <button
              type="button"
              onClick={() => void send('media_next')}
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-white/12 bg-white/[0.05] active:scale-95"
            >
              <SkipForward className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void send('volume_down')}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-medium active:bg-white/15"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Vol -</span>
            </button>
            <button
              type="button"
              onClick={() => void send('volume_mute')}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-medium active:bg-white/15"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Muet</span>
            </button>
            <button
              type="button"
              onClick={() => void send('volume_up')}
              className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-medium active:bg-white/15"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Vol +</span>
            </button>
          </div>
        </section>

        {/* Launcher D-Pad Navigation */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#121418] p-4">
          <p className="mb-2.5 text-[11px] font-medium tracking-wide text-white/45 uppercase">
            Navigation Lanceur TV
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void send('nav', 'left')}
              className="flex cursor-pointer items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] py-3.5 active:bg-white/15"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => void send('nav', 'enter')}
              className="cursor-pointer rounded-2xl bg-white py-3.5 text-sm font-semibold text-black active:brightness-90"
            >
              OK / Lancer
            </button>
            <button
              type="button"
              onClick={() => void send('nav', 'right')}
              className="flex cursor-pointer items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] py-3.5 active:bg-white/15"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </section>

        {/* Launch Apps Directly on TV Screen */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#121418] p-4">
          <p className="mb-2.5 text-[11px] font-medium tracking-wide text-white/45 uppercase">
            Lancer sur la télé
          </p>
          <div className="grid grid-cols-3 gap-2">
            {apps.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => void send('launch', a.id)}
                className="cursor-pointer rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-medium text-white active:bg-white active:text-black"
              >
                {a.label}
              </button>
            ))}
          </div>
        </section>

        {/* Music Themes & Dashboard Presets */}
        <section className="space-y-3 rounded-3xl border border-white/[0.08] bg-[#121418] p-4">
          <div>
            <p className="mb-2 text-[11px] font-medium tracking-wide text-white/45 uppercase">
              Thèmes Musique
            </p>
            <div className="flex flex-wrap gap-1.5">
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => void send('theme', t.id)}
                  className="cursor-pointer rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium active:bg-white active:text-black"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.06] pt-3">
            <p className="mb-2 text-[11px] font-medium tracking-wide text-white/45 uppercase">
              Presets Dashboard
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void send('preset', p.id)}
                  className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-medium active:bg-white active:text-black"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
