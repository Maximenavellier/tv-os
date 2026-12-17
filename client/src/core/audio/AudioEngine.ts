export class AudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private liveStream: MediaStream | null = null;
  private liveSource: MediaStreamAudioSourceNode | null = null;
  private liveGainNode: GainNode | null = null;
  private analyserDelay: DelayNode | null = null;
  private silentGain: GainNode | null = null;
  private isLiveMode = false;

  constructor() {
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'metadata';
  }

  public get element(): HTMLAudioElement {
    return this.audio;
  }

  public get analyserNode(): AnalyserNode | null {
    return this.analyser;
  }

  public get liveActive(): boolean {
    return this.isLiveMode;
  }

  private syncAnalyserLatency() {
    if (!this.ctx || !this.analyserDelay) return;
    const rawLatency = Number((this.ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0);
    const clamped = Number.isFinite(rawLatency) ? Math.max(0, Math.min(0.35, rawLatency)) : 0;
    this.analyserDelay.delayTime.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
  }

  public async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.4;
      this.analyser.minDecibels = -88;
      this.analyser.maxDecibels = -12;

      this.analyserDelay = this.ctx.createDelay(0.5);
      this.syncAnalyserLatency();

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.audio.muted ? 0 : this.audio.volume;

      this.liveGainNode = this.ctx.createGain();
      this.liveGainNode.gain.value = this.audio.muted ? 0 : this.audio.volume;

      this.mediaSource = this.ctx.createMediaElementSource(this.audio);
      this.mediaSource.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.gainNode.connect(this.analyserDelay);

      // Keep Chromium pulling FFT frames from live capture with 0.0 audio output from analyser branch
      this.silentGain = this.ctx.createGain();
      this.silentGain.gain.value = 0;
      this.analyserDelay.connect(this.analyser);
      this.analyser.connect(this.silentGain);
      this.silentGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  public setVolume(volume: number, muted: boolean) {
    const clamped = Math.max(0, Math.min(1, volume));
    this.audio.volume = clamped;
    this.audio.muted = muted;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(muted ? 0 : clamped, this.ctx.currentTime, 0.015);
    }
    if (this.liveGainNode && this.ctx) {
      this.liveGainNode.gain.setTargetAtTime(muted ? 0 : clamped, this.ctx.currentTime, 0.015);
    }
  }

  public async loadAndPlay(src: string): Promise<void> {
    await this.ensureContext();
    this.syncAnalyserLatency();
    if (this.audio.src !== src) {
      this.audio.src = src;
      this.audio.load();
    }
    await this.audio.play();
  }

  public async play(): Promise<void> {
    await this.ensureContext();
    await this.audio.play();
  }

  public pause(): void {
    this.audio.pause();
  }

  public seek(time: number): void {
    if (!Number.isFinite(this.audio.duration) || this.audio.duration <= 0) return;
    this.audio.currentTime = Math.max(0, Math.min(this.audio.duration, time));
  }

  public cueNeedleDrop(delayMs: number): () => void {
    if (!this.gainNode || !this.ctx) {
      return () => {};
    }

    const gainNode = this.gainNode;
    const ctx = this.ctx;
    gainNode.gain.cancelScheduledValues(ctx.currentTime);
    gainNode.gain.setTargetAtTime(0, ctx.currentTime, 0.015);

    const timer = window.setTimeout(() => {
      if (Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this.audio.currentTime = 0;
      }
      const target = this.audio.muted ? 0 : this.audio.volume;
      gainNode.gain.setTargetAtTime(target, ctx.currentTime, 0.025);
    }, delayMs);

    return () => {
      window.clearTimeout(timer);
      const target = this.audio.muted ? 0 : this.audio.volume;
      gainNode.gain.setTargetAtTime(target, ctx.currentTime, 0.015);
    };
  }

  public getFrequencyBinCount(): number {
    return this.analyser ? this.analyser.frequencyBinCount : 256;
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteTimeDomainData(target);
    return true;
  }

  public async startLiveCapture(onEnded?: () => void): Promise<void> {
    await this.ensureContext();
    if (!this.ctx || !this.analyser) return;

    this.stopLiveCapture();

    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        suppressLocalAudioPlayback: true,
      } as MediaTrackConstraints,
    });

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error("Aucune piste audio partagée. Coche 'Partager l'audio de l'onglet'.");
    }

    // Pause local playback while listening to live external audio
    this.audio.pause();

    // Stop unused video track cleanly to reduce overhead while keeping audio alive
    stream.getVideoTracks().forEach((track) => {
      track.stop();
    });

    const audioSettings = audioTracks[0].getSettings() as MediaTrackSettings & {
      suppressLocalAudioPlayback?: boolean;
    };

    this.liveStream = stream;
    this.liveSource = this.ctx.createMediaStreamSource(stream);
    if (this.analyserDelay) {
      this.liveSource.connect(this.analyserDelay);
    } else {
      this.liveSource.connect(this.analyser);
    }

    // If the browser suppressed direct audio in the shared tab, route liveSource to our speakers once:
    // speakers & analyser read the exact same Web Audio buffer (0ms capture offset + zero double audio).
    if (audioSettings.suppressLocalAudioPlayback === true && this.liveGainNode) {
      this.liveSource.connect(this.liveGainNode);
      this.liveGainNode.connect(this.ctx.destination);
      this.syncAnalyserLatency();
    } else if (this.analyserDelay) {
      this.analyserDelay.delayTime.setTargetAtTime(0, this.ctx.currentTime, 0.02);
    }
    this.isLiveMode = true;

    audioTracks[0].addEventListener('ended', () => {
      this.stopLiveCapture();
      onEnded?.();
    });
  }

  public stopLiveCapture(): void {
    if (this.liveSource) {
      try {
        this.liveSource.disconnect();
      } catch {
        // Ignore already disconnected
      }
      this.liveSource = null;
    }
    if (this.liveGainNode) {
      try {
        this.liveGainNode.disconnect();
      } catch {
        // Ignore already disconnected
      }
    }
    if (this.liveStream) {
      this.liveStream.getTracks().forEach((t) => t.stop());
      this.liveStream = null;
    }
    this.isLiveMode = false;
    this.syncAnalyserLatency();
  }
}

export const audioEngine = new AudioEngine();
