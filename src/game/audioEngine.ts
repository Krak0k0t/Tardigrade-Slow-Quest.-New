import {
  clampTrackIndex,
  createShuffledTrackOrder,
  MUSIC_TRACKS,
  MusicTrackDef,
} from './musicCatalog';
import { ChapterId, WeatherCondition } from './types';

export interface MusicPlayerSnapshot {
  trackIndex: number;
  track: MusicTrackDef;
  isPlaying: boolean;
  isPausedByUser: boolean;
  waitingForGesture: boolean;
}

type MusicListener = (snapshot: MusicPlayerSnapshot) => void;

// Real OGG Carousel Music Player + Procedural Web Audio SFX (Zero synthesized music oscillators)
class HybridAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sfxFilter: BiquadFilterNode | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private trackOrder: number[] = createShuffledTrackOrder(MUSIC_TRACKS.length);
  private orderPos = 0;
  private trackIndex = this.trackOrder[0] ?? 0;
  private loadedTrackKey = '';
  private isPlaying = false;
  private isPausedByUser = false;
  private waitingForGesture = false;
  private gestureHooked = false;
  private gestureUnlockHandler: (() => void) | null = null;
  private listeners = new Set<MusicListener>();

  private weather: WeatherCondition = 'calm';
  private isJelly = false;
  private isTun = false;
  private musicMode: 'menu' | 'adventure' = 'menu';
  private muted = false;
  // Subdued default volume curve for gentle, unobtrusive ambiance
  private musicVol = 0.28;
  private sfxVol = 0.65;
  private hoverNoiseBuf: AudioBuffer | null = null;
  private lastHoverAt = 0;
  private lastTypeScratchAt = 0;
  private lastStepAt = 0;

  constructor() {
    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      this.initMusicElement();
      this.hookFirstGestureUnlock();
      // Gently attempt soft autostart immediately on a randomized initial track;
      // if browser autoplay blocks it, waitingForGesture flips true cleanly.
      this.loadAndPlayIndex(this.trackIndex, true);
    }
  }

  private initMusicElement() {
    if (this.audioEl || typeof Audio === 'undefined') return;
    const el = new Audio();
    el.preload = 'metadata';
    el.loop = false;
    el.addEventListener('ended', this.handleTrackEnded);
    el.addEventListener('play', this.handleAudioPlay);
    el.addEventListener('pause', this.handleAudioPause);
    el.addEventListener('error', this.handleAudioError);
    this.audioEl = el;
    this.syncMusicElementVolume();
  }

  private removeGestureUnlockListeners() {
    if (!this.gestureUnlockHandler || typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this.gestureUnlockHandler, true);
    window.removeEventListener('keydown', this.gestureUnlockHandler, true);
    this.gestureUnlockHandler = null;
    this.gestureHooked = false;
  }

  private hookFirstGestureUnlock() {
    if (this.gestureHooked || typeof window === 'undefined') return;
    this.gestureHooked = true;
    const onFirstGesture = () => {
      void this.unlockAndVerify();
    };
    this.gestureUnlockHandler = onFirstGesture;
    window.addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true, capture: true });
  }

  private handleTrackEnded = () => {
    if (this.isPausedByUser) return;
    this.nextTrack(true);
  };

  private handleAudioPlay = () => {
    this.isPlaying = true;
    this.waitingForGesture = false;
    this.emitMusicState();
  };

  private handleAudioPause = () => {
    // When track reaches natural end, ended fires right after pause; keep clean state
    if (this.audioEl && !this.audioEl.ended) {
      this.isPlaying = false;
      this.emitMusicState();
    }
  };

  private handleAudioError = () => {
    this.isPlaying = false;
    this.emitMusicState();
  };

  private computeEffectiveMusicVolume(): number {
    if (this.muted || this.musicVol <= 0) return 0;
    const base = Math.max(0, Math.min(1, this.musicVol));
    // Subdued ceiling (~0.62 max even at slider 100%) + softer when curled in Tun anabiosis
    const tunDamp = this.isTun ? 0.42 : 1.0;
    const menuDamp = this.musicMode === 'menu' ? 0.85 : 1.0;
    return Math.max(0, Math.min(1, base * 0.62 * tunDamp * menuDamp));
  }

  private syncMusicElementVolume() {
    if (!this.audioEl) return;
    this.audioEl.volume = this.computeEffectiveMusicVolume();
    const weatherTempo =
      this.weather === 'heat' ? 0.96 : this.weather === 'rain' ? 1.02 : 1.0;
    this.audioEl.playbackRate = this.isJelly ? 0.86 : weatherTempo;
    this.syncAudioFilter();
  }

  private syncAudioFilter() {
    if (!this.sfxFilter || !this.ctx) return;
    const targetCutoff = this.isTun
      ? 520
      : this.weather === 'rain' || this.weather === 'mist'
        ? 9200
        : this.weather === 'heat'
          ? 2700
          : 5800;
    this.sfxFilter.frequency.setTargetAtTime(targetCutoff, this.ctx.currentTime, 0.14);
  }

  private emitMusicState() {
    const snap = this.getMusicState();
    this.listeners.forEach((cb) => cb(snap));
  }

  private loadAndPlayIndex(index: number, shouldPlay: boolean) {
    this.trackIndex = clampTrackIndex(index);
    const track = MUSIC_TRACKS[this.trackIndex];
    if (!this.audioEl) {
      this.emitMusicState();
      return;
    }

    const desiredKey = `${track.id}:ogg`;
    if (this.loadedTrackKey !== desiredKey) {
      this.loadedTrackKey = desiredKey;
      this.audioEl.src = track.url;
    }
    this.syncMusicElementVolume();

    if (!shouldPlay || this.muted) {
      this.emitMusicState();
      return;
    }

    const playPromise = this.audioEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.isPlaying = true;
          this.waitingForGesture = false;
          this.removeGestureUnlockListeners();
          this.emitMusicState();
        })
        .catch(() => {
          // Browser blocked unmuted autoplay before user interaction inside iframe
          this.isPlaying = false;
          this.waitingForGesture = !this.isPausedByUser;
          this.hookFirstGestureUnlock();
          this.emitMusicState();
        });
    }
  }

  public getMusicState(): MusicPlayerSnapshot {
    const idx = clampTrackIndex(this.trackIndex);
    return {
      trackIndex: idx,
      track: MUSIC_TRACKS[idx],
      isPlaying: this.isPlaying,
      isPausedByUser: this.isPausedByUser,
      waitingForGesture: this.waitingForGesture,
    };
  }

  public subscribeMusicState(listener: MusicListener): () => void {
    this.listeners.add(listener);
    listener(this.getMusicState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public playTrack(index: number) {
    this.initMusicElement();
    this.isPausedByUser = false;
    this.waitingForGesture = false;
    const clamped = clampTrackIndex(index);
    const pos = this.trackOrder.indexOf(clamped);
    if (pos >= 0) {
      this.orderPos = pos;
    }
    this.loadAndPlayIndex(clamped, true);
  }

  public nextTrack(fromCarouselAuto = false) {
    this.initMusicElement();
    const shouldPlay = fromCarouselAuto ? !this.isPausedByUser : !this.isPausedByUser || this.isPlaying;
    if (!fromCarouselAuto) {
      this.isPausedByUser = false;
    }
    if (this.trackOrder.length === 0) {
      this.trackOrder = createShuffledTrackOrder(MUSIC_TRACKS.length, Math.random, this.trackIndex);
      this.orderPos = 0;
    } else if (this.orderPos + 1 >= this.trackOrder.length) {
      this.trackOrder = createShuffledTrackOrder(MUSIC_TRACKS.length, Math.random, this.trackIndex);
      this.orderPos = 0;
    } else {
      this.orderPos += 1;
    }
    const nextIdx = this.trackOrder[this.orderPos] ?? 0;
    this.loadAndPlayIndex(nextIdx, shouldPlay);
  }

  public prevTrack() {
    this.initMusicElement();
    this.isPausedByUser = false;
    if (this.trackOrder.length === 0) {
      this.trackOrder = createShuffledTrackOrder(MUSIC_TRACKS.length);
      this.orderPos = 0;
    } else {
      this.orderPos = (this.orderPos - 1 + this.trackOrder.length) % this.trackOrder.length;
    }
    const prevIdx = this.trackOrder[this.orderPos] ?? 0;
    this.loadAndPlayIndex(prevIdx, true);
  }

  public toggleMusicPlay() {
    this.initMusicElement();
    if (!this.audioEl) return;
    if (this.isPlaying && !this.audioEl.paused) {
      this.isPausedByUser = true;
      this.waitingForGesture = false;
      this.audioEl.pause();
      this.isPlaying = false;
      this.emitMusicState();
    } else {
      this.isPausedByUser = false;
      this.loadAndPlayIndex(this.trackIndex, true);
    }
  }

  private ensureContext() {
    if (typeof window === 'undefined') return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 1;
    this.masterGain.connect(this.ctx.destination);

    this.sfxFilter = this.ctx.createBiquadFilter();
    this.sfxFilter.type = 'lowpass';
    this.sfxFilter.frequency.value = 5800;
    this.sfxFilter.Q.value = 0.7;
    this.sfxFilter.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVol;
    this.sfxGain.connect(this.sfxFilter);
    this.syncAudioFilter();
  }

  private async unlockAndVerify() {
    this.ensureContext();
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    this.initMusicElement();
    if (this.audioEl && !this.isPausedByUser && !this.muted && this.audioEl.paused) {
      const track = MUSIC_TRACKS[this.trackIndex];
      const desiredKey = `${track.id}:ogg`;
      if (this.loadedTrackKey !== desiredKey) {
        this.loadedTrackKey = desiredKey;
        this.audioEl.src = track.url;
      }
      this.syncMusicElementVolume();
      try {
        await this.audioEl.play();
        this.isPlaying = true;
        this.waitingForGesture = false;
        this.removeGestureUnlockListeners();
        this.emitMusicState();
      } catch {
        this.waitingForGesture = true;
        this.emitMusicState();
      }
    } else if (!this.ctx || this.ctx.state === 'running') {
      this.removeGestureUnlockListeners();
    }
  }

  public unlock() {
    void this.unlockAndVerify();
  }

  public setMusicMode(mode: 'menu' | 'adventure') {
    this.musicMode = mode;
    this.syncMusicElementVolume();
  }

  public setVolumes(musicVol: number, sfxVol: number, muted: boolean) {
    const prevMuted = this.muted;
    this.musicVol = musicVol;
    this.sfxVol = sfxVol;
    this.muted = muted;

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(sfxVol, this.ctx.currentTime, 0.05);
    }

    this.syncMusicElementVolume();
    if (this.audioEl) {
      if (muted && !this.audioEl.paused) {
        this.audioEl.pause();
      } else if (prevMuted && !muted && !this.isPausedByUser) {
        this.loadAndPlayIndex(this.trackIndex, true);
      }
    }
  }

  public setEnvironment(_chapter: ChapterId, weather: WeatherCondition, isJelly: boolean, isTun: boolean) {
    this.weather = weather;
    this.isJelly = isJelly;
    this.isTun = isTun;
    this.syncMusicElementVolume();
  }

  // --- Procedural Micro-World SFX (Organic world foley + preserved micro-sounds) ---
  public playMenuHover() {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastHoverAt < 55) return;
    this.lastHoverAt = nowMs;

    const now = this.ctx.currentTime;
    if (!this.hoverNoiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.048);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.sin((i / len) * Math.PI);
        ch[i] = (Math.random() * 2 - 1) * env;
      }
      this.hoverNoiseBuf = buf;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.hoverNoiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(1.8, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
  }

  public playMenuClick(kind: 'droplet' | 'moss' | 'chitin' | 'latch' = 'droplet') {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (kind === 'droplet') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.1);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else if (kind === 'chitin') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(740, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.045);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    } else if (kind === 'latch') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playMusicBoxLatch() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Wooden click + tiny music-box tine harmonic
    this.playMenuClick('latch');
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1174.66, now + 0.015);
    gain.gain.setValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now + 0.015);
    osc.stop(now + 0.25);
  }

  public playTypeScratch() {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastTypeScratchAt < 36) return;
    this.lastTypeScratchAt = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450 + Math.random() * 450, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.025);
    gain.gain.setValueAtTime(0.024, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.028);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  public playJump() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const jitter = 0.94 + Math.random() * 0.12;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(480 * jitter, now + 0.16);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playDroplet() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const jitter = 0.92 + Math.random() * 0.16;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(980 * jitter, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playTunToggle(entering: boolean) {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(entering ? 340 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(entering ? 150 : 380, now + 0.22);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playStep() {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastStepAt < 110) return;
    this.lastStepAt = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = this.isTun ? 'triangle' : 'sine';
    const baseFreq = this.isTun ? 84 : this.isJelly ? 195 : 112;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 35, now);
    if (this.isJelly) {
      osc.frequency.exponentialRampToValueAtTime(275, now + 0.05);
    }
    gain.gain.setValueAtTime(this.isTun ? 0.024 : 0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playPuzzleChime() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime + i * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public playSensePulse(distNormalized: number, stereoPan = 0) {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = 320 + (1 - Math.min(1, Math.max(0, distNormalized))) * 460;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    const clampedPan = Math.max(-1, Math.min(1, stereoPan));
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(clampedPan, now);
      osc.connect(gain);
      gain.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      osc.connect(gain);
      gain.connect(this.sfxGain);
    }
    osc.start(now);
    osc.stop(now + 0.39);
  }

  public playCiliaDash() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playRelicChime() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const now = this.ctx.currentTime + i * 0.065;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.4);
    });
  }

  public playBaronRumble() {
    this.ensureContext();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(86, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.45);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  public dispose() {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeEventListener('ended', this.handleTrackEnded);
      this.audioEl.removeEventListener('play', this.handleAudioPlay);
      this.audioEl.removeEventListener('pause', this.handleAudioPause);
      this.audioEl.removeEventListener('error', this.handleAudioError);
      this.audioEl.src = '';
      this.audioEl = null;
    }
    this.listeners.clear();
    this.hoverNoiseBuf = null;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioEngine = new HybridAudioEngine();
