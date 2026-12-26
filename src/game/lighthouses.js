/* ============================================================
   Gökyüzü Feneri — on RPG feneri.

   Her fenerin kendi rengi, hüzme karakteri, kritik şansı ve
   yıldız taşı açılış bedeli var. Seviyeler 1–20 arasıdır:
   her seviye +%14 hasar ve +%4 şarj hızı verir. Normal
   seviyeler altınla, 5'in katları ayrıca bir yıldız taşıyla
   yükseltilir.
   ============================================================ */

export const LANTERN_MAX_LEVEL = 20;

export const LIGHTHOUSES = [
  {
    id: "sun",
    name: "Güneş Feneri",
    short: "Güneş",
    starCost: 0,
    crit: 0.10,
    width: 1.18,
    height: 5.4,
    style: "sun",
    tower: 0x9b7a52,
    stone: 0x6f5a45,
    brass: 0xc79a54,
    glass: 0xffd77a,
    beam: 0xffc266,
    core: 0xfff2c4,
    glow: 0xffd27a,
    element: "solar",
    sfx: "crystal",
    desc: "Dengeli hasar, geniş altın hüzme.",
  },
  {
    id: "copper",
    name: "Bakır Kıvılcım",
    short: "Bakır",
    starCost: 60,
    crit: 0.12,
    width: 0.92,
    height: 4.7,
    style: "copper",
    tower: 0x9d5b38,
    stone: 0x6e4732,
    brass: 0xdd9350,
    glass: 0xffb066,
    beam: 0xff9b4a,
    core: 0xffe0a6,
    glow: 0xffa95c,
    element: "electric",
    sfx: "electric",
    desc: "Hızlı şarj eden sıcak amber hüzme; küçük ama sık vuruşlar.",
  },
  {
    id: "ice",
    name: "Buz Kristali",
    short: "Buz",
    starCost: 150,
    crit: 0.12,
    width: 1.02,
    height: 6.1,
    style: "ice",
    tower: 0x7b9db1,
    stone: 0x506a7b,
    brass: 0xa9d8e8,
    glass: 0xbff3ff,
    beam: 0x8fdcff,
    core: 0xf2ffff,
    glow: 0xa9ecff,
    element: "ice",
    sfx: "ice",
    desc: "Buz mavisi hüzme vurduğu gemileri %25 yavaşlatır.",
  },
  {
    id: "prism",
    name: "Rüzgar Prizması",
    short: "Prizma",
    starCost: 260,
    crit: 0.14,
    width: 1.08,
    height: 5.9,
    style: "prism",
    tower: 0x5d8d80,
    stone: 0x43665e,
    brass: 0xb9d8b2,
    glass: 0x9bf2d8,
    beam: 0x63e6c2,
    core: 0xe6fff7,
    glow: 0x7ff0d2,
    element: "wind",
    sfx: "crystal",
    desc: "Turkuaz hüzme yaklaşan gemileri hafifçe geri iter.",
  },
  {
    id: "storm",
    name: "Fırtına Bobini",
    short: "Bobin",
    starCost: 400,
    crit: 0.18,
    width: 1.0,
    height: 6.5,
    style: "storm",
    tower: 0x655786,
    stone: 0x443a63,
    brass: 0xb2a2e8,
    glass: 0xc6a6ff,
    beam: 0x9d7bff,
    core: 0xf0e6ff,
    glow: 0xb28dff,
    element: "storm",
    sfx: "electric",
    desc: "Mor hüzme yakındaki ikinci gemiye %50 hasar yayar.",
  },
  {
    id: "amber",
    name: "Kehribar Yakıcı",
    short: "Kehribar",
    starCost: 550,
    crit: 0.16,
    width: 0.86,
    height: 6.2,
    style: "amber",
    tower: 0x9a6b32,
    stone: 0x6e4c24,
    brass: 0xe0a954,
    glass: 0xffb54d,
    beam: 0xffa233,
    core: 0xfff0c0,
    glow: 0xffb24c,
    element: "amber",
    sfx: "crystal",
    desc: "Odaklı turuncu hüzme; aynı hedefte kaldıkça hasarı birikir.",
  },
  {
    id: "moon",
    name: "Ay Gölgesi",
    short: "Ay",
    starCost: 720,
    crit: 0.22,
    width: 1.12,
    height: 6.7,
    style: "moon",
    tower: 0x8890a8,
    stone: 0x5a6175,
    brass: 0xd6dcf0,
    glass: 0xdce8ff,
    beam: 0xbfd2ff,
    core: 0xffffff,
    glow: 0xcbd8ff,
    element: "moon",
    sfx: "crystal",
    desc: "Gümüş hüzme sisdeki Hayalet Kalyonları aydınlatır; onlara ekstra hasar.",
  },
  {
    id: "star",
    name: "Yıldız Çekirdeği",
    short: "Yıldız",
    starCost: 900,
    crit: 0.25,
    width: 0.8,
    height: 7.1,
    style: "star",
    tower: 0x7f88b6,
    stone: 0x555f88,
    brass: 0xe5d38f,
    glass: 0xfff3b0,
    beam: 0xffe27a,
    core: 0xffffff,
    glow: 0xffe89a,
    element: "star",
    sfx: "electric",
    desc: "Yıldız hüzmesi gemileri deler; tek hedefte çok yüksek hasar.",
  },
  {
    id: "aurora",
    name: "Kuzey Işığı",
    short: "Kuzey",
    starCost: 1200,
    crit: 0.24,
    width: 1.24,
    height: 7.3,
    style: "aurora",
    tower: 0x5f7f78,
    stone: 0x415c58,
    brass: 0xaed8c4,
    glass: 0x9dffc8,
    beam: 0x72ff9f,
    core: 0xd8fff0,
    glow: 0x86ffb1,
    element: "aurora",
    sfx: "electric",
    desc: "Yeşil-mor kurdele hüzme üç gemiye aynı anda bölünür.",
  },
  {
    id: "dawn",
    name: "Şafak Hükümdarı",
    short: "Şafak",
    starCost: 1600,
    crit: 0.30,
    width: 1.34,
    height: 7.8,
    style: "dawn",
    tower: 0xb99658,
    stone: 0x806b46,
    brass: 0xf0d088,
    glass: 0xfff3bf,
    beam: 0xffe09a,
    core: 0xffffff,
    glow: 0xffe6a6,
    element: "dawn",
    sfx: "crystal",
    desc: "Geniş altın-beyaz hüzme; kritikler yakındaki gemilere ışık patlaması yayar.",
  },
];

