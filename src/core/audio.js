import { clamp, rand } from "./utils.js";
import { MusicEngine } from "./music.js";

/* ============================================================
   Ses motoru — dosyasız, tamamen prosedürel.
   Rüzgar uğultusu, fener humı, kristal şarj tınısı, teslimat zili,
   uzaktan gök gürültüsü ve arayüz sesleri burada üretilir.
   ============================================================ */

const WEATHER_SOUND = {
  sunset: { wind: 0.075, cutoff: 420, whistle: 0.012 },
  twilight: { wind: 0.06, cutoff: 340, whistle: 0.009 },
  aurora: { wind: 0.045, cutoff: 290, whistle: 0.018 },
  storm: { wind: 0.16, cutoff: 700, whistle: 0.03 },
};

export class AudioEngine {
  constructor(muted = false) {
    this.ctx = null;
    this.master = null;
    this.muted = muted;
    this.ready = false;
    this.beamLevel = 0;
    this.weather = "sunset";
    this.musicMode = "title";
    this.musicEnergy = 0;
    this.music = null;
    this._lastChime = 0;
  }

  init() {
    if (this.ready) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
    } catch (err) {
      console.warn("Ses başlatılamadı.", err);
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(ctx.destination);

    this.noise = this._makeNoise(3.2);

    // --- rüzgar katmanı ---
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "lowpass";
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.55;
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.master);

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noise;
    windSrc.loop = true;
    windSrc.connect(this.windFilter);
    windSrc.start();
    this.windSrc = windSrc;

    // --- ıslık / uğultu ---
    this.whistleGain = ctx.createGain();
    this.whistleGain.gain.value = 0;
    this.whistleBand = ctx.createBiquadFilter();
    this.whistleBand.type = "bandpass";
    this.whistleBand.frequency.value = 620;
    this.whistleBand.Q.value = 2.4;
    this.whistleBand.connect(this.whistleGain);
    this.whistleGain.connect(this.master);

