import { clamp } from "./utils.js";

/* ============================================================
   Prosedürel fener müziği.
   Dosya yok: sakin bir pad/arp döngüsü, hava durumuna ve oyun
   moduna göre açılıp kısılan katmanlarla WebAudio'da üretilir.
   ============================================================ */

const BPM = 54;
const STEP = 60 / BPM / 2; // sekizlik
const STEPS_PER_CHORD = 8;

// Am – F – C – G: sıcak, döngüsel bir yol hikâyesi
const CHORDS = [
  { bass: 110.0, pad: [220.0, 261.63, 329.63], arp: [440.0, 523.25, 659.25, 880.0] },
  { bass: 87.31, pad: [174.61, 220.0, 261.63], arp: [349.23, 440.0, 523.25, 698.46] },
  { bass: 130.81, pad: [261.63, 329.63, 392.0], arp: [523.25, 659.25, 783.99, 1046.5] },
  { bass: 98.0, pad: [196.0, 246.94, 293.66], arp: [392.0, 493.88, 587.33, 783.99] },
];

const MODES = {
  title: { gain: 0.55, cutoff: 1450, density: 0.5, arp: 0.55 },
  playing: { gain: 0.9, cutoff: 2050, density: 0.78, arp: 0.8 },
  storm: { gain: 1.0, cutoff: 1150, density: 0.6, arp: 0.5 },
  paused: { gain: 0.32, cutoff: 1000, density: 0.35, arp: 0.3 },
  reward: { gain: 0.7, cutoff: 2500, density: 0.55, arp: 0.6 },
};

const WEATHER = {
  sunset: { cutoff: 1.0, pad: 1.0, detune: 3 },
  twilight: { cutoff: 0.82, pad: 0.9, detune: 4 },
  aurora: { cutoff: 1.18, pad: 0.95, detune: 7 },
  storm: { cutoff: 0.62, pad: 1.15, detune: 2 },
};

const ARP_STEPS = new Set([0, 2, 3, 5, 6]);
const ARP_PAN = [-0.32, 0.28, -0.14, 0.16, 0.0];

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

    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 1800;
    this.filter.Q.value = 0.55;

    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.filter.connect(this.gain);
    this.gain.connect(destination);
  }

  start() {
    if (this.running || !this.ctx) return;
    this.running = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.18;
    this._apply(0.12);
    this.timer = setInterval(() => this._pump(), 260);
    this._pump();
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = 0;
    if (this.gain) this.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
  }

  setMode(mode) {
    if (!MODES[mode]) mode = "playing";
    if (mode === this.mode) return;
    this.mode = mode;
    this._apply(0.55);
  }

  setWeather(weather) {
    if (!WEATHER[weather]) weather = "sunset";
    if (weather === this.weather) return;
    this.weather = weather;
    this._apply(0.8);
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
    const targetGain = 0.18 * this.modeCfg.gain;
    const cutoff = clamp(
      this.modeCfg.cutoff * this.weatherCfg.cutoff * (1 + this.energy * 0.28),
      300,
      8000
    );
    this.gain.gain.setTargetAtTime(targetGain, t, Math.max(0.05, smooth));
    this.filter.frequency.setTargetAtTime(cutoff, t, Math.max(0.08, smooth * 1.4));
  }

  _pump() {
    if (!this.running) return;
    const horizon = this.ctx.currentTime + 0.9;
    let guard = 0;
    while (this.nextTime < horizon && guard < 18) {
      this._schedule(this.step, this.nextTime);
      this.step = (this.step + 1) % (STEPS_PER_CHORD * CHORDS.length);
      this.nextTime += STEP;
      guard++;
    }
  }

  _schedule(step, when) {
    const chordIndex = Math.floor(step / STEPS_PER_CHORD) % CHORDS.length;
    const local = step % STEPS_PER_CHORD;
    const chord = CHORDS[chordIndex];
    const cfg = this.modeCfg;
    const weather = this.weatherCfg;

    if (local === 0) {
      this._pad(chord, when);
      this._bass(chord, when);
      if (this.mode === "storm") this._drone(chord, when);
    }

    if (ARP_STEPS.has(local) && Math.random() < cfg.density) {
      const note = chord.arp[(local + chordIndex) % chord.arp.length];
      this._voice(note, when, {
        type: "triangle",
        dur: 1.45,
        attack: 0.012,
        peak: 0.021 * cfg.arp,
        pan: ARP_PAN[local % ARP_PAN.length],
        detune: weather.detune,
      });
    }

    if (local === 7 && chordIndex % 2 === 0) {
      this._voice(chord.arp[3] * 2, when + 0.08, {
        type: "sine",
        dur: 2.4,
        attack: 0.4,
        peak: 0.011,
        pan: 0.24,
      });
    }
  }

  _pad(chord, when) {
    const weather = this.weatherCfg;
    for (let i = 0; i < chord.pad.length; i++) {
      this._voice(chord.pad[i], when, {
        type: i === 1 ? "sine" : "triangle",
        dur: 5.1,
        attack: 1.2,
        peak: 0.024 * weather.pad,
        pan: (i - 1) * 0.34,
        detune: (i % 2 === 0 ? -1 : 1) * weather.detune,
      });
    }
  }

  _bass(chord, when) {
    this._voice(chord.bass, when, {
      type: "sine",
      dur: 2.3,
      attack: 0.035,
      peak: 0.055,
    });
    this._voice(chord.bass * 2, when + 0.02, {
      type: "triangle",
      dur: 1.1,
      attack: 0.02,
      peak: 0.016,
    });
  }

  _drone(chord, when) {
    this._voice(chord.bass / 2, when, {
      type: "sine",
      dur: 4.6,
      attack: 0.9,
      peak: 0.03,
    });
    this._voice(chord.bass * 1.5, when + 0.12, {
      type: "sine",
      dur: 3.6,
      attack: 0.8,
      peak: 0.014,
    });
  }

  _voice(freq, when, { type = "sine", dur = 1.4, attack = 0.05, peak = 0.02, pan = 0, detune = 0 } = {}) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), when);
    if (detune) osc.detune.setValueAtTime(detune, when);

    const g = ctx.createGain();
    const p = Math.max(0.0002, peak);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(p, when + Math.max(0.005, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);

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
    osc.stop(when + dur + 0.12);
  }
}
