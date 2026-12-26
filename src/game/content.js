import { pick, shuffle } from "../core/utils.js";
import { SHIP_ORDER } from "../world/ships.js";
import { equippedStats, LANTERN_BY_ID, equippedLantern, collectionBonus } from "./lighthouses.js";

/* ============================================================
   Oyun içeriği: bölümler, istasyonlar, kalıcı geliştirmeler,
   güçlendirme kartları ve ekonomi eğrileri.
   ============================================================ */

export const STATIONS = {
  wind: {
    name: "Rüzgar Gülü",
    icon: "wind",
    baseCost: 320,
    growth: 1.55,
    max: 12,
    blurb: "Pasif altın üretir",
  },
  mirror: {
    name: "Kristal Ayna",
    icon: "crystal",
    baseCost: 680,
    growth: 1.56,
    max: 12,
    blurb: "İkinci gemiye yan ışın",
  },
  fuel: {
    name: "Yakıt Deposu",
    icon: "fuel",
    baseCost: 480,
    growth: 1.54,
    max: 12,
    blurb: "Fener canı ve ışık dayanıklılığı",
  },
  tower: {
    name: "Kule Zırhı",
    icon: "shield",
    baseCost: 420,
    growth: 1.6,
    max: 12,
    blurb: "Fener canı, onarım ve sızıntı direnci",
  },
};

// Tycoon ekranında üç bina görünür; Kule Zırhı eski kayıtlarla uyumluluk için içeride tutulur.
export const STATION_KEYS = ["wind", "mirror", "fuel"];

export function stationCost(key, level) {
  const s = STATIONS[key];
  return Math.round((s.baseCost * Math.pow(s.growth, level)) / 10) * 10;
}

export const LIGHT_MODES = {
  wide: {
    name: "Geniş",
    icon: "lens",
    width: 1.28,
    charge: 1,
    power: 1,
    gold: 1,
    hint: "Kolay nişan · dengeli şarj",
  },
  focus: {
    name: "Odak",
    icon: "bolt",
    width: 0.74,
    charge: 1.32,
    power: 1.08,
    gold: 1.18,
    hint: "Dar hüzme · hızlı şarj · bol altın",
  },
};

export const LIGHT_MODE_KEYS = ["wide", "focus"];

export const META = {
  lens: {
    name: "Fener Merceği",
    icon: "lens",
    baseCost: 12,
    growth: 1.72,
    max: 10,
    blurb: "Işık gücü ve genişliği kalıcı olarak artar.",
    effect: (lv) => `Işık +%${lv * 8} · genişlik +%${lv * 5}`,
  },
  vane: {
    name: "Ada Rüzgarlığı",
    icon: "vane",
    baseCost: 10,
    growth: 1.68,
    max: 10,
    blurb: "Rüzgar Gülü'nün pasif gelirini büyütür.",
    effect: (lv) => `Pasif gelir +%${lv * 20}`,
  },
  starPull: {
    name: "Yıldız Çekimi",
    icon: "magnet",
    baseCost: 16,
    growth: 1.78,
    max: 10,
    blurb: "Her teslimatta daha fazla yıldız taşı düşer.",
    effect: (lv) => `Teslimat başına +${Math.ceil(lv / 2)} yıldız`,
  },
};

export const META_KEYS = ["lens", "vane", "starPull"];

export function metaCost(key, level) {
  const m = META[key];
  return Math.ceil(m.baseCost * Math.pow(m.growth, level));
}

export const LEVEL_NAMES = [
  "Bulut Geçidi",
  "Sıcak Rüzgârlar",
  "Bakır Ufuk",
  "Yıldız Kervanı",
  "Sisli Boğaz",
  "Altın Alacakaranlık",
  "Kuzey Feneri",
  "Sessiz Yükseklik",
  "Yıldız Tozu",
  "Kara Fırtına",
];

const ROMAN = ["", " II", " III", " IV", " V", " VI", " VII", " VIII", " IX", " X"];

