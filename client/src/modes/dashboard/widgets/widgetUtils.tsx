import { Cloud, CloudLightning, CloudRain, CloudSnow, Sun, Wind } from 'lucide-react';

export type WidgetShape = 'wide' | 'tall' | 'large' | 'compact';

export interface WidgetProps {
  colSpan: number;
  rowSpan: number;
  isEditing: boolean;
  onExpand?: (rect: DOMRect) => void;
}

export function getWidgetShape(colSpan: number, rowSpan: number): WidgetShape {
  if (colSpan >= 4 && rowSpan >= 2) return 'large';
  if (colSpan >= 4 && rowSpan === 1) return 'wide';
  if (colSpan <= 3 && rowSpan >= 2) return 'tall';
  return 'compact';
}

export function getWeatherMeta(code: number) {
  if (code === 0 || code === 1) return { label: 'Ciel clair', Icon: Sun, color: '#facc15' };
  if (code === 2 || code === 3) return { label: 'Nuageux', Icon: Cloud, color: '#94a3b8' };
  if (code >= 45 && code <= 48) return { label: 'Brouillard', Icon: Wind, color: '#cbd5e1' };
  if (code >= 51 && code <= 67) return { label: 'Pluie', Icon: CloudRain, color: '#38bdf8' };
  if (code >= 71 && code <= 77) return { label: 'Neige', Icon: CloudSnow, color: '#e2e8f0' };
  if (code >= 80 && code <= 82) return { label: 'Averses', Icon: CloudRain, color: '#38bdf8' };
  if (code >= 95) return { label: 'Orage', Icon: CloudLightning, color: '#fbbf24' };
  return { label: 'Variable', Icon: Cloud, color: '#94a3b8' };
}

export function formatShortFrDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

export function daysRemaining(iso: string): number {
  const target = new Date(iso).getTime();
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetMidnight = new Date(
    new Date(target).getFullYear(),
    new Date(target).getMonth(),
    new Date(target).getDate(),
  ).getTime();
  return Math.round((targetMidnight - todayMidnight) / 86400000);
}

const EXAM_DEADLINE_REGEX =
  /\b(partiel|partiels|exam|examen|examens|ds|cc|ct|controle|eval|evaluation|devoir|devoirs|dm|rendu|rendus|remise|depot|projet|soutenance|oral|qcm|test|rattrapage|deadline|stage|entretien|tp\s*note)\b/i;

export function isExamOrDeadlineEvent(summary: string): boolean {
  const normalized = summary
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return EXAM_DEADLINE_REGEX.test(normalized);
}