    const whistleSrc = ctx.createBufferSource();
    whistleSrc.buffer = this.noise;
    whistleSrc.loop = true;
    whistleSrc.playbackRate.value = 0.7;
    whistleSrc.connect(this.whistleBand);
    whistleSrc.start();
    this.whistleSrc = whistleSrc;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.075;
    this.lfoGain = ctx.createGain();
    this.lfoGain.gain.value = 160;
    lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.whistleBand.frequency);
    lfo.start();
    this.lfo = lfo;

    // --- fener humı ---
    this.humGain = ctx.createGain();
    this.humGain.gain.value = 0;
    this.humGain.connect(this.master);
    this.humFilter = ctx.createBiquadFilter();
    this.humFilter.type = "lowpass";
    this.humFilter.frequency.value = 900;
    this.humFilter.connect(this.humGain);
    [58, 87, 174].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? "sine" : "triangle";
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.12 : 0.5;
      o.connect(g);
      g.connect(this.humFilter);
      o.start();
    });
    const shimmer = ctx.createBufferSource();
    shimmer.buffer = this.noise;
    shimmer.loop = true;
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = "bandpass";
    shimmerFilter.frequency.value = 1500;
    shimmerFilter.Q.value = 4;
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.09;
    shimmer.connect(shimmerFilter);
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(this.humGain);
    shimmer.start();
    this.shimmer = shimmer;

    // --- prosedürel müzik: pad + arp + bas, moda/havaya göre ---
    try {
      this.music = new MusicEngine(ctx, this.master);
      this.music.setWeather(this.weather);
      this.music.setMode(this.musicMode);
      this.music.setEnergy(this.musicEnergy);
      this.music.start();
    } catch (err) {
      console.warn("Müzik başlatılamadı.", err);
      this.music = null;
    }

    this.ready = true;
    this.setWeather(this.weather);
    this.setBeam(0);
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }

  unlock() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  _makeNoise(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099;
        b1 = 0.963 * b1 + white * 0.2965;
        b2 = 0.57 * b2 + white * 1.0527;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
      }
    }
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(muted ? 0 : 0.72, t, 0.08);
  }

  setWeather(weather) {
    this.weather = weather;
    if (this.music) this.music.setWeather(weather);
    if (!this.ready) return;
    const cfg = WEATHER_SOUND[weather] || WEATHER_SOUND.sunset;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(cfg.wind, t, 0.6);
    this.windFilter.frequency.setTargetAtTime(cfg.cutoff, t, 0.8);
    this.whistleGain.gain.setTargetAtTime(cfg.whistle, t, 0.8);
    if (weather === "storm") this.whistleBand.frequency.setTargetAtTime(840, t, 1.2);
    else if (weather === "aurora") this.whistleBand.frequency.setTargetAtTime(1080, t, 1.5);
    else this.whistleBand.frequency.setTargetAtTime(620, t, 1.5);
  }

  setMusicMode(mode) {
    this.musicMode = mode;
    if (this.music) this.music.setMode(mode);
  }

  setMusicEnergy(value) {
    this.musicEnergy = clamp(Number(value) || 0, 0, 1);
    if (this.music) this.music.setEnergy(this.musicEnergy);
  }

  setBeam(level) {
    this.beamLevel = level;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.humGain.gain.setTargetAtTime(clamp(level, 0, 1) * 0.16, t, 0.12);
    this.humFilter.frequency.setTargetAtTime(680 + level * 900, t, 0.2);
  }

  _env(dur, peak = 0.2, attack = 0.008, curve = 3) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return { gain: g, start: t, end: t + dur };
  }

  _tone(freq, { type = "sine", dur = 0.4, peak = 0.14, delay = 0, slideTo = 0, pan = 0 } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = g;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      node = p;
    }
    osc.connect(g);
    node.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noiseBurst({ dur = 0.5, peak = 0.2, type = "lowpass", freq = 600, delay = 0, pan = 0, q = 0.7 } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = rand(0.8, 1.2);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.35), t0 + dur);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    let out = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      out = p;
    }
    out.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.1);
  }

  click() {
    this.unlock();
    this._tone(660, { type: "triangle", dur: 0.06, peak: 0.05 });
    this._tone(990, { type: "sine", dur: 0.09, peak: 0.03, delay: 0.02 });
  }

  chime(step = 0) {
    if (!this.ready) return;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const f = scale[step % scale.length];
    this._tone(f, { type: "sine", dur: 0.42, peak: 0.09 });
    this._tone(f * 2.01, { type: "sine", dur: 0.3, peak: 0.035 });
    this._tone(f * 3.02, { type: "triangle", dur: 0.18, peak: 0.018 });
  }

  bell(warm = true) {
    if (!this.ready) return;
    const base = warm ? 783.99 : 880;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    // taşıyıcı + modülatör: sıcak pirinç zili
    const car = ctx.createOscillator();
    car.type = "sine";
    car.frequency.value = base;
    const mod = ctx.createOscillator();
    mod.type = "sine";
    mod.frequency.value = base * 1.5;
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(base * 1.1, t0);
    modGain.gain.exponentialRampToValueAtTime(1, t0 + 0.9);
    mod.connect(modGain);
    modGain.connect(car.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.16, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
    car.connect(g);
    g.connect(this.master);
    car.start(t0);
    mod.start(t0);
    car.stop(t0 + 1.2);
    mod.stop(t0 + 1.2);
    this._tone(base * 2, { type: "sine", dur: 0.5, peak: 0.05, delay: 0.02 });
  }

  star() {
    if (!this.ready) return;
    [1567.98, 2093, 2637].forEach((f, i) => {
      this._tone(f, { type: "sine", dur: 0.5, peak: 0.05, delay: i * 0.06 });
    });
  }

  upgrade() {
    if (!this.ready) return;
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      this._tone(f, { type: "triangle", dur: 0.5, peak: 0.07, delay: i * 0.075 });
      this._tone(f * 2, { type: "sine", dur: 0.35, peak: 0.025, delay: i * 0.075 });
    });
  }

  ultimate() {
    if (!this.ready) return;
    [261.63, 392, 523.25, 783.99, 1046.5, 1567.98].forEach((f, i) => {
      this._tone(f, { type: i % 2 ? "triangle" : "sine", dur: 1.2 - i * 0.08, peak: 0.085 - i * 0.008, delay: i * 0.045 });
    });
    this._tone(65.41, { type: "sine", dur: 1.45, peak: 0.10, slideTo: 130.81 });
    this._noiseBurst({ dur: 1.1, peak: 0.045, type: "highpass", freq: 1800 });
  }

  levelUp() {
    if (!this.ready) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, { type: "triangle", dur: 0.9, peak: 0.07, delay: i * 0.13 });
    });
    this.bell(false);
    this._noiseBurst({ dur: 0.9, peak: 0.03, type: "highpass", freq: 3000 });
  }

  thunder(distance = 0.5) {
    if (!this.ready) return;
    const d = clamp(distance, 0, 1);
    const pan = rand(-0.7, 0.7);
    this._noiseBurst({ dur: 1.8 + d * 1.6, peak: 0.12 + (1 - d) * 0.22, type: "lowpass", freq: 220 - d * 90, pan, q: 0.8 });
    this._noiseBurst({ dur: 0.6, peak: 0.05 + (1 - d) * 0.1, type: "bandpass", freq: 120, delay: 0.05, pan, q: 1.2 });
    this._tone(48 + rand(-6, 6), { type: "sine", dur: 1.4, peak: 0.1, pan, slideTo: 32 });
  }

  lightning() {
    if (!this.ready) return;
    this._noiseBurst({ dur: 0.28, peak: 0.12, type: "highpass", freq: 1800, q: 0.4 });
    this._noiseBurst({ dur: 0.5, peak: 0.05, type: "bandpass", freq: 900, delay: 0.03, q: 0.6 });
  }

  stormWarn() {
    if (!this.ready) return;
    [392, 466.16, 392].forEach((f, i) => {
      this._tone(f, { type: "triangle", dur: 0.22, peak: 0.075, delay: i * 0.24 });
    });
    this._noiseBurst({ dur: 0.55, peak: 0.022, type: "highpass", freq: 2600 });
  }

  stormStart() {
    if (!this.ready) return;
    this._tone(44, { type: "sine", dur: 3.2, peak: 0.12, slideTo: 58 });
    this._noiseBurst({ dur: 2.4, peak: 0.1, type: "lowpass", freq: 500 });
  }

  stormEnd() {
    if (!this.ready) return;
    this.levelUp();
    this._noiseBurst({ dur: 1.6, peak: 0.04, type: "highpass", freq: 2400 });
  }

  signal() {
    if (!this.ready) return;
    [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
      this._tone(f, { type: "triangle", dur: 0.75, peak: 0.07, delay: i * 0.055 });
      this._tone(f * 2, { type: "sine", dur: 0.5, peak: 0.02, delay: i * 0.055 + 0.02 });
    });
    this._tone(240, { type: "sine", dur: 1.1, peak: 0.06, slideTo: 960 });
    this._noiseBurst({ dur: 0.6, peak: 0.025, type: "highpass", freq: 2600 });
  }

  miss() {
    if (!this.ready) return;
    this._tone(220, { type: "sine", dur: 0.18, peak: 0.035, slideTo: 160 });
  }

  raiderAlert() {
    if (!this.ready) return;
    this._tone(146, { type: "sawtooth", dur: 0.5, peak: 0.045, slideTo: 98 });
    this._tone(219, { type: "square", dur: 0.22, peak: 0.025, delay: 0.18, slideTo: 196 });
    this._noiseBurst({ dur: 0.35, peak: 0.035, type: "bandpass", freq: 900, q: 1.4 });
  }

  hullHit() {
    if (!this.ready) return;
    this._tone(78, { type: "sine", dur: 0.4, peak: 0.1, slideTo: 54 });
    this._noiseBurst({ dur: 0.28, peak: 0.06, type: "lowpass", freq: 380 });
  }

  // fenerden gemiye vuruş: fenerin kristal/elektrik karakterine göre
  hit(kind = "crystal", crit = false) {
    if (!this.ready) return;
    if (kind === "electric") {
      this._tone(760, { type: "square", dur: 0.07, peak: 0.022, slideTo: 520 });
      this._tone(1420, { type: "triangle", dur: 0.1, peak: 0.03, slideTo: 1050 });
    } else if (kind === "ice") {
      this._tone(1174.66, { type: "sine", dur: 0.16, peak: 0.032, slideTo: 1567.98 });
      this._tone(2349.32, { type: "sine", dur: 0.1, peak: 0.018 });
    } else {
      this._tone(987.77, { type: "triangle", dur: 0.08, peak: 0.03, slideTo: 659.25 });
      this._tone(1975.53, { type: "sine", dur: 0.12, peak: 0.018 });
    }
    if (crit) {
      // keskin metalik çınlama
      this._tone(2637.02, { type: "sine", dur: 0.34, peak: 0.055 });
      this._tone(3520, { type: "sine", dur: 0.22, peak: 0.032, delay: 0.015 });
      this._noiseBurst({ dur: 0.14, peak: 0.028, type: "highpass", freq: 4200, q: 1.2 });
    }
  }

  shieldHit() {
    if (!this.ready) return;
    this._tone(64, { type: "sine", dur: 0.34, peak: 0.11, slideTo: 42 });
    this._tone(420, { type: "triangle", dur: 0.22, peak: 0.04, slideTo: 300 });
    this._noiseBurst({ dur: 0.24, peak: 0.045, type: "lowpass", freq: 520 });
  }

  raiderDown() {
    if (!this.ready) return;
    this._tone(392, { type: "triangle", dur: 0.3, peak: 0.055, slideTo: 196 });
    this._tone(587.33, { type: "sine", dur: 0.22, peak: 0.03, delay: 0.06 });
    this._noiseBurst({ dur: 0.4, peak: 0.045, type: "lowpass", freq: 700 });
  }

  hullDown() {
    if (!this.ready) return;
    this._tone(110, { type: "sine", dur: 2.4, peak: 0.12, slideTo: 36 });
    this._tone(164.81, { type: "triangle", dur: 1.6, peak: 0.05, slideTo: 58 });
    this._noiseBurst({ dur: 2.0, peak: 0.08, type: "lowpass", freq: 300 });
  }
}
