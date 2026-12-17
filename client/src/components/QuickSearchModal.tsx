import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Loader2, Music, Play, Radio, Search, X } from 'lucide-react';
import { useAlbumColors } from '../hooks/useAlbumColors';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { useTvOsState } from '../hooks/useTvOsState';

interface YtMusicResult {
  videoId: string;
  title: string;
  artist: string;
  durationText: string;
  thumbnail: string | null;
  watchUrl: string;
}

export function QuickSearchModal() {
  const { searchOpen, setSearchOpen, setMode } = useTvOsState();
  const { tracks, playTrackAt, addAndPlayTrack, startLiveCapture } = useAudioPlayer();
  const palette = useAlbumColors();

  const [query, setQuery] = useState('');
  const [ytResults, setYtResults] = useState<YtMusicResult[]>([]);
  const [ytDlpInstalled, setYtDlpInstalled] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setHint(null);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  // Debounced YouTube Music search
  useEffect(() => {
    const q = query.trim();
    if (!searchOpen || q.length < 2) {
      setYtResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/ytmusic/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const json = await res.json();
          setYtResults(Array.isArray(json.results) ? json.results : []);
          setYtDlpInstalled(Boolean(json.ytDlpInstalled));
        }
      } catch {
        setYtResults([]);
      } finally {
        setLoading(false);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  const qLower = query.trim().toLowerCase();
  const localMatches = tracks
    .map((t, idx) => ({ track: t, idx }))
    .filter(
      ({ track }) =>
        !qLower ||
        track.title.toLowerCase().includes(qLower) ||
        track.artist.toLowerCase().includes(qLower) ||
        track.album.toLowerCase().includes(qLower),
    );

  const handlePlayYtResult = async (item: YtMusicResult) => {
    setHint(null);
    if (ytDlpInstalled) {
      addAndPlayTrack({
        id: `ytm-${item.videoId}`,
        title: item.title,
        artist: item.artist,
        album: 'YouTube Music',
        duration: 0,
        src: `/api/ytmusic/stream/${item.videoId}`,
        coverUrl: item.thumbnail,
      });
      setMode('music');
      setSearchOpen(false);
      return;
    }

    // Fallback: open track on YouTube Music and guide user to 1-click Capture YT Music
    window.open(item.watchUrl, '_blank', 'noopener,noreferrer');
    setHint(
      'Ouvert dans YouTube Music. Clique "Capture Onglet" ci-dessous pour animer les thèmes en direct (ou installe yt-dlp sur le PC fixe pour lecture intégrée).',
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
      <div
        onClick={() => setSearchOpen(false)}
        className="fixed inset-0 bg-black/65 backdrop-blur-md"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#0b0d13]/95 shadow-[0_30px_90px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-4 w-4 text-white/55" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un titre, un artiste (playlist locale + YouTube Music)..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
          />
          {loading && <Loader2 className="h-4 w-4 animate-spin text-white/60" />}
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="cursor-pointer rounded-full p-1 text-white/55 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="tv-scroll max-h-[64vh] space-y-4 overflow-y-auto p-4">
          {hint && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs text-white/85">
              <span className="flex-1">{hint}</span>
              <button
                type="button"
                onClick={() => {
                  void startLiveCapture();
                  setMode('music');
                  setSearchOpen(false);
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-black"
                style={{ backgroundColor: palette.primary }}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>Capture Onglet</span>
              </button>
            </div>
          )}

          {/* Local Playlist Matches */}
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-white/45 uppercase">
              Playlist Locale ({localMatches.length})
            </p>
            {localMatches.length === 0 ? (
              <p className="text-xs text-white/40">Aucune piste locale correspondante.</p>
            ) : (
              <div className="space-y-1">
                {localMatches.map(({ track, idx }) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      void playTrackAt(idx);
                      setMode('music');
                      setSearchOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/10"
                  >
                    {track.coverUrl ? (
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="h-10 w-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10">
                        <Music className="h-4 w-4 text-white/50" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{track.title}</p>
                      <p className="truncate text-xs text-white/55">{track.artist}</p>
                    </div>
                    <Play className="h-4 w-4 text-white/60" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* YouTube Music Live Search */}
          {query.trim().length >= 2 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-semibold tracking-wider text-white/45 uppercase">
                  YouTube Music {ytDlpInstalled ? '· Lecture directe prête' : '· Ouverture & Capture'}
                </p>
                <a
                  href={`https://music.youtube.com/search?q=${encodeURIComponent(query.trim())}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-[11px] text-white/60 hover:text-white"
                >
                  <span>Tout voir sur YT Music</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {ytResults.length === 0 && !loading ? (
                <p className="text-xs text-white/45">
                  Aucun résultat direct — ouvre sur YouTube Music avec le lien ci-dessus.
                </p>
              ) : (
                <div className="space-y-1">
                  {ytResults.map((item) => (
                    <div
                      key={item.videoId}
                      className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-white/8"
                    >
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          className="h-10 w-10 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-500/20 text-red-400">
                          <Music className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{item.title}</p>
                        <p className="truncate text-xs text-white/55">
                          {item.artist}
                          {item.durationText ? ` · ${item.durationText}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handlePlayYtResult(item)}
                        className="cursor-pointer rounded-full px-3 py-1 text-xs font-semibold text-black transition hover:brightness-110"
                        style={{ backgroundColor: palette.primary }}
                      >
                        {ytDlpInstalled ? 'Écouter' : 'Ouvrir'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
