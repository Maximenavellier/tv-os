import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { useAlbumColors } from '../hooks/useAlbumColors';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { useTvOsState } from '../hooks/useTvOsState';
import { getWeatherMeta } from '../modes/dashboard/widgets/widgetUtils';

interface AmbientMediaSnapshot {
  active: boolean;
  title: string;
  artist: string;
  app: string;
  coverUrl: string | null;
}

export function ScreensaverOverlay() {
  const { screensaverOpen, setScreensaverOpen, weather, serverOnline } = useTvOsState();
  const { currentTrack, isPlaying, isLiveCapture } = useAudioPlayer();
  const palette = useAlbumColors();

  const [now, setNow] = useState(() => new Date());
  const [shift, setShift] = useState({ x: 0, y: 0 });
  const [smtcMedia, setSmtcMedia] = useState<AmbientMediaSnapshot | null>(null);

  useEffect(() => {
    if (!screensaverOpen) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 10000);
    // Gentle OLED burn-in drift every 45s
    const shiftId = window.setInterval(() => {
      setShift({
        x: Math.round((Math.random() - 0.5) * 32),
        y: Math.round((Math.random() - 0.5) * 24),
      });
    }, 45000);
    return () => {
      window.clearInterval(id);
      window.clearInterval(shiftId);
    };
  }, [screensaverOpen]);

  // Also check Windows SMTC (detects Stremio/YouTube/YouTube Music even outside Live Capture)
  useEffect(() => {
    if (!screensaverOpen || !serverOnline) return;
    let active = true;
    const poll = () => {
      void fetch('/api/now-playing')
        .then((r) => r.json())
        .then((j) => {
          if (!active) return;
          if (j.ok && j.active && j.status === 'Playing' && j.title) {
            setSmtcMedia({
              active: true,
              title: j.title,
              artist: j.artist || j.app || 'En cours',
              app: j.app || '',
              coverUrl: j.coverUrl || null,
            });
          } else {
            setSmtcMedia(null);
          }
        })
        .catch(() => {});
    };
    poll();
    const id = window.setInterval(poll, 4000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [screensaverOpen, serverOnline]);

  if (!screensaverOpen) return null;

  const timeStr = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const weatherMeta = weather ? getWeatherMeta(weather.current.weatherCode) : null;
  const WeatherIcon = weatherMeta?.Icon;

  const mediaTitle =
    (isPlaying || isLiveCapture) && currentTrack
      ? currentTrack.title
      : smtcMedia?.title || null;
  const mediaSub =
    (isPlaying || isLiveCapture) && currentTrack
      ? currentTrack.artist
      : smtcMedia?.artist || null;
  const mediaCover =
    (isPlaying || isLiveCapture) && currentTrack
      ? currentTrack.coverUrl
      : smtcMedia?.coverUrl || null;

  return (
    <div
      onClick={() => setScreensaverOpen(false)}
      className="fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-[#040507] text-white select-none"
    >
      {/* Subtle Ambient Backdrop */}
      {mediaCover ? (
        <img
          src={mediaCover}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-3xl transition-opacity duration-1000"
        />
      ) : (
        <div
          className="pointer-events-none absolute inset-0 transition-all duration-1000"
          style={{
            background: `radial-gradient(ellipse 65% 55% at 50% 42%, rgba(${palette.primaryRgb}, 0.10), transparent 65%), radial-gradient(ellipse 55% 45% at 30% 70%, rgba(${palette.secondaryRgb}, 0.08), transparent 65%), #040507`,
          }}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-black/45" />

      {/* Ultra-Minimalist Centered Clock, Weather & Playing Media Pill */}
      <div
        className="relative z-10 flex flex-col items-center text-center transition-transform duration-1000"
        style={{ transform: `translate(${shift.x}px, ${shift.y}px)` }}
      >
        <div className="text-[108px] leading-none font-extralight tracking-[-0.04em] text-white/95 tabular-nums sm:text-[136px]">
          {timeStr}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-base font-light capitalize text-white/60 sm:text-lg">
          <span>{dateStr}</span>
          {weather && (
            <>
              <span className="text-white/25">·</span>
              <span className="inline-flex items-center gap-2 normal-case text-white/75">
                {WeatherIcon && (
                  <WeatherIcon className="h-4 w-4 opacity-85" style={{ color: weatherMeta?.color }} />
                )}
                <span>
                  {weather.location} {weather.current.tempC}°
                </span>
              </span>
            </>
          )}
        </div>

        {mediaTitle && (
          <div className="mt-10 flex max-w-md items-center gap-3.5 rounded-full border border-white/12 bg-white/[0.06] py-2 pr-5 pl-2.5 backdrop-blur-2xl">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black/60">
              {mediaCover ? (
                <img src={mediaCover} alt="" className="h-full w-full object-cover" />
              ) : (
                <Disc3 className="h-5 w-5 text-white/60" />
              )}
            </div>
            <div className="min-w-0 text-left">
              <p className="truncate text-sm font-medium text-white">{mediaTitle}</p>
              {mediaSub && <p className="truncate text-xs text-white/55">{mediaSub}</p>}
            </div>
          </div>
        )}
      </div>

      <p className="pointer-events-none fixed bottom-6 text-[11px] tracking-wide text-white/25">
        Touche ou clique pour quitter la veille
      </p>
    </div>
  );
}