export function levelInfo(level) {
  const n = Math.max(1, Math.floor(level));
  const chapter = (n - 1) % 10;
  const cycle = Math.floor((n - 1) / 10);
  const weather = chapter < 3 ? "sunset" : chapter < 6 ? "twilight" : chapter < 9 ? "aurora" : "storm";
  const isStorm = n % 10 === 0;
  const required = isStorm ? 0 : Math.min(3 + Math.floor((n - 1) / 2), 8);
  // her bölümde bir tür daha açılır; 10. bölümden sonra tüm filo
  const pool = SHIP_ORDER.slice(0, Math.min(n, SHIP_ORDER.length));
  const featured = isStorm ? "galleon" : SHIP_ORDER[(n - 1) % SHIP_ORDER.length];
  const name = LEVEL_NAMES[chapter] + (cycle > 0 ? ROMAN[Math.min(cycle, ROMAN.length - 1)] || ` ${cycle + 1}` : "");
  return {
    level: n,
    chapter,
    cycle,
    name,
    weather,
    isStorm,
    required,
    pool,
    featured,
    stormDuration: 25,
    title: `BÖLÜM ${n} · ${name.toLocaleUpperCase("tr-TR")}`,
  };
}

/* ---------------- bölüm hedefleri ---------------- */
export function levelGoals(level) {
  const info = levelInfo(level);
  if (info.isStorm) {
    return [
      { id: "clear", label: "Fırtınayı atlat" },
      { id: "continuity", label: "Işık sürekliliği ≥ %65", value: 65 },
      { id: "hull", label: "Fener canı ≥ %40", value: 40 },
    ];
  }
  const combo = Math.min(7, 3 + Math.floor((info.level - 1) / 4));
  const seconds = Math.round(14 + info.required * 5);
  return [
    { id: "clear", label: `${info.required} teslimatı tamamla` },
    { id: "combo", label: `Seri ×${combo}`, value: combo },
    info.level >= 4
      ? { id: "hull", label: "Fener canı ≥ %80", value: 80 }
      : { id: "time", label: `Süre ≤ ${seconds} sn`, value: seconds },
  ];
}

export function evaluateLevelGoals(level, metrics = {}) {
  const info = levelInfo(level);
  const combo = Number(metrics.bestCombo) || 0;
  const elapsed = Number(metrics.elapsed) || 0;
  const hpRatio = Number.isFinite(metrics.hpRatio) ? metrics.hpRatio : 1;
  const continuity = Number(metrics.continuity) || 0;
  return levelGoals(level).map((goal) => {
    let met = false;
    if (goal.id === "clear") met = Boolean(metrics.clear);
    else if (goal.id === "combo") met = combo >= (goal.value || 0);
    else if (goal.id === "time") met = elapsed > 0 && elapsed <= (goal.value || 0);
    else if (goal.id === "hull") met = hpRatio >= (goal.value || 0) / 100;
    else if (goal.id === "continuity") met = continuity >= (goal.value || 0) / 100;
    return { ...goal, met };
  });
}

/* ---------------- güçlendirme kartları ---------------- */
export const POWERS = {
  warm: {
    name: "Sıcak Akım",
    icon: "bolt",
    desc: "Şarj hızı %25 artar.",
  },
  wide: {
    name: "Geniş Huzme",
    icon: "lens",
    desc: "Işık hüzmesi %22 genişler, nişan almak kolaylaşır.",
  },
  parcel: {
    name: "Ağır Kargo",
    icon: "coin",
    desc: "Her teslimat %30 daha fazla altın getirir.",
  },
  wind: {
    name: "Bereketli Rüzgar",
    icon: "vane",
    desc: "Rüzgar Gülü'nün pasif geliri %60 artar.",
  },
  echo: {
    name: "Kristal Yankı",
    icon: "crystal",
    desc: "Kristal Ayna'nın yan ışını %35 güçlenir.",
  },
  storm: {
    name: "Fırtına Kalkanı",
    icon: "storm",
    desc: "Fırtınada ışık süresi %30 daha hızlı dolar.",
  },
  star: {
    name: "Yıldız Tozu",
    icon: "star",
    desc: "Her teslimatta +1 yıldız taşı kazanırsın.",
  },
  reach: {
    name: "Uzak Işık",
    icon: "ship",
    desc: "Işın menzili ve isabet alanı %18 artar.",
  },
  fuel: {
    name: "Bekçi Ateşi",
    icon: "fuel",
    desc: "Fener ışığı %20 daha güçlü yanar.",
  },
};