/* ============================================================
   Fener ultileri: her elementin ayrı aktif yeteneği var.
   Şarj, teslimat, kritik ve akıncı indirmeyle dolar.
   ============================================================ */

export const ULTIMATES = {
  solar: {
    name: "Gün Patlaması",
    icon: "star",
    color: 0xffc266,
    desc: "Tüm gemilere +%45 şarj; akıncılara 30 hasar.",
  },
  electric: {
    name: "Zincir Şimşeği",
    icon: "bolt",
    color: 0xffa95c,
    desc: "Tüm akıncılara 48 hasar; gemilere +%30 şarj.",
  },
  ice: {
    name: "Buz Halkası",
    icon: "crystal",
    color: 0x8fdcff,
    desc: "Gemileri 5 sn yavaşlatır; +%35 şarj ve 22 hasar.",
  },
  wind: {
    name: "Rüzgar Dalgası",
    icon: "wind",
    color: 0xa8e8d8,
    desc: "Gemilere +%40 şarj; akıncıları geri savurur.",
  },
  storm: {
    name: "Fırtına Patlaması",
    icon: "storm",
    color: 0xc7b4ff,
    desc: "Tüm akıncılara 70 hasar; gemilere +%35 şarj.",
  },
  amber: {
    name: "Kehribar Ateşi",
    icon: "sunset",
    color: 0xffb066,
    desc: "Akıncılara 44 hasar; gemilere +%28 şarj.",
  },
  moon: {
    name: "Ay Çekimi",
    icon: "moon",
    color: 0xcfe0ff,
    desc: "Tüm gemilere +%50 şarj ve 3 sn yavaşlatma.",
  },
  star: {
    name: "Yıldız Yağmuru",
    icon: "star",
    color: 0xffe08a,
    desc: "Akıncılara 55 hasar; gemilere +%32 şarj.",
  },
  aurora: {
    name: "Kutup Fırtınası",
    icon: "lighthouse",
    color: 0x9fffd8,
    desc: "Gemilere +%42 şarj, 4 sn yavaşlatma ve 16 hasar.",
  },
  dawn: {
    name: "Şafak Doğuşu",
    icon: "lighthouse",
    color: 0xffe6a6,
    desc: "Gemilere +%55 şarj; feneri 8 can onarır.",
  },
};

