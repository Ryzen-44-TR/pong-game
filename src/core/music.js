import { clamp } from "./utils.js";

/* ============================================================
   Prosedürel fener müziği.
   Dosya yok: Anadolu esintili bir hicaz ezgisi, saz tıngırtısı,
   ney benzeri melodi ve yumuşak çerçeve davulu WebAudio'da üretilir.
   Başlık / oyun / fırtına / duraklatma / ödül modlarına ve hava
   durumuna göre katmanlar açılır, kısılır ve filtrelenir.
   ============================================================ */

const N = {
  G1: 49.0, A1: 55.0, Bb1: 58.27, D2: 73.42, Eb2: 77.78,
  G2: 98.0, A2: 110.0, Bb2: 116.54, C3: 130.81, D3: 146.83,
  Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0,
  A3: 220.0, Bb3: 233.08, C4: 261.63, D4: 293.66, Eb4: 311.13,
  E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0,
  Bb4: 466.16, C5: 523.25, D5: 587.33, Eb5: 622.25,
};

// D hicaz: D – Eb – F# – G – A – Bb – C. Yürüyüş D–Bb–Gm–Eb.
// Son akor bilerek çözülmez; döngü başına dönerken gerilim bırakır.
const CHORDS = [
  {
    bass: N.D2,
    pad: [N.D3, N.Fs3, N.A3],
    melody: [N.D4, N.Eb4, N.Fs4, N.E4, N.D4, N.C4, N.A3, null],
    arp: [N.D4, N.Fs4, N.A4, N.D5],
  },
  {
    bass: N.Bb1,
    pad: [N.Bb2, N.D3, N.F3],
    melody: [N.Bb3, N.C4, N.D4, N.Eb4, N.D4, N.Bb3, N.F3, null],
    arp: [N.Bb3, N.D4, N.F4, N.Bb4],
  },
  {
    bass: N.G1,
    pad: [N.G2, N.Bb2, N.D3],
    melody: [N.G3, N.Bb3, N.C4, N.D4, N.C4, N.Bb3, N.G3, null],
    arp: [N.G3, N.Bb3, N.D4, N.G4],
  },
  {
    bass: N.Eb2,
    pad: [N.Eb3, N.G3, N.Bb3],
    melody: [N.Eb4, N.F4, N.G4, N.F4, N.Eb4, N.D4, N.Bb3, null],
    arp: [N.Eb4, N.G4, N.Bb4, N.Eb5],
  },
];

const MODES = {
  title: { bpm: 66, gain: 0.8, cutoff: 2800, melody: 0.85, pluck: 0.55, drum: 0.22 },
  playing: { bpm: 76, gain: 1.0, cutoff: 3400, melody: 1.0, pluck: 0.8, drum: 0.62 },
  storm: { bpm: 84, gain: 1.05, cutoff: 2200, melody: 0.9, pluck: 0.5, drum: 0.92 },
  paused: { bpm: 58, gain: 0.3, cutoff: 1500, melody: 0.3, pluck: 0.2, drum: 0.05 },
  reward: { bpm: 78, gain: 0.9, cutoff: 4000, melody: 1.0, pluck: 0.9, drum: 0.35 },
};

const WEATHER = {
  sunset: { cutoff: 1.0, pad: 1.0, melody: 1.0, detune: 3 },
  twilight: { cutoff: 0.85, pad: 0.95, melody: 0.92, detune: 4 },
  aurora: { cutoff: 1.16, pad: 0.96, melody: 1.05, detune: 7 },
  storm: { cutoff: 0.68, pad: 1.15, melody: 0.9, detune: 2 },
};

