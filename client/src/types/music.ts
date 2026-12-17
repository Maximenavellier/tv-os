export type ThemeId =
  | 'retro-vfd'
  | 'jdm-stereo'
  | 'crt-oscilloscope'
  | 'vinyl'
  | 'studio-minimal';

export type ThemeCategory = 'A' | 'B' | 'D';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  shortName: string;
  category: ThemeCategory;
  categoryLabel: string;
  description: string;
  implemented: boolean;
  shortcut?: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  src: string;
  coverUrl: string | null;
  isDemo?: boolean;
  demoKey?:
    | 'neon-telemetry'
    | 'midnight-touge'
    | 'velvet-orbit'
    | 'turbo-drift'
    | 'solar-flare'
    | 'tokyo-rain';
  bpm?: number;
  fileName?: string;
}

export interface AlbumPalette {
  primary: string;
  secondary: string;
  surface: string;
  primaryRgb: string;
  secondaryRgb: string;
  surfaceRgb: string;
}

export interface AudioBands {
  bass: number;
  mid: number;
  treble: number;
}

export interface AudioMetrics {
  frequencyData: Uint8Array;
  timeDomainData: Uint8Array;
  bands: AudioBands;
  energy: number;
  bassKick: number;
  isActive: boolean;
}
