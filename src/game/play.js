import * as THREE from "three";
import { clamp, rand } from "../core/utils.js";
import {
  computeMods, randomShipType, shipGold, shipStars, stormRewards,
} from "./content.js";
import { SHIP_INFO } from "../world/ships.js";
import { ultimateForElement } from "./lighthouses.js";

/* ============================================================
   Oynanış: gemi üretimi, huzme isabeti, şarj, teslimat,
   fırtına sayacı ve bölüm tamamlama.
   ============================================================ */

const GOLD = new THREE.Color(0xffc45e);
const STAR = new THREE.Color(0x9fe8ff);
const MIRROR = new THREE.Color(0x9fe8ff);
const LOST = new THREE.Color(0xff7a55);
// Olay anında yeni Color üretmemek için yeniden kullanılan sabitler.
// ParticlePool.emit() rengi anında kopyalar; paylaşım güvenli.
const SMOKE = new THREE.Color(0x241f1c);
const ULT_GOLD = new THREE.Color(0xffd27a);
const SPARK_HIT = new THREE.Color(0xff7a4a);
const SPARK_KILL = new THREE.Color(0xffd08a);

export const COMBO_TIME = 6;
export const URGENT_TIME = 9;
export const SIGNAL_TIME = 4;
export const SIGNAL_COOLDOWN = 18;
export const REQUEST_TIME = 45;
export const SHIELD_TIME = 6;
export const SHIELD_COOLDOWN = 32;
export const COURIER_CHANCE = 0.11;
export const ULT_START = 0.55;
export const ULT_DELIVER = 0.16;
export const ULT_RAIDER = 0.08;
export const ULT_CRIT = 0.012;
export const LIT_GRACE = 0.6;

export class PlaySession {
  constructor({ world, state, audio, callbacks }) {
    this.world = world;
    this.state = state;
    this.audio = audio;
    this.cb = callbacks;
    this.mods = computeMods(state);
    this.active = false;
    this.info = null;
    this.mirrorPos = new THREE.Vector3();
    this.hasMirrorTarget = false;
    this._v = new THREE.Vector3();
    this._closest = new THREE.Vector3();
    this._center = new THREE.Vector3();
    this.sparkTimer = 0;
    this.stormTickAcc = 0;
    this.spawnIndex = 0;
    this.maxHp = 100;
    this.hp = 100;
    this.enemyTimer = 6;
    this.raiderHitAcc = 0;
    this.hullAcc = 0;
    this.hullSmoke = 0;
    this.raidAlerted = false;
    this.raidersDown = 0;
    this.shieldTime = 0;
    this.shieldCooldown = 0;
    this.lensStun = 0;
    this.bossSpawned = false;
    this.reset();
  }

  reset() {
    this.active = false;
    this.clearing = false;
    this.completed = false;
    this.clearTimer = 0;
    this.clearAt = 0;
    this.delivered = 0;
    this.required = 0;
    this.spawnTimer = 1;
    this.passiveAcc = 0;
    this.hitTick = 0;
    this.hudAcc = 0;
    this.ultCharge = ULT_START;
    this.ult = null;
    this.ultName = "";
    this.ultUsed = 0;
    this.ultTimer = 0;
    this.stormStarted = false;
    this.stormTime = 0;
    this.stormLightTime = 0;
    this.stormDelivered = 0;
    this.stormDuration = 25;
    this.hasMirrorTarget = false;
    this.featuredSpawned = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestComboThisLevel = 0;
    this.urgentCount = 0;
    this.signalTime = 0;
    this.signalCooldown = 0;
    this.request = null;
    this.requestTimer = 0;
    this.time = 0;
    this.maxHp = 100;
    this.hp = 100;
    this.enemyTimer = 6;
    this.raiderHitAcc = 0;
    this.hullAcc = 0;
    this.hullSmoke = 0;
    this.raidAlerted = false;
    this.raidersDown = 0;
    this.shieldTime = 0;
    this.shieldCooldown = 0;
    this.lensStun = 0;
    this.bossSpawned = false;
    this.world.raiders?.clear?.();
    this.world.beam.setSignal?.(false);
    this.world.beam.setWarmth?.(0);
    this.world.setShield?.(false);
  }

  start(info) {
    this.reset();
    this.info = info;
    this.level = info.level;
    this.required = info.required;
    this.stormDuration = info.stormDuration || 25;
    this.mods = computeMods(this.state);
    this.maxHp = this.mods.maxHp;
    this.hp = this.maxHp;
    this.raidersDown = 0;
    this.ult = ultimateForElement(this.mods.lantern?.cfg?.element || "solar");
    this.ultName = this.ult?.name || "Ulti";
    this.world.raiders?.clear?.();
    this.world.setStorm(false);
    this.world.setShield?.(false);
    this._applyBeamPower();
    this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
  }

