/**
 * Procedural Web Audio API combat soundscape (`soundEngine.ts`).
 * Zero external audio files; rate-limited per category so intense skirmishes stay crisp at 60 FPS.
 */
export type SfxName =
  | 'rifle'
  | 'mg'
  | 'cannon'
  | 'mortar_impact'
  | 'impact'
  | 'ping'
  | 'select'
  | 'order'
  | 'capture'
  | 'build'
  | 'victory'
  | 'defeat'
  | 'whistle'
  | 'heal'
  | 'drone'
  | 'ambush'
  | 'buzz'
  | 'smoke'
  | 'collapse'
  | 'jet_flyby'
  | 'heli_chop'
  | 'missile_launch'
  | 'flare'
  | 'aps_intercept'
  | 'laser'
  | 'parachute'
  | 'brrrt'
  | 'scud_launch'
  | 'nuke_siren'
  | 'nuke_detonate'
  | 'autocannon'
  | 'sabot'
  | 'atgm_launch'
  | 'mlrs_salvo'
  | 'suppressed';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();
  public muted = false;

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.floor(this.ctx.sampleRate * 0.9);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private playRadioClick(t: number, highFreq: number, lowFreq: number, duration: number, level: number): void {
    if (!this.ctx) return;
    // Crisp tactical radio squelch + tonal click
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(highFreq, t);
    osc.frequency.exponentialRampToValueAtTime(lowFreq, t + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2600;
      bp.Q.value = 2.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(level * 0.45, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      src.connect(bp).connect(ng).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.03);
    }
  }

  public play(name: SfxName): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    const minInterval =
      name === 'rifle'
        ? 85
        : name === 'mg'
          ? 70
          : name === 'cannon'
            ? 200
            : name === 'mortar_impact'
              ? 180
              : name === 'whistle'
                ? 850
                : name === 'ambush'
                  ? 1200
                  : name === 'buzz'
                    ? 280
                    : name === 'collapse'
                      ? 450
                      : name === 'smoke'
                        ? 220
                        : name === 'jet_flyby'
                          ? 1800
                          : name === 'heli_chop'
                            ? 340
                            : name === 'missile_launch'
                              ? 260
                              : name === 'flare'
                                ? 450
                                : name === 'aps_intercept'
                                  ? 200
                                  : name === 'laser'
                                    ? 400
                                    : name === 'brrrt'
                                      ? 550
                                      : name === 'scud_launch'
                                        ? 600
                                        : name === 'nuke_siren'
                                          ? 950
                                          : name === 'nuke_detonate'
                                            ? 1500
                                            : name === 'autocannon'
                                              ? 105
                                              : name === 'sabot'
                                                ? 240
                                                : name === 'atgm_launch'
                                                  ? 340
                                                  : name === 'mlrs_salvo'
                                                    ? 480
                                                    : name === 'suppressed'
                                                      ? 90
                                                      : name === 'select' || name === 'order'
                                                        ? 65
                                                        : 95;
    if (nowMs - (this.lastPlayed.get(name) ?? 0) < minInterval) return;
    this.lastPlayed.set(name, nowMs);

    const t = this.ctx.currentTime;
    const jitter = 0.88 + Math.random() * 0.24;

    if (name === 'rifle') {
      if (!this.noiseBuffer) return;
      // Punchy dry rifle crack: sharp transient snap + bandpass tail
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.045);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.065, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(og).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.055);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1780 * jitter;
      filter.Q.value = 1.15;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.072, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.082);
      src.connect(filter).connect(gain).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.09);
      return;
    }

    if (name === 'mg') {
      if (!this.noiseBuffer) return;
      // Rapid 2-shot micro-burst crackle for heavy MG / Technical feel
      for (let b = 0; b < 2; b++) {
        const st = t + b * 0.058;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = (1220 + b * 140) * jitter;
        filter.Q.value = 1.35;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.062, st);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.065);
        src.connect(filter).connect(gain).connect(this.ctx.destination);
        src.start(st);
        src.stop(st + 0.075);
      }
      return;
    }

    if (name === 'cannon' || name === 'impact' || name === 'mortar_impact') {
      const isMortar = name === 'mortar_impact';
      const isCannon = name === 'cannon';
      const basePitch = isMortar ? 88 : isCannon ? 132 : 98;
      const dur = isMortar ? 0.52 : 0.36;

      // Deep barrel / detonation chest thump
      const osc = this.ctx.createOscillator();
      osc.type = isMortar ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(basePitch * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(isMortar ? 24 : 28, t + dur * 0.8);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(isMortar ? 0.24 : isCannon ? 0.19 : 0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);

      // Debris / shockwave lowpass noise rumble
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isMortar ? 860 : 680, t);
        filter.frequency.exponentialRampToValueAtTime(isMortar ? 95 : 140, t + dur + 0.14);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(isMortar ? 0.19 : 0.125, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.16);
        src.connect(filter).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + dur + 0.18);
      }
      return;
    }

    if (name === 'select') {
      this.playRadioClick(t, 1240, 880, 0.042, 0.048);
      return;
    }

    if (name === 'order') {
      this.playRadioClick(t, 920, 1280, 0.055, 0.052);
      return;
    }

    if (name === 'ping') {
      this.playRadioClick(t, 760, 1040, 0.07, 0.055);
      return;
    }

    if (name === 'build') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, t);
      osc.frequency.exponentialRampToValueAtTime(440, t + 0.09);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
      return;
    }

    if (name === 'capture' || name === 'victory' || name === 'defeat') {
      const notes =
        name === 'capture'
          ? [523.25, 659.25, 783.99]
          : name === 'victory'
            ? [440, 554.37, 659.25, 880]
            : [311.13, 277.18, 220];
      notes.forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const gain = this.ctx.createGain();
        const st = t + i * 0.11;
        gain.gain.setValueAtTime(0.001, st);
        gain.gain.linearRampToValueAtTime(0.075, st + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.3);
      });
      return;
    }

    if (name === 'whistle') {
      // Descending whistling mortar shell pitch leading into impact rumble
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1620, t);
      osc.frequency.exponentialRampToValueAtTime(290, t + 1.35);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.42);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.45);
      return;
    }

    if (name === 'heal') {
      [587.33, 880].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const gain = this.ctx.createGain();
        const st = t + i * 0.08;
        gain.gain.setValueAtTime(0.001, st);
        gain.gain.linearRampToValueAtTime(0.06, st + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.24);
      });
      return;
    }

    if (name === 'drone' || name === 'buzz') {
      // High-pitched modulated quadcopter rotor hum (higher & sharper for FPV kamikaze)
      const isFpv = name === 'buzz';
      const carrier = this.ctx.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime((isFpv ? 420 : 250) * jitter, t);
      carrier.frequency.exponentialRampToValueAtTime((isFpv ? 790 : 410) * jitter, t + (isFpv ? 0.28 : 0.36));

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = isFpv ? 44 : 28;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = isFpv ? 55 : 24;
      lfo.connect(lfoGain).connect(carrier.frequency);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = (isFpv ? 1150 : 680) * jitter;
      filter.Q.value = 2.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(isFpv ? 0.042 : 0.048, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (isFpv ? 0.3 : 0.4));
      carrier.connect(filter).connect(gain).connect(this.ctx.destination);
      lfo.start(t);
      carrier.start(t);
      lfo.stop(t + (isFpv ? 0.32 : 0.42));
      carrier.stop(t + (isFpv ? 0.32 : 0.42));
      return;
    }

    if (name === 'ambush') {
      [880, 622.25, 880].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = freq;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1800;
        const gain = this.ctx.createGain();
        const st = t + i * 0.11;
        gain.gain.setValueAtTime(0.001, st);
        gain.gain.linearRampToValueAtTime(0.05, st + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, st + 0.095);
        osc.connect(filter).connect(gain).connect(this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.11);
      });
      return;
    }

    if (name === 'smoke') {
      // Pressurized tactical canister pop + billowing hissing smoke screen
      const popOsc = this.ctx.createOscillator();
      popOsc.type = 'triangle';
      popOsc.frequency.setValueAtTime(280 * jitter, t);
      popOsc.frequency.exponentialRampToValueAtTime(95, t + 0.06);
      const popGain = this.ctx.createGain();
      popGain.gain.setValueAtTime(0.085, t);
      popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      popOsc.connect(popGain).connect(this.ctx.destination);
      popOsc.start(t);
      popOsc.stop(t + 0.08);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2200 * jitter, t);
        bp.frequency.exponentialRampToValueAtTime(760, t + 0.65);
        bp.Q.value = 0.85;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
        src.connect(bp).connect(gain).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 0.75);
      }
      return;
    }

    if (name === 'collapse') {
      // Deep concrete structural collapse rumble + crackling masonry debris
      const subOsc = this.ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(76 * jitter, t);
      subOsc.frequency.exponentialRampToValueAtTime(22, t + 0.82);
      const subGain = this.ctx.createGain();
      subGain.gain.setValueAtTime(0.28, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.86);
      subOsc.connect(subGain).connect(this.ctx.destination);
      subOsc.start(t);
      subOsc.stop(t + 0.88);

      if (this.noiseBuffer) {
        const rumbleSrc = this.ctx.createBufferSource();
        rumbleSrc.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(740, t);
        lp.frequency.exponentialRampToValueAtTime(110, t + 0.82);
        const rg = this.ctx.createGain();
        rg.gain.setValueAtTime(0.22, t);
        rg.gain.exponentialRampToValueAtTime(0.001, t + 0.84);
        rumbleSrc.connect(lp).connect(rg).connect(this.ctx.destination);
        rumbleSrc.start(t);
        rumbleSrc.stop(t + 0.86);

        // Staggered debris clatter
        for (let k = 0; k < 3; k++) {
          const st = t + 0.1 + k * 0.16;
          const clatter = this.ctx.createBufferSource();
          clatter.buffer = this.noiseBuffer;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = (920 - k * 190) * jitter;
          bp.Q.value = 1.6;
          const cg = this.ctx.createGain();
          cg.gain.setValueAtTime(0.085, st);
          cg.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
          clatter.connect(bp).connect(cg).connect(this.ctx.destination);
          clatter.start(st);
          clatter.stop(st + 0.24);
        }
      }
      return;
    }

    if (name === 'missile_launch') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(640 * jitter, t + 0.22);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.075, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(lp).connect(og).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2100, t);
        bp.frequency.exponentialRampToValueAtTime(720, t + 0.36);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.08, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
        src.connect(bp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 0.4);
      }
      return;
    }

    if (name === 'jet_flyby') {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(420, t);
        lp.frequency.exponentialRampToValueAtTime(1950, t + 0.42);
        lp.frequency.exponentialRampToValueAtTime(280, t + 1.15);
        lp.Q.value = 1.1;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.18, t + 0.38);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
        src.connect(lp).connect(gain).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 1.25);
      }
      const turbine = this.ctx.createOscillator();
      turbine.type = 'sawtooth';
      turbine.frequency.setValueAtTime(310, t);
      turbine.frequency.exponentialRampToValueAtTime(160, t + 1.0);
      const tg = this.ctx.createGain();
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.linearRampToValueAtTime(0.055, t + 0.35);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
      turbine.connect(tg).connect(this.ctx.destination);
      turbine.start(t);
      turbine.stop(t + 1.1);
      return;
    }

    if (name === 'heli_chop') {
      for (let i = 0; i < 3; i++) {
        const st = t + i * 0.085;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(92 * jitter, st);
        osc.frequency.exponentialRampToValueAtTime(38, st + 0.06);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.055, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.068);
        osc.connect(g).connect(this.ctx.destination);
        osc.start(st);
        osc.stop(st + 0.075);
      }
      return;
    }

    if (name === 'flare') {
      if (!this.noiseBuffer) return;
      for (let i = 0; i < 3; i++) {
        const st = t + i * 0.09;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1850;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.075, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
        src.connect(hp).connect(g).connect(this.ctx.destination);
        src.start(st);
        src.stop(st + 0.14);
      }
      return;
    }

    if (name === 'aps_intercept') {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(520 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
      return;
    }

    if (name === 'laser') {
      this.playRadioClick(t, 1680, 2120, 0.065, 0.045);
      return;
    }

    if (name === 'parachute') {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      src.connect(bp).connect(g).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.2);
      return;
    }

    if (name === 'brrrt') {
      // Iconic A-10 GAU-8 30mm Avenger ~65Hz buzzing roar + ballistic rip
      const dur = 0.72;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(67 * jitter, t);
      osc.frequency.linearRampToValueAtTime(59, t + dur);

      const sub = this.ctx.createOscillator();
      sub.type = 'square';
      sub.frequency.setValueAtTime(134 * jitter, t);
      sub.frequency.linearRampToValueAtTime(118, t + dur);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(540, t);
      lp.frequency.exponentialRampToValueAtTime(220, t + dur);

      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.001, t);
      og.gain.linearRampToValueAtTime(0.22, t + 0.04);
      og.gain.setValueAtTime(0.2, t + dur - 0.12);
      og.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(lp);
      sub.connect(lp);
      lp.connect(og).connect(this.ctx.destination);
      osc.start(t);
      sub.start(t);
      osc.stop(t + dur + 0.02);
      sub.stop(t + dur + 0.02);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1150;
        bp.Q.value = 1.6;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.09, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(bp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + dur + 0.02);
      }
      return;
    }

    if (name === 'scud_launch') {
      // Heavy ballistic rocket ignition roar
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(240, t);
        lp.frequency.exponentialRampToValueAtTime(1450, t + 0.35);
        lp.frequency.exponentialRampToValueAtTime(280, t + 1.85);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.01, t);
        ng.gain.linearRampToValueAtTime(0.26, t + 0.18);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
        src.connect(lp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 1.95);
      }
      const roar = this.ctx.createOscillator();
      roar.type = 'sawtooth';
      roar.frequency.setValueAtTime(68, t);
      roar.frequency.exponentialRampToValueAtTime(132, t + 0.5);
      roar.frequency.exponentialRampToValueAtTime(42, t + 1.6);
      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.11, t);
      rg.gain.exponentialRampToValueAtTime(0.001, t + 1.65);
      roar.connect(rg).connect(this.ctx.destination);
      roar.start(t);
      roar.stop(t + 1.7);
      return;
    }

    if (name === 'nuke_siren') {
      // Urgent rising/falling missile alert klaxon
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(920, t + 0.42);
      osc.frequency.linearRampToValueAtTime(420, t + 0.88);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 820;
      bp.Q.value = 1.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.08);
      g.gain.setValueAtTime(0.15, t + 0.78);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.92);
      osc.connect(bp).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
      return;
    }

    if (name === 'nuke_detonate') {
      // Sub-bass shockwave boom + long atmospheric rumble
      const boom = this.ctx.createOscillator();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(92, t);
      boom.frequency.exponentialRampToValueAtTime(22, t + 1.85);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.42, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 2.3);
      boom.connect(bg).connect(this.ctx.destination);
      boom.start(t);
      boom.stop(t + 2.35);

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1600, t);
        lp.frequency.exponentialRampToValueAtTime(110, t + 2.8);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.32, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 2.9);
        src.connect(lp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 2.95);
      }
      return;
    }

    if (name === 'autocannon') {
      // Punchy rapid 25/30mm thump + metallic snap
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.095);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1350 * jitter;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.09, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        src.connect(bp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 0.09);
      }
      return;
    }

    if (name === 'sabot') {
      // Supersonic kinetic APFSDS tank crack + high-velocity whip
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.24);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.28, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(og).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1600;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.18, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        src.connect(hp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 0.18);
      }
      return;
    }

    if (name === 'atgm_launch') {
      // Soft ignition pop + sustained sizzling rocket hiss
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(920, t);
        bp.frequency.exponentialRampToValueAtTime(2100, t + 0.45);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.01, t);
        ng.gain.linearRampToValueAtTime(0.14, t + 0.06);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        src.connect(bp).connect(ng).connect(this.ctx.destination);
        src.start(t);
        src.stop(t + 0.58);
      }
      return;
    }

    if (name === 'mlrs_salvo') {
      // Twin-ripple Grad/HIMARS rocket whoosh
      if (!this.noiseBuffer) return;
      for (let i = 0; i < 2; i++) {
        const st = t + i * 0.16;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'bandpass';
        lp.frequency.setValueAtTime(480, st);
        lp.frequency.exponentialRampToValueAtTime(1600, st + 0.25);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.01, st);
        ng.gain.linearRampToValueAtTime(0.2, st + 0.05);
        ng.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
        src.connect(lp).connect(ng).connect(this.ctx.destination);
        src.start(st);
        src.stop(st + 0.45);
      }
      return;
    }

    if (name === 'suppressed') {
      // Quiet crisp tactical suppressor puff
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1400 * jitter;
      bp.Q.value = 2.1;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.04, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      src.connect(bp).connect(g).connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.06);
      return;
    }
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
