import { useEffect, useState } from 'react';
import { DEFAULT_PALETTE, extractPaletteFromImage } from '../core/colors/colorExtractor';
import type { AlbumPalette } from '../types/music';
import { useAudioPlayer } from './useAudioPlayer';

export function useAlbumColors(): AlbumPalette {
  const { currentTrack } = useAudioPlayer();
  const [palette, setPalette] = useState<AlbumPalette>(DEFAULT_PALETTE);
  const coverUrl = currentTrack?.coverUrl ?? null;

  useEffect(() => {
    let cancelled = false;
    void extractPaletteFromImage(coverUrl).then((extracted) => {
      if (cancelled) return;
      setPalette(extracted);
      const root = document.documentElement;
      root.style.setProperty('--color-primary', extracted.primary);
      root.style.setProperty('--color-secondary', extracted.secondary);
      root.style.setProperty('--color-surface', extracted.surface);
      root.style.setProperty('--color-primary-rgb', extracted.primaryRgb);
      root.style.setProperty('--color-secondary-rgb', extracted.secondaryRgb);
      root.style.setProperty('--color-surface-rgb', extracted.surfaceRgb);
    });
    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  return palette;
}
