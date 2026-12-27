import * as THREE from "three";
import { TextureBank } from "./core/textures.js";
import { World } from "./world/scene.js";
import { UI } from "./ui.js";
import { AudioEngine } from "./core/audio.js";
import { PlaySession, COMBO_TIME } from "./game/play.js";
import { loadState, saveState, resetState, dayKey, previousDayKey } from "./core/save.js";
import {
  levelInfo, STATIONS, STATION_KEYS, META, META_KEYS, POWERS, LIGHT_MODES,
  stationCost, metaCost, rollPowers, computeMods, evaluateLevelGoals,
} from "./game/content.js";
import { SHIP_INFO, SHIP_ORDER } from "./world/ships.js";
import {
  LANTERN_BY_ID, DEFAULT_LANTERN, LANTERN_MAX_LEVEL,
  equippedLantern, isLanternId, lanternLevel,
  lanternUpgradeCost, ensureLanternState,
} from "./game/lighthouses.js";
import { clamp, formatNumber, rand } from "./core/utils.js";
import { pulse } from "./core/haptics.js";

const THEME_META = {
  sunset: { id: "sunset", name: "Sıcak Gün Batımı", icon: "sunset" },
  twilight: { id: "twilight", name: "Bakır Alacakaranlık", icon: "cloud" },
  aurora: { id: "aurora", name: "Kuzey Işıkları", icon: "moon" },
  storm: { id: "storm", name: "Kara Fırtına", icon: "storm" },
};

const LOADING_LINES = [
  "Taşlar yontuluyor…",
  "Eskitilmiş ahşap cilalanıyor…",
  "Pirinç parlatılıyor…",
  "Bulutlar toplanıyor…",
  "Kristal mercek yerleştiriliyor…",
  "Fener yakılıyor…",
];

// Doku ilerlemesi ile aşama etiketlerini aynı kaynaktan sür: metin ve
// "03 / 07" göstergesi birbirinden kaymasın.
const LOADING_STEPS = [
  "01 / 07 · TAŞLAR",
  "02 / 07 · AHŞAP",
  "03 / 07 · PİRİNÇ",
  "04 / 07 · BULUTLAR",
  "05 / 07 · MERCEK",
  "06 / 07 · FENER",
];

export class Game {
  constructor(stage) {
    this.stage = stage;
    this.canvas = document.getElementById("scene-canvas");
    this.state = loadState();
    this.ui = new UI(this);
    this.audio = new AudioEngine(this.state.muted);
    this.mode = "boot";
    this.time = 0;
    this.lastFrame = 0;
    this.hudAcc = 0;
    this.sheetAcc = 0;
    this.saveAcc = 0;
    this.fpsAcc = 0;
    this.fpsFrames = 0;
    this.adapted = false;
    this.startedAt = 0;
    this.dragging = false;
    this.pointerId = null;
    this.lastPointer = { x: 0, y: 0 };
    this.introPending = false;
    this.pendingNextAt = 0;
    this.pendingCardsAt = 0;
    this.workshopReturn = "title";
    this.pendingStart = false;
    this.introStartedAt = 0;
    this.demoTimer = 0;
    this.missedShips = 0;
    this.lastBeamAudio = -1;
    this.appScreen = "menu";
    this.selectedLantern = DEFAULT_LANTERN;
    this.howtoReturn = "menu";
    this.settingsReturn = "menu";
    this.hitSfxAcc = 0;
    this.menuAcc = 0;
    this.pendingLevelResult = null;
    this.currentResult = null;
    this.ultWasReady = false;
    this.stormWarned = false;
    this.idleAcc = 0;
    ensureLanternState(this.state);
    this.selectedLantern = equippedLantern(this.state);
    this._applyOfflineIdle();
    this.mods = computeMods(this.state);
    this.info = levelInfo(this.state.level);
    this.ensureDaily();
    this._bindEvents();
  }

  /* ============================================================
     Çevrimdışı / boşta altın
     ============================================================ */
  _applyOfflineIdle() {
    ensureLanternState(this.state);
    if (!this.state.idle) this.state.idle = { pending: 0, at: Date.now() };
    const idle = this.state.idle;
    const now = Date.now();
    const at = Number(idle.at) || now;
    const seconds = Math.max(0, Math.min(4 * 3600, (now - at) / 1000));
    const rate = computeMods(this.state).passive * 0.5;
    if (seconds > 15 && rate > 0) {
      idle.pending = Math.min(2000000, (idle.pending || 0) + rate * seconds);
    }
    idle.at = now;
    // Çevrimdışı ödülün iki kez verilmemesi için zaman damgasını hemen diske yaz.
    saveState(this.state, true);
    this.idleAcc = 0;
  }

  _accrueIdle(dt) {
    if (!this.state.idle) this.state.idle = { pending: 0, at: Date.now() };
    const idle = this.state.idle;
    this.idleAcc += dt;
    if (this.idleAcc < 0.5) return;
    const step = this.idleAcc;
    this.idleAcc = 0;
    const rate = computeMods(this.state).passive * 0.5;
    idle.pending = Math.min(2000000, (idle.pending || 0) + rate * step);
    idle.at = Date.now();
    if (this.appScreen === "tycoon") this.ui.setIdleGold(idle.pending);
  }

  /** Android yaşam döngüsü köprüsü: beklemeden diske yaz. */
  saveNow() {
    saveState(this.state, true);
  }

  collectIdle() {
    const idle = this.state.idle;
    const amount = Math.floor(idle?.pending || 0);
    if (amount < 1) {
      this.ui.toast("Rüzgâr Gülü henüz altın biriktirmedi", "warn");
      this.audio.miss();
      return;
    }
    idle.pending = 0;
    idle.at = Date.now();
    this.state.coins += amount;
    this.state.totalGold += amount;
    this.ui.setCoins(this.state.coins);
    this.ui.setIdleGold(0);
    this.ui.toast(`Rüzgâr Gülü · +${formatNumber(amount)} altın`, "good");
    this.audio.bell();
    saveState(this.state, true);
  }

