import * as THREE from "three";
import { clamp, rand } from "../core/utils.js";
import {
  computeMods, randomShipType, shipGold, shipStars, stormRewards,
} from "./content.js";
import { SHIP_INFO } from "../world/ships.js";

/* ============================================================
   Oynanış: gemi üretimi, huzme isabeti, şarj, teslimat,
   fırtına sayacı ve bölüm tamamlama.
   ============================================================ */

const GOLD = new THREE.Color(0xffc45e);
const STAR = new THREE.Color(0x9fe8ff);
const MIRROR = new THREE.Color(0x9fe8ff);
const LOST = new THREE.Color(0xff7a55);

export const COMBO_TIME = 6;
export const URGENT_TIME = 9;
export const SIGNAL_TIME = 4;
export const SIGNAL_COOLDOWN = 18;
export const REQUEST_TIME = 45;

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
    this.reset();
  }

  reset() {
    this.active = false;
    this.clearing = false;
    this.completed = false;
    this.clearTimer = 0;
    this.delivered = 0;
    this.required = 0;
    this.spawnTimer = 1;
    this.passiveAcc = 0;
    this.hudAcc = 0;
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
    this.world.beam.setSignal?.(false);
  }

  start(info) {
    this.reset();
    this.info = info;
    this.level = info.level;
    this.required = info.required;
    this.stormDuration = info.stormDuration || 25;
    this.mods = computeMods(this.state);
    this.world.setStorm(false);
    this.world.beam.setPower(this.mods.beamPower, this.mods.width);
  }

  refreshMods() {
    this.mods = computeMods(this.state);
    this.world.beam.setPower(this.mods.beamPower, this.mods.width);
  }

  activate() {
    if (this.active) return;
    this.active = true;
    this.clearing = false;
    this.completed = false;
    // açılışta bir gemi hemen, ikincisi biraz sonra gelsin
    this.spawnShip(this.info.featured);
    this.featuredSpawned = true;
    this.spawnTimer = 1.1;
    this._rollRequest();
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
    this.request = null;
    this.requestTimer = 0;
    this.world.beam.setSignal?.(false);
    this.world.setStorm(false);
    this.world.mirrorBeam.active = false;
    this.hasMirrorTarget = false;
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
        this.cb.onLevelClear?.(this.info, { delivered: this.delivered, bestCombo: this.bestComboThisLevel });
      }
      return;
    }

    this._updateSpawning(dt);
    this._updateSignal(dt);
    const lit = this._updateCharging(dt);
    this._updateRequest(dt);
    this._updateUrgent(dt);
    this._updateCombo(dt);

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
        });
      }
    }
  }

  _updateUrgent(dt) {
    for (const ship of this.world.fleet.ships.slice()) {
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
    const pool = (this.info.pool || []).filter((t) => t !== "whale" && t !== "galleon");
    const type = pool.length ? randomShipType(pool) : this.info.featured;
    const need = 2;
    this.request = {
      type,
      need,
      done: 0,
      gold: Math.round(60 + this.level * 12 + need * 25),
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
    }
  }

  breakCombo() {
    const previous = this.combo;
    this.combo = 0;
    this.comboTimer = 0;
    return previous;
  }

  _updateSpawning(dt) {
    const maxShips = this.stormStarted ? 4 : 3;
    const alive = this.world.fleet.ships.reduce((n, s) => n + (s.delivered ? 0 : 1), 0);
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
    this.spawnTimer = this.stormStarted ? rand(1.5, 2.7) : rand(2.5, 4.1);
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

    // acil kargo: süresi dolan gemi kaçar, seriyi bozar
    if (!this.info.isStorm && this.level >= 2 && type !== "whale" && Math.random() < 0.2) {
      ship.urgent = true;
      ship.urgentMax = URGENT_TIME;
      ship.urgentTime = URGENT_TIME;
      this.world.fleet.setUrgent(ship, 1);
      this.cb.onUrgent?.(ship);
    }

    this.spawnIndex++;
    return ship;
  }

  _updateCharging(dt) {
    const beam = this.world.beam;
    const mods = this.mods;
    const origin = beam.origin;
    const dir = beam.dir;
    const ships = this.world.fleet.ships;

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
      const hitR = (0.68 + t * 0.098 * mods.width) * mods.reach + ship.radius * 0.18;
      ship.inBeam = dist < hitR;
      if (ship.inBeam && dist < best) {
        best = dist;
        primary = ship;
      }
    }

    let lit = false;
    const stormMul = this.stormStarted ? mods.stormFill : 1;
    const signalMul = this.signalTime > 0 ? 1.85 : 1;
    const baseRate = mods.charge * mods.beamPower * stormMul * signalMul;
    const rateFor = (ship) => baseRate / (ship.chargeTime || 2.5);

    for (const ship of ships) {
      if (ship.delivered || ship.removed) continue;
      if (ship === primary) {
        lit = true;
        ship.charge = Math.min(1, ship.charge + rateFor(ship) * dt);
        ship.litTimer = 0.25;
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
        target.litTimer = 0.2;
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
    this.bestComboThisLevel = Math.max(this.bestComboThisLevel, combo);
    this.state.bestCombo = Math.max(this.state.bestCombo || 0, combo);
    const comboMult = 1 + (combo - 1) * 0.12;
    let gold = Math.round(shipGold(ship.type, this.level, ship.reward, this.mods) * comboMult);
    let stars = shipStars(this.level, this.mods, ship.type === "galleon" || ship.type === "whale");
    const urgent = Boolean(ship.urgent);
    if (urgent) {
      gold = Math.round(gold * 1.5);
      stars += 1;
      ship.urgent = false;
    }
    this.state.coins += gold;
    this.state.stars += stars;
    this.state.delivered += 1;
    this.state.totalGold += gold;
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
    this.delivered += 1;
    this.audio.bell();
    if (stars > 0) this.audio.star();
    this.cb.onDeliver?.(ship, gold, stars, { combo, mult: comboMult, urgent });
    this._progressRequest(ship);

    if (!this.stormStarted) {
      this.cb.onProgress?.(this.delivered, this.required);
      if (this.delivered >= this.required) {
        this.clearing = true;
        this.clearTimer = 1.0;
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
