export interface MoonInfo {
  phaseRatio: number; // 0..1 (0 = new, 0.5 = full)
  illuminationPct: number;
  ageDays: number;
  phaseName: string;
  nextFullMoon: Date;
  nextNewMoon: Date;
}

export interface AstroEvent {
  id: string;
  title: string;
  type: 'eclipse' | 'meteors' | 'iss' | 'planet';
  dateIso: string;
  detail: string;
}

const SYNODIC_MONTH = 29.53058867;
// Known new moon reference: 2000-01-06T18:14:00Z
const REF_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

export function getMoonInfo(date: Date = new Date()): MoonInfo {
  const daysSince = (date.getTime() - REF_NEW_MOON_MS) / 86400000;
  const cycles = daysSince / SYNODIC_MONTH;
  const phaseRatio = ((cycles % 1) + 1) % 1;
  const ageDays = phaseRatio * SYNODIC_MONTH;
  const illuminationPct = Math.round(((1 - Math.cos(phaseRatio * Math.PI * 2)) / 2) * 100);

  let phaseName = 'Nouvelle Lune';
  if (phaseRatio < 0.03 || phaseRatio >= 0.97) phaseName = 'Nouvelle Lune';
  else if (phaseRatio < 0.22) phaseName = 'Premier Croissant';
  else if (phaseRatio < 0.28) phaseName = 'Premier Quartier';
  else if (phaseRatio < 0.47) phaseName = 'Gibbeuse Croissante';
  else if (phaseRatio < 0.53) phaseName = 'Pleine Lune';
  else if (phaseRatio < 0.72) phaseName = 'Gibbeuse Décroissante';
  else if (phaseRatio < 0.78) phaseName = 'Dernier Quartier';
  else phaseName = 'Dernier Croissant';

  const daysToFull = ((0.5 - phaseRatio + 1) % 1) * SYNODIC_MONTH;
  const daysToNew = ((1 - phaseRatio) % 1 || 1) * SYNODIC_MONTH;

  return {
    phaseRatio,
    illuminationPct,
    ageDays: Number(ageDays.toFixed(1)),
    phaseName,
    nextFullMoon: new Date(date.getTime() + daysToFull * 86400000),
    nextNewMoon: new Date(date.getTime() + daysToNew * 86400000),
  };
}

const KNOWN_ASTRO_EVENTS: AstroEvent[] = [
  {
    id: 'ursids-2026',
    title: 'Pluie d’étoiles filantes · Ursides',
    type: 'meteors',
    dateIso: '2026-12-22T22:00:00+01:00',
    detail: 'Pic ~10 météores/h autour de la Petite Ourse',
  },
  {
    id: 'quadrantids-2027',
    title: 'Pluie d’étoiles filantes · Quadrantides',
    type: 'meteors',
    dateIso: '2027-01-03T23:30:00+01:00',
    detail: 'Pic majeur hivernal jusqu’à 80–110 météores/h',
  },
  {
    id: 'iss-pass-next',
    title: 'Passage Station Spatiale (ISS)',
    type: 'iss',
    dateIso: '2026-12-18T18:42:00+01:00',
    detail: 'Trajectoire Ouest → Est · Mag -3.2 (selon couverture nuageuse)',
  },
  {
    id: 'lunar-eclipse-2027-02',
    title: 'Éclipse lunaire pénombrale',
    type: 'eclipse',
    dateIso: '2027-02-20T23:15:00+01:00',
    detail: 'Visible depuis la France métropolitaine',
  },
  {
    id: 'lyrids-2027',
    title: 'Pluie d’étoiles filantes · Lyrides',
    type: 'meteors',
    dateIso: '2027-04-22T23:00:00+02:00',
    detail: 'Pic ~18 météores/h rapides et brillants',
  },
  {
    id: 'solar-eclipse-2027-08',
    title: 'Éclipse solaire partielle',
    type: 'eclipse',
    dateIso: '2027-08-02T10:30:00+02:00',
    detail: 'Éclipse majeure sur l’Europe du Sud, partielle dans le Nord',
  },
  {
    id: 'perseids-2027',
    title: 'Pluie d’étoiles filantes · Perséides',
    type: 'meteors',
    dateIso: '2027-08-12T23:30:00+02:00',
    detail: 'Grand pic estival jusqu’à 100 météores/h',
  },
  {
    id: 'geminids-2027',
    title: 'Pluie d’étoiles filantes · Géminides',
    type: 'meteors',
    dateIso: '2027-12-14T22:30:00+01:00',
    detail: 'Meilleure pluie de l’année (~120 météores/h)',
  },
];

export function getUpcomingAstroEvents(now: Date = new Date()): AstroEvent[] {
  const moon = getMoonInfo(now);
  const dynamicMoonEvents: AstroEvent[] = [
    {
      id: 'next-full-moon',
      title: 'Prochaine Pleine Lune',
      type: 'planet',
      dateIso: moon.nextFullMoon.toISOString(),
      detail: 'Illumination 100 % — idéal photo nocturne',
    },
    {
      id: 'next-new-moon',
      title: 'Prochaine Nouvelle Lune (Ciel noir)',
      type: 'planet',
      dateIso: moon.nextNewMoon.toISOString(),
      detail: 'Aucune lumière lunaire — idéal ciel profond & étoiles',
    },
  ];

  const threshold = now.getTime() - 12 * 3600 * 1000;
  return [...KNOWN_ASTRO_EVENTS, ...dynamicMoonEvents]
    .filter((ev) => new Date(ev.dateIso).getTime() >= threshold)
    .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
}