export const POWER_IDS = Object.keys(POWERS);

export function rollPowers(count = 3) {
  return shuffle(POWER_IDS).slice(0, count);
}

export function countPowers(powers) {
  const counts = {};
  for (const id of powers) counts[id] = (counts[id] || 0) + 1;
  return counts;
}

/* ---------------- oyuncul istatistikleri ---------------- */
export function computeMods(state) {
  const p = countPowers(state.powers || []);
  const st = state.stations;
  const meta = state.meta;
  const lm = LIGHT_MODES[state.lightMode] || LIGHT_MODES.wide;
  const lantern = equippedStats(state);
  const lanternCfg = LANTERN_BY_ID[lantern.id];
  const collection = collectionBonus(state);
  const fuel = st.fuel || 0;
  const tower = st.tower || 0;
  return {
    lightMode: state.lightMode === "focus" ? "focus" : "wide",
    charge: (1 + 0.25 * (p.warm || 0) + meta.lens * 0.04) * lm.charge * lantern.charge * (1 + collection.charge),
    width: (1 + 0.22 * (p.wide || 0) + meta.lens * 0.05 + fuel * 0.02) * lm.width * lantern.width,
    reach: 1 + 0.18 * (p.reach || 0) + meta.lens * 0.03,
    beamPower: (1 + 0.2 * (p.fuel || 0) + fuel * 0.1 + meta.lens * 0.08) * lm.power,
    gold: (1 + 0.3 * (p.parcel || 0)) * lm.gold * (state.codexComplete ? 1.12 : 1) * (1 + collection.gold),
    passive: (0.12 + 0.18 * st.wind) * (1 + 0.5 * (p.wind || 0) + meta.vane * 0.15),
    // fener savunması: Yakıt Deposu can ve onarım verir (eski Kule Zırhı bonusu korunur)
    maxHp: 100 + fuel * 16 + tower * 8,
    repairMul: Math.max(0.55, 1 - tower * 0.03 - fuel * 0.01),
    hullRegen: fuel * 0.02 + tower * 0.03,
    starBonus: (p.star || 0) + Math.ceil(meta.starPull / 2),
    mirrorRate: st.mirror > 0 || p.echo ? Math.min(1.1, 0.32 + st.mirror * 0.055 + 0.35 * (p.echo || 0)) : 0,
    stormFill: 1 + 0.3 * (p.storm || 0),
    beamBoost: 0.06 * fuel + 0.03 * meta.lens,
    // RPG feneri: hüzme rengi, hasar, kritik ve özel vuruş türü
    lantern: { ...lantern, cfg: lanternCfg, equipped: equippedLantern(state) },
    damage: lantern.damage * (1 + collection.damage),
    crit: lantern.crit + collection.crit,
    collection,
  };
}

export function shipGold(shipType, level, reward, mods) {
  const base = reward;
  const levelMul = 1 + (level - 1) * 0.06;
  return Math.round(base * levelMul * mods.gold);
}

export function shipStars(level, mods, isGhost) {
  const base = 1 + Math.floor(level / 3) + mods.starBonus + (isGhost ? 1 : 0);
  return base;
}

export function stormRewards({ continuity, delivered, level }) {
  const stars = 2 + Math.round(continuity * 8) + Math.floor(delivered * 1.5) + Math.floor(level / 10);
  const gold = Math.round((220 + delivered * 70 + continuity * 480) * (1 + level * 0.02));
  return { stars, gold, continuity };
}

export function randomShipType(pool) {
  return pick(pool);
}
