import { LANTERN_IDS, LANTERN_MAX_LEVEL, DEFAULT_LANTERN, ensureLanternState } from "../game/lighthouses.js";

const KEY = "gokyuzu-feneri-save-v1";

export function dayKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function previousDayKey(key) {
  const parts = String(key || "").split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return "";
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

export function defaultState() {
  return {
    version: 3,
    coins: 320,
    stars: 4,
    level: 1,
    bestLevel: 1,
    delivered: 0,
    totalGold: 0,
    stormCleared: 0,
    stations: { wind: 0, mirror: 0, fuel: 0, tower: 0 },
    meta: { lens: 0, vane: 0, starPull: 0 },
    powers: [],
    lightMode: "wide",
    bestCombo: 0,
    codex: { balloon: 0, zeppelin: 0, glass: 0, starship: 0, galleon: 0, whale: 0, ferry: 0, falcon: 0, dragon: 0, ice: 0 },
    codexComplete: false,
    daily: { date: dayKey(), delivered: 0, claimed: false, streak: 0 },
    muted: false,
    quality: "high",
    camera: "wide",
    tutorialSeen: false,
    reduceMotion: false,
    haptics: true,
    levelStars: {},
    lanterns: {
      unlocked: [DEFAULT_LANTERN],
      levels: { [DEFAULT_LANTERN]: 1 },
      equipped: DEFAULT_LANTERN,
    },
    idle: { pending: 0, at: Date.now() },
  };
}

function num(value, fallback, min = 0, max = 1e9) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitize(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const out = { ...base };
  out.coins = num(raw.coins, base.coins, 0);
  out.stars = num(raw.stars, base.stars, 0);
  out.level = num(raw.level, 1, 1, 9999);
  out.bestLevel = Math.max(out.level, num(raw.bestLevel, out.level, 1, 9999));
  out.delivered = num(raw.delivered, 0, 0);
  out.totalGold = num(raw.totalGold, 0, 0);
  out.stormCleared = num(raw.stormCleared, 0, 0);
  out.muted = Boolean(raw.muted);
  out.quality = raw.quality === "balanced" ? "balanced" : "high";
  out.camera = raw.camera === "close" ? "close" : "wide";
  out.tutorialSeen = Boolean(raw.tutorialSeen);
  out.reduceMotion = raw.reduceMotion === true;
  out.haptics = raw.haptics !== false;
  out.lightMode = raw.lightMode === "focus" ? "focus" : "wide";
  out.bestCombo = num(raw.bestCombo, 0, 0, 999);
  out.codex = { ...base.codex };
  if (raw.codex && typeof raw.codex === "object") {
    for (const key of Object.keys(out.codex)) {
      out.codex[key] = num(raw.codex[key], 0, 0, 1000000);
    }
  }
  if (raw.stations && typeof raw.stations === "object") {
    out.stations.wind = num(raw.stations.wind, 0, 0, 12);
    out.stations.mirror = num(raw.stations.mirror, 0, 0, 12);
    out.stations.fuel = num(raw.stations.fuel, 0, 0, 12);
    out.stations.tower = num(raw.stations.tower, 0, 0, 12);
  }
  if (raw.meta && typeof raw.meta === "object") {
    out.meta.lens = num(raw.meta.lens, 0, 0, 10);
    out.meta.vane = num(raw.meta.vane, 0, 0, 10);
    out.meta.starPull = num(raw.meta.starPull, 0, 0, 10);
  }
  out.codexComplete = raw.codexComplete === true
    || Object.values(out.codex).every((n) => n > 0);
  out.daily = {
    date: base.daily.date,
    delivered: 0,
    claimed: false,
    streak: 0,
  };
  if (raw.daily && typeof raw.daily === "object") {
    const rawDate = typeof raw.daily.date === "string" ? raw.daily.date : "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) out.daily.date = rawDate;
    out.daily.delivered = num(raw.daily.delivered, 0, 0, 3);
    out.daily.claimed = raw.daily.claimed === true;
    out.daily.streak = num(raw.daily.streak, 0, 0, 9999);
    if (out.daily.claimed) out.daily.delivered = 3;
  }
  if (Array.isArray(raw.powers)) {
    // güç kartları bilinçli olarak üst üste birikebilir
    out.powers = raw.powers.filter((p) => typeof p === "string").slice(0, 30);
  }

  // bölüm hedefleri: 0–3 yıldız, en iyi sonuç korunur
  out.levelStars = {};
  if (raw.levelStars && typeof raw.levelStars === "object") {
    for (const [key, value] of Object.entries(raw.levelStars)) {
      const lv = Math.floor(Number(key));
      if (!Number.isFinite(lv) || lv < 1 || lv > 9999) continue;
      const stars = Math.floor(num(value, 0, 0, 3));
      if (stars > 0) out.levelStars[lv] = stars;
    }
  }

  // on RPG feneri: açılanlar, seviyeleri ve kuşanılan fener
  out.lanterns = {
    unlocked: [DEFAULT_LANTERN],
    levels: { [DEFAULT_LANTERN]: 1 },
    equipped: DEFAULT_LANTERN,
  };
  if (raw.lanterns && typeof raw.lanterns === "object") {
    const unlocked = Array.isArray(raw.lanterns.unlocked) ? raw.lanterns.unlocked : [];
    for (const id of unlocked) {
      if (LANTERN_IDS.includes(id) && !out.lanterns.unlocked.includes(id)) out.lanterns.unlocked.push(id);
    }
    for (const id of out.lanterns.unlocked) {
      const lv = raw.lanterns.levels && typeof raw.lanterns.levels === "object" ? raw.lanterns.levels[id] : 1;
      out.lanterns.levels[id] = num(lv, 1, 1, LANTERN_MAX_LEVEL);
    }
    if (LANTERN_IDS.includes(raw.lanterns.equipped) && out.lanterns.unlocked.includes(raw.lanterns.equipped)) {
      out.lanterns.equipped = raw.lanterns.equipped;
    }
  }
  ensureLanternState(out);

  // rüzgâr gülünün çevrimdışı biriktirdiği altın
  const idleRaw = raw.idle && typeof raw.idle === "object" ? raw.idle : {};
  out.idle = {
    pending: num(idleRaw.pending, 0, 0, 2000000000),
    at: num(idleRaw.at, Date.now(), 0, 9999999999999),
  };
  return out;
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    return sanitize(JSON.parse(raw));
  } catch (err) {
    console.warn("Kayıt okunamadı, yeni yolculuk başlıyor.", err);
    return defaultState();
  }
}

let pending = null;
let pendingTimer = 0;

export function saveState(state, immediate = false) {
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    pendingTimer = 0;
  }
  pending = state;
  const commit = () => {
    try {
      if (pending?.idle) pending.idle.at = Date.now();
      localStorage.setItem(KEY, JSON.stringify(pending));
    } catch (err) {
      console.warn("Kayıt yazılamadı.", err);
    }
    pendingTimer = 0;
  };
  if (immediate) commit();
  else pendingTimer = window.setTimeout(commit, 450);
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch (err) {
    console.warn("Kayıt silinemedi.", err);
  }
}

export function resetState() {
  clearState();
  return defaultState();
}
