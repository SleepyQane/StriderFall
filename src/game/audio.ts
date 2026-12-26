export type MusicIntensity = 'menu' | 'calm' | 'intense' | 'elite' | 'boss';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicVol = 0.55;
  private sfxVol = 0.8;
  private muted = false;
  private intensity: MusicIntensity = 'menu';
  private biomeTranspose = 1.0;
  private step = 0;
  private lastHitTime = 0;
  private lastKillTime = 0;
  private lastXpTime = 0;
  private lastCoinTime = 0;
  private lastLaserTime = 0;
  private lastHammerTime = 0;
  private lastSlashTime = 0;
  private lastFireTime = 0;
  private lastLightningTime = 0;
  private lastFrostTime = 0;
  private lastWindTime = 0;
  private lastExplosionTime = 0;
  private lastFlaskTime = 0;
  private lastHurtTime = 0;
  private lastUiTime = 0;
  private activeSfxCount = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private pendingActions: Array<() => void> = [];

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state !== 'running') {
        void this.ctx
          .resume()
          .then(() => {
            this.flushPending();
            this.ensureMusicLoop();
          })
          .catch(() => {
            // Browser blocked autoplay until next direct gesture
          });
      } else {
        this.flushPending();
        this.ensureMusicLoop();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.compressor);
      this.sfxGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.updateGains();

      if (this.ctx.state === 'suspended') {
        void this.ctx
          .resume()
          .then(() => {
            this.flushPending();
            this.ensureMusicLoop();
          })
          .catch(() => {
            // Will retry on next user gesture
          });
      } else {
        this.flushPending();
      }

      this.startMusicLoop(true);
    } catch {
      this.ctx = null;
    }
  }

  private flushPending(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.pendingActions.length === 0) return;
    const batch = this.pendingActions.splice(0, 6);
    for (const fn of batch) {
      try {
        fn();
      } catch {
        // Ignore individual audio scheduling errors
      }
    }
  }

  private ensureReady(fn: () => void, queueIfSuspended = false): void {
    if (this.muted) return;
    if (!this.ctx) {
      if (queueIfSuspended) {
        this.unlock();
        if (this.pendingActions.length < 4) this.pendingActions.push(fn);
      }
      return;
    }
    if (this.ctx.state === 'running') {
      fn();
      return;
    }
    if (queueIfSuspended) {
      if (this.pendingActions.length < 4) this.pendingActions.push(fn);
      void this.ctx
        .resume()
        .then(() => this.flushPending())
        .catch(() => {});
    }
  }

  isRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  setVolumes(music: number, sfx: number): void {
    this.musicVol = Math.max(0, Math.min(1, Number.isFinite(music) ? music : 0.55));
    this.sfxVol = Math.max(0, Math.min(1, Number.isFinite(sfx) ? sfx : 0.8));
    this.updateGains();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateGains();
    if (!muted) {
      this.unlock();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setBossMode(active: boolean): void {
    this.intensity = active ? 'boss' : 'calm';
    this.restartMusicTempo();
  }

  setIntensity(level: MusicIntensity): void {
    if (this.intensity === level) return;
    this.intensity = level;
    this.restartMusicTempo();
  }

  setBiome(mapId: string): void {
    switch (mapId) {
      case 'volcanic_wasteland':
        this.biomeTranspose = 0.89; // darker D -> C feel
        break;
      case 'frozen_abyss':
        this.biomeTranspose = 1.12; // crystalline higher key
        break;
      case 'corrupted_void':
        this.biomeTranspose = 0.79; // deep ominous B-flat minor
        break;
      default:
        this.biomeTranspose = 1.0;
    }
  }

  pause(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  resume(): void {
    if (this.ctx && this.ctx.state !== 'running') {
      void this.ctx.resume().then(() => this.flushPending());
    }
    this.ensureMusicLoop();
  }

  private ensureNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(this.ctx.sampleRate * 0.2);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private updateGains(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const musicTarget = this.muted ? 0 : Math.max(0, this.musicVol * 0.92);
    const sfxTarget = this.muted ? 0 : Math.max(0, this.sfxVol * 0.65);
    this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(sfxTarget, now, 0.02);
  }

  private ensureMusicLoop(): void {
    if (this.ctx && this.musicTimer === null) {
      this.startMusicLoop(true);
    }
  }

  private restartMusicTempo(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.startMusicLoop(true);
  }

  private startMusicLoop(playImmediately = false): void {
    if (!this.ctx || this.musicTimer !== null) return;

    const tempoMs =
      this.intensity === 'boss'
        ? 142
        : this.intensity === 'elite'
        ? 160
        : this.intensity === 'intense'
        ? 178
        : this.intensity === 'calm'
        ? 215
        : 265;

    // 16-step heroic fantasy / synthwave progressions (Dm -> Bb -> C -> Am)
    const chordRoots = [146.83, 116.54, 130.81, 110.0];
    const chordThirds = [174.61, 146.83, 164.81, 130.81];
    const chordFifths = [220.0, 174.61, 196.0, 164.81];

    const menuArp = [
      293.66, 349.23, 440.0, 523.25,
      233.08, 293.66, 349.23, 440.0,
      261.63, 329.63, 392.0, 523.25,
      220.0, 261.63, 329.63, 392.0,
    ];
    const menuLead = [
      587.33, 0, 523.25, 0,
      466.16, 0, 440.0, 392.0,
      523.25, 0, 440.0, 0,
      392.0, 0, 349.23, 329.63,
    ];
    const calmBass = [
      146.83, 0, 146.83, 146.83,
      116.54, 0, 116.54, 116.54,
      130.81, 0, 130.81, 130.81,
      110.0, 0, 130.81, 110.0,
    ];
    const calmLead = [
      440.0, 0, 523.25, 587.33,
      466.16, 0, 440.0, 392.0,
      523.25, 0, 440.0, 392.0,
      329.63, 0, 349.23, 392.0,
    ];
    const intenseBass = [
      146.83, 146.83, 220.0, 146.83,
      116.54, 116.54, 174.61, 116.54,
      130.81, 130.81, 196.0, 130.81,
      110.0, 110.0, 164.81, 130.81,
    ];
    const intenseLead = [
      587.33, 523.25, 440.0, 523.25,
      587.33, 659.25, 698.46, 587.33,
      523.25, 440.0, 392.0, 440.0,
      523.25, 493.88, 440.0, 329.63,
    ];
    const bossBass = [
      110.0, 110.0, 110.0, 130.81,
      146.83, 146.83, 130.81, 116.54,
      110.0, 110.0, 164.81, 146.83,
      103.83, 110.0, 130.81, 98.0,
    ];
    const bossLead = [
      440.0, 523.25, 659.25, 523.25,
      698.46, 659.25, 587.33, 523.25,
      440.0, 392.0, 440.0, 523.25,
      415.3, 440.0, 523.25, 329.63,
    ];

    const playTick = () => {
      if (
        !this.ctx ||
        !this.musicGain ||
        this.ctx.state !== 'running' ||
        this.muted ||
        this.musicVol <= 0.01
      ) {
        return;
      }

      const now = this.ctx.currentTime;
      const idx = this.step % 16;
      const bar = Math.floor(idx / 4);
      const stepSec = tempoMs / 1000;
      this.step++;
      const tr = this.biomeTranspose;

      // 1. Warm sustained chord pad every 4 steps
      if (idx % 4 === 0) {
        const notes = [chordRoots[bar], chordThirds[bar], chordFifths[bar]];
        const padDur = stepSec * 3.85;
        for (const n of notes) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          const filter = this.ctx.createBiquadFilter();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(n * tr, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(this.intensity === 'menu' ? 880 : 1120, now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.exponentialRampToValueAtTime(
            this.intensity === 'menu' ? 0.13 : 0.095,
            now + 0.06
          );
          gain.gain.exponentialRampToValueAtTime(0.001, now + padDur);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + padDur + 0.05);
        }
      }

      // 2. Punchy Bassline
      const bassSeq =
        this.intensity === 'boss'
          ? bossBass
          : this.intensity === 'elite' || this.intensity === 'intense'
          ? intenseBass
          : calmBass;
      const bassFreq = bassSeq[idx] * tr;
      if (bassFreq > 0 && (this.intensity !== 'menu' || idx % 4 === 0)) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = this.intensity === 'boss' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(this.intensity === 'menu' ? bassFreq * 0.5 : bassFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(
          this.intensity === 'boss' ? 860 : this.intensity === 'intense' ? 640 : 460,
          now
        );
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(
          this.intensity === 'menu' ? 0.28 : this.intensity === 'boss' ? 0.36 : 0.3,
          now + 0.015
        );
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          now + stepSec * (this.intensity === 'menu' ? 3.2 : 0.88)
        );
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + stepSec * (this.intensity === 'menu' ? 3.3 : 0.95));
      }

      // 3. Bright Arpeggio
      const arpFreq = menuArp[idx] * tr;
      if (this.intensity === 'menu' || this.intensity === 'calm' || idx % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arpFreq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(
          this.intensity === 'menu' ? 0.14 : 0.1,
          now + 0.015
        );
        gain.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 0.92);
        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + stepSec + 0.02);
      }

      // 4. Main Melodic Lead
      const leadSeq =
        this.intensity === 'boss'
          ? bossLead
          : this.intensity === 'elite' || this.intensity === 'intense'
          ? intenseLead
          : this.intensity === 'menu'
          ? menuLead
          : calmLead;
      const leadFreq = leadSeq[idx] * tr;
      if (leadFreq > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = this.intensity === 'boss' ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(leadFreq, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(this.intensity === 'boss' ? 1350 : 1480, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(
          this.intensity === 'menu' ? 0.2 : this.intensity === 'boss' ? 0.22 : 0.18,
          now + 0.02
        );
        gain.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.45);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + stepSec * 1.5);
      }

      // 5. Crisp Kick & Filtered Snare/Hi-Hat Percussion
      if (this.intensity !== 'menu') {
        const doKick = idx % 4 === 0 || (this.intensity === 'boss' && idx % 2 === 0);
        if (doKick) {
          const kick = this.ctx.createOscillator();
          const kg = this.ctx.createGain();
          kick.type = 'sine';
          kick.frequency.setValueAtTime(this.intensity === 'boss' ? 160 : 135, now);
          kick.frequency.exponentialRampToValueAtTime(42, now + 0.1);
          kg.gain.setValueAtTime(this.intensity === 'boss' ? 0.42 : 0.34, now);
          kg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          kick.connect(kg);
          kg.connect(this.musicGain);
          kick.start(now);
          kick.stop(now + 0.13);
        }
        const doHat =
          this.intensity === 'boss' ||
          this.intensity === 'elite' ||
          this.intensity === 'intense' ||
          idx % 2 === 1;
        if (doHat) {
          const buf = this.ensureNoiseBuffer();
          if (buf) {
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const hp = this.ctx.createBiquadFilter();
            hp.type = 'highpass';
            hp.frequency.setValueAtTime(4800, now);
            const hg = this.ctx.createGain();
            const isSnare = idx % 8 === 4;
            hg.gain.setValueAtTime(isSnare ? 0.13 : 0.05, now);
            hg.gain.exponentialRampToValueAtTime(0.001, now + (isSnare ? 0.11 : 0.04));
            src.connect(hp);
            hp.connect(hg);
            hg.connect(this.musicGain);
            src.start(now);
            src.stop(now + 0.12);
          }
        }
      }
    };

    if (playImmediately) {
      playTick();
    }
    this.musicTimer = window.setInterval(playTick, tempoMs);
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.5,
    cutoffHz = 2400
  ): void {
    if (
      !this.ctx ||
      !this.sfxGain ||
      this.muted ||
      this.sfxVol <= 0.01 ||
      this.ctx.state !== 'running' ||
      this.activeSfxCount > 12
    ) {
      return;
    }
    this.activeSfxCount++;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + duration);
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);
    filter.Q.setValueAtTime(0.7, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, volume), now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      this.activeSfxCount = Math.max(0, this.activeSfxCount - 1);
    };
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private playNoiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    volume: number,
    q = 1.0
  ): void {
    if (
      !this.ctx ||
      !this.sfxGain ||
      this.muted ||
      this.sfxVol <= 0.01 ||
      this.ctx.state !== 'running' ||
      this.activeSfxCount > 12
    ) {
      return;
    }
    const buf = this.ensureNoiseBuffer();
    if (!buf) return;
    this.activeSfxCount++;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    filter.Q.setValueAtTime(q, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(Math.max(0.001, volume), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.onended = () => {
      this.activeSfxCount = Math.max(0, this.activeSfxCount - 1);
    };
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  private playUiChord(notes: Array<{ f: number; end?: number; dur: number; delay: number; type?: OscillatorType; vol?: number }>): void {
    const nowMs = performance.now();
    if (nowMs - this.lastUiTime < 32) return;
    this.lastUiTime = nowMs;
    this.ensureReady(() => {
      notes.forEach((n) => {
        const fire = () =>
          this.playTone(n.f, n.end ?? n.f, n.dur, n.type ?? 'triangle', n.vol ?? 0.34);
        if (n.delay > 0) {
          window.setTimeout(fire, n.delay);
        } else {
          fire();
        }
      });
    }, true);
  }

  playHit(crit = false): void {
    const now = performance.now();
    if (now - this.lastHitTime < 75) return;
    this.lastHitTime = now;
    if (crit) {
      this.playTone(440 + Math.random() * 45, 220, 0.085, 'triangle', 0.22, 1600);
      this.playTone(698 + Math.random() * 40, 523, 0.06, 'sine', 0.14, 2200);
    } else {
      this.playTone(190 + Math.random() * 38, 96, 0.05, 'sine', 0.12, 950);
    }
  }

  playKill(): void {
    const now = performance.now();
    if (now - this.lastKillTime < 82) return;
    this.lastKillTime = now;
    const basePitch = 132 + Math.random() * 28;
    this.playTone(basePitch * 1.38, basePitch * 0.45, 0.11, 'sine', 0.2, 720);
    this.playNoiseBurst(0.065, 'bandpass', 580 + Math.random() * 180, 260, 0.06, 1.2);
  }

  playXp(combo = 0): void {
    const now = performance.now();
    if (now - this.lastXpTime < 48) return;
    this.lastXpTime = now;
    // Soft minor-pentatonic celesta notes (D, F, G, A, C, D) so gem collection feels haunting & soothing
    const scale = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
    const freq = scale[Math.min(scale.length - 1, Math.floor(combo / 2))];
    this.playTone(freq, freq * 1.01, 0.13, 'sine', 0.16, 1900);
  }

  playCoin(): void {
    const now = performance.now();
    if (now - this.lastCoinTime < 60) return;
    this.lastCoinTime = now;
    this.playTone(880, 1174.66, 0.1, 'sine', 0.18, 2200);
  }

  playDash(): void {
    this.playNoiseBurst(0.16, 'bandpass', 520, 180, 0.16, 0.9);
    this.playTone(260, 88, 0.16, 'triangle', 0.2, 680);
  }

  playHammer(): void {
    const now = performance.now();
    if (now - this.lastHammerTime < 110) return;
    this.lastHammerTime = now;
    this.playTone(118, 42, 0.24, 'triangle', 0.34, 420);
    this.playNoiseBurst(0.16, 'lowpass', 420, 120, 0.18, 0.8);
  }

  playSlash(): void {
    const now = performance.now();
    if (now - this.lastSlashTime < 95) return;
    this.lastSlashTime = now;
    this.playNoiseBurst(0.1, 'bandpass', 1400, 420, 0.13, 1.4);
    this.playTone(290, 135, 0.08, 'sine', 0.09, 900);
  }

  playFlask(): void {
    const now = performance.now();
    if (now - this.lastFlaskTime < 130) return;
    this.lastFlaskTime = now;
    // Soft hollow glass pop + muted liquid splash
    this.playTone(280 + Math.random() * 40, 480, 0.07, 'sine', 0.12, 1100);
    this.playNoiseBurst(0.12, 'bandpass', 820, 320, 0.09, 1.6);
  }

  playWind(): void {
    const now = performance.now();
    if (now - this.lastWindTime < 120) return;
    this.lastWindTime = now;
    this.playNoiseBurst(0.18, 'bandpass', 640, 260, 0.11, 1.1);
  }

  playLaser(): void {
    const now = performance.now();
    if (now - this.lastLaserTime < 145) return;
    this.lastLaserTime = now;
    this.playTone(460, 220, 0.16, 'triangle', 0.14, 1150);
  }

  playFire(): void {
    const now = performance.now();
    if (now - this.lastFireTime < 95) return;
    this.lastFireTime = now;
    this.playNoiseBurst(0.14, 'lowpass', 620, 180, 0.14, 0.9);
    this.playTone(220, 92, 0.12, 'triangle', 0.14, 620);
  }

  playLightning(): void {
    const now = performance.now();
    if (now - this.lastLightningTime < 115) return;
    this.lastLightningTime = now;
    this.playNoiseBurst(0.11, 'bandpass', 1800, 480, 0.11, 1.1);
    this.playTone(340, 115, 0.13, 'triangle', 0.16, 980);
  }

  playFrost(): void {
    const now = performance.now();
    if (now - this.lastFrostTime < 115) return;
    this.lastFrostTime = now;
    this.playTone(659.25, 880, 0.22, 'sine', 0.16, 1800);
    this.playNoiseBurst(0.14, 'bandpass', 2200, 900, 0.06, 1.8);
  }

  playExplosion(): void {
    const now = performance.now();
    if (now - this.lastExplosionTime < 115) return;
    this.lastExplosionTime = now;
    this.playTone(96, 32, 0.28, 'sine', 0.34, 340);
    this.playNoiseBurst(0.22, 'lowpass', 480, 110, 0.22, 0.7);
  }

  playTeleport(): void {
    this.playTone(220, 587.33, 0.22, 'sine', 0.2, 1300);
    this.playNoiseBurst(0.14, 'bandpass', 420, 1200, 0.08, 1.3);
  }

  playStreak(): void {
    this.playTone(440, 587.33, 0.16, 'triangle', 0.22, 1600);
    window.setTimeout(() => this.playTone(587.33, 880, 0.2, 'sine', 0.22, 1800), 80);
  }

  playPlayerHurt(): void {
    const now = performance.now();
    if (now - this.lastHurtTime < 150) return;
    this.lastHurtTime = now;
    this.playTone(130, 48, 0.2, 'triangle', 0.34, 460);
    this.playNoiseBurst(0.12, 'lowpass', 360, 110, 0.18, 0.8);
  }

  playLevelUp(): void {
    this.playTone(293.66, 293.66, 0.18, 'triangle', 0.28, 1400);
    window.setTimeout(() => this.playTone(440, 440, 0.2, 'triangle', 0.28, 1600), 80);
    window.setTimeout(() => this.playTone(587.33, 587.33, 0.34, 'sine', 0.32, 1800), 160);
  }

  playEvolution(): void {
    const chord = [293.66, 440, 523.25, 659.25, 880];
    chord.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.01, 0.44, 'triangle', 0.26, 1700), idx * 70);
    });
  }

  // Musical UI action sounds (warm stone/chime dark-fantasy palette)
  playSelect(): void {
    this.playUiChord([
      { f: 440, end: 523.25, dur: 0.09, delay: 0, type: 'triangle', vol: 0.22 },
      { f: 659.25, dur: 0.12, delay: 36, type: 'sine', vol: 0.14 },
    ]);
  }

  playBack(): void {
    this.playUiChord([
      { f: 392.0, end: 293.66, dur: 0.09, delay: 0, type: 'triangle', vol: 0.2 },
    ]);
  }

  playBuy(): void {
    this.playUiChord([
      { f: 523.25, dur: 0.09, delay: 0, type: 'triangle', vol: 0.24 },
      { f: 659.25, dur: 0.14, delay: 55, type: 'sine', vol: 0.24 },
      { f: 1046.5, dur: 0.24, delay: 115, type: 'sine', vol: 0.2 },
    ]);
  }

  playError(): void {
    this.playUiChord([
      { f: 164.81, end: 130.81, dur: 0.12, delay: 0, type: 'triangle', vol: 0.2 },
    ]);
  }

  playStartRun(): void {
    this.playUiChord([
      { f: 146.83, dur: 0.34, delay: 0, type: 'triangle', vol: 0.32 },
      { f: 220.0, dur: 0.38, delay: 80, type: 'triangle', vol: 0.28 },
      { f: 293.66, dur: 0.45, delay: 160, type: 'sine', vol: 0.26 },
      { f: 440.0, dur: 0.55, delay: 245, type: 'sine', vol: 0.2 },
    ]);
  }

  playReroll(): void {
    this.playUiChord([
      { f: 329.63, end: 440.0, dur: 0.08, delay: 0, type: 'triangle', vol: 0.22 },
      { f: 440.0, end: 587.33, dur: 0.1, delay: 60, type: 'sine', vol: 0.22 },
    ]);
  }

  playBanish(): void {
    this.playUiChord([
      { f: 246.94, end: 146.83, dur: 0.16, delay: 0, type: 'triangle', vol: 0.22 },
      { f: 185.0, end: 110.0, dur: 0.2, delay: 55, type: 'sine', vol: 0.18 },
    ]);
  }

  playMagnet(): void {
    const notes = [392.0, 440.0, 587.33, 659.25, 880.0];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 1.02, 0.2, 'sine', 0.2, 1800), i * 42);
    });
  }

  playChest(): void {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f, 0.24, 'triangle', 0.28, 1700), i * 68);
    });
  }

  playBossHorn(): void {
    // Deep cinematic brass swell (filtered low triangle fifths — haunting, not buzzy!)
    this.playTone(73.42, 65.41, 1.15, 'triangle', 0.42, 290);
    window.setTimeout(() => this.playTone(110.0, 98.0, 0.95, 'triangle', 0.3, 340), 180);
    this.playNoiseBurst(0.65, 'lowpass', 220, 90, 0.16, 0.9);
  }

  playJump(isDouble = false): void {
    const startFreq = isDouble ? 240 : 165;
    const endFreq = isDouble ? 490 : 340;
    this.playTone(startFreq, endFreq, 0.16, 'sine', 0.22, 1100);
    this.playNoiseBurst(0.14, 'bandpass', isDouble ? 900 : 620, 1400, 0.1, 1.1);
  }

  playLand(heavy = false): void {
    if (heavy) {
      this.playTone(115, 48, 0.26, 'triangle', 0.34, 380);
      this.playNoiseBurst(0.2, 'lowpass', 360, 110, 0.18, 0.8);
    } else {
      this.playTone(95, 55, 0.11, 'sine', 0.16, 320);
      this.playNoiseBurst(0.08, 'lowpass', 260, 120, 0.08, 0.7);
    }
  }

  playVictory(): void {
    const notes = [293.66, 369.99, 440.0, 587.33, 739.99];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f, 0.42, 'triangle', 0.3, 1800), i * 110);
    });
  }

  playDefeat(): void {
    const notes = [220.0, 196.0, 164.81, 146.83];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 0.96, 0.48, 'triangle', 0.28, 950), i * 140);
    });
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

export const sound = new SoundEngine();