export const ULTIMATE_BY_ELEMENT = ULTIMATES;

export function ultimateForElement(element) {
  return ULTIMATES[element] || ULTIMATES.solar;
}

/* Koleksiyon kilometre taşları: 3 / 6 / 10 açılan fener. */
export const COLLECTION_TIERS = [
  { need: 3, charge: 0.05, label: "+%5 şarj hızı" },
  { need: 6, damage: 0.08, label: "+%8 hüzme hasarı" },
  { need: 10, gold: 0.10, crit: 0.01, label: "+%10 altın · +%1 kritik" },
];

export function collectionBonus(state) {
  const count = Array.isArray(state?.lanterns?.unlocked) ? state.lanterns.unlocked.length : 1;
  const out = { count, charge: 0, damage: 0, gold: 0, crit: 0, active: [], next: null };
  for (const tier of COLLECTION_TIERS) {
    if (count >= tier.need) {
      out.charge += tier.charge || 0;
      out.damage += tier.damage || 0;
      out.gold += tier.gold || 0;
      out.crit += tier.crit || 0;
      out.active.push(tier);
    } else if (!out.next) {
      out.next = tier;
    }
  }
  return out;
}

export const LANTERN_IDS = LIGHTHOUSES.map((l) => l.id);
export const LANTERN_BY_ID = Object.fromEntries(LIGHTHOUSES.map((l) => [l.id, l]));
export const DEFAULT_LANTERN = "sun";

export function isLanternId(id) {
  return Object.prototype.hasOwnProperty.call(LANTERN_BY_ID, id);
}

export function lanternLevel(state, id) {
  return Math.max(1, Math.min(LANTERN_MAX_LEVEL, Math.floor(state?.lanterns?.levels?.[id] || 1)));
}

export function lanternUnlocked(state, id) {
  if (id === DEFAULT_LANTERN) return true;
  return Array.isArray(state?.lanterns?.unlocked) && state.lanterns.unlocked.includes(id);
}

export function equippedLantern(state) {
  const id = state?.lanterns?.equipped;
  return isLanternId(id) && lanternUnlocked(state, id) ? id : DEFAULT_LANTERN;
}

export function lanternStats(state, id) {
  const cfg = LANTERN_BY_ID[id] || LANTERN_BY_ID[DEFAULT_LANTERN];
  const level = lanternLevel(state, cfg.id);
  return {
    id: cfg.id,
    level,
    damage: 1 + 0.14 * (level - 1),
    charge: 1 + 0.04 * (level - 1),
    width: cfg.width,
    crit: cfg.crit,
  };
}

export function equippedStats(state) {
  return lanternStats(state, equippedLantern(state));
}

export function lanternUpgradeCost(id, level) {
  const next = Math.min(LANTERN_MAX_LEVEL, level + 1);
  const coins = Math.round((95 * Math.pow(1.33, level - 1)) / 5) * 5;
  const stars = next % 5 === 0 ? 1 : 0;
  return { coins, stars, next };
}

export function ensureLanternState(state) {
  if (!state || typeof state !== "object") return;
  if (!state.lanterns || typeof state.lanterns !== "object") state.lanterns = {};
  const l = state.lanterns;
  const unlocked = Array.isArray(l.unlocked)
    ? l.unlocked.filter((id) => typeof id === "string" && isLanternId(id))
    : [];
  if (!unlocked.includes(DEFAULT_LANTERN)) unlocked.unshift(DEFAULT_LANTERN);
  l.unlocked = Array.from(new Set(unlocked));
  if (!l.levels || typeof l.levels !== "object") l.levels = {};
  l.levels[DEFAULT_LANTERN] = Math.max(1, Math.min(LANTERN_MAX_LEVEL, Math.floor(l.levels[DEFAULT_LANTERN] || 1)));
  for (const id of l.unlocked) {
    l.levels[id] = Math.max(1, Math.min(LANTERN_MAX_LEVEL, Math.floor(l.levels[id] || 1)));
  }
  if (!isLanternId(l.equipped) || !l.unlocked.includes(l.equipped)) l.equipped = DEFAULT_LANTERN;
}
