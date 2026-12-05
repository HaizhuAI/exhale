class AudioEngine {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  musicBus: GainNode | null = null;
  sfxBus: GainNode | null = null;
  analyser: AnalyserNode | null = null;
  reverb: ConvolverNode | null = null;

  private masterVolume = 0.72;
  private isMuted = false;
  private energyBuf: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private createImpulseResponse(ctx: AudioContext, seconds = 3): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.5);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    return buf;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  async unlock(): Promise<boolean> {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return false;
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = this.isMuted ? 0 : this.masterVolume;

        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.82;

        const musicBus = ctx.createGain();
        musicBus.gain.value = 1;

        const sfxBus = ctx.createGain();
        sfxBus.gain.value = 0.85;

        const reverb = ctx.createConvolver();
        reverb.buffer = this.createImpulseResponse(ctx, 3);
        const reverbGain = ctx.createGain();
        reverbGain.gain.value = 0.65;

        musicBus.connect(master);
        sfxBus.connect(master);
        reverb.connect(reverbGain);
        reverbGain.connect(musicBus);

        master.connect(analyser);
        analyser.connect(ctx.destination);

        this.ctx = ctx;
        this.master = master;
        this.musicBus = musicBus;
        this.sfxBus = sfxBus;
        this.analyser = analyser;
        this.reverb = reverb;
        this.energyBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return this.ctx.state === 'running';
    } catch {
      return false;
    }
  }

  setVolume(vol: number, muted = this.isMuted): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    this.isMuted = muted;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const target = muted ? 0 : this.masterVolume;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(target, now + 0.08);
  }

  getEnergy(): number {
    if (!this.analyser || !this.energyBuf || !this.ctx || this.ctx.state !== 'running') {
      return 0;
    }
    this.analyser.getByteFrequencyData(this.energyBuf);
    const count = Math.min(24, this.energyBuf.length);
    if (count === 0) return 0;
    let sum = 0;
    for (let i = 0; i < count; i++) {
      sum += this.energyBuf[i];
    }
    return Math.min(1, sum / (count * 255));
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || !this.ctx || this.ctx.state !== 'running') {
      return false;
    }
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  readonly sfx = {
    pop: (pitchHint?: number) => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const freq = pitchHint ?? 900 + Math.random() * 900;

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, now);
      bp.Q.setValueAtTime(2.6, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.32, now + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.065);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.42, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.16, now + 0.045);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.22, now);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(oGain);
      oGain.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + 0.055);
    },

    heart: () => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const freqs = [523.25, 659.25];
      freqs.forEach((f, idx) => {
        if (!this.sfxBus) return;
        const t = now + idx * 0.07;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.45);

        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(t);
        osc.stop(t + 0.48);
      });
    },

    whoosh: () => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.45);
      filter.frequency.exponentialRampToValueAtTime(280, now + 1.25);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);

      noise.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 1.35);
    },

    crackle: (duration = 1.4) => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const burstCount = Math.max(8, Math.floor(duration * 14));
      for (let i = 0; i < burstCount; i++) {
        const t = now + Math.random() * duration;
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const hp = ctx.createBiquadFilter();
        hp.type = 'bandpass';
        hp.frequency.value = 1400 + Math.random() * 2800;
        hp.Q.value = 3;

        const g = ctx.createGain();
        const peak = 0.04 + Math.random() * 0.12;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.03 + Math.random() * 0.04);

        src.connect(hp);
        hp.connect(g);
        g.connect(this.sfxBus);
        src.start(t);
        src.stop(t + 0.08);
      }
    },

    crack: () => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2600;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      noise.connect(hp);
      hp.connect(g);
      g.connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.07);

      const ping = ctx.createOscillator();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime(3100 + Math.random() * 900, now);
      ping.frequency.exponentialRampToValueAtTime(1400, now + 0.09);

      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.14, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      ping.connect(pGain);
      pGain.connect(this.sfxBus);
      ping.start(now);
      ping.stop(now + 0.12);
    },

    shatter: () => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.4, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.42);

      for (let i = 0; i < 8; i++) {
        const t = now + i * 0.024 + Math.random() * 0.03;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2200 + Math.random() * 3200, t);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.12, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14 + Math.random() * 0.12);

        osc.connect(g);
        g.connect(this.sfxBus);
        osc.start(t);
        osc.stop(t + 0.3);
      }
    },

    breatheTone: (freq: number, duration = 0.9) => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0008, now + duration);

      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    },

    woodblock: (pitchShift = 1) => {
      if (!this.ctx || !this.sfxBus) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const body = ctx.createOscillator();
      body.type = 'sine';
      body.frequency.setValueAtTime(530 * pitchShift, now);
      body.frequency.exponentialRampToValueAtTime(345 * pitchShift, now + 0.095);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.001, now);
      bodyGain.gain.linearRampToValueAtTime(0.36, now + 0.006);
      bodyGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

      body.connect(bodyGain);
      bodyGain.connect(this.sfxBus);
      body.start(now);
      body.stop(now + 0.16);

      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(860 * pitchShift, now);
      overtone.frequency.exponentialRampToValueAtTime(640 * pitchShift, now + 0.06);

      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.14, now);
      overGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

      overtone.connect(overGain);
      overGain.connect(this.sfxBus);
      overtone.start(now);
      overtone.stop(now + 0.085);

      const tap = ctx.createBufferSource();
      tap.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1620 * pitchShift;
      bp.Q.value = 4.2;

      const tGain = ctx.createGain();
      tGain.gain.setValueAtTime(0.18, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

      tap.connect(bp);
      bp.connect(tGain);
      tGain.connect(this.sfxBus);
      tap.start(now);
      tap.stop(now + 0.035);
    },
  };
}

export const engine = new AudioEngine();
