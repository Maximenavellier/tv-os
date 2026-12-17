import { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAudioAnalyser } from '../../../hooks/useAudioAnalyser';
import { useAudioPlayer } from '../../../hooks/useAudioPlayer';
import { formatTime } from '../../../utils/formatTime';

type OelMode = 'kenwood3d' | 'touge';

const MODE_OPTIONS: { id: OelMode; label: string }[] = [
  { id: 'kenwood3d', label: 'KENWOOD 3D' },
  { id: 'touge', label: 'TOUGE NIGHT' },
];

function drawSmoothMountainRidge(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number }[],
  bottomY: number,
  fill: string,
  stroke?: string,
  lineWidth = 2,
  glowColor?: string,
  glowBlur = 0,
) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, bottomY);
  ctx.lineTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, bottomY);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();

  if (stroke) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    if (glowColor && glowBlur > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = glowBlur;
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.restore();
  }
}

function drawCountachRear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  bassKick: number,
  flameLife: number,
  swayX: number,
  bounceY: number,
  dpr: number,
) {
  ctx.save();
  ctx.translate(cx + swayX, baseY + bounceY);
  ctx.scale(scale, scale);

  // Low wide ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.beginPath();
  ctx.ellipse(0, 7, 146, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ultra-wide 345mm rear tires
  ctx.fillStyle = '#06070a';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-130, -28, 38, 36, 4);
  ctx.roundRect(92, -28, 38, 36, 4);
  ctx.fill();
  ctx.stroke();

  // Lower rear valence & quad Lamborghini Countach exhaust tips
  ctx.fillStyle = '#090310';
  ctx.beginPath();
  ctx.moveTo(-104, -22);
  ctx.lineTo(104, -22);
  ctx.lineTo(94, -4);
  ctx.lineTo(-94, -4);
  ctx.closePath();
  ctx.fill();

  const exhaustXs = [-66, -50, 50, 66];
  exhaustXs.forEach((ex) => {
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.arc(ex, -10, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#05010a';
    ctx.beginPath();
    ctx.arc(ex, -10, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Alternating 1-in-2 kick exhaust backfire flame (white -> violet/crimson -> dark orange-red)
    if (flameLife > 0.04) {
      ctx.save();
      const fLen = (14 + flameLife * 24) * (0.9 + Math.random() * 0.22);
      const grad = ctx.createRadialGradient(ex, -6, 1, ex, -4 + fLen * 0.3, fLen);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.28, '#e879f9');
      grad.addColorStop(0.65, '#dc2626');
      grad.addColorStop(1, 'rgba(153, 27, 27, 0)');

      ctx.fillStyle = grad;
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 18 * dpr * flameLife;
      ctx.globalAlpha = Math.min(1, flameLife * 1.15);
      ctx.beginPath();
      ctx.ellipse(ex, -5 + fLen * 0.22, 5.2 * (0.6 + flameLife * 0.6), fLen * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

  // Iconic Countach wide flat wedge rear body + flared wheel arches (violet + dark crimson trim)
  const bodyGrad = ctx.createLinearGradient(0, -74, 0, -16);
  bodyGrad.addColorStop(0, '#26103b');
  bodyGrad.addColorStop(0.55, '#11061e');
  bodyGrad.addColorStop(1, '#06020c');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.9;

  ctx.beginPath();
  ctx.moveTo(-128, -20);
  ctx.lineTo(-122, -48); // wide left flare
  ctx.lineTo(-98, -58); // rear deck corner
  ctx.lineTo(-68, -74); // fastback flying buttress
  ctx.lineTo(68, -74); // flat roof edge
  ctx.lineTo(98, -58); // rear deck corner
  ctx.lineTo(122, -48); // wide right flare
  ctx.lineTo(128, -20);
  ctx.lineTo(92, -16);
  ctx.lineTo(-92, -16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rear engine deck louvers (Countach flying buttresses + slats)
  ctx.fillStyle = '#05010a';
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-58, -71);
  ctx.lineTo(58, -71);
  ctx.lineTo(74, -56);
  ctx.lineTo(-74, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  [-66, -62, -59].forEach((ly) => {
    ctx.beginPath();
    ctx.moveTo(-58, ly);
    ctx.lineTo(58, ly);
    ctx.stroke();
  });

  // Black horizontal center grille between tail-lights + license plate
  ctx.fillStyle = '#050109';
  ctx.fillRect(-52, -51, 104, 24);
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
  for (let gx = -46; gx <= 46; gx += 8) {
    ctx.beginPath();
    ctx.moveTo(gx, -50);
    ctx.lineTo(gx, -28);
    ctx.stroke();
  }

  ctx.fillStyle = '#0b0314';
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
  ctx.beginPath();
  ctx.roundRect(-24, -47, 48, 17, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f3e8ff';
  ctx.font = 'bold 8.5px "Share Tech Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('LP5000', 0, -35.5);
  ctx.textAlign = 'left';

  // Iconic Lamborghini Countach trapezoidal multi-segment tail-lights
  ctx.save();
  ctx.shadowColor = '#dc2626';
  ctx.shadowBlur = (12 + bassKick * 18) * dpr;

  [-1, 1].forEach((side) => {
    const innerX = side * 56;
    const outerX = side * 114;
    const midX = side * 86;

    // Angled trapezoidal housing
    ctx.fillStyle = '#200308';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(innerX, -51);
    ctx.lineTo(outerX, -48);
    ctx.lineTo(outerX - side * 4, -27);
    ctx.lineTo(innerX, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Red brake segment
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(innerX + side * 3, -48);
    ctx.lineTo(midX, -46.5);
    ctx.lineTo(midX, -30);
    ctx.lineTo(innerX + side * 3, -30);
    ctx.closePath();
    ctx.fill();

    // Dark amber outer corner segment
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(midX + side * 3, -46.5);
    ctx.lineTo(outerX - side * 3, -45.5);
    ctx.lineTo(outerX - side * 6, -30);
    ctx.lineTo(midX + side * 3, -30);
    ctx.closePath();
    ctx.fill();
  });
  ctx.restore();

  // Signature Huge Countach V-Wing Rear Spoiler with angled endplates
  ctx.fillStyle = '#090212';
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.8;

  // Dual angled wing struts
  ctx.beginPath();
  ctx.moveTo(-48, -58);
  ctx.lineTo(-56, -86);
  ctx.lineTo(-46, -86);
  ctx.lineTo(-38, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(48, -58);
  ctx.lineTo(56, -86);
  ctx.lineTo(46, -86);
  ctx.lineTo(38, -58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wide sharp delta wing blade + angled wingtip fins
  ctx.beginPath();
  ctx.moveTo(-124, -84);
  ctx.lineTo(-114, -93);
  ctx.lineTo(114, -93);
  ctx.lineTo(124, -84);
  ctx.lineTo(118, -77);
  ctx.lineTo(-118, -77);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function JDMStereoTheme() {
  const {
    tracks,
    currentIndex,
    currentTrack,
    isPlaying,
    isLoadingTrack,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    isLiveCapture,
    isCurrentTrackLiked,
    playTrackAt,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleLikeCurrentTrack,
  } = useAudioPlayer();

  const { subscribe } = useAudioAnalyser();

  const oelCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [oelMode, setOelMode] = useState<OelMode>('kenwood3d');
  const oelModeRef = useRef<OelMode>(oelMode);
  oelModeRef.current = oelMode;

  const smoothed15Ref = useRef<Float32Array>(new Float32Array(15));
  const peaks15Ref = useRef<Float32Array>(new Float32Array(15));
  const smoothedMountainsRef = useRef<Float32Array>(new Float32Array(36));
  const scrollOffsetRef = useRef<number>(0);
  const clockRef = useRef<number>(0);
  const roadOffsetRef = useRef<number>(0);
  const discSpinRef = useRef<number>(0);
  const kickCountRef = useRef<number>(0);
  const kickArmedRef = useRef<boolean>(true);
  const lastKickAtRef = useRef<number>(0);
  const flameLifeRef = useRef<number>(0);

  const stateRef = useRef({
    currentIndex,
    currentTime,
    duration,
    isPlaying,
    isLiveCapture,
    volume,
    muted,
    title: currentTrack?.title ?? 'NO DISC',
    artist: currentTrack?.artist ?? 'PIONEER / KENWOOD',
    bpm: currentTrack?.bpm ?? 120,
  });
  stateRef.current = {
    currentIndex,
    currentTime,
    duration,
    isPlaying,
    isLiveCapture,
    volume,
    muted,
    title: currentTrack?.title ?? (isLiveCapture ? 'LIVE AUDIO CAPTURE' : 'NO DISC'),
    artist: currentTrack?.artist ?? (isLiveCapture ? 'YOUTUBE MUSIC / WEB' : 'UNKNOWN'),
    bpm: currentTrack?.bpm ?? 120,
  };

  useEffect(() => {
    const unsubscribe = subscribe((metrics) => {
      const canvas = oelCanvasRef.current;
      if (!canvas) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const tw = Math.max(1, Math.floor(rect.width * dpr));
      const th = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const { frequencyData, energy, bassKick, isActive } = metrics;
      const s = stateRef.current;
      const mode = oelModeRef.current;

      clockRef.current += isActive ? 0.025 + energy * 0.03 : 0.004;
      if (isActive) {
        scrollOffsetRef.current += 1.2 * dpr;
        discSpinRef.current += 0.09;
        roadOffsetRef.current = (roadOffsetRef.current + 0.032 + energy * 0.09) % 1;
      }

      if (mode === 'kenwood3d') {
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#04060c');
        bg.addColorStop(0.65, '#071124');
        bg.addColorStop(1, '#020408');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.45)';
        ctx.lineWidth = 2 * dpr;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.48, w * 0.47, h * 0.42, 0, Math.PI * 0.85, Math.PI * 1.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.48, w * 0.47, h * 0.42, 0, -Math.PI * 0.15, Math.PI * 0.15);
        ctx.stroke();
        ctx.restore();

        ctx.font = `bold ${Math.round(13 * dpr)}px "Share Tech Mono", monospace`;
        ctx.fillStyle = '#ff6b1a';
        ctx.fillText('LOUD', w * 0.035, h * 0.09);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillText('TUN   TAPE', w * 0.035, h * 0.155);
        ctx.fillStyle = '#a3ff33';
        ctx.fillText(s.isLiveCapture ? 'AUX' : 'CD', w * 0.125, h * 0.155);
        ctx.fillStyle = '#00e5ff';
        ctx.fillText('S.A · DSP', w * 0.165, h * 0.155);

        const cdX = w * 0.92;
        const cdY = h * 0.13;
        const cdR = Math.min(w, h) * 0.055;
        ctx.save();
        ctx.translate(cdX, cdY);
        ctx.rotate(discSpinRef.current);
        ctx.strokeStyle = '#ff6b1a';
        ctx.shadowColor = '#ff6b1a';
        ctx.shadowBlur = 10 * dpr;
        ctx.lineWidth = 2.2 * dpr;
        ctx.beginPath();
        ctx.arc(0, 0, cdR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, cdR * 0.55, 0.2, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, cdR * 0.55, Math.PI + 0.2, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();

        const trackNum = String(s.currentIndex + 1).padStart(2, '0');
        const mainClock =
          s.isLiveCapture && s.duration <= 0
            ? 'AUX   LIVE'
            : s.isLiveCapture
              ? `AUX   ${formatTime(s.currentTime)}`
              : `CD-${trackNum}   ${formatTime(s.currentTime)}`;
        ctx.save();
        ctx.font = `bold ${Math.round(Math.min(w * 0.055, h * 0.12))}px "Share Tech Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#d9fff8';
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 14 * dpr;
        ctx.fillText(mainClock, w * 0.5, h * 0.16);
        ctx.restore();

        const bandsCount = 15;
        const segRows = 12;
        const smoothed = smoothed15Ref.current;
        const peaks = peaks15Ref.current;

        const baseY = h * 0.69;
        const topY = h * 0.24;
        const reflBottomY = h * 0.90;
        const bottomSpan = w * 0.82;
        const topSpan = w * 0.58;
        const cx = w * 0.5;

        for (let b = 0; b < bandsCount; b++) {
          const bin = Math.floor(Math.pow(b / bandsCount, 1.4) * 150);
          const raw = (frequencyData[bin] || 0) / 255;
          const val = Math.min(1, raw * (0.95 + (b / bandsCount) * 0.38));
          smoothed[b] = val > smoothed[b] ? val : smoothed[b] * 0.76 + val * 0.24;
          const litRows = Math.round(smoothed[b] * segRows);

          if (litRows >= peaks[b]) peaks[b] = litRows;
          else peaks[b] = Math.max(0, peaks[b] - 0.16);

          const t0 = b / bandsCount;
          const t1 = (b + 0.82) / bandsCount;

          for (let r = 0; r < segRows; r++) {
            const yr0 = baseY - (r / segRows) * (baseY - topY);
            const yr1 = baseY - ((r + 0.76) / segRows) * (baseY - topY);
            const p0 = (baseY - yr0) / (baseY - topY);
            const p1 = (baseY - yr1) / (baseY - topY);

            const span0 = bottomSpan + (topSpan - bottomSpan) * p0;
            const span1 = bottomSpan + (topSpan - bottomSpan) * p1;

            const x00 = cx - span0 / 2 + t0 * span0;
            const x01 = cx - span0 / 2 + t1 * span0;
            const x11 = cx - span1 / 2 + t1 * span1;
            const x10 = cx - span1 / 2 + t0 * span1;

            const isLit = r < litRows;
            const isPeak = r === Math.round(peaks[b]) - 1 && peaks[b] > 0.5;

            ctx.beginPath();
            ctx.moveTo(x00, yr0);
            ctx.lineTo(x01, yr0);
            ctx.lineTo(x11, yr1);
            ctx.lineTo(x10, yr1);
            ctx.closePath();

            if (isPeak) {
              ctx.fillStyle = '#ff6b1a';
              ctx.shadowColor = '#ff6b1a';
              ctx.shadowBlur = 10 * dpr;
            } else if (isLit) {
              const color = r >= segRows - 2 ? '#ffffff' : r >= segRows - 5 ? '#38bdf8' : '#0095ff';
              ctx.fillStyle = color;
              ctx.shadowColor = color;
              ctx.shadowBlur = (6 + bassKick * 8) * dpr;
            } else {
              ctx.shadowBlur = 0;
              ctx.fillStyle = 'rgba(0, 149, 255, 0.10)';
            }
            ctx.fill();
            ctx.shadowBlur = 0;

            if (isLit && r < 5) {
              const ry0 = baseY + 6 * dpr + (r / 5) * (reflBottomY - baseY - 6 * dpr);
              const ry1 = baseY + 6 * dpr + ((r + 0.72) / 5) * (reflBottomY - baseY - 6 * dpr);
              ctx.beginPath();
              ctx.moveTo(x00, ry0);
              ctx.lineTo(x01, ry0);
              ctx.lineTo(x11, ry1);
              ctx.lineTo(x10, ry1);
              ctx.closePath();
              ctx.fillStyle = `rgba(0, 175, 255, ${0.24 - r * 0.04})`;
              ctx.fill();
            }
          }
        }

        ctx.fillStyle = 'rgba(0, 229, 255, 0.9)';
        ctx.font = `bold ${Math.round(16 * dpr)}px "Share Tech Mono", monospace`;
        const marquee = `${s.title}  //  ${s.artist}  //  ${s.bpm} BPM`;
        const twText = ctx.measureText(marquee).width;
        const padW = twText + 80 * dpr;
        const off = scrollOffsetRef.current % Math.max(1, padW);
        ctx.save();
        ctx.beginPath();
        ctx.rect(w * 0.06, h * 0.89, w * 0.88, h * 0.1);
        ctx.clip();
        if (twText <= w * 0.86) {
          ctx.fillText(marquee, w * 0.07, h * 0.955);
        } else {
          ctx.fillText(marquee, w * 0.07 - off, h * 0.955);
          ctx.fillText(marquee, w * 0.07 - off + padW, h * 0.955);
        }
        ctx.restore();
      } else {
        // TOUGE NIGHT: Violet & Dark Crimson Synthwave Grid + High Audio-Reactive Mountains + Clipped Sun + Countach
        const horizonY = h * 0.54;

        const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
        sky.addColorStop(0, '#06020d');
        sky.addColorStop(0.55, '#18062a');
        sky.addColorStop(1, '#2d081d');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, horizonY);

        // Pale lilac stars above horizon
        ctx.fillStyle = 'rgba(233, 213, 255, 0.5)';
        for (let i = 0; i < 30; i++) {
          const sx = (i * 173.3) % w;
          const sy = (i * 89.7) % (horizonY * 0.72);
          ctx.fillRect(sx, sy, 2 * dpr, 2 * dpr);
        }

        // Giant Bumping Retro Sun STRICTLY clipped ABOVE horizonY (zero bleed into ground/road)
        const sunR = Math.min(w, h) * (0.22 + bassKick * 0.04);
        const sunCx = w * 0.5;
        const sunCy = horizonY - sunR * 0.34;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, horizonY);
        ctx.clip();

        ctx.shadowColor = '#dc2626';
        ctx.shadowBlur = (26 + bassKick * 34) * dpr;
        ctx.beginPath();
        ctx.arc(sunCx, sunCy, sunR, 0, Math.PI * 2);
        ctx.clip();

        const sunGrad = ctx.createLinearGradient(0, sunCy - sunR, 0, horizonY);
        sunGrad.addColorStop(0, '#fde047');
        sunGrad.addColorStop(0.42, '#f97316');
        sunGrad.addColorStop(0.76, '#dc2626');
        sunGrad.addColorStop(1, '#7f1d1d');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(sunCx - sunR, sunCy - sunR, sunR * 2, sunR * 2);

        // Synthwave horizontal scan gaps on lower half of sun (matching violet-crimson sky)
        ctx.fillStyle = '#1d0626';
        for (let g = 0; g < 6; g++) {
          const gy = sunCy + sunR * (0.1 + g * 0.13);
          const gh = Math.max(2 * dpr, (2 + g * 1.8) * dpr);
          ctx.fillRect(sunCx - sunR, gy, sunR * 2, gh);
        }
        ctx.restore();

        // High-resolution fast-attack audio-reactive mountain silhouettes
        const mtPts = smoothedMountainsRef.current;
        const count = mtPts.length;
        for (let i = 0; i < count; i++) {
          const distCenter = Math.abs(i / (count - 1) - 0.5) * 2;
          const bin = Math.floor(distCenter * 105);
          const raw = (frequencyData[bin] || 0) / 255;
          const boosted = Math.min(1.25, Math.pow(raw, 0.78) * 1.32);
          mtPts[i] =
            boosted > mtPts[i]
              ? boosted
              : mtPts[i] * 0.76 + boosted * 0.24;
        }

        // Layer 1: Far deep-purple peaks with dark crimson rim (heavy audio reaction)
        const farPoints: { x: number; y: number }[] = [];
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const dist = Math.abs(t - 0.5) * 2;
          const valleyMask = Math.min(1, Math.pow(dist / 0.22, 1.25));
          const steepProfile = Math.pow(dist, 0.75) * h * 0.27;
          const ridgeNoise = Math.abs(Math.sin(i * 1.45)) * h * 0.045 * valleyMask;
          const audioLift = (mtPts[i] * h * 0.28 + bassKick * h * 0.06) * valleyMask;
          farPoints.push({
            x: t * w,
            y: Math.max(h * 0.06, horizonY - h * 0.02 - steepProfile - ridgeNoise - audioLift),
          });
        }
        drawSmoothMountainRidge(
          ctx,
          farPoints,
          horizonY,
          '#130522',
          'rgba(185, 28, 28, 0.62)',
          1.6 * dpr,
        );

        // Layer 2: Mid glowing violet mountains reacting strongly to frequency bands
        const midPoints: { x: number; y: number }[] = [];
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const dist = Math.abs(t - 0.5) * 2;
          const valleyMask = Math.min(1, Math.pow(dist / 0.22, 1.25));
          const steepCanyon = Math.pow(dist, 0.88) * h * 0.22;
          const jagged = ((i % 2 === 0 ? 1 : 0.35) * h * 0.028) * valleyMask;
          const audioLift = (mtPts[i] * h * 0.3 + bassKick * h * 0.05) * valleyMask;
          midPoints.push({
            x: t * w,
            y: Math.max(h * 0.08, horizonY - steepCanyon - jagged - audioLift),
          });
        }
        const midStroke = bassKick > 0.55 ? '#e879f9' : '#a855f7';
        drawSmoothMountainRidge(
          ctx,
          midPoints,
          horizonY,
          '#0a0314',
          midStroke,
          2.4 * dpr,
          '#9333ea',
          (8 + bassKick * 16) * dpr,
        );

        // Layer 3: Foreground dark canyon walls with dark crimson rim
        const nearPoints: { x: number; y: number }[] = [];
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const dist = Math.abs(t - 0.5) * 2;
          const valleyMask = Math.min(1, Math.pow(dist / 0.24, 1.3));
          const wall = Math.pow(Math.max(0, dist - 0.14) / 0.86, 1.15) * h * 0.17;
          nearPoints.push({
            x: t * w,
            y: horizonY + 1 * dpr - wall - mtPts[i] * valleyMask * h * 0.14,
          });
        }
        drawSmoothMountainRidge(
          ctx,
          nearPoints,
          horizonY + 1 * dpr,
          '#05010a',
          'rgba(185, 28, 28, 0.78)',
          1.5 * dpr,
        );

        // Ground Plane Below Horizon: Synthwave Perspective Grid Floor (Sol Quadrillage)
        const groundGrad = ctx.createLinearGradient(0, horizonY, 0, h);
        groundGrad.addColorStop(0, '#160524');
        groundGrad.addColorStop(0.35, '#0d0318');
        groundGrad.addColorStop(1, '#050109');
        ctx.fillStyle = groundGrad;
        ctx.fillRect(0, horizonY, w, h - horizonY);

        // Horizon neon hairline (violet + crimson pulse)
        ctx.save();
        ctx.strokeStyle = '#c084fc';
        ctx.shadowColor = '#991b1b';
        ctx.shadowBlur = (10 + bassKick * 14) * dpr;
        ctx.lineWidth = 2.2 * dpr;
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.lineTo(w, horizonY);
        ctx.stroke();
        ctx.restore();

        // Perspective radiating floor grid lines from vanishing point
        for (let k = -10; k <= 10; k++) {
          const isCrimsonAccent = Math.abs(k) % 2 === 1;
          ctx.strokeStyle = isCrimsonAccent
            ? `rgba(153, 27, 27, ${0.38 + bassKick * 0.25})`
            : `rgba(168, 85, 247, ${0.34 + bassKick * 0.22})`;
          ctx.lineWidth = 1.3 * dpr;
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + k * w * 0.012, horizonY);
          ctx.lineTo(w * 0.5 + k * w * 0.12, h);
          ctx.stroke();
        }

        // Scrolling horizontal grid depth lines across full ground width
        for (let i = 0; i < 12; i++) {
          const t = (i / 12 + roadOffsetRef.current) % 1;
          const p = Math.pow(t, 2.3);
          const gy = horizonY + p * (h - horizonY);
          ctx.strokeStyle =
            i % 3 === 0
              ? `rgba(185, 28, 28, ${0.22 + p * 0.45})`
              : `rgba(168, 85, 247, ${0.18 + p * 0.52})`;
          ctx.lineWidth = Math.max(1, (0.9 + p * 1.4) * dpr);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }

        // Perspective Touge Asphalt Highway on top of Grid Floor
        ctx.fillStyle = '#06020c';
        ctx.beginPath();
        ctx.moveTo(w * 0.45, horizonY);
        ctx.lineTo(w * 0.55, horizonY);
        ctx.lineTo(w * 0.94, h);
        ctx.lineTo(w * 0.06, h);
        ctx.closePath();
        ctx.fill();

        // Guardrail violet edges with dark crimson glow
        ctx.save();
        ctx.strokeStyle = '#c084fc';
        ctx.shadowColor = '#991b1b';
        ctx.shadowBlur = (10 + bassKick * 12) * dpr;
        ctx.lineWidth = 3 * dpr;
        ctx.beginPath();
        ctx.moveTo(w * 0.45, horizonY);
        ctx.lineTo(w * 0.06, h);
        ctx.moveTo(w * 0.55, horizonY);
        ctx.lineTo(w * 0.94, h);
        ctx.stroke();
        ctx.restore();

        // Scrolling road depth lines & center dashed crimson-amber strip
        for (let i = 0; i < 10; i++) {
          const t = (i / 10 + roadOffsetRef.current) % 1;
          const p = Math.pow(t, 2.2);
          const y = horizonY + p * (h - horizonY);
          const roadHalf = w * 0.05 + p * (w * 0.39);

          ctx.strokeStyle = `rgba(168, 85, 247, ${0.14 + p * 0.34})`;
          ctx.lineWidth = Math.max(1, p * 2.2 * dpr);
          ctx.beginPath();
          ctx.moveTo(w * 0.5 - roadHalf, y);
          ctx.lineTo(w * 0.5 + roadHalf, y);
          ctx.stroke();

          if (i % 2 === 0) {
            ctx.fillStyle = '#ef4444';
            const dashW = Math.max(2 * dpr, p * 10 * dpr);
            const dashH = Math.max(3 * dpr, p * 18 * dpr);
            ctx.fillRect(w * 0.5 - dashW / 2, y, dashW, dashH);
          }
        }

        // Kick rising-edge detector: fire exhaust flames cleanly on 1 kick out of 2
        const nowMs = performance.now();
        if (isActive) {
          if (bassKick < 0.36) {
            kickArmedRef.current = true;
          } else if (
            kickArmedRef.current &&
            bassKick > 0.54 &&
            nowMs - lastKickAtRef.current > 240
          ) {
            kickArmedRef.current = false;
            lastKickAtRef.current = nowMs;
            kickCountRef.current += 1;
            if (kickCountRef.current % 2 === 0) {
              flameLifeRef.current = 1;
            }
          }
        }
        flameLifeRef.current = Math.max(0, flameLifeRef.current - 0.085);

        // Full Detailed Lamborghini Countach Rear Silhouette centered on the road
        const carScale = (Math.min(w, h) / 480) * (1.14 + bassKick * 0.025);
        const swayX = isActive ? Math.sin(clockRef.current * 1.3) * 8 * dpr : 0;
        const bounceY = isActive ? Math.sin(clockRef.current * 5.4) * (1.4 + bassKick * 2.8) * dpr : 0;
        drawCountachRear(
          ctx,
          w * 0.5,
          h * 0.87,
          carScale,
          bassKick,
          flameLifeRef.current,
          swayX,
          bounceY,
          dpr,
        );

        // Top HUD (violet + crimson-red accents)
        ctx.fillStyle = '#c084fc';
        ctx.font = `bold ${Math.round(18 * dpr)}px "Share Tech Mono", monospace`;
        ctx.fillText(`AKINA STAGE // ${s.title.toUpperCase()}`, w * 0.035, h * 0.09);
        ctx.fillStyle = '#f87171';
        ctx.textAlign = 'right';
        ctx.fillText(`${s.bpm} BPM  ·  ${formatTime(s.currentTime)}`, w * 0.965, h * 0.09);
        ctx.textAlign = 'left';
      }

      // OEL pixel matrix mask overlay
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      const gridStep = Math.max(3, Math.round(4 * dpr));
      for (let y = 0; y < h; y += gridStep) {
        ctx.fillRect(0, y, w, 1);
      }
    });

    return unsubscribe;
  }, [subscribe]);

  const active = isPlaying || isLiveCapture;
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isTouge = oelMode === 'touge';

  return (
    <div className="relative flex h-full w-full flex-col gap-3 overflow-hidden bg-[#030509] px-4 pt-14 pb-4 text-white select-none md:px-7">
      {/* Panoramic Edge-to-Edge OEL / VFD Screen */}
      <div
        className={`relative min-h-0 flex-1 overflow-hidden rounded-2xl border transition-colors ${
          isTouge
            ? 'border-[#a855f7]/40 bg-[#05010a] shadow-[0_0_60px_rgba(168,85,247,0.18)]'
            : 'border-[#00d9ff]/35 bg-[#02060d] shadow-[0_0_60px_rgba(0,180,255,0.16)]'
        }`}
      >
        <canvas ref={oelCanvasRef} className="h-full w-full" />
      </div>

      {/* Slim Backlit JDM Control Strip (Kenwood 3D & Touge Night only) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-[#0a0e16]/95 px-4 py-2.5 shadow-lg">
        <div className="flex flex-wrap items-center gap-1.5">
          {MODE_OPTIONS.map((m) => {
            const selected = oelMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setOelMode(m.id)}
                className={`cursor-pointer rounded-md border px-3 py-1.5 font-tech-mono text-xs font-bold transition ${
                  selected
                    ? isTouge
                      ? 'border-[#a855f7] bg-[#a855f7]/20 text-[#e9d5ff] shadow-[0_0_12px_rgba(168,85,247,0.45)]'
                      : 'border-[#00e5ff] bg-[#00e5ff]/20 text-[#8ef7ff] shadow-[0_0_12px_rgba(0,229,255,0.4)]'
                    : 'border-white/15 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 lg:flex">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const exists = idx < tracks.length;
              const selected = idx === currentIndex && !isLiveCapture;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!exists}
                  onClick={() => exists && void playTrackAt(idx)}
                  className={`h-7 w-7 cursor-pointer rounded border font-tech-mono text-xs font-bold transition disabled:opacity-30 ${
                    selected
                      ? 'border-[#ff9f1c] bg-[#ff9f1c]/25 text-[#ffbe5c]'
                      : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/15'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void prevTrack()}
            className="cursor-pointer rounded-md border border-white/15 bg-white/5 p-2 hover:bg-white/15"
            title="Précédent"
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={isLoadingTrack}
            onClick={() => void togglePlay()}
            className="flex cursor-pointer items-center gap-1.5 rounded-md border border-[#00e5ff] bg-[#00e5ff] px-4 py-1.5 font-tech-mono text-xs font-bold text-black shadow-[0_0_16px_rgba(0,229,255,0.45)] transition hover:brightness-110"
          >
            {active ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            <span>{active ? 'PAUSE' : 'PLAY'}</span>
          </button>

          <button
            type="button"
            onClick={() => void nextTrack()}
            className="cursor-pointer rounded-md border border-white/15 bg-white/5 p-2 hover:bg-white/15"
            title="Suivant"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-w-[220px] flex-1 items-center gap-3 md:max-w-sm">
          <div
            role="slider"
            aria-label="Position de lecture"
            aria-valuemin={0}
            aria-valuemax={duration || 100}
            aria-valuenow={currentTime}
            tabIndex={0}
            onClick={(e) => {
              if (duration <= 0) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              seek(ratio * duration);
            }}
            className="h-2 flex-1 cursor-pointer overflow-hidden rounded-full bg-white/15"
          >
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${progress}%`,
                background: 'linear-gradient(90deg, #00e5ff, #ff9f1c)',
              }}
            />
          </div>

          <button
            type="button"
            onClick={toggleShuffle}
            className="cursor-pointer p-1.5"
            style={{ color: shuffle ? '#00e5ff' : 'rgba(255,255,255,0.55)' }}
          >
            <Shuffle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={cycleRepeat}
            className="cursor-pointer p-1.5"
            style={{ color: repeat !== 'off' ? '#ff9f1c' : 'rgba(255,255,255,0.55)' }}
          >
            {repeat === 'one' ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleLikeCurrentTrack()}
            aria-label="Liker le titre"
            title="Liker sur YouTube Music (L)"
            className="cursor-pointer p-1.5 transition hover:scale-110"
            style={{ color: isCurrentTrackLiked ? '#fb7185' : 'rgba(255,255,255,0.55)' }}
          >
            <Heart className={`h-3.5 w-3.5 ${isCurrentTrackLiked ? 'fill-current' : ''}`} />
          </button>

          <button type="button" onClick={toggleMute} className="cursor-pointer text-white/75 hover:text-white">
            {muted || volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            aria-label="Volume"
            className="h-1.5 w-16 cursor-pointer accent-[#00e5ff]"
          />
        </div>
      </div>
    </div>
  );
}
