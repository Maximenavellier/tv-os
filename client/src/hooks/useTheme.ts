import { useCallback, useEffect, useState } from 'react';
import type { ThemeId, ThemeMeta } from '../types/music';

export const THEME_REGISTRY: ThemeMeta[] = [
  {
    id: 'retro-vfd',
    name: 'Rétrofuturiste VFD',
    shortName: 'VFD Rétro',
    category: 'A',
    categoryLabel: 'Rétrofuturiste & Audio-Réactif',
    description: 'Wireframe néon, spectre VFD 32 bandes à crêtes et tunnel vectoriel 3D.',
    implemented: true,
    shortcut: '1',
  },
  {
    id: 'jdm-stereo',
    name: 'Autoradio JDM 90s',
    shortName: 'JDM OEL',
    category: 'A',
    categoryLabel: 'Rétrofuturiste & Audio-Réactif',
    description: 'Grand écran OEL panoramique : Kenwood 3D et Touge Night.',
    implemented: true,
    shortcut: '2',
  },
  {
    id: 'crt-oscilloscope',
    name: 'Oscilloscope CRT',
    shortName: 'CRT Quad',
    category: 'A',
    categoryLabel: 'Rétrofuturiste & Audio-Réactif',
    description: 'Moniteur cathodique 4 quadrants : Radar, Waveform, Lissajous XY et contrôles.',
    implemented: true,
    shortcut: '3',
  },
  {
    id: 'vinyl',
    name: 'Platine Vinyle',
    shortName: 'Vinyle',
    category: 'B',
    categoryLabel: 'Objet Physique & Tactile',
    description: 'Platine vinyle avec halo de barres colorées, bras articulé et animation de disque.',
    implemented: true,
    shortcut: '4',
  },
  {
    id: 'studio-minimal',
    name: 'Studio Minimal',
    shortName: 'Minimal',
    category: 'D',
    categoryLabel: 'Sobre & Épuré',
    description: 'Écoute épurée : Noir Mat, Clair ou Ambiance dégradée aux couleurs de l’album.',
    implemented: true,
    shortcut: '5',
  },
];

const STORAGE_KEY = 'tvos_music_theme';

export function useTheme() {
  const [activeTheme, setActiveThemeState] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
      const valid = THEME_REGISTRY.find((t) => t.id === saved && t.implemented);
      return valid ? valid.id : 'retro-vfd';
    } catch {
      return 'retro-vfd';
    }
  });

  const setTheme = useCallback((id: ThemeId) => {
    const meta = THEME_REGISTRY.find((t) => t.id === id);
    if (!meta || !meta.implemented) return;
    setActiveThemeState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const nextTheme = useCallback(() => {
    const idx = THEME_REGISTRY.findIndex((t) => t.id === activeTheme);
    const next = THEME_REGISTRY[(idx + 1) % THEME_REGISTRY.length];
    setTheme(next.id);
  }, [activeTheme, setTheme]);

  const prevTheme = useCallback(() => {
    const idx = THEME_REGISTRY.findIndex((t) => t.id === activeTheme);
    const prev = THEME_REGISTRY[(idx - 1 + THEME_REGISTRY.length) % THEME_REGISTRY.length];
    setTheme(prev.id);
  }, [activeTheme, setTheme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const match = THEME_REGISTRY.find((t) => t.shortcut === e.key);
      if (match) {
        setTheme(match.id);
      }
    };
    const onRemoteTheme = (e: Event) => {
      const id = (e as CustomEvent<ThemeId>).detail;
      if (id) setTheme(id);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('tvos:remote-theme', onRemoteTheme);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('tvos:remote-theme', onRemoteTheme);
    };
  }, [setTheme]);

  const activeMeta =
    THEME_REGISTRY.find((t) => t.id === activeTheme) ?? THEME_REGISTRY[0];

  return {
    activeTheme,
    activeMeta,
    themes: THEME_REGISTRY,
    setTheme,
    nextTheme,
    prevTheme,
  };
}