  refreshMods() {
    const prevMax = this.maxHp || 100;
    this.mods = computeMods(this.state);
    this.maxHp = this.mods.maxHp;
    if (this.maxHp > prevMax) this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMax));
    else this.hp = Math.min(this.hp, this.maxHp);
    this._applyBeamPower();
    if (this.active) this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
  }

  activate() {
    if (this.active) return;
    this.active = true;
    this.clearing = false;
    this.completed = false;
    this._bindRaiders();
    // açılışta bir gemi hemen, ikincisi biraz sonra gelsin
    this.spawnShip(this.info.featured);
    this.featuredSpawned = true;
    this.spawnTimer = 1.1;
    this._rollRequest();
    this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
    this.cb.onProgress?.(0, this.required);
  }

  beginStorm() {
    this.stormStarted = true;
    this.stormTime = 0;
    this.stormLightTime = 0;
    this.stormDelivered = 0;
    this.world.setStorm(true);
    this.spawnTimer = 0.4;
    this.cb.onStormStart?.();
  }

  deactivate() {
    this.active = false;
    this.clearing = false;
    this.stormStarted = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.signalTime = 0;
    this.signalCooldown = 0;
    this.shieldTime = 0;
    this.shieldCooldown = 0;
    this.lensStun = 0;
    this.request = null;
    this.requestTimer = 0;
    this.world.beam.setSignal?.(false);
    this.world.setStorm(false);
    this.world.setShield?.(false);
    this.world.mirrorBeam.active = false;
    this.hasMirrorTarget = false;
    this.world.raiders?.clear?.();
    if (this.world.raiders) {
      this.world.raiders.onAttack = null;
      this.world.raiders.onKilled = null;
      this.world.raiders.onSpawn = null;
      this.world.raiders.onShieldBreak = null;
    }
  }

  update(dt) {
    if (!this.active) return;
    this.time += dt;
    const mods = this.mods;
    const state = this.state;

    // pasif gelir (Rüzgar Gülü)
    const passive = mods.passive * dt;
    if (passive > 0) {
      state.coins += passive;
      this.hudAcc += passive;
      if (this.hudAcc > 0.5) {
        this.hudAcc = 0;
        this.cb.onCoinsDirty?.();
      }
    }

    if (this.clearing) {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) {
        this.completed = true;
        this.active = false;
        this.world.setStorm(false);
        this.cb.onLevelClear?.(this.info, {
          delivered: this.delivered,
          bestCombo: this.bestComboThisLevel,
          elapsed: this.clearAt || this.time,
          hp: this.hp,
          maxHp: this.maxHp,
          raidersDown: this.raidersDown,
        });
      }
      return;
    }

    this._updateSpawning(dt);
    this._updateDefense(dt);
    this._updateShield(dt);
    this._updateLensStun(dt);
    this._updateSignal(dt);
    const lit = this._updateCharging(dt);
    this._updateRequest(dt);
    this._updateUrgent(dt);
    this._updateCombo(dt);
    this.addUltCharge(dt * 0.006, false);
    if (this.ultTimer > 0) this.ultTimer = Math.max(0, this.ultTimer - dt);

    if (this.stormStarted) {
      this.stormTime += dt;
      if (lit) this.stormLightTime += dt;
      const elapsed = clamp(this.stormTime / this.stormDuration, 0, 1);
      const remaining = Math.max(0, this.stormDuration - this.stormTime);
      const continuity = this.stormTime > 0.1 ? this.stormLightTime / this.stormTime : 0;
      this.stormTickAcc += dt;
      if (this.stormTickAcc > 0.1) {
        this.stormTickAcc = 0;
        this.cb.onStormTick?.(remaining, elapsed, continuity, this.stormDelivered);
      }
      if (remaining <= 0) {
        this.completed = true;
        this.active = false;
        this.stormStarted = false;
        this.world.setStorm(false);
        const rewards = stormRewards({
          continuity,
          delivered: this.stormDelivered,
          level: this.level,
        });
        this.cb.onStormEnd?.(rewards, {
          continuity,
          delivered: this.stormDelivered,
          lightTime: this.stormLightTime,
          elapsed: this.time,
          bestCombo: this.bestComboThisLevel,
          hp: this.hp,
          maxHp: this.maxHp,
          raidersDown: this.raidersDown,
        });
      }
    }
  }

  /* ------------------------------------------------------------
     Fener savunması: akıncı dalgaları, kule canı ve onarım
     ------------------------------------------------------------ */
  _bindRaiders() {
    const raid = this.world.raiders;
    if (!raid) return;
    raid.onAttack = (r) => this.takeLighthouseDamage(r.damage, r);
    raid.onKilled = (r) => this._onRaiderKilled(r);
    raid.onSpawn = () => {
      if (this.raidAlerted) return;
      this.raidAlerted = true;
      this.cb.onRaidAlert?.();
    };
    raid.onShieldBreak = (r) => this.cb.onBossShieldBreak?.(r);
    this.enemyTimer = this._firstRaidDelay();
  }

  _firstRaidDelay() {
    if (!this.info || this.info.level < 4) return Infinity;
    if (this.info.isStorm) return 2.9;
    // beşinci bölümlerde erken bir baskın: yükseltmelerin gerçekten gerekli
    if (this.info.level % 5 === 0) return 2.4;
    return Math.max(2.4, 8.8 - this.info.level * 0.4);
  }

  _raidInterval() {
    const lv = this.level || 1;
    return this.stormStarted ? 4.5 : Math.max(4.1, 10.6 - lv * 0.4);
  }

  _raidCap() {
    // 5. bölümde 2, 10'da 3, 15'te 4 akıncı; sonrası 4'te kalır
    let cap = Math.min(4, 1 + Math.floor((this.level || 1) / 5));
    if (this.info?.isStorm) cap = Math.min(cap, 3);
    return cap;
  }

  _spawnRaider(typeOverride = null, opts = {}) {
    const raid = this.world.raiders;
    if (!raid) return null;
    const scale = 1 + Math.max(0, this.level - 4) * 0.06;
    const type = typeOverride || ((this.level >= 8 || this.info?.isStorm) && Math.random() < 0.42
      ? "bombardiman" : "akinci");
    const r = raid.spawn(type, {
      hpScale: Math.min(2.7, scale),
      damageScale: Math.min(2.8, scale * (this.info?.isStorm ? 1.14 : 1)),
      ...opts,
    });
    if (r) r.level = this.level;
    return r;
  }

  _spawnRaidWave() {
    const raid = this.world.raiders;
    if (!raid) return 0;
    const room = this._raidCap() - raid.count;
    if (room <= 0) return 0;

    // her 10. bölümün fırtınasında önce amiral gelir
    if (this.info?.isStorm && this.level % 10 === 0 && !this.bossSpawned) {
      this.bossSpawned = true;
      const boss = this._spawnRaider("amiral");
      if (boss) this.cb.onBossSpawn?.(boss);
      return boss ? 1 : 0;
    }

    const side = Math.random() < 0.5 ? -1 : 1;
    const roll = Math.random();
    // 10. bölümden sonra karışık konvoy: bombardıman liderliğinde iki akıncı
    if (this.level >= 10 && room >= 3 && roll < 0.3) {
      this._spawnRaider("bombardiman", { side, offset: { x: 0, hoverX: 0 } });
      this._spawnRaider("akinci", { side, offset: { x: -2.5, y: 0.5, hoverX: -2.0, hoverY: 0.7 } });
      this._spawnRaider("akinci", { side, offset: { x: 2.5, y: -0.4, hoverX: 2.0, hoverY: -0.5 } });
      return 3;
    }
    // 6. bölümden sonra V düzeni
    if (this.level >= 6 && room >= 2 && roll < 0.58) {
      this._spawnRaider("akinci", { side, offset: { x: -1.5, y: -0.35, hoverX: -1.7, hoverY: -0.5 } });
      this._spawnRaider("akinci", { side, offset: { x: 1.5, y: 0.35, hoverX: 1.7, hoverY: 0.5 } });
      return 2;
    }
    return this._spawnRaider() ? 1 : 0;
  }

  _updateDefense(dt) {
    if (!this.active || this.clearing || !this.info || this.info.level < 4) return;
    const mods = this.mods;
    if (mods.hullRegen > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + mods.hullRegen * dt);
      this.hullAcc += dt;
      if (this.hullAcc > 0.5) {
        this.hullAcc = 0;
        this._applyBeamPower();
        this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
      }
    }
    // yaralı fenerden yükselen duman
    if (this.hp < this.maxHp * 0.55) {
      this.hullSmoke -= dt;
      if (this.hullSmoke <= 0) {
        this.hullSmoke = 0.42;
        const p = this.world.island.anchors.light;
        this.world.steam.emit(p, {
          count: 3,
          color: SMOKE,
          speed: 0.7,
          spread: 0.9,
          size: [0.35, 0.8],
          life: [0.8, 1.8],
          gravity: 0.9,
          drag: 0.8,
        });
      }
    }
    const raid = this.world.raiders;
    if (!raid) return;
    if (raid.count >= this._raidCap()) {
      this.enemyTimer = Math.max(this.enemyTimer, 1.2);
      return;
    }
    this.enemyTimer -= dt;
    if (this.enemyTimer <= 0) {
      this._spawnRaidWave();
      this.enemyTimer = this._raidInterval() * rand(0.82, 1.18);
    }
  }

  takeLighthouseDamage(amount, source = null) {
    if (!this.active || this.clearing) return false;
    const dmg = Math.max(0, Number(amount) || 0);
    if (dmg <= 0) return false;
    if (this.shieldTime > 0) {
      this.cb.onShieldBlock?.(dmg, source);
      return false;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this._applyBeamPower();
    this.cb.onLighthouseHit?.(dmg, this.hp, this.maxHp, source);
    this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
    if (this.hp <= 0) {
      this.active = false;
      this.cb.onLighthouseDown?.({ level: this.level, source });
    }
    return true;
  }

  repairQuote() {
    if (!this.active || this.hp >= this.maxHp) return null;
    const maxHp = this.maxHp || 100;
    const heal = Math.min(Math.ceil(maxHp - this.hp), 26 + Math.round((maxHp - 100) * 0.18));
    const cost = Math.max(10, Math.round((heal * 1.7 * (this.mods?.repairMul || 1)) / 5) * 5);
    return { heal, cost };
  }

  repairLighthouse(heal, cost) {
    if (!this.active || this.hp >= this.maxHp) return false;
    this.hp = Math.min(this.maxHp, this.hp + Math.max(0, heal));
    this._applyBeamPower();
    this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
    this.cb.onRepair?.({ heal, cost, hp: this.hp, maxHp: this.maxHp });
    return true;
  }

  damageRaider(r, amount) {
    if (!r || !this.active) return false;
    return this.world.raiders?.damage(r, amount) || false;
  }

  _onRaiderKilled(r) {
    this.raidersDown += 1;
    this.addUltCharge(ULT_RAIDER, false);
    const reward = r?.reward || 0;
    if (reward > 0) {
      this.state.coins += reward;
      this.state.totalGold = (this.state.totalGold || 0) + reward;
      this.cb.onCoinsDirty?.();
    }
    this.cb.onRaiderDown?.(r, reward);
  }

  get tension() {
    return this.world.raiders && this.world.raiders.count > 0 ? 0.62 : 0;
  }

  _updateUrgent(dt) {
    for (const ship of this.world.fleet.ships) {
      if (!ship.urgent || ship.delivered || ship.removed) continue;
      ship.urgentTime -= dt;
      this.world.fleet.setUrgent(ship, Math.max(0, ship.urgentTime / ship.urgentMax));
      if (ship.urgentTime > 0) continue;

      ship.urgent = false;
      this._center.copy(ship.group.position);
      this._center.y += ship.centerY;
      this.world.sparks.emit(this._center, {
        count: 22,
        color: LOST,
        speed: 2.4,
        spread: 1.2,
        size: [0.1, 0.3],
        life: [0.5, 1.1],
        gravity: -0.4,
        drag: 1.2,
      });
      this.world.fleet.remove(ship);
      const broken = this.breakCombo();
      this.cb.onUrgentLost?.(ship, broken);
    }
  }

  activateSignal() {
    if (!this.active || this.clearing || this.signalCooldown > 0) return false;
    this.signalTime = SIGNAL_TIME;
    this.signalCooldown = SIGNAL_COOLDOWN;
    this.world.beam.setSignal?.(true);
    this.cb.onSignal?.();
    return true;
  }

  _updateSignal(dt) {
    if (this.signalCooldown > 0) {
      this.signalCooldown = Math.max(0, this.signalCooldown - dt);
    }
    if (this.signalTime > 0) {
      this.signalTime = Math.max(0, this.signalTime - dt);
      if (this.signalTime <= 0) {
        this.world.beam.setSignal?.(false);
        this.cb.onSignalEnd?.();
      }
    }
  }

  _rollRequest() {
    if (!this.active || this.info?.isStorm) {
      this.request = null;
      this.requestTimer = 0;
      this.cb.onRequest?.(null);
      return;
    }
    const pool = (this.info.pool || []).filter((t) => !SHIP_INFO[t]?.rare);
    const type = pool.length ? randomShipType(pool) : this.info.featured;
    const need = 2;
    this.request = {
      type,
      need,
      done: 0,
      gold: Math.round(40 + this.level * 6 + need * 20),
      stars: 1,
    };
    this.requestTimer = REQUEST_TIME;
    this.cb.onRequest?.(this.request);
  }

  _updateRequest(dt) {
    if (!this.request) {
      if (this.requestTimer > 0) {
        this.requestTimer = Math.max(0, this.requestTimer - dt);
        if (this.requestTimer <= 0) this._rollRequest();
      }
      return;
    }
    this.requestTimer = Math.max(0, this.requestTimer - dt);
    if (this.requestTimer <= 0) {
      this.request = null;
      this._rollRequest();
    }
  }

  _progressRequest(ship) {
    const request = this.request;
    if (!request || ship.type !== request.type) return;
    request.done += 1;
    if (request.done >= request.need) {
      this.state.coins += request.gold;
      this.state.stars += request.stars;
      const finished = { ...request, done: request.need };
      this.request = null;
      this.requestTimer = 6;
      this.cb.onRequestProgress?.(finished);
      this.cb.onRequestComplete?.(finished);
    } else {
      this.cb.onRequestProgress?.(request);
    }
  }

  _updateCombo(dt) {
    if (this.combo <= 0) return;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.combo = 0;
      this.comboTimer = 0;
      this.world.beam.setWarmth?.(0);
    }
  }

  addUltCharge(amount, notify = true) {
    if (!this.active || this.clearing) return;
    const before = this.ultCharge;
    this.ultCharge = Math.min(1, Math.max(0, this.ultCharge + (Number(amount) || 0)));
    if (notify && before < 1 && this.ultCharge >= 1) this.cb.onUltReady?.(this.ult);
  }

  useUltimate() {
    if (!this.active || this.clearing || this.ultCharge < 1) return null;
    const cfg = this.ult || ultimateForElement(this.mods.lantern?.cfg?.element || "solar");
    const element = this.mods.lantern?.cfg?.element || "solar";
    this.ultCharge = 0;
    this.ultTimer = 0.9;
    this.ultUsed += 1;

    const ships = this.world.fleet.ships.filter((s) => s && !s.delivered && !s.removed);
    const chargeShips = (amount, limit = Infinity) => {
      let n = 0;
      for (const ship of ships) {
        if (n >= limit || this.clearing || this.completed) break;
        ship.charge = Math.min(1, (ship.charge || 0) + amount);
        ship.litTimer = 0.22;
        this.world.fleet.setCharge(ship, ship.charge);
        if (ship.charge >= 1) this._deliver(ship);
        n++;
      }
    };
    const damageRaiders = (amount) => {
      const list = this.world.raiders?.list ? [...this.world.raiders.list] : [];
      for (const raider of list) {
        if (!raider?.alive) continue;
        this.world.raiders.damage(raider, amount);
      }
    };

    if (element === "solar") {
      chargeShips(0.45);
      damageRaiders(30);
    } else if (element === "electric") {
      damageRaiders(48);
      chargeShips(0.30);
    } else if (element === "ice") {
      for (const ship of ships) this.world.fleet.applySlow(ship, 5, 0.55);
      chargeShips(0.35);
      damageRaiders(22);
    } else if (element === "wind") {
      chargeShips(0.40);
      const list = this.world.raiders?.list ? [...this.world.raiders.list] : [];
      for (const raider of list) {
        if (raider?.alive) raider.group.position.x += raider.side * 4.5;
      }
    } else if (element === "storm") {
      damageRaiders(70);
      chargeShips(0.35);
    } else if (element === "amber") {
      damageRaiders(44);
      chargeShips(0.28);
    } else if (element === "moon") {
      chargeShips(0.50);
      for (const ship of ships) this.world.fleet.applySlow(ship, 3, 0.68);
    } else if (element === "star") {
      damageRaiders(55);
      chargeShips(0.32);
    } else if (element === "aurora") {
      chargeShips(0.42);
      for (const ship of ships) this.world.fleet.applySlow(ship, 4, 0.62);
      damageRaiders(16);
    } else if (element === "dawn") {
      chargeShips(0.55);
      this.hp = Math.min(this.maxHp, this.hp + 8);
      this.cb.onHullChange?.(this.hp, this.maxHp, this.repairQuote());
    }

    const origin = this.world.beam?.origin || new THREE.Vector3(0, 12, 0);
    this.world.sparks?.emit(origin.clone(), {
      count: 44,
      color: ULT_GOLD.set(cfg.color || 0xffd27a),
      speed: 3.6,
      spread: 1.8,
      size: [0.12, 0.34],
      life: [0.6, 1.4],
      gravity: 0.25,
      drag: 0.7,
    });
    this.world.addShake?.(0.07);
    this.cb.onUltimate?.(cfg, element);
    return cfg;
  }

  breakCombo() {
    const previous = this.combo;
    this.combo = 0;
    this.comboTimer = 0;
    this.world.beam.setWarmth?.(0);
    return previous;
  }

  _updateSpawning(dt) {
    const maxShips = this.stormStarted ? 4 : 3;
    const ships = this.world.fleet.ships;
    let alive = 0;
    let onScreen = false;
    for (const s of ships) {
      if (s.delivered || s.removed) continue;
      alive += 1;
      if (!s.leaving) onScreen = true;
    }
    // Gökyüzü bomboşsa uzun bekleme can sıkıyor: yarım saniyede yeni gemi.
    if (!onScreen && this.spawnTimer > 0.5) this.spawnTimer = 0.5;
    this.spawnTimer -= dt;
    if (alive >= maxShips || this.spawnTimer > 0) return;

    let type;
    if (this.info.level <= 5 && !this.featuredSpawned) {
      type = this.info.featured;
      this.featuredSpawned = true;
    } else {
      type = randomShipType(this.info.pool);
    }
    this.spawnShip(type);
    this.spawnTimer = this.stormStarted ? rand(1.5, 2.7) : rand(2.5, 4.0);
  }

  spawnShip(type) {
    const band = this.world.getShipBand();
    const dir = Math.random() < 0.5 ? 1 : -1;
    const x = dir > 0 ? -9.3 : 9.3;
    const y = rand(band.yMin, band.yMax);
    const z = rand(band.zMin, band.zMax);
    const speed = (1.35 + Math.min(0.75, this.level * 0.018)) * rand(0.86, 1.14) * (this.stormStarted ? 1.14 : 1);
    const ship = this.world.fleet.spawn(type, { x, y, z, dir, speed, level: this.level });
    ship.charge = 0;
    ship.nextChime = 0.02;
    ship.litTimer = 0;
    ship.inBeam = false;
    ship.chargeTime = (SHIP_INFO[type]?.chargeTime) || 2.5;
    this.world.fleet.setCharge(ship, 0);

    // kaçak altın kurye: hızlı geçer, yakalanırsa büyük ödül bırakır
    const courier = !this.info.isStorm
      && this.level >= 5
      && !SHIP_INFO[type]?.rare
      && Math.random() < COURIER_CHANCE;
    if (courier) {
      ship.courier = true;
      ship.speed *= 1.5;
      ship.reward = Math.round((SHIP_INFO[type]?.reward || 60) * 1.7);
      ship.chargeTime = Math.max(1.15, ship.chargeTime * 0.82);
      this.world.fleet.setCourier?.(ship);
      this.cb.onCourier?.(ship);
    } else if (!this.info.isStorm && this.level >= 2 && !SHIP_INFO[type]?.rare && Math.random() < 0.2) {
      // acil kargo: süresi dolan gemi kaçar, seriyi bozar
      ship.urgent = true;
      ship.urgentMax = URGENT_TIME;
      ship.urgentTime = URGENT_TIME;
      this.world.fleet.setUrgent(ship, 1);
      this.cb.onUrgent?.(ship);
    }

    this.spawnIndex++;
    return ship;
  }

  _lightFactor() {
    const ratio = clamp(this.hp / Math.max(1, this.maxHp), 0, 1);
    return { power: 0.72 + ratio * 0.28, width: 0.84 + ratio * 0.16 };
  }

  get lightStrength() {
    return this._lightFactor().power;
  }

  _applyBeamPower() {
    if (!this.world?.beam) return;
    const light = this._lightFactor();
    this.world.beam.setPower(this.mods.beamPower * light.power, this.mods.width * light.width);
  }

  _updateShield(dt) {
    if (this.shieldCooldown > 0) this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
    if (this.shieldTime > 0) {
      this.shieldTime = Math.max(0, this.shieldTime - dt);
      if (this.shieldTime <= 0) {
        this.world.setShield?.(false);
        this.cb.onShieldEnd?.();
      }
    }
  }

  activateShield() {
    if (!this.active || this.clearing || this.shieldCooldown > 0) return false;
    this.shieldTime = SHIELD_TIME;
    this.shieldCooldown = SHIELD_COOLDOWN;
    this.world.setShield?.(true);
    this.cb.onShield?.();
    return true;
  }

  _updateLensStun(dt) {
    if (this.lensStun <= 0) return;
    this.lensStun = Math.max(0, this.lensStun - dt);
    if (this.lensStun <= 0) this.cb.onLensStun?.(false);
  }

  onLightningStrike() {
    if (!this.active || !this.stormStarted) return;
    this.lensStun = 1.15;
    this.cb.onLensStun?.(true);
    // 10. bölüm fırtınası: yıldırım fenere de çarpar
    this.takeLighthouseDamage(4 + (this.level || 1) * 0.45, { type: "lightning" });
  }

  _updateCharging(dt) {
    const beam = this.world.beam;
    const mods = this.mods;
    const origin = beam.origin;
    const dir = beam.dir;
    const ships = this.world.fleet.ships;
    const light = this._lightFactor();
    const stunMul = this.lensStun > 0 ? 0.42 : 1;
    const lanternCfg = mods.lantern?.cfg || null;
    const element = lanternCfg?.element || "solar";
    this.hitTick = Math.max(0, this.hitTick - dt);

    // akıncılar ışığın içinde kalırsa yanar
    this.raiderHitAcc -= dt;
    if (this.raiderHitAcc <= 0) {
      const raider = this.world.raiders?.hitTest(origin, dir, 30);
      if (raider) {
        this.raiderHitAcc = 0.1;
        const dmg = 5.2 * this.mods.beamPower * (this.mods.damage || 1) * light.power * (this.signalTime > 0 ? 1.4 : 1) * stunMul;
        raider.evade = 0.85;
        const killed = this.world.raiders.damage(raider, dmg);
        this._center.copy(raider.group.position);
        this._center.y += 0.35;
        this.world.sparks.emit(this._center, {
          count: killed ? 24 : 5,
          color: killed ? SPARK_KILL : SPARK_HIT,
          speed: killed ? 3.2 : 1.6,
          spread: 0.8,
          size: [0.1, 0.26],
          life: [0.35, 0.9],
          gravity: -0.9,
          drag: 0.7,
        });
        this.cb.onRaiderHit?.(raider, dmg, killed);
      }
    }

    let primary = null;
    let best = Infinity;
    for (const ship of ships) {
      if (ship.delivered || ship.removed) continue;
      this._center.copy(ship.group.position);
      this._center.y += ship.centerY;
      this._v.copy(this._center).sub(origin);
      const t = this._v.dot(dir);
      if (t < 1.5 || t > 60) continue;
      this._closest.copy(origin).addScaledVector(dir, t);
      const dist = this._closest.distanceTo(this._center);
      const hitR = (0.68 + t * 0.098 * mods.width) * mods.reach * light.width + ship.radius * 0.18;
      ship.inBeam = dist < hitR;
      if (ship.inBeam && dist < best) {
        best = dist;
        primary = ship;
      }
    }

    // hüzme vuruşları: hasar sayıları, kritikler ve fenerin özel etkisi
    if (primary && this.hitTick <= 0) {
      this.hitTick = 0.34;
      const crit = Math.random() < (mods.crit || 0);
      let dmg = 9 * (mods.damage || 1) * light.power * (this.signalTime > 0 ? 1.4 : 1) * (crit ? 2.6 : 1);
      if (element === "amber") {
        primary.heat = Math.min(5, (primary.heat || 0) + 0.18);
        dmg *= 1 + primary.heat * 0.09;
      }
      if (element === "moon" && (primary.type === "galleon" || primary.type === "whale")) dmg *= 1.35;
      if (element === "ice") this.world.fleet.applySlow?.(primary, 1.6, 0.75);
      if (element === "wind") primary.group.position.x -= primary.dir * 0.16;
      if (crit) {
        this.addUltCharge(ULT_CRIT, false);
        primary.charge = Math.min(1, primary.charge + 0.028);
        if (element === "dawn") {
          for (const other of ships) {
            if (other === primary || other.delivered || other.removed) continue;
            if (other.group.position.distanceTo(primary.group.position) < 9) {
              other.charge = Math.min(1, other.charge + 0.035);
              this.world.fleet.setCharge(other, other.charge);
            }
          }
        }
      }
      this.cb.onShipHit?.(primary, dmg, crit, element);
    }

    let lit = false;
    const stormMul = this.stormStarted ? mods.stormFill : 1;
    const signalMul = this.signalTime > 0 ? 1.85 : 1;
    const baseRate = mods.charge * mods.beamPower * light.power * stormMul * signalMul * stunMul;
    const rateFor = (ship) => baseRate / (ship.chargeTime || 2.5);

    for (const ship of ships) {
      if (ship.delivered || ship.removed) continue;
      if (ship === primary) {
        lit = true;
        ship.charge = Math.min(1, ship.charge + rateFor(ship) * dt);
        ship.litTimer = LIT_GRACE;
        this.world.fleet.setCharge(ship, ship.charge);
        if (ship.nextChime === undefined) ship.nextChime = 0.02;
        if (ship.charge >= ship.nextChime) {
          this.audio.chime(Math.min(7, Math.floor(ship.charge * 7)));
          ship.nextChime = Math.min(1, ship.nextChime + 0.22);
        }
        if (ship.charge >= 1) this._deliver(ship);
      } else {
        // kısa bir affetme süresi: nişan titremesi şarjı hemen eritmesin
        if (ship.litTimer > 0) {
          ship.litTimer -= dt;
        } else if (ship.charge > 0) {
          ship.charge = Math.max(0, ship.charge - dt * 0.045);
          this.world.fleet.setCharge(ship, ship.charge);
        }
        if (ship.heat) ship.heat = Math.max(0, ship.heat - dt * 0.35);
      }
    }

    // Fırtına Bobini: yakındaki ikinci gemiye %50 yay
    if (primary && element === "storm") {
      let arc = null;
      let bestArc = Infinity;
      for (const ship of ships) {
        if (ship === primary || ship.delivered || ship.removed) continue;
        const d = ship.group.position.distanceTo(primary.group.position);
        if (d < 10 && d < bestArc) { bestArc = d; arc = ship; }
      }
      if (arc) {
        arc.charge = Math.min(1, arc.charge + rateFor(arc) * dt * 0.5);
        arc.litTimer = LIT_GRACE;
        this.world.fleet.setCharge(arc, arc.charge);
        if (arc.charge >= 1) this._deliver(arc);
      }
    }

    // Kuzey Işığı: hüzmedeki üç gemiye bölünür
    if (primary && element === "aurora") {
      let split = 0;
      for (const ship of ships) {
        if (ship === primary || ship.delivered || ship.removed || !ship.inBeam) continue;
        if (split >= 2) break;
        ship.charge = Math.min(1, ship.charge + rateFor(ship) * dt * 0.55);
        ship.litTimer = LIT_GRACE;
        this.world.fleet.setCharge(ship, ship.charge);
        if (ship.charge >= 1) this._deliver(ship);
        split++;
      }
    }

    // kristal ayna: ana ışığın yanında ikinci gemiye otomatik yan ışın
    this.hasMirrorTarget = false;
    if (primary && mods.mirrorRate > 0) {
      let target = null;
      let score = Infinity;
      for (const ship of ships) {
        if (ship.delivered || ship.removed || ship === primary) continue;
        const d = ship.group.position.distanceTo(this.world.island.anchors.mirror);
        const s = d - ship.charge * 3;
        if (s < score) {
          score = s;
          target = ship;
        }
      }
      if (target) {
        lit = true;
        this.hasMirrorTarget = true;
        this._center.copy(target.group.position);
        this._center.y += target.centerY;
        this.mirrorPos.copy(this._center);
        target.charge = Math.min(1, target.charge + rateFor(target) * dt * mods.mirrorRate);
        target.litTimer = LIT_GRACE;
        this.world.fleet.setCharge(target, target.charge);
        if (target.charge >= 1) this._deliver(target);
      }
    }

    // huzme içinde süzülen kıvılcımlar
    this.sparkTimer -= dt;
    if (lit && this.sparkTimer <= 0) {
      this.sparkTimer = 0.16;
      const target = primary || (this.hasMirrorTarget ? this.world.fleet.ships.find((s) => s.inBeam) : null);
      const pos = this.hasMirrorTarget ? this.mirrorPos : target?.group.position;
      if (pos) {
        this._center.copy(pos);
        if (!this.hasMirrorTarget) this._center.y += 0.3;
        this.world.sparks.emit(this._center, {
          count: 2,
          color: this.hasMirrorTarget ? MIRROR : GOLD,
          speed: 0.55,
          spread: 0.5,
          size: [0.07, 0.18],
          life: [0.5, 1.1],
          gravity: 0.25,
          drag: 0.8,
        });
      }
    }

    return lit;
  }

  _deliver(ship) {
    if (ship.delivered) return;
    const combo = Math.min(9, this.combo + 1);
    this.combo = combo;
    this.comboTimer = COMBO_TIME;
    this.world.beam.setWarmth?.(clamp(combo / 9, 0, 1));
    this.bestComboThisLevel = Math.max(this.bestComboThisLevel, combo);
    this.state.bestCombo = Math.max(this.state.bestCombo || 0, combo);
    const comboMult = 1 + (combo - 1) * 0.08;
    let gold = Math.round(shipGold(ship.type, this.level, ship.reward, this.mods) * comboMult);
    let stars = shipStars(this.level, this.mods, ship.type === "galleon" || ship.type === "whale");
    const urgent = Boolean(ship.urgent);
    const courier = Boolean(ship.courier);
    if (courier) {
      stars += 2;
      ship.courier = false;
    } else if (urgent) {
      gold = Math.round(gold * 1.5);
      stars += 1;
      ship.urgent = false;
    }
    this.state.coins += gold;
    this.state.stars += stars;
    this.state.delivered += 1;
    this.state.totalGold += gold;
    this.addUltCharge(ULT_DELIVER, false);
    if (this.stormStarted) this.stormDelivered += 1;

    this._center.copy(ship.group.position);
    this._center.y += ship.centerY;
    this.world.sparks.emit(this._center, {
      count: 30,
      color: GOLD,
      speed: 2.1,
      spread: 0.9,
      size: [0.12, 0.34],
      life: [0.5, 1.3],
      gravity: -0.5,
      drag: 1.1,
    });
    if (stars > 0) {
      this.world.sparks.emit(this._center, {
        count: 12,
        color: STAR,
        speed: 1.5,
        spread: 0.6,
        size: [0.14, 0.32],
        life: [0.7, 1.5],
        gravity: 0.1,
        drag: 0.9,
      });
    }

    this.world.fleet.deliver(ship);
    this.world.pulseWindows?.(1);
    this.delivered += 1;
    this.audio.bell();
    if (stars > 0) this.audio.star();
    this.cb.onDeliver?.(ship, gold, stars, { combo, mult: comboMult, urgent, courier });
    this._progressRequest(ship);

    if (!this.stormStarted) {
      this.cb.onProgress?.(this.delivered, this.required);
      if (this.delivered >= this.required) {
        this.clearing = true;
        this.clearTimer = 1.0;
        this.clearAt = this.time;
        this.cb.onLevelCompleteSoon?.(this.info);
      }
    } else {
      this.cb.onStormDelivery?.(this.stormDelivered);
    }
  }

  setMirrorVisible(active) {
    this.world.mirrorBeam.active = active;
  }

  getMirrorTarget() {
    return this.hasMirrorTarget ? this.mirrorPos : null;
  }
}