  /* ============================================================
     Açılış
     ============================================================ */
  async boot() {
    this.ui.loadingProgress(0.02, LOADING_LINES[0], LOADING_STEPS[0]);
    this.ui.setMuted(this.state.muted);
    this.ui.setQualityLabel(this.state.quality);
    this.ui.updateUpgrades(this.state);
    this.ui.setLevel(this.info);
    this.ui.setWeather(THEME_META[this.info.weather]);
    this.ui.setStars(this.state.stars);
    this.ui.setCoins(this.state.coins);
    this.ui.setLightMode(this.state.lightMode);

    try {
      const bank = new TextureBank({ capabilities: { getMaxAnisotropy: () => 8 } });
      await bank.preload((p) => {
        const idx = Math.min(LOADING_LINES.length - 1, Math.floor(p * LOADING_LINES.length));
        this.ui.loadingProgress(0.05 + p * 0.62, LOADING_LINES[idx], LOADING_STEPS[idx]);
      });
      this.ui.loadingProgress(0.72, "Bulut adası kuruluyor…", "05 / 07 · ADA");
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 60)));

      const quality = this.state.quality === "balanced" ? "balanced" : "high";
      this.world = new World(this.canvas, bank, { quality });
      this.world.setReducedMotion(this.state.reduceMotion);
      this.ui.setReducedMotion(this.state.reduceMotion);
      this.world.onFlash = (v) => this.ui.setFlash(v);
      this.world.onThunder = () => {
        this.audio.thunder(rand(0.25, 0.85));
      };
      this.world.onStrike = () => {
        this.audio.lightning();
        this.play?.onLightningStrike?.();
      };
      this.world.fleet.onExit = (ship) => {
        if (!ship.delivered && this.mode === "playing") {
          this.missedShips++;
          const broken = this.play?.breakCombo?.() || 0;
          if (ship.courier) {
            this.ui.toast("Kaçak kurye kaçtı · seri bozuldu", "bad");
            this.audio.miss();
          } else if (broken >= 3) {
            this.ui.toast("Seri bozuldu", "bad");
          }
        }
      };

      this.play = new PlaySession({
        world: this.world,
        state: this.state,
        audio: this.audio,
        callbacks: {
          onDeliver: (ship, gold, stars, info) => this.onDeliver(ship, gold, stars, info),
          onProgress: (delivered, required) => this.ui.setProgress(delivered, required),
          onLevelCompleteSoon: (info) => this.onLevelCompleteSoon(info),
          onLevelClear: (info, stats) => this.onLevelClear(info, stats),
          onCoinsDirty: () => {
            this.ui.setCoins(this.state.coins);
            this.ui.setStars(this.state.stars);
          },
          onStormTick: (remaining, elapsed, continuity, delivered) => {
            this.ui.setStormProgress(elapsed, remaining, continuity);
            if (!this.stormWarned && remaining > 0 && remaining <= 5) {
              this.stormWarned = true;
              this.ui.toast("Fırtına · son 5 sn", "warn");
              this.audio.stormWarn?.();
            }
          },
          onStormStart: () => this.onStormStart(),
          onStormEnd: (rewards, stats) => this.onStormEnd(rewards, stats),
          onStormDelivery: () => {},
          onUrgent: () => {
            this.ui.toast("Acil kargo · 9 saniye", "warn");
            this.audio.chime(6);
          },
          onUrgentLost: (ship, broken) => {
            this.ui.toast(broken >= 2 ? "Acil kargo kaçtı · seri bozuldu" : "Acil kargo kaçtı", "bad");
            this.audio.miss();
          },
          onSignal: () => this.onSignal(),
          onSignalEnd: () => this.ui.setSignal(this.play?.signalCooldown || 0, false),
          onShield: () => this.onShield(),
          onShieldBlock: (dmg) => this.onShieldBlock(dmg),
          onShieldEnd: () => this.ui.setShield(this.play?.shieldCooldown || 0, false),
          onCourier: (ship) => this.onCourier(ship),
          onBossSpawn: (raider) => this.onBossSpawn(raider),
          onBossShieldBreak: (raider) => this.onBossShieldBreak(raider),
          onLensStun: (on) => this.ui.setLensStun(on),
          onRequest: (request) => this.ui.setRequest(request),
          onRequestProgress: (request) => this.ui.setRequest(request),
          onRequestComplete: (request) => this.onRequestComplete(request),
          onHullChange: (hp, maxHp, quote) => this.onHullChange(hp, maxHp, quote),
          onLighthouseHit: (dmg, hp, maxHp, source) => this.onLighthouseHit(dmg, hp, maxHp, source),
          onLighthouseDown: (payload) => this.onLighthouseDown(payload),
          onRaidAlert: () => this.onRaidAlert(),
          onRaiderHit: () => {},
          onShipHit: (ship, damage, crit, element) => this.onShipHit(ship, damage, crit, element),
          onRaiderDown: (raider, reward) => this.onRaiderDown(raider, reward),
          onRepair: (info) => this.onRepair(info),
          onUltReady: (cfg) => {
            this.ui.toast(`${cfg?.name || "Ulti"} hazır · dokun ve kullan`, "good");
            this.audio.chime(3);
          },
        },
      });

      this.play.refreshMods();
      this.ui.loadingProgress(0.94, "Fener yakılıyor…", "06 / 07 · FENER");
      await new Promise((resolve) => setTimeout(resolve, 120));
      this.ui.loadingProgress(1, "Gökyüzü hazır", "07 / 07 · HAZIR");

      this.ui.setCameraMode(this.state.camera);
      this.ui.setQualityLabel(this.state.quality);
      this.mods = computeMods(this.state);
      this.showTitle();

      this.lastFrame = performance.now();
      this.startedAt = this.lastFrame / 1000;
      requestAnimationFrame((now) => this.loop(now));
      setTimeout(() => this.ui.hideLoading(), 320);

      window.addEventListener("resize", () => this.world.resize());
      if (window.ResizeObserver) {
        this.resizeObserver = new ResizeObserver(() => this.world.resize());
        this.resizeObserver.observe(this.stage);
      }
      document.addEventListener("visibilitychange", () => {
        // Arka plana geçerken hemen kaydet: Android süreci öldürülürse
        // pagehide/beforeunload her zaman çalışmayabilir.
        if (document.hidden) {
          saveState(this.state, true);
          if (this.mode === "playing") this.openPause();
        }
      });
      window.addEventListener("beforeunload", () => saveState(this.state, true));
      window.addEventListener("pagehide", () => saveState(this.state, true));

      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
    } catch (err) {
      console.error(err);
      this.ui.loadingError("3B sahne başlatılamadı. Tarayıcını güncellemeyi dene.");
    }
  }

  /* ============================================================
     Ana ekran
     ============================================================ */
  showTitle() {
    this.mode = "title";
    this.appScreen = "menu";
    this.pointerId = null;
    this.dragging = false;
    this.world?.setDragging(false);
    this.pendingLevelResult = null;
    this.currentResult = null;
    this.ui.hideHUD();
    this.ui.hideSettings();
    this.ui.hideLevelResult();
    this.ui.showScreen("menu");
    this.ui.showTitle();
    this.ui.setActiveTab("menu");
    this.ui.updateUpgrades(this.state);
    this.ui.setCameraMode(this.state.camera);
    this.ui.setLightMode(this.state.lightMode);
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setUltimateVisible(false);
    this.ui.setRequest(null);
    this.ui.hideDaily();
    this.ui.setLensStun(false);
    this.ui.hideHull();
    this.audio.setMusicMode("title");
    this.audio.setMuted(this.state.muted);

    this.world.setShowcaseMode(false);
    this.world.setCameraMode(this.state.camera);
    this.world.setIdle(true);
    this.world.setStorm(false);
    this.world.applyTheme(this.info.weather, true);
    this.world.setStorm(false);
    this.world.fleet.clear();
    this.world.raiders.clear();
    this.world.sparks.clear();
    this.world.steam.clear();
    this.world.beam.resetAim(true);
    this.world.beam.setWarmth?.(0);
    this.world.cam.intro.active = false;
    this.world.mirrorBeam.active = false;
    this.ui.setWeather(THEME_META[this.info.weather]);
    this.ui.setStormMode(false);
    this.ui.setFlash(0);
    this.play.reset();
    this.play.deactivate();
    this.mods = computeMods(this.state);
    this.play.refreshMods();
    this.refreshLanternLook();
    this.selectedLantern = equippedLantern(this.state);
    this.ui.renderLighthouses(this.state, this.selectedLantern);
    this.ui.renderLevels(this.state);
    this.ui.setIdleGold(this.state.idle?.pending || 0);
    this.demoTimer = 0;
  }

  openScreen(name) {
    if (!["menu", "tycoon", "lighthouses", "levels"].includes(name)) return;
    if (name === "menu") {
      this.showTitle();
      this.audio.click();
      return;
    }
    if (this.mode !== "title") return;
    this.appScreen = name;
    this.mode = "title";
    this.ui.hideHUD();
    this.ui.showScreen(name);
    this.ui.setActiveTab(name);
    this.world.fleet.clear();
    this.world.raiders.clear();
    this.world.sparks.clear();
    this.world.steam.clear();
    this.world.setStorm(false);
    this.world.beam.resetAim(true);
    this.play.reset();
    this.play.deactivate();

    if (name === "lighthouses") {
      this.selectedLantern = isLanternId(this.selectedLantern) ? this.selectedLantern : equippedLantern(this.state);
      this.world.setShowcaseMode(true, LANTERN_BY_ID[this.selectedLantern]);
      this.ui.setScreenHeading("FENERLER", "On efsane · seviye 1–20");
      this.ui.renderLighthouses(this.state, this.selectedLantern);
      this.audio.setMusicMode("title");
    } else if (name === "tycoon") {
      this.world.setShowcaseMode(false);
      this.world.setCameraMode("close");
      this.world.setIdle(true);
      this.ui.setScreenHeading("TYCOON", "Ada gelirleri ve binalar");
      this.ui.updateUpgrades(this.state);
      this.ui.setIdleGold(this.state.idle?.pending || 0);
      this.audio.setMusicMode("title");
    } else {
      this.world.setShowcaseMode(false);
      this.world.setCameraMode(this.state.camera);
      this.world.setIdle(true);
      this.ui.setScreenHeading("BÖLÜMLER", "Bulut rotası");
      this.ui.renderLevels(this.state);
      this.audio.setMusicMode("title");
    }
    this.ui.setCoins(this.state.coins);
    this.ui.setStars(this.state.stars);
    this.audio.click();
  }

  playFromScreen(level = this.state.level) {
    if (this.mode !== "title") return;
    this.pendingStart = false;
    this.ui.hideScreens();
    this.ui.showHUD();
    this.audio.unlock();
    this.audio.init();
    this.audio.setMuted(this.state.muted);
    this.mode = "playing";
    this.startLevel(Math.max(1, Math.floor(level || 1)));
  }

  /* ============================================================
     RPG fenerleri
     ============================================================ */
  refreshLanternLook() {
    const cfg = LANTERN_BY_ID[equippedLantern(this.state)] || LANTERN_BY_ID[DEFAULT_LANTERN];
    if (this.world) {
      this.world.setBeamTint(cfg);
      this.world.setShowcaseLantern(cfg);
    }
    return cfg;
  }

  selectLantern(id) {
    if (!isLanternId(id)) return;
    this.selectedLantern = id;
    this.ui.renderLighthouses(this.state, id);
    if (this.world) this.world.setShowcaseLantern(LANTERN_BY_ID[id]);
  }

  unlockLantern(id) {
    const cfg = LANTERN_BY_ID[id];
    ensureLanternState(this.state);
    if (!cfg || !this.state.lanterns) return;
    if (this.state.lanterns.unlocked.includes(id)) return;
    if (this.state.stars < cfg.starCost) {
      this.ui.toast(`Yıldız taşı yetersiz · ${formatNumber(cfg.starCost)} gerekiyor`, "bad");
      this.audio.miss();
      return;
    }
    this.state.stars -= cfg.starCost;
    this.state.lanterns.unlocked.push(id);
    this.state.lanterns.levels[id] = Math.max(1, this.state.lanterns.levels[id] || 1);
    this.state.lanterns.equipped = id;
    this.selectedLantern = id;
    this.refreshMods();
    this.refreshLanternLook();
    this.ui.setStars(this.state.stars);
    this.ui.renderLighthouses(this.state, id);
    this.ui.toast(`${cfg.name} açıldı ve kuşanıldı`, "good");
    this.audio.star();
    saveState(this.state, true);
  }

  equipLantern(id) {
    const cfg = LANTERN_BY_ID[id];
    if (!cfg) return;
    ensureLanternState(this.state);
    if (!this.state.lanterns.unlocked.includes(id)) {
      this.unlockLantern(id);
      return;
    }
    if (this.state.lanterns.equipped === id) return;
    this.state.lanterns.equipped = id;
    this.selectedLantern = id;
    this.refreshMods();
    this.refreshLanternLook();
    this.ui.renderLighthouses(this.state, id);
    this.ui.toast(`${cfg.name} kuşanıldı`, "good");
    this.audio.upgrade();
    saveState(this.state, true);
  }

  upgradeLantern(id) {
    const cfg = LANTERN_BY_ID[id];
    if (!cfg) return;
    ensureLanternState(this.state);
    if (!this.state.lanterns.unlocked.includes(id)) return;
    const level = lanternLevel(this.state, id);
    if (level >= LANTERN_MAX_LEVEL) return;
    const cost = lanternUpgradeCost(id, level);
    if (this.state.coins < cost.coins || this.state.stars < cost.stars) {
      const need = cost.stars > 0 ? `${formatNumber(cost.coins)} altın + ${cost.stars} yıldız` : `${formatNumber(cost.coins)} altın`;
      this.ui.toast(`Yetersiz kaynak · ${need}`, "bad");
      this.audio.miss();
      return;
    }
    this.state.coins -= cost.coins;
    this.state.stars -= cost.stars;
    this.state.lanterns.levels[id] = cost.next;
    this.refreshMods();
    this.ui.setCoins(this.state.coins);
    this.ui.setStars(this.state.stars);
    this.ui.renderLighthouses(this.state, id);
    this.ui.toast(`${cfg.name} · Seviye ${cost.next}`, "good");
    this.audio.upgrade();
    saveState(this.state, true);
  }

  /* ============================================================
     Oyunu başlatma
     ============================================================ */
  requestStart() {
    this.audio.unlock();
    this.audio.init();
    this.audio.setMuted(this.state.muted);
    if (!this.state.tutorialSeen) {
      this.pendingStart = true;
      this.mode = "howto";
      this.audio.setMusicMode("title");
      this.ui.showHowto();
      return;
    }
    this.beginPlay();
  }

  beginPlay() {
    this.pendingStart = false;
    this.ui.hideTitle();
    this.ui.hideHowto();
    this.ui.showHUD();
    this.ui.setSheetCollapsed(false);
    this.audio.unlock();
    this.audio.init();
    this.audio.setMuted(this.state.muted);
    this.audio.click();
    this.mode = "playing";
    this.startLevel(this.state.level);
  }

  startLevel(level) {
    this.ensureDaily();
    this.state.level = level;
    this.state.bestLevel = Math.max(this.state.bestLevel || 1, level);
    this.info = levelInfo(level);
    saveState(this.state, true);
    this.mode = "playing";
    this.introPending = true;
    this.introStartedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    this.stormWarned = false;
    this.pendingNextAt = 0;
    this.pendingCardsAt = 0;

    this.world.fleet.clear();
    this.world.raiders.clear();
    this.world.sparks.clear();
    this.world.steam.clear();
    this.world.setShowcaseMode(false);
    this.world.setStorm(false);
    this.world.applyTheme(this.info.weather, level === 1);
    this.refreshLanternLook();
    this.world.beam.resetAim(true);
    this.world.setStorm(false);
    this.world.setCameraMode(this.state.camera);
    this.world.setIdle(false);
    this.world.startIntro();
    this.play.start(this.info);
    this.play.refreshMods();
    this.mods = computeMods(this.state);

    this.ui.showHUD();
    this.ui.setLevel(this.info);
    this.ui.setHull(this.play.hp, this.play.maxHp, 0, this.state.coins);
    this.ui.setProgress(0, this.info.required);
    this.ui.setStormMode(this.info.isStorm);
    if (this.info.isStorm) {
      this.ui.setStormProgress(0, this.info.stormDuration || 25, 0);
    }
    this.ui.setWeather(THEME_META[this.info.weather]);
    this.ui.updateUpgrades(this.state);
    this.ui.hideHint();
    this.ui.setCameraMode(this.state.camera);
    this.ui.setLightMode(this.state.lightMode);
    this.ui.setFlash(0);
    this.ui.setRequest(null);
    this.ui.setSignal(0, false);
    this.ui.setSignalVisible(true);
    this.ui.setUltimateConfig(this.play.ult);
    this.ui.setUltimate(this.play.ultCharge, this.play.ultCharge >= 1);
    this.ui.setUltimateVisible(true);
    this.ultWasReady = this.play.ultCharge >= 1;
    this.ui.setShield(0, false);
    this.ui.setShieldVisible(this.info.level >= 4);
    this.ui.setDaily(this.state.daily);
    this.ui.setLensStun(false);

    const newShip = this.info.level <= SHIP_ORDER.length ? SHIP_INFO[SHIP_ORDER[this.info.level - 1]]?.name : null;
    this.ui.banner(this.info, THEME_META[this.info.weather].name, newShip);

    this.audio.setWeather(this.info.weather);
    this.audio.setMusicMode(this.info.isStorm ? "storm" : "playing");
    this.audio.setMusicEnergy(0);
    this.dragging = false;
    this.world.setDragging(false);
    this.world.addShake(0.0);
  }

  onIntroDone() {
    this.introPending = false;
    this.play.activate();
    this.play.refreshMods();
    if (this.info.isStorm) {
      this.play.beginStorm();
    }
    if (this.info.level === 1 && this.state.delivered < 2) {
      this.ui.setHint(true);
    }
    this.audio.chime(3);
  }

  onStormStart() {
    this.stormWarned = false;
    this.ui.setStormMode(true);
    this.ui.toast("Kara Fırtına başladı · 25 saniye", "bad");
    this.audio.stormStart();
    this.audio.setMusicMode("storm");
    this.world.addShake(0.06);
    this.ui.setHint(false);
  }

  /* ============================================================
     Oynanış olayları
     ============================================================ */
  onDeliver(ship, gold, stars, info = {}) {
    const p = ship.group.position.clone();
    p.y += ship.centerY;
    const screen = this.world.projectToScreen(p);
    const combo = info.combo || 0;

    // gemi günlüğü: ilk keşifte yıldız taşı
    if (!this.state.codex) this.state.codex = {};
    const prevCount = this.state.codex[ship.type] || 0;
    this.state.codex[ship.type] = prevCount + 1;
    const discovered = prevCount === 0;
    if (discovered) this.state.stars += 2;
    const allFound = SHIP_ORDER.every((key) => (this.state.codex[key] || 0) > 0);
    const codexJustComplete = allFound && !this.state.codexComplete;
    if (codexJustComplete) {
      this.state.codexComplete = true;
      this.refreshMods();
    }
    this.addDailyDelivery();

    if (screen.visible) {
      const goldText = `+${formatNumber(gold)} Altın${combo > 1 ? ` ×${combo}` : ""}`;
      this.ui.floater(goldText, { x: clamp(screen.x, 52, this.world.viewport.width - 52), y: clamp(screen.y, 90, this.world.viewport.height - 150) }, "gold");
      if (info.courier) {
        this.ui.floater("KAÇAK KURYE · BÜYÜK ÖDÜL", {
          x: clamp(screen.x, 82, this.world.viewport.width - 82),
          y: clamp(screen.y - 34, 74, this.world.viewport.height - 160),
        }, "urgent");
      } else if (info.urgent) {
        this.ui.floater("ACİL KARGO +%50", {
          x: clamp(screen.x, 62, this.world.viewport.width - 62),
          y: clamp(screen.y - 30, 74, this.world.viewport.height - 160),
        }, "urgent");
      }
      if (stars > 0) {
        this.ui.floater(`+${formatNumber(stars)} Yıldız`, {
          x: clamp(screen.x, 52, this.world.viewport.width - 52),
          y: clamp(screen.y + 26, 90, this.world.viewport.height - 140),
        }, "star");
      }
    }
    if (discovered) {
      this.ui.toast(`Gemi Günlüğü · ${SHIP_INFO[ship.type].name} +2 yıldız`, "good");
      this.audio.chime(5);
    }
    if (codexJustComplete) {
      this.ui.toast("Gemi Günlüğü 10/10 · kalıcı +%12 altın", "good");
      this.audio.levelUp();
      this.ui.renderCodex(this.state);
    }
    if (info.courier) {
      this.ui.toast("Kaçak kurye yakalandı · büyük ödül!", "good");
    }
    this.ui.setCoins(this.state.coins);
    this.ui.setStars(this.state.stars);
    this.haptic(12);
    if (!this.info.isStorm) this.ui.setProgress(this.play.delivered, this.play.required);
    this.ui.updateUpgrades(this.state);
    saveState(this.state);
  }

  ensureDaily() {
    const today = dayKey();
    let daily = this.state.daily;
    if (!daily || typeof daily !== "object") {
      daily = { date: today, delivered: 0, claimed: false, streak: 0 };
      this.state.daily = daily;
    }
    if (daily.date !== today) {
      const continued = daily.claimed && daily.date === previousDayKey(today);
      const streak = continued ? Math.max(0, daily.streak || 0) : 0;
      this.state.daily = { date: today, delivered: 0, claimed: false, streak };
      daily = this.state.daily;
      saveState(this.state, true);
    }
    this.ui?.setDaily(daily);
    return daily;
  }

  addDailyDelivery() {
    const daily = this.ensureDaily();
    if (!daily || daily.claimed) {
      this.ui?.setDaily(daily);
      return;
    }
    daily.delivered = Math.min(3, (daily.delivered || 0) + 1);
    if (daily.delivered >= 3) {
      daily.claimed = true;
      daily.streak = (daily.streak || 0) + 1;
      this.state.stars += 3;
      this.ui.toast("Günlük liman sözleşmesi tamam · +3 yıldız", "good");
      this.ui.setStars(this.state.stars);
      this.audio.star();
    }
    this.ui.setDaily(daily);
    saveState(this.state);
  }

  onLevelCompleteSoon(info) {
    this.ui.toast("Bölüm tamamlandı!", "good");
    this.ui.setUltimateVisible(false);
    const p = new THREE.Vector3(0, 10.5, 0);
    this.world.sparks.emit(p, {
      count: 40,
      color: new THREE.Color(0xffd27a),
      speed: 3.1,
      spread: 1.4,
      size: [0.2, 0.5],
      life: [1.1, 2.2],
      gravity: -0.35,
      drag: 0.5,
      direction: new THREE.Vector3(0, 1, 0),
    });
  }

  onShield() {
    this.audio.signal();
    this.ui.toast("Acil kalkan açıldı · 6 saniye", "good");
    this.ui.setShield(this.play?.shieldCooldown || 0, true);
    this.world.addShake(0.06);
  }

  onShieldBlock(dmg) {
    this.ui.setFlash(0.08);
    this.ui.flashHull();
    this.world.addShake(0.05);
    this.world.flashShield?.();
    this.ui.flashShield?.();
    this.ui.damageFloat(this.lighthouseDamageScreen(), `-${Math.round(dmg)}`, "hurt");
    this.audio.shieldHit?.();
  }

  onCourier(ship) {
    if (this.mode !== "playing") return;
    this.ui.toast("Kaçak Altın Kurye · yakala!", "warn");
    this.audio.chime(6);
  }

  onBossSpawn() {
    if (this.mode !== "playing") return;
    this.ui.toast("AMİRAL AKINCI · önce kalkanını kır!", "bad");
    this.audio.raiderAlert?.();
    this.audio.setMusicEnergy(0.85);
    this.world.addShake(0.08);
  }

  onBossShieldBreak() {
    if (this.mode !== "playing") return;
    this.ui.toast("Amiral kalkanı kırıldı · gövdeye yüklen", "good");
    this.audio.chime(5);
  }

  onSignal() {
    this.audio.signal();
    this.ui.toast("Fener sinyali · şarj hızlandı", "good");
    this.ui.setSignal(this.play?.signalCooldown || 0, true);
    this.world.addShake(0.08);
    const p = this.world.beam.origin.clone();
    this.world.sparks.emit(p, {
      count: 42,
      color: new THREE.Color(0xffd27a),
      speed: 3.3,
      spread: 1.5,
      size: [0.12, 0.38],
      life: [0.6, 1.6],
      gravity: -0.2,
      drag: 0.7,
    });
  }

  onRequestComplete(request) {
    if (!request) return;
    this.ui.toast(
      `Liman talebi tamamlandı · +${formatNumber(request.gold)} altın +${request.stars} yıldız`,
      "good"
    );
    this.audio.chime(4);
    this.ui.setCoins(this.state.coins);
    this.ui.setStars(this.state.stars);
    saveState(this.state, true);
    setTimeout(() => this.ui.setRequest(null), 700);
  }

  activateSignal() {
    if (!this.world || !this.play || this.mode !== "playing") return;
    if (!this.play.activateSignal()) this.audio.click();
  }

  activateShield() {
    if (!this.world || !this.play || this.mode !== "playing") return;
    if (!this.play.activateShield()) this.audio.click();
  }

  activateUltimate() {
    if (!this.world || !this.play || this.mode !== "playing" || this.introPending) return;
    const charge = this.play.ultCharge || 0;
    if (charge < 1) {
      this.ui.toast(`Ulti şarjı %${Math.round(charge * 100)}`, "warn");
      this.audio.click();
      return;
    }
    const cfg = this.play.useUltimate();
    if (!cfg) return;
    if (this.mode !== "playing") return;
    this.ultWasReady = false;
    this.ui.setUltimate(0, false);
    this.ui.toast(`${cfg.name} · ${cfg.desc}`, "good");
    this.audio.ultimate?.();
    this.audio.setMusicEnergy(0.7);
  }

  /* ---------------- fener savunması ---------------- */
  onHullChange(hp, maxHp, quote) {
    if (this.mode !== "playing" || !this.info) {
      this.ui.hideHull();
      return;
    }
    this.ui.setHull(hp, maxHp, quote?.cost || 0, this.state.coins);
  }

  onShipHit(ship, damage, crit, element) {
    if (this.mode !== "playing" || !ship) return;
    const p = ship.group.position.clone();
    p.y += ship.centerY || 0.6;
    const screen = this.world.projectToScreen(p);
    if (screen.visible) {
      const kind = crit ? "crit" : element === "ice" ? "slow" : "normal";
      const label = crit ? "KRİTİK" : element === "ice" ? "YAVAŞ" : "";
      this.ui.damageFloat(screen, `${Math.round(damage)}`, kind, label);
    }
    const sfx = this.mods.lantern?.cfg?.sfx || "crystal";
    if (this.hitSfxAcc <= 0) {
      this.audio.hit?.(sfx, crit);
      this.hitSfxAcc = 0.16;
    }
    if (crit) this.world.addShake(0.025);
  }

  lighthouseDamageScreen() {
    const anchor = this.world.island.anchors.light;
    const p = anchor.clone();
    p.y += 4.6;
    const screen = this.world.projectToScreen(p);
    return {
      x: clamp(screen.x, 58, this.world.viewport.width - 58),
      y: clamp(screen.y, 96, this.world.viewport.height - 130),
    };
  }

  onLighthouseHit(dmg, hp, maxHp, source) {
    this.ui.flashHull();
    this.world.addShake(0.08);
    this.ui.setFlash(0.1);
    this.world.flashShield?.();
    this.ui.flashShield?.();
    this.ui.damageFloat(this.lighthouseDamageScreen(), `-${Math.round(dmg)}`, "hurt");
    this.audio.hullHit?.();
    this.haptic([26, 28, 46]);
  }

  onLighthouseDown() {
    if (this.mode !== "playing") return;
    this.mode = "defeat";
    this.play.deactivate();
    this.ui.setRequest(null);
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setUltimateVisible(false);
    this.ui.setLensStun(false);
    this.ui.setStormMode(false);
    this.ui.hideHull();
    this.ui.showDefeat({
      level: this.info.level,
      coins: this.state.coins,
      tower: this.state.stations.fuel,
    });
    this.audio.setMusicMode("paused");
    this.audio.hullDown?.();
    this.world.raiders.clear();
    this.world.setStorm(false);
    saveState(this.state, true);
  }

  onRaidAlert() {
    if (this.mode !== "playing") return;
    this.ui.toast("Akıncılar geliyor · feneri koru!", "bad");
    this.audio.raiderAlert?.();
    this.audio.setMusicEnergy(0.7);
  }

  onRaiderDown(raider, reward) {
    if (this.mode !== "playing") return;
    if (raider?.type === "amiral") {
      this.ui.toast(`Amiral düşürüldü · +${formatNumber(reward)} altın`, "good");
      this.audio.levelUp();
    } else {
      this.ui.toast(`Akıncı düşürüldü · +${formatNumber(reward)} altın`, "good");
      this.audio.raiderDown?.();
    }
    this.ui.setCoins(this.state.coins);
  }

  onRepair(info) {
    if (!info) return;
    this.ui.setCoins(this.state.coins);
    this.ui.toast(`Fener onarıldı · +${Math.round(info.heal)} can`, "good");
    this.audio.upgrade();
    saveState(this.state, true);
  }

  repairLighthouse() {
    if (this.mode !== "playing" || !this.play || this.introPending) return;
    const quote = this.play.repairQuote();
    if (!quote) return;
    if (this.state.coins < quote.cost) {
      this.ui.toast("Onarım için yeterli altın yok", "warn");
      this.audio.miss();
      return;
    }
    this.state.coins -= quote.cost;
    this.play.repairLighthouse(quote.heal, quote.cost);
    this.ui.updateUpgrades(this.state);
  }

  retryAfterDefeat() {
    if (this.mode !== "defeat") return;
    this.ui.hideDefeat();
    this.ui.hideHull();
    this.startLevel(this.info.level);
  }

  recordLevelResult(level, stats = {}) {
    const hp = Number(stats.hp);
    const maxHp = Number(stats.maxHp);
    const hpRatio = Number.isFinite(hp) && Number.isFinite(maxHp) && maxHp > 0 ? hp / maxHp : 1;
    const goals = evaluateLevelGoals(level, {
      clear: true,
      bestCombo: stats.bestCombo ?? this.play?.bestComboThisLevel ?? 0,
      elapsed: stats.elapsed ?? this.play?.time ?? 0,
      hpRatio,
      continuity: stats.continuity ?? 0,
    });
    const earned = goals.filter((g) => g.met).length;
    if (!this.state.levelStars || typeof this.state.levelStars !== "object") this.state.levelStars = {};
    const previous = Math.max(0, Math.min(3, Number(this.state.levelStars[level]) || 0));
    const best = Math.max(previous, earned);
    const starBonus = Math.max(0, best - previous);
    this.state.levelStars[level] = best;
    if (starBonus > 0) this.state.stars += starBonus;
    saveState(this.state, true);
    this.ui.setStars(this.state.stars);
    if (starBonus > 0) {
      this.ui.toast(`Bölüm hedefi · +${starBonus} yıldız taşı`, "good");
      this.audio.star?.();
    }
    return {
      level,
      goals,
      earned,
      best,
      previous,
      starBonus,
      isStorm: Boolean(levelInfo(level).isStorm),
    };
  }

  showLevelResultNow(result) {
    if (!result) return;
    this.pendingLevelResult = null;
    this.currentResult = result;
    this.mode = "levelResult";
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setUltimateVisible(false);
    this.ui.setLensStun(false);
    this.ui.setRequest(null);
    this.ui.hideHull();
    this.ui.showLevelResult(result);
  }

  continueLevelResult() {
    if (this.mode !== "levelResult") return;
    this.ui.hideLevelResult();
    this.mode = "transition";
    this.audio.click();
    const level = this.currentResult?.level ?? this.info.level;
    this.currentResult = null;
    if (level % 5 === 0) this.showPowerCards();
    else this.advanceLevel();
  }

  onLevelClear(info, stats) {
    if (this.mode !== "playing") return;
    const bestCombo = stats?.bestCombo || 0;
    const bonus = 25 + info.level * 8 + bestCombo * 4;
    this.state.coins += bonus;
    this.state.bestLevel = Math.max(this.state.bestLevel, info.level);
    saveState(this.state, true);
    this.ui.setCoins(this.state.coins);
    this.ui.toast(`Bölüm ödülü: +${formatNumber(bonus)} altın${bestCombo > 1 ? ` · seri ×${bestCombo}` : ""}`, "good");
    this.audio.levelUp();
    this.audio.setMusicMode("reward");
    this.play.deactivate();
    this.ui.setRequest(null);
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setLensStun(false);
    this.ui.setProgress(info.required, info.required);
    this.ui.hideHint();
    this.ui.hideHull();
    this.ui.setUltimateVisible(false);
    const result = this.recordLevelResult(info.level, stats);
    this.showLevelResultNow(result);
  }

  onStormEnd(rewards, stats) {
    this.state.coins += rewards.gold;
    this.state.stars += rewards.stars;
    this.state.stormCleared += 1;
    saveState(this.state, true);
    this.play.deactivate();
    this.ui.setCoins(this.state.coins);
    this.ui.setStars(this.state.stars);
    this.ui.setStormMode(false);
    this.ui.setProgress(this.info.required, this.info.required);
    this.ui.hideHint();
    this.audio.stormEnd();
    this.audio.setMusicMode("reward");
    this.ui.setRequest(null);
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setLensStun(false);
    this.ui.hideHull();
    this.ui.setUltimateVisible(false);
    this.pendingLevelResult = this.recordLevelResult(this.info.level, {
      ...stats,
      hp: stats.hp ?? this.play?.hp,
      maxHp: stats.maxHp ?? this.play?.maxHp,
    });
    this.ui.showReward({
      gold: rewards.gold,
      stars: rewards.stars,
      continuity: stats.continuity,
      delivered: stats.delivered,
    });
    this.mode = "stormReward";
    const p = new THREE.Vector3(0, 9, 0);
    this.world.sparks.emit(p, {
      count: 80,
      color: new THREE.Color(0xffe3a0),
      speed: 3.4,
      spread: 2.2,
      size: [0.2, 0.55],
      life: [1.2, 2.4],
      gravity: 0.2,
      drag: 0.4,
    });
  }

  /* ============================================================
     Bölüm geçişleri ve güç kartları
     ============================================================ */
  showPowerCards() {
    this.pendingCardsAt = 0;
    this.mode = "cards";
    this.play.deactivate();
    this.audio.setMusicMode("paused");
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setUltimateVisible(false);
    this.ui.setRequest(null);
    this.ui.setLensStun(false);
    this.ui.hideHint();
    const ids = rollPowers(3);
    this.ui.showPowerCards(ids, this.info.level, (id) => this.choosePower(id));
    this.audio.chime(2);
  }

  choosePower(id) {
    if (this.state.powers.length < 30) this.state.powers.push(id);
    saveState(this.state, true);
    this.play.refreshMods();
    this.mods = computeMods(this.state);
    this.audio.upgrade();
    this.ui.toast(`${POWERS[id].name} kazanıldı`, "good");
    this.ui.hidePowerCards();
    this.ui.updateUpgrades(this.state);
    this.advanceLevel();
  }

  advanceLevel() {
    const next = this.info.level + 1;
    this.state.level = next;
    this.state.bestLevel = Math.max(this.state.bestLevel, next);
    saveState(this.state, true);
    this.startLevel(next);
  }

  onStormRewardContinue() {
    this.audio.click();
    this.ui.hideReward();
    if (this.pendingLevelResult) {
      this.showLevelResultNow(this.pendingLevelResult);
      return;
    }
    if (this.info.level % 5 === 0) {
      this.showPowerCards();
    } else {
      this.advanceLevel();
    }
  }

  /* ============================================================
     Duraklat / atölye
     ============================================================ */
  openPause() {
    if (this.mode !== "playing") return;
    this.mode = "paused";
    this.pointerId = null;
    this.dragging = false;
    this.world.setDragging(false);
    this.ui.hideHint();
    this.world.clearFlash();
    this.ui.setFlash(0);
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setUltimateVisible(false);
    this.ui.setLensStun(false);
    this.ui.showPause(this.state, this.info.level);
    this.audio.setMusicMode("paused");
    this.audio.click();
  }

  quitToMenu() {
    if (this.mode !== "paused") return;
    this.ui.hidePause();
    this.pendingStart = false;
    this.introPending = false;
    this.dragging = false;
    this.world.setDragging(false);
    this.showTitle();
    saveState(this.state, true);
    this.audio.click();
  }

  resume() {
    if (this.mode !== "paused") return;
    this.mode = "playing";
    this.ui.hidePause();
    this.ui.setSignalVisible(true);
    this.ui.setUltimateVisible(true);
    this.ui.setUltimate(this.play?.ultCharge || 0, (this.play?.ultCharge || 0) >= 1);
    this.ui.setShieldVisible(this.info?.level >= 4);
    this.ui.setShield(this.play?.shieldCooldown || 0, (this.play?.shieldTime || 0) > 0);
    this.ui.setLensStun((this.play?.lensStun || 0) > 0);
    this.audio.setMusicMode(this.info?.isStorm ? "storm" : "playing");
    this.audio.click();
  }

  openSettings() {
    if (this.mode !== "title") return;
    this.settingsReturn = this.appScreen || "menu";
    this.mode = "settings";
    this.audio.click();
    this.ui.showSettings(this.state);
  }

  closeSettings() {
    this.ui.hideSettings();
    this.mode = "title";
    const back = this.settingsReturn || "menu";
    this.settingsReturn = "menu";
    if (back === "menu") this.showTitle();
    else this.openScreen(back);
    this.audio.click();
  }

  openWorkshop(from = "title") {
    this.workshopReturn = from;
    if (from === "title") this.workshopScreen = this.appScreen || "menu";
    if (from === "paused") this.ui.hidePause();
    this.mode = "workshop";
    this.ui.setSignalVisible(false);
    this.ui.setShieldVisible(false);
    this.ui.setUltimateVisible(false);
    this.ui.setLensStun(false);
    this.audio.setMusicMode(from === "title" ? "title" : "paused");
    this.ui.showWorkshop(this.state);
    this.audio.click();
  }

  closeWorkshop() {
    this.ui.hideWorkshop();
    this.audio.click();
    if (this.workshopReturn === "paused") {
      this.mode = "paused";
      this.audio.setMusicMode("paused");
      this.ui.showPause(this.state, this.info.level);
    } else if (this.workshopReturn === "playing") {
      this.mode = "playing";
      this.ui.setSignalVisible(true);
      this.ui.setUltimateVisible(true);
      this.ui.setUltimate(this.play?.ultCharge || 0, (this.play?.ultCharge || 0) >= 1);
      this.ui.setShieldVisible(this.info?.level >= 4);
      this.ui.setShield(this.play?.shieldCooldown || 0, (this.play?.shieldTime || 0) > 0);
      this.ui.setLensStun((this.play?.lensStun || 0) > 0);
      this.audio.setMusicMode(this.info?.isStorm ? "storm" : "playing");
    } else {
      this.mode = "title";
      this.ui.setSignalVisible(false);
      this.audio.setMusicMode("title");
      const back = this.workshopScreen || "menu";
      this.workshopScreen = "menu";
      if (back === "menu") this.showTitle();
      else this.openScreen(back);
    }
  }

  /* ============================================================
     Yükseltmeler
     ============================================================ */
  buyStation(key) {
    const station = STATIONS[key];
    if (!station) return;
    const level = this.state.stations[key] || 0;
    if (level >= station.max) {
      this.ui.toast(`${station.name} zaten en üst seviyede`, "");
      return;
    }
    const cost = stationCost(key, level);
    if (this.state.coins < cost) {
      this.ui.toast(`Yeterli altın yok · ${formatNumber(cost)} gerekiyor`, "bad");
      this.audio.miss();
      return;
    }
    this.state.coins -= cost;
    this.state.stations[key] = level + 1;
    this.audio.upgrade();
    this.refreshMods();
    this.ui.updateUpgrades(this.state);
    this.ui.toast(`${station.name} · Seviye ${level + 1}`, "good");
    saveState(this.state, true);
  }

  buyMeta(key) {
    const meta = META[key];
    if (!meta) return;
    const level = this.state.meta[key];
    if (level >= meta.max) {
      this.ui.toast(`${meta.name} en üst seviyede`, "");
      return;
    }
    const cost = metaCost(key, level);
    if (this.state.stars < cost) {
      this.ui.toast(`Yeterli yıldız taşı yok · ${formatNumber(cost)} gerekiyor`, "bad");
      this.audio.miss();
      return;
    }
    this.state.stars -= cost;
    this.state.meta[key] = level + 1;
    this.audio.upgrade();
    this.refreshMods();
    this.ui.renderMeta(this.state);
    this.ui.setStars(this.state.stars);
    this.ui.updateUpgrades(this.state);
    this.ui.toast(`${meta.name} · Seviye ${level + 1}`, "good");
    saveState(this.state, true);
  }

  refreshMods() {
    this.mods = computeMods(this.state);
    if (this.play) this.play.refreshMods();
    else if (this.world) this.world.beam.setPower(this.mods.beamPower, this.mods.width);
  }

  /* ============================================================
     Kamera / ses / kalite
     ============================================================ */
  toggleCamera() {
    if (!this.world) return;
    const mode = this.world.toggleCameraMode();
    this.state.camera = mode;
    this.ui.setCameraMode(mode, true);
    this.audio.click();
    saveState(this.state);
  }

  toggleLightMode() {
    const next = this.state.lightMode === "focus" ? "wide" : "focus";
    this.state.lightMode = next;
    this.refreshMods();
    this.ui.setLightMode(next);
    this.ui.toast(`Işık modu: ${LIGHT_MODES[next].name} · ${LIGHT_MODES[next].hint}`, "");
    this.audio.click();
    saveState(this.state);
  }

  toggleSound() {
    this.state.muted = !this.state.muted;
    this.audio.unlock();
    this.audio.setMuted(this.state.muted);
    this.ui.setMuted(this.state.muted);
    saveState(this.state);
  }

  toggleQuality() {
    const next = this.state.quality === "high" ? "balanced" : "high";
    this.state.quality = next;
    this.world.setQuality(next);
    this.ui.setQualityLabel(next);
    this.ui.toast(next === "high" ? "Grafik: Yüksek" : "Grafik: Dengeli", "");
    saveState(this.state);
  }

  haptic(pattern) {
    if (this.state?.haptics === false) return;
    pulse(pattern);
  }

  toggleHaptics() {
    this.state.haptics = this.state.haptics === false;
    this.ui.setHaptics(this.state.haptics);
    this.ui.toast(this.state.haptics ? "Titreşim açık" : "Titreşim kapalı", "");
    if (this.state.haptics) this.haptic(14);
    saveState(this.state);
    this.audio.click();
  }

  toggleReducedMotion() {
    this.state.reduceMotion = !this.state.reduceMotion;
    this.world?.setReducedMotion(this.state.reduceMotion);
    this.ui.setReducedMotion(this.state.reduceMotion);
    this.ui.toast(this.state.reduceMotion ? "Hareket azaltıldı" : "Hareket tam", "");
    saveState(this.state);
    this.audio.click();
  }

  resetProgress() {
    const ok = window.confirm("Tüm ilerlemen, altınların ve yıldız taşların silinecek. Emin misin?");
    if (!ok) return;
    resetState();
    window.location.reload();
  }

  /**
   * Android geri tuşu / Escape için tek giriş noktası.
   * true: uygulama içinde ele alındı; false: kabuk uygulamayı kapatabilir.
   */
  handleBack() {
    if (this.mode === "paused") {
      this.resume();
      return true;
    }
    if (this.mode === "playing") {
      this.openPause();
      return true;
    }
    if (this.mode === "workshop") {
      this.closeWorkshop();
      return true;
    }
    if (this.mode === "settings") {
      this.closeSettings();
      return true;
    }
    if (this.mode === "howto") {
      this.ui.hideHowto();
      this.pendingStart = false;
      this.mode = "title";
      const back = this.howtoReturn || "menu";
      this.howtoReturn = "menu";
      if (back === "menu") this.showTitle();
      else this.openScreen(back);
      return true;
    }
    if (this.mode === "levelResult") {
      this.continueLevelResult();
      return true;
    }
    if (this.mode === "stormReward") {
      this.onStormRewardContinue();
      return true;
    }
    if (this.mode === "defeat") {
      this.ui.hideDefeat();
      this.showTitle();
      return true;
    }
    if (this.mode === "cards" || this.mode === "transition") return true;
    if (this.mode === "title") {
      if (this.appScreen !== "menu") {
        this.openScreen("menu");
        return true;
      }
      return false;
    }
    return false;
  }

  /* ============================================================
     Girdi
     ============================================================ */
  _bindEvents() {
    const ui = this.ui;
    // Tarayıcı sesi ilk dokunuşa kadar kilitler. Başlık ekranındaki ilk
    // dokunuşta müziği başlat; böylece menü sessiz kalmıyor.
    const unlockAudio = () => {
      this.audio.unlock();
      this.audio.init();
      this.audio.setMuted(this.state.muted);
      this.audio.setWeather(this.info?.weather || "sunset");
      const musicMode = this.mode === "playing"
        ? (this.info?.isStorm ? "storm" : "playing")
        : this.mode === "paused"
          ? "paused"
          : ["levelResult", "stormReward", "defeat"].includes(this.mode)
            ? "reward"
            : "title";
      this.audio.setMusicMode(musicMode);
    };
    window.addEventListener("pointerdown", unlockAudio, { once: true, capture: true });
    window.addEventListener("keydown", unlockAudio, { once: true });

    ui.el.startBtn.addEventListener("click", () => this.requestStart());
    ui.el.settingsBtn?.addEventListener("click", () => this.openSettings());
    ui.el.closeSettings?.addEventListener("click", () => this.closeSettings());
    ui.el.setSoundBtn?.addEventListener("click", () => this.toggleSound());
    ui.el.setQualityBtn?.addEventListener("click", () => this.toggleQuality());
    ui.el.setMotionBtn?.addEventListener("click", () => this.toggleReducedMotion());
    ui.el.setHapticsBtn?.addEventListener("click", () => this.toggleHaptics());
    ui.el.setResetBtn?.addEventListener("click", () => this.resetProgress());
    ui.el.ultBtn?.addEventListener("click", () => this.activateUltimate());
    ui.el.resultContinue?.addEventListener("click", () => this.continueLevelResult());
    const closeHowto = () => {
      this.state.tutorialSeen = true;
      saveState(this.state, true);
      ui.hideHowto();
      if (this.pendingStart) {
        this.beginPlay();
        return;
      }
      this.pendingStart = false;
      this.mode = "title";
      const back = this.howtoReturn || "menu";
      this.howtoReturn = "menu";
      if (back === "menu") this.showTitle();
      else this.openScreen(back);
    };
    ui.el.howtoStart.addEventListener("click", closeHowto);
    ui.el.closeHowto.addEventListener("click", closeHowto);
    ui.el.howtoBtn.addEventListener("click", () => {
      this.howtoReturn = this.appScreen || "menu";
      ui.showHowto();
      this.mode = "howto";
      this.audio.click();
    });
    ui.el.workshopBtnTitle.addEventListener("click", () => {
      this.workshopScreen = this.appScreen || "menu";
      this.openWorkshop("title");
    });
    ui.el.closeWorkshop.addEventListener("click", () => this.closeWorkshop());
    ui.el.metaList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-meta]");
      if (btn && !btn.disabled) this.buyMeta(btn.dataset.meta);
    });

    const openWalletScreen = () => {
      if (this.mode === "title" && this.appScreen !== "tycoon") this.openScreen("tycoon");
      else this.audio.click();
    };
    ui.el.coinPill.addEventListener("click", openWalletScreen);
    ui.el.starPill.addEventListener("click", openWalletScreen);

    ui.el.bottomNav?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-screen]");
      if (btn) this.openScreen(btn.dataset.screen);
    });
    ui.el.levelsPlayBtn?.addEventListener("click", () => this.playFromScreen(this.state.level));
    ui.el.levelPath?.addEventListener("click", (e) => {
      const node = e.target.closest("[data-level]");
      if (!node || node.disabled) return;
      this.playFromScreen(Number(node.dataset.level));
    });
    ui.el.lhList?.addEventListener("click", (e) => {
      const card = e.target.closest("[data-lh]");
      if (card) {
        this.audio.click();
        this.selectLantern(card.dataset.lh);
      }
    });
    ui.el.lhEquip?.addEventListener("click", () => {
      if (this.selectedLantern) this.equipLantern(this.selectedLantern);
    });
    ui.el.lhUpgrade?.addEventListener("click", () => {
      if (this.selectedLantern) this.upgradeLantern(this.selectedLantern);
    });
    ui.el.collectBtn?.addEventListener("click", () => this.collectIdle());

    ui.el.camBtn.addEventListener("click", () => this.toggleCamera());
    ui.el.lightChip.addEventListener("click", () => this.toggleLightMode());
    ui.el.signalBtn.addEventListener("click", () => this.activateSignal());
    ui.el.shieldBtn?.addEventListener("click", () => this.activateShield());
    ui.el.repairBtn?.addEventListener("click", () => this.repairLighthouse());
    ui.el.defeatRetry?.addEventListener("click", () => this.retryAfterDefeat());
    ui.el.defeatTitleBtn?.addEventListener("click", () => {
      this.ui.hideDefeat();
      this.ui.hideHull();
      this.showTitle();
    });
    ui.el.soundBtn.addEventListener("click", () => this.toggleSound());
    ui.el.menuBtn.addEventListener("click", () => this.openPause());
    ui.el.resumeBtn.addEventListener("click", () => this.resume());
    ui.el.pauseWorkshopBtn.addEventListener("click", () => this.openWorkshop("paused"));
    ui.el.pauseMenuBtn?.addEventListener("click", () => this.quitToMenu());
    ui.el.pauseSoundBtn.addEventListener("click", () => this.toggleSound());
    ui.el.qualityBtn.addEventListener("click", () => this.toggleQuality());
    ui.el.resetBtn.addEventListener("click", () => this.resetProgress());
    ui.el.rewardContinue.addEventListener("click", () => this.onStormRewardContinue());

    // kartın tamamı dokunma alanı: tek elle yükseltme
    ui.el.upgradeCards.addEventListener("click", (e) => {
      const card = e.target.closest(".station-card");
      if (!card) return;
      const btn = card.querySelector(".upgrade-btn");
      if (btn && btn.disabled) return;
      this.audio.unlock();
      this.buyStation(card.dataset.station);
    });

    // sürükleme: yalnızca fenerin ışığını yönlendirir
    const canvas = this.canvas;
    canvas.addEventListener("pointerdown", (e) => {
      if (this.mode !== "playing") return;
      if (this.pointerId !== null) return;
      this.pointerId = e.pointerId;
      this.dragging = true;
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;
      this.world.setDragging(true);
      this.ui.hideHint();
      this.audio.unlock();
      canvas.setPointerCapture?.(e.pointerId);
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.dragging || e.pointerId !== this.pointerId) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;
      const sens = clamp(340 / Math.max(240, this.world.viewport.width), 0.7, 1.4);
      this.world.beam.aim(dx * sens * 1.45, dy * sens * 1.45);
      e.preventDefault();
    });
    const release = (e) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerId = null;
      this.dragging = false;
      this.world.setDragging(false);
    };
    canvas.addEventListener("pointerup", release);
    canvas.addEventListener("pointercancel", release);
    canvas.addEventListener("lostpointercapture", release);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") {
        this.handleBack();
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (this.mode === "playing") this.openPause();
        else if (this.mode === "paused") this.resume();
        return;
      }
      if (e.code === "KeyM") this.toggleSound();
      if (this.mode !== "playing" || this.world?.isIntro()) return;
      const step = 0.1;
      if (e.code === "ArrowLeft") this.world.beam.aim(-step / 0.0052, 0);
      else if (e.code === "ArrowRight") this.world.beam.aim(step / 0.0052, 0);
      else if (e.code === "ArrowUp") this.world.beam.aim(0, -step / 0.0042);
      else if (e.code === "ArrowDown") this.world.beam.aim(0, step / 0.0042);
    });
  }

  /* ============================================================
     Döngü
     ============================================================ */
  loop(now) {
    const raw = Math.max(0.0001, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.time = now / 1000;
    const menuMode = this.mode !== "playing" && this.mode !== "transition";
    this.menuAcc += Math.min(0.05, raw);
    if (menuMode && this.menuAcc < 1 / 30) {
      requestAnimationFrame((t) => this.loop(t));
      return;
    }
    const dt = Math.min(0.05, menuMode ? this.menuAcc : raw);
    this.menuAcc = 0;
    try {
      this.tick(dt);
      this.world.render();
    } catch (err) {
      console.error("Kare hatası:", err);
    }
    requestAnimationFrame((t) => this.loop(t));
  }

  tick(dt) {
    const state = this.state;
    const sim = {
      windSpeed: 1 + (this.world.stormActive ? 1.5 : 0) + state.stations.wind * 0.06,
      windLevel: state.stations.wind,
      mirrorLevel: state.stations.mirror,
      fuelLevel: state.stations.fuel,
      beamPower: this.mods.beamPower * (this.play?.lightStrength ?? 1),
      beamBoost: this.mods.beamBoost,
      mirrorTarget: null,
      mirrorStrength: 0,
    };

    if (this.mode === "playing" || this.mode === "transition") {
      this.world.setIdle(false);
      if (this.mode === "playing" && !this.introPending) {
        const mirror = this.play.getMirrorTarget();
        if (mirror) {
          sim.mirrorTarget = mirror;
          sim.mirrorStrength = this.mods.mirrorRate;
        }
      }
      this.world.update(dt, this.time, sim);

      if (this.mode === "playing") {
        if (this.introPending) {
          // Kamera girişi simülasyon zamanına bağlı; çok düşük FPS'te dt
          // sınırı yüzünden onlarca saniye sürebiliyordu. Gerçek süreyle sınırla.
          const now = typeof performance !== "undefined" ? performance.now() : Date.now();
          if (now - this.introStartedAt > 1600 && this.world.isIntro()) {
            this.world.finishIntro();
          }
          if (!this.world.isIntro()) this.onIntroDone();
        } else {
          this.play.update(dt);
        }
      }
    } else if (this.mode === "title") {
      this.world.setIdle(this.appScreen !== "lighthouses");
      if (this.appScreen !== "lighthouses") {
        const yaw = 0.15 + Math.sin(this.time * 0.23) * 0.5;
        const pitch = 0.33 + Math.sin(this.time * 0.17 + 0.7) * 0.1;
        this.world.beam.setAim(yaw, pitch);
      }
      this.world.update(dt, this.time, sim);
      this._accrueIdle(dt);
    } else {
      // duraklatılmış / kart / ödül ekranları: sahne donar
      this.world.update(0, this.time, sim);
    }

    // güç kartları ve bölüm geçiş zamanlayıcıları
    if (this.mode === "transition") {
      if (this.pendingCardsAt && this.time >= this.pendingCardsAt) {
        this.pendingCardsAt = 0;
        this.showPowerCards();
      } else if (this.pendingNextAt && this.time >= this.pendingNextAt) {
        this.pendingNextAt = 0;
        this.advanceLevel();
      }
    }

    this.hitSfxAcc = Math.max(0, this.hitSfxAcc - dt);

    // arayüz sayaçları
    this.hudAcc += dt;
    if (this.hudAcc > 0.18) {
      this.hudAcc = 0;
      this.ui.setCoins(state.coins);
      this.ui.setStars(state.stars);
      if (this.play) {
        this.ui.setCombo(this.play.combo, this.play.comboTimer / COMBO_TIME);
        this.ui.setSignal(this.play.signalCooldown, this.play.signalTime > 0);
        this.ui.setShield(this.play.shieldCooldown, this.play.shieldTime > 0);
        const ultReady = (this.play.ultCharge || 0) >= 1;
        this.ui.setUltimate(this.play.ultCharge || 0, ultReady);
        if (ultReady && !this.ultWasReady && this.mode === "playing") {
          this.ui.toast(`${this.play.ult?.name || "Ulti"} hazır · dokun ve kullan`, "good");
          this.audio.chime(3);
        }
        this.ultWasReady = ultReady;
        if (this.mode === "playing" && !this.introPending && this.info?.level >= 4) {
          const q = this.play.repairQuote();
          this.ui.setHull(this.play.hp, this.play.maxHp, q?.cost || 0, state.coins);
        }
      }
      this.audio.setMusicEnergy(this.mode === "playing" && this.play
        ? Math.max(this.play.combo / 9, this.play.tension)
        : 0);
      if (this.mode === "playing" && !this.introPending && !this.info.isStorm) {
        this.ui.setProgress(this.play.delivered, this.play.required);
      }
    }
    this.sheetAcc += dt;
    if (this.sheetAcc > 1.1) {
      this.sheetAcc = 0;
      this.ui.updateUpgrades(state);
    }
    this.saveAcc += dt;
    if (this.saveAcc > 6) {
      this.saveAcc = 0;
      if (state.idle) state.idle.at = Date.now();
      saveState(state);
    }

    // fener humı
    if (this.audio.ready) {
      const target = this.mode === "playing" ? (this.dragging ? 0.95 : 0.45) * this.mods.beamPower : 0.12;
      if (Math.abs(target - this.lastBeamAudio) > 0.06) {
        this.lastBeamAudio = target;
        this.audio.setBeam(target);
      }
    }

    // düşük FPS'te otomatik dengeli mod
    if (this.mode === "playing") {
      this.fpsAcc += dt;
      this.fpsFrames++;
      if (this.fpsAcc > 3) {
        const fps = this.fpsFrames / this.fpsAcc;
        this.fpsAcc = 0;
        this.fpsFrames = 0;
        if (!this.adapted && fps < 36 && this.state.quality === "high" && this.time - this.startedAt > 6) {
          this.adapted = true;
          this.state.quality = "balanced";
          this.world.setQuality("balanced");
          this.ui.setQualityLabel("balanced");
          this.ui.toast("Akıcılık için grafik dengeli moda alındı", "");
          saveState(this.state);
        }
      }
    }
  }
}
