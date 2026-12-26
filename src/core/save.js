const KEY = "gokyuzu-feneri-save-v1";

export function defaultState() {
  return {
    version: 1,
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
    muted: false,
    quality: "high",
    camera: "wide",
    tutorialSeen: false,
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
  if (Array.isArray(raw.powers)) {
    // güç kartları bilinçli olarak üst üste birikebilir
    out.powers = raw.powers.filter((p) => typeof p === "string").slice(0, 30);
  }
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