export class MusicEngine {
  constructor(ctx, destination) {
    this.ctx = ctx;
    this.out = destination;
    this.mode = "title";
    this.weather = "sunset";
    this.energy = 0;
    this.step = 0;
    this.nextTime = 0;
    this.timer = 0;
    this.running = false;
    this.modeCfg = MODES.title;
    this.weatherCfg = WEATHER.sunset;

    this.noise = this._makeNoise(2.4);

    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 2600;
    this.filter.Q.value = 0.5;

    this.gain = ctx.createGain();
    this.gain.gain.value = 0;

    // Yumuşak bir sınırlayıcı: melodi + davul + efektler üst üste binince kırpılmasın.
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -20;
    this.comp.knee.value = 18;
    this.comp.ratio.value = 3;
    this.comp.attack.value = 0.006;
    this.comp.release.value = 0.24;

    this.filter.connect(this.gain);
    this.gain.connect(this.comp);
    this.comp.connect(destination);

    // Kısa, sıcak bir taş oda yankısı.
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(2.2, 2.8);
    this.reverbFilter = ctx.createBiquadFilter();
    this.reverbFilter.type = "lowpass";
    this.reverbFilter.frequency.value = 2600;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.2;
    this.filter.connect(this.reverb);
    this.reverb.connect(this.reverbFilter);
    this.reverbFilter.connect(this.wet);
    this.wet.connect(this.gain);
  }

