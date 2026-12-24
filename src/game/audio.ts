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
  private lastXpTime = 0;
  private lastCoinTime = 0;
  private lastLaserTime = 0;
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
        filter.frequency.setValueAtTime(this.intensity === 'boss' ? 2200 : 1750, now);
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
    volume = 0.5
  ): void {
    if (
      !this.ctx ||
      !this.sfxGain ||
      this.muted ||
      this.sfxVol <= 0.01 ||
      this.ctx.state !== 'running' ||
      this.activeSfxCount > 16
    ) {
      return;
    }
    this.activeSfxCount++;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(Math.max(0.001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      this.activeSfxCount = Math.max(0, this.activeSfxCount - 1);
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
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
    if (now - this.lastHitTime < 48) return;
    this.lastHitTime = now;
    if (crit) {
      this.playTone(620, 210, 0.12, 'sawtooth', 0.42);
      this.playTone(980, 620, 0.07, 'triangle', 0.24);
    } else {
      this.playTone(230 + Math.random() * 55, 92, 0.06, 'triangle', 0.22);
    }
  }

  playKill(): void {
    this.playTone(175 + Math.random() * 45, 58, 0.12, 'square', 0.17);
  }

  playXp(combo = 0): void {
    const now = performance.now();
    if (now - this.lastXpTime < 38) return;
    this.lastXpTime = now;
    const base = 540 + Math.min(480, combo * 24);
    this.playTone(base, base * 1.24, 0.08, 'sine', 0.24);
  }

  playCoin(): void {
    const now = performance.now();
    if (now - this.lastCoinTime < 45) return;
    this.lastCoinTime = now;
    this.playTone(987, 1318, 0.1, 'sine', 0.26);
  }

  playDash(): void {
    this.playTone(360, 105, 0.19, 'triangle', 0.45);
  }

  playHammer(): void {
    this.playTone(140, 36, 0.26, 'sawtooth', 0.5);
  }

  playSlash(): void {
    this.playTone(460, 145, 0.12, 'sawtooth', 0.26);
  }

  playWind(): void {
    this.playTone(720, 280, 0.18, 'sine', 0.28);
  }

  playLaser(): void {
    const now = performance.now();
    if (now - this.lastLaserTime < 120) return;
    this.lastLaserTime = now;
    this.playTone(880, 320, 0.22, 'sawtooth', 0.24);
  }

  playFire(): void {
    this.playTone(320, 118, 0.14, 'triangle', 0.26);
  }

  playLightning(): void {
    this.playTone(1040, 240, 0.12, 'sawtooth', 0.24);
  }

  playFrost(): void {
    this.playTone(880, 1320, 0.28, 'sine', 0.28);
  }

  playExplosion(): void {
    this.playTone(125, 26, 0.34, 'sawtooth', 0.52);
  }

  playTeleport(): void {
    this.playTone(260, 920, 0.26, 'sine', 0.34);
  }

  playStreak(): void {
    this.playTone(587.33, 880, 0.16, 'triangle', 0.3);
    window.setTimeout(() => this.playTone(880, 1174.66, 0.18, 'triangle', 0.3), 70);
  }

  playPlayerHurt(): void {
    this.playTone(165, 58, 0.22, 'sawtooth', 0.55);
  }

  playLevelUp(): void {
    this.playTone(440, 440, 0.14, 'triangle', 0.42);
    window.setTimeout(() => this.playTone(554.37, 554.37, 0.16, 'triangle', 0.42), 75);
    window.setTimeout(() => this.playTone(659.25, 659.25, 0.28, 'triangle', 0.48), 150);
  }

  playEvolution(): void {
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((f, idx) => {
      window.setTimeout(() => this.playTone(f, f * 1.02, 0.42, 'triangle', 0.42), idx * 65);
    });
  }

  // Musical UI action sounds (queued safely if AudioContext is still resuming)
  playSelect(): void {
    this.playUiChord([
      { f: 587.33, end: 783.99, dur: 0.09, delay: 0, type: 'triangle', vol: 0.36 },
      { f: 880, dur: 0.12, delay: 38, type: 'sine', vol: 0.2 },
    ]);
  }

  playBack(): void {
    this.playUiChord([
      { f: 523.25, end: 392.0, dur: 0.09, delay: 0, type: 'triangle', vol: 0.28 },
    ]);
  }

  playBuy(): void {
    this.playUiChord([
      { f: 659.25, dur: 0.09, delay: 0, type: 'triangle', vol: 0.34 },
      { f: 987.77, dur: 0.14, delay: 55, type: 'sine', vol: 0.36 },
      { f: 1318.5, dur: 0.22, delay: 115, type: 'sine', vol: 0.26 },
    ]);
  }

  playError(): void {
    this.playUiChord([
      { f: 220, end: 164.81, dur: 0.14, delay: 0, type: 'sawtooth', vol: 0.22 },
    ]);
  }

  playStartRun(): void {
    this.playUiChord([
      { f: 293.66, dur: 0.12, delay: 0, type: 'triangle', vol: 0.4 },
      { f: 440.0, dur: 0.14, delay: 70, type: 'triangle', vol: 0.42 },
      { f: 587.33, dur: 0.22, delay: 140, type: 'triangle', vol: 0.46 },
      { f: 880.0, dur: 0.34, delay: 215, type: 'sine', vol: 0.32 },
    ]);
  }

  playReroll(): void {
    this.playUiChord([
      { f: 392.0, end: 523.25, dur: 0.07, delay: 0, type: 'triangle', vol: 0.3 },
      { f: 523.25, end: 659.25, dur: 0.07, delay: 55, type: 'triangle', vol: 0.32 },
      { f: 659.25, end: 880.0, dur: 0.12, delay: 110, type: 'sine', vol: 0.34 },
    ]);
  }

  playBanish(): void {
    this.playUiChord([
      { f: 392.0, end: 196.0, dur: 0.16, delay: 0, type: 'sawtooth', vol: 0.22 },
      { f: 293.66, end: 146.83, dur: 0.2, delay: 55, type: 'triangle', vol: 0.2 },
    ]);
  }

  playMagnet(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 1.04, 0.18, 'sine', 0.3), i * 38);
    });
  }

  playChest(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f, 0.22, 'triangle', 0.4), i * 65);
    });
  }

  playBossHorn(): void {
    this.playTone(92, 82, 0.85, 'sawtooth', 0.52);
    window.setTimeout(() => this.playTone(138.59, 124, 0.7, 'sawtooth', 0.38), 160);
  }

  playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f, 0.34, 'triangle', 0.42), i * 95);
    });
  }

  playDefeat(): void {
    const notes = [293.66, 261.63, 220.0, 164.81];
    notes.forEach((f, i) => {
      window.setTimeout(() => this.playTone(f, f * 0.94, 0.36, 'triangle', 0.4), i * 110);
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
