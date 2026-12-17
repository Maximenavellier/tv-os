import { useEffect, useRef } from 'react';
import { audioEngine } from '../core/audio/AudioEngine';
import type { AudioMetrics } from '../types/music';
import { useAudioPlayer } from './useAudioPlayer';

type AnalyserListener = (metrics: AudioMetrics) => void;

const BIN_COUNT = 256;

class AnalyserHub {
  private freq = new Uint8Array(BIN_COUNT);
  private time = new Uint8Array(BIN_COUNT);
  private listeners = new Set<AnalyserListener>();
  private rafId: number | null = null;
  private prevBass = 0;
  private kickEnv = 0;
  private activeFlag = false;

  public metrics: AudioMetrics = {
    frequencyData: this.freq,
    timeDomainData: this.time,
    bands: { bass: 0, mid: 0, treble: 0 },
    energy: 0,
    bassKick: 0,
    isActive: false,
  };

  public setActive(active: boolean) {
    this.activeFlag = active;
    this.metrics.isActive = active;
  }

  public subscribe(listener: AnalyserListener): () => void {
    this.listeners.add(listener);
    if (this.listeners.size === 1) {
      this.start();
    }
    // Emit current snapshot immediately
    listener(this.metrics);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.stop();
      }
    };
  }

  private start() {
    if (this.rafId !== null) return;
    const tick = () => {
      this.sample();
      for (const fn of this.listeners) {
        fn(this.metrics);
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private sample() {
    const hasAnalyser = audioEngine.analyserNode !== null;

    if (this.activeFlag && hasAnalyser) {
      audioEngine.getFrequencyData(this.freq);
      audioEngine.getTimeDomainData(this.time);

      // Compute Bass (bins 0..9 ~ 0-860Hz), Mid (10..52 ~ 860-4.5kHz), Treble (53..160 ~ 4.5k-14kHz)
      let bassSum = 0;
      for (let i = 0; i <= 9; i++) bassSum += this.freq[i];
      const bass = bassSum / (10 * 255);

      let midSum = 0;
      for (let i = 10; i <= 52; i++) midSum += this.freq[i];
      const mid = midSum / (43 * 255);

      let trebleSum = 0;
      for (let i = 53; i <= 160; i++) trebleSum += this.freq[i];
      const treble = trebleSum / (108 * 255);

      const energy = Math.min(1, bass * 0.52 + mid * 0.32 + treble * 0.16);
      const deltaBass = Math.max(0, bass - this.prevBass);
      this.prevBass = bass * 0.75 + this.prevBass * 0.25;
      this.kickEnv = Math.max(this.kickEnv * 0.80, Math.min(1, bass * 0.7 + deltaBass * 2.8));

      this.metrics.bands = { bass, mid, treble };
      this.metrics.energy = energy;
      this.metrics.bassKick = this.kickEnv;
      this.metrics.isActive = true;
    } else {
      // Smoothly decay real values to 0 when paused (never fake motion)
      let anyNonZero = false;
      for (let i = 0; i < this.freq.length; i++) {
        if (this.freq[i] > 0) {
          this.freq[i] = Math.floor(this.freq[i] * 0.8);
          anyNonZero = true;
        }
        // Center waveform to 128
        const diff = this.time[i] - 128;
        if (Math.abs(diff) > 1) {
          this.time[i] = Math.round(128 + diff * 0.8);
        } else {
          this.time[i] = 128;
        }
      }

      if (anyNonZero || this.kickEnv > 0.005) {
        this.metrics.bands = {
          bass: this.metrics.bands.bass * 0.8,
          mid: this.metrics.bands.mid * 0.8,
          treble: this.metrics.bands.treble * 0.8,
        };
        this.metrics.energy *= 0.8;
        this.kickEnv *= 0.82;
        this.metrics.bassKick = this.kickEnv;
      } else {
        this.metrics.bands = { bass: 0, mid: 0, treble: 0 };
        this.metrics.energy = 0;
        this.kickEnv = 0;
        this.metrics.bassKick = 0;
      }
      this.metrics.isActive = false;
    }
  }
}

export const analyserHub = new AnalyserHub();

export function useAudioAnalyser() {
  const { isPlaying, isLiveCapture } = useAudioPlayer();
  const isActive = isPlaying || isLiveCapture;
  const metricsRef = useRef<AudioMetrics>(analyserHub.metrics);

  useEffect(() => {
    analyserHub.setActive(isActive);
  }, [isActive]);

  useEffect(() => {
    return analyserHub.subscribe((m) => {
      metricsRef.current = m;
    });
  }, []);

  return {
    metricsRef,
    subscribe: (fn: AnalyserListener) => analyserHub.subscribe(fn),
    isActive,
  };
}