  start() {
    if (this.running || !this.ctx) return;
    this.running = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.16;
    this._apply(0.18);
    this.timer = setInterval(() => this._pump(), 200);
    this._pump();
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = 0;
    if (this.gain) this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  setMode(mode) {
    if (!MODES[mode]) mode = "playing";
    if (mode === this.mode) return;
    this.mode = mode;
    this._apply(0.45);
  }

  setWeather(weather) {
    if (!WEATHER[weather]) weather = "sunset";
    if (weather === this.weather) return;
    this.weather = weather;
    this._apply(0.7);
  }

  setEnergy(value) {
    const next = clamp(Number(value) || 0, 0, 1);
    if (Math.abs(next - this.energy) < 0.05) return;
    this.energy = next;
    this._apply(0.35);
  }

  _apply(smooth = 0.5) {
    this.modeCfg = MODES[this.mode] || MODES.playing;
    this.weatherCfg = WEATHER[this.weather] || WEATHER.sunset;
    const t = this.ctx.currentTime;
    // Eski sürüm 0,18'de kalıyordu; telefon hoparlöründe duyulmuyordu.
    const targetGain = 0.72 * this.modeCfg.gain * (0.9 + this.energy * 0.12);
    const cutoff = clamp(
      this.modeCfg.cutoff * this.weatherCfg.cutoff * (1 + this.energy * 0.24),
      400,
      9000
    );
    this.gain.gain.setTargetAtTime(targetGain, t, Math.max(0.05, smooth));
    this.filter.frequency.setTargetAtTime(cutoff, t, Math.max(0.08, smooth * 1.2));
    this.wet.gain.setTargetAtTime(0.18 + this.energy * 0.04, t, Math.max(0.1, smooth));
  }

  _stepDur() {
    const bpm = (MODES[this.mode] || MODES.playing).bpm;
    return 60 / bpm / 2;
  }

  _pump() {
    if (!this.running) return;
    const now = this.ctx.currentTime;
    // Sekme/uygulama arka planda kalınca zamanlayıcı geride kalabilir.
    // Geçmişe nota yığmak yerine bir sonraki vuruştan devam et.
    if (this.nextTime < now - 0.08) this.nextTime = now + 0.12;
    const horizon = now + 1.0;
    let guard = 0;
    while (this.nextTime < horizon && guard < 26) {
      this._schedule(this.step, this.nextTime);
      this.step = (this.step + 1) % (8 * CHORDS.length);
      this.nextTime += this._stepDur();
      guard++;
    }
  }

  _schedule(step, when) {
    const chordIndex = Math.floor(step / 8) % CHORDS.length;
    const local = step % 8;
    const bar = Math.floor(step / 8);
    const chord = CHORDS[chordIndex];
    const cfg = this.modeCfg;
    const weather = this.weatherCfg;

    if (local === 0) {
      this._pad(chord, when);
      this._bass(chord, when);
      if (bar % 2 === 0 || this.mode === "storm") this._drone(chord, when);
    }

    const note = chord.melody[local];
    if (note) {
      const peak = 0.082 * cfg.melody * weather.melody;
      this._ney(note, when, local === 7 ? 1.15 : 0.58, peak, -0.08);
      // Ara sıra tiz cevap: ezgiyi tek düze olmaktan çıkarır.
      if (local === 2 && bar % 4 === 3 && cfg.melody > 0.7) {
        this._ney(note * 2, when + 0.2, 0.4, peak * 0.3, 0.3);
      }
    }

    // Saz tıngırtısı: sekizliğin zayıf vuruşlarında kısa bir ostinato.
    if (local === 2 || local === 5 || local === 7) {
      const arp = chord.arp[(local + bar) % chord.arp.length];
      this._pluck(arp, when, 0.062 * cfg.pluck, local === 7 ? 0.22 : -0.2);
    }
    if (local === 4 && cfg.pluck > 0.35) {
      this._pluck(chord.bass * 2, when, 0.03 * cfg.pluck, 0.08);
    }
    // Seri yükseldikçe ezginin üstünde ince bir cevap belirir.
    if (note && local === 4 && this.energy > 0.55) {
      this._pluck(note * 2, when + 0.08, 0.018 * cfg.pluck, 0.32);
    }

    if (cfg.drum > 0.05) {
      if (local === 0 && (this.mode !== "title" || bar % 2 === 0)) {
        this._drum(when, cfg.drum, true);
      } else if (local === 3 && cfg.drum > 0.25) {
        this._drum(when, cfg.drum * 0.55, false);
      } else if (local === 6 && cfg.drum > 0.35) {
        this._drum(when, cfg.drum * 0.7, false);
      } else if (this.mode === "storm" && (local === 2 || local === 7)) {
        this._drum(when, cfg.drum * 0.4, false);
      }
    }

    // Dört barın sonunda bir çan, döngüyü mühürler.
    if (local === 7 && bar % 4 === 3 && this.mode !== "paused") {
      this._bell(chord.pad[2] * 2, when + 0.06, 0.022 * cfg.gain, 0.3);
    }

    // Fırtınada alçak, çözülmeyen bir pedal notası gerilimi büyütür.
    if (this.mode === "storm" && local === 0 && chordIndex === 3) {
      this._voice(chord.bass * 1.5, when, {
        type: "sine", dur: 3.4, attack: 0.8, peak: 0.018, filter: 500,
      });
    }
  }

  _pad(chord, when) {
    const weather = this.weatherCfg;
    for (let i = 0; i < chord.pad.length; i++) {
      this._voice(chord.pad[i], when, {
        type: i === 1 ? "sine" : "triangle",
        dur: 4.2,
        attack: 0.9,
        peak: 0.036 * weather.pad,
        pan: (i - 1) * 0.4,
        detune: (i % 2 === 0 ? -1 : 1) * weather.detune,
        filter: 1900,
        sustain: true,
      });
    }
  }

  _bass(chord, when) {
    this._voice(chord.bass, when, {
      type: "sine", dur: 2.5, attack: 0.03, peak: 0.085, pan: -0.05,
    });
    this._voice(chord.bass * 2, when + 0.02, {
      type: "triangle", dur: 1.0, attack: 0.015, peak: 0.022, filter: 900,
    });
  }

  _drone(chord, when) {
    this._voice(chord.bass / 2, when, {
      type: "sine", dur: 4.8, attack: 1.3, peak: 0.03, filter: 320, sustain: true,
    });
  }

  _ney(freq, when, dur, peak, pan = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const p = Math.max(0.002, peak);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(p, when + 0.09);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, p * 0.72), when + Math.min(0.38, dur * 0.55));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(Math.max(20, freq * 0.985), when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq), when + 0.1);

    const upper = ctx.createOscillator();
    upper.type = "triangle";
    upper.frequency.setValueAtTime(freq * 2, when);
    const upperGain = ctx.createGain();
    upperGain.gain.value = 0.16;

    // Neyin nefesli, hafif pürüzlü tınısı.
    const breath = ctx.createBufferSource();
    breath.buffer = this.noise;
    breath.loop = true;
    const breathFilter = ctx.createBiquadFilter();
    breathFilter.type = "bandpass";
    breathFilter.frequency.value = clamp(freq * 2, 500, 3400);
    breathFilter.Q.value = 1.1;
    const breathGain = ctx.createGain();
    breathGain.gain.value = 0.11;
    breath.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(g);

    // Gecikmeli vibrato: uzun notada insan sesi gibi açılır.
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.1;
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0, when);
    vibGain.gain.linearRampToValueAtTime(5.5, when + 0.4);
    vib.connect(vibGain);
    vibGain.connect(osc.detune);
    vibGain.connect(upper.detune);

    osc.connect(g);
    upper.connect(upperGain);
    upperGain.connect(g);

    let out = g;
    if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = clamp(pan, -1, 1);
      g.connect(sp);
      out = sp;
    }
    out.connect(this.filter);
    osc.start(when);
    upper.start(when);
    vib.start(when);
    breath.start(when);
    const end = when + dur + 0.15;
    osc.stop(end);
    upper.stop(end);
    vib.stop(end);
    breath.stop(end);
  }

  _pluck(freq, when, peak, pan = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const p = Math.max(0.002, peak);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(p, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.52);

    const low = ctx.createOscillator();
    low.type = "triangle";
    low.frequency.value = freq;
    const high = ctx.createOscillator();
    high.type = "sawtooth";
    high.frequency.value = freq * 1.004;
    high.detune.value = 3;
    const highGain = ctx.createGain();
    highGain.gain.value = 0.24;
    high.connect(highGain);
    highGain.connect(g);
    low.connect(g);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 2100;
    filter.Q.value = 0.7;
    let out = filter;
    g.connect(filter);
    if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = clamp(pan, -1, 1);
      filter.connect(sp);
      out = sp;
    }
    out.connect(this.filter);

    low.start(when);
    high.start(when);
    low.stop(when + 0.62);
    high.stop(when + 0.62);
  }

  _drum(when, strength, accent = false) {
    const ctx = this.ctx;
    const s = clamp(strength, 0, 1);
    const g = ctx.createGain();
    const peak = (accent ? 0.105 : 0.065) * s;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);

    const body = ctx.createOscillator();
    body.type = "sine";
    body.frequency.setValueAtTime(accent ? 86 : 92, when);
    body.frequency.exponentialRampToValueAtTime(accent ? 52 : 58, when + 0.22);
    body.connect(g);
    g.connect(this.filter);
    body.start(when);
    body.stop(when + 0.34);

    // Çerçeve davulunun kenar tıkırtısı.
    const rim = ctx.createBufferSource();
    rim.buffer = this.noise;
    rim.loop = false;
    const rimFilter = ctx.createBiquadFilter();
    rimFilter.type = "bandpass";
    rimFilter.frequency.value = 1350;
    rimFilter.Q.value = 1.1;
    const rimGain = ctx.createGain();
    rimGain.gain.setValueAtTime(Math.max(0.0002, 0.026 * s), when);
    rimGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.07);
    rim.connect(rimFilter);
    rimFilter.connect(rimGain);
    rimGain.connect(this.filter);
    rim.start(when, Math.random() * 1.6);
    rim.stop(when + 0.1);
  }

  _bell(freq, when, peak, pan = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(Math.max(0.002, peak), when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 1.8);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const partial = ctx.createOscillator();
    partial.type = "sine";
    partial.frequency.value = freq * 2.76;
    const partialGain = ctx.createGain();
    partialGain.gain.value = 0.22;
    partial.connect(partialGain);
    partialGain.connect(g);
    osc.connect(g);
    let out = g;
    if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = clamp(pan, -1, 1);
      g.connect(sp);
      out = sp;
    }
    out.connect(this.filter);
    osc.start(when);
    partial.start(when);
    osc.stop(when + 1.9);
    partial.stop(when + 1.9);
  }

  _voice(freq, when, { type = "sine", dur = 1.4, attack = 0.05, peak = 0.02, pan = 0, detune = 0, filter = 0, sustain = false } = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), when);
    if (detune) osc.detune.setValueAtTime(detune, when);

    const g = ctx.createGain();
    const p = Math.max(0.0002, peak);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(p, when + Math.max(0.005, attack));
    if (sustain) {
      g.gain.setValueAtTime(p, when + Math.max(attack + 0.05, dur * 0.7));
    }
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(g);

    let out = g;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = clamp(filter, 120, 8000);
      f.Q.value = 0.6;
      g.connect(f);
      out = f;
    }
    if (pan && ctx.createStereoPanner) {
      const sp = ctx.createStereoPanner();
      sp.pan.value = clamp(pan, -1, 1);
      out.connect(sp);
      out = sp;
    }
    out.connect(this.filter);
    osc.start(when);
    osc.stop(when + dur + 0.12);
  }

  _makeNoise(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const k = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, decay);
      }
    }
    return buffer;
  }
}
