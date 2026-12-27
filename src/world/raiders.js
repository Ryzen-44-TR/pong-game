import * as THREE from "three";
import { clamp, damp, rand, TAU } from "../core/utils.js";
import { place, glowSprite, setShadows } from "./parts.js";

/* ============================================================
   Akıncılar: feneri avlamaya gelen karanlık hava araçları.
   - "akinci": hızlı, tek kişilik dalış aracı
   - "bombardiman": ağır, çift gövdeli, daha çok hasar
   - "amiral": her 10. bölümün fırtınasında gelen kalkanlı komuta gemisi
   Fener ışığı üzerlerinde tutulursa düşerler; aksi halde
   fenerin canını yerler.  Bu dosya tamamen kendi kendine
   yeten bir görsel + durum katmanıdır.
   ============================================================ */

const TYPES = {
  akinci: {
    name: "Akıncı",
    hp: 28,
    radius: 1.05,
    damage: 7,
    approach: 3.4,
    cooldown: 2.7,
    life: 19,
    reward: 18,
    color: 0xff5a44,
    body: 0x2a2431,
  },
  bombardiman: {
    name: "Bombardıman",
    hp: 48,
    radius: 1.35,
    damage: 12,
    approach: 4.1,
    cooldown: 3.1,
    life: 22,
    reward: 32,
    color: 0xff8a3c,
    body: 0x30242a,
  },
  amiral: {
    name: "Amiral Akıncı",
    hp: 165,
    radius: 2.15,
    damage: 18,
    approach: 5.0,
    cooldown: 3.5,
    life: 34,
    reward: 110,
    color: 0xff3b2f,
    body: 0x2d1a1c,
    shield: 135,
    maxAttacks: 6,
  },
};

function enemyMaterial(color, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness: 0.62,
    metalness: 0.38,
  });
}

function makeSkiff(bank, bomber = false, amiral = false) {
  const g = new THREE.Group();
  g.name = amiral ? "Amiral Akıncı" : bomber ? "Bombardıman" : "Akıncı";
  const dark = enemyMaterial(0x26212d, 0x2a0808, 0.35);
  const iron = enemyMaterial(0x4a3a3d, 0x180404, 0.5);
  const sail = enemyMaterial(bomber ? 0x5e2426 : 0x7a2a28, 0x2a0404, 0.65);
  const hot = new THREE.MeshStandardMaterial({
    color: 0xffb070,
    emissive: 0xff4a22,
    emissiveIntensity: 2.4,
    roughness: 0.4,
    metalness: 0.1,
  });

  if (bomber) {
    // çift gövde + kargo bombaları
    place(new THREE.CapsuleGeometry(0.5, 2.4, 6, 14), dark, { pos: [-0.72, 0, 0], rot: [0, 0, Math.PI / 2], cast: false, parent: g });
    place(new THREE.CapsuleGeometry(0.5, 2.4, 6, 14), dark, { pos: [0.72, 0, 0], rot: [0, 0, Math.PI / 2], cast: false, parent: g });
    place(new THREE.BoxGeometry(1.75, 0.28, 1.55), iron, { pos: [0, 0.11, 0], cast: false, parent: g });
    for (const s of [-1, 1]) {
      place(new THREE.BoxGeometry(0.16, 1.9, 1.0), sail, { pos: [s * 0.95, 1.0, -0.2], rot: [0.1, 0, s * 0.22], cast: false, parent: g });
    }
    for (const s of [-1, 1]) {
      for (const z of [-0.9, 0.2, 1.25]) {
        place(new THREE.SphereGeometry(0.3, 10, 8), iron, { pos: [0, -0.55, z], scale: [1, 0.9, 1.1], cast: false, parent: g });
        const cap = glowSprite(bank.glow, 0xff6a3a, 0.55, 0.6);
        cap.position.set(0, -0.8, z);
        g.add(cap);
      }
    }
  } else {
    // tek gövde, hançer kanatlar
    place(new THREE.CapsuleGeometry(0.42, 2.0, 6, 12), dark, { rot: [0, 0, Math.PI / 2], cast: false, parent: g });
    place(new THREE.ConeGeometry(0.5, 1.2, 8), iron, { pos: [0, 0, 1.65], rot: [-Math.PI / 2, 0, 0], cast: false, parent: g });
    for (const s of [-1, 1]) {
      place(new THREE.BoxGeometry(1.7, 0.1, 0.52), iron, { pos: [s * 0.88, 0.04, -0.2], rot: [0, s * 0.28, s * -0.13], cast: false, parent: g });
      place(new THREE.BoxGeometry(0.1, 0.9, 0.44), sail, { pos: [s * 1.4, 0.48, -0.35], rot: [0.1, 0, s * 0.2], cast: false, parent: g });
    }
    place(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 8), iron, { pos: [0, 0.85, -0.1], rot: [0, 0, Math.PI / 2], cast: false, parent: g });
  }

  // kırmızı fener / göz
  const eye = new THREE.Mesh(new THREE.SphereGeometry(bomber ? 0.32 : 0.24, 12, 10), hot);
  eye.position.set(0, bomber ? 0.75 : 0.3, 1.05);
  g.add(eye);
  const halo = glowSprite(bank.glow, 0xff5a3a, bomber ? 2.6 : 1.9, 0.75);
  halo.position.copy(eye.position);
  g.add(halo);
  g.userData.eye = eye;
  g.userData.halo = halo;

  // arka itici
  const propeller = place(new THREE.BoxGeometry(0.08, 0.9, 0.12), iron, {
    pos: [0, 0.15, -1.65], cast: false, parent: g,
  });
  propeller.name = "raiderProp";
  for (const s of [-1, 1]) {
    place(new THREE.ConeGeometry(0.13, 0.45, 6), iron, {
      pos: [s * 0.45, -0.05, -1.7], rot: [Math.PI / 2, 0, 0], cast: false, parent: g,
    });
    const tail = glowSprite(bank.glow, 0xff4a2a, 0.65, 0.5);
    tail.position.set(s * 0.45, -0.05, -1.95);
    g.add(tail);
  }

  if (amiral) {
    // amiral zırhları, tacı ve altın mahmuzları
    const gold = enemyMaterial(0xd8a443, 0x3a1404, 0.7);
    place(new THREE.BoxGeometry(1.7, 0.22, 1.7), gold, { pos: [0, 0.38, 0.05], cast: false, parent: g });
    for (const s of [-1, 1]) {
      place(new THREE.ConeGeometry(0.22, 1.35, 5), gold, {
        pos: [s * 0.9, 1.35, -0.35], rot: [0.15, 0, s * 0.28], cast: false, parent: g,
      });
      place(new THREE.BoxGeometry(0.12, 0.8, 0.5), gold, {
        pos: [s * 1.25, 0.12, 0.6], rot: [0, s * 0.2, s * -0.4], cast: false, parent: g,
      });
    }
    const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), gold);
    crown.position.set(0, 1.55, 0.55);
    g.add(crown);
    const crownGlow = glowSprite(bank.glow, 0xffb13a, 1.8, 0.8);
    crownGlow.position.copy(crown.position);
    g.add(crownGlow);
    // amiral kalkanı: ışınla önce bu kırılmalı
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0xffcf6a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });
    const shield = new THREE.Mesh(new THREE.SphereGeometry(2.45, 24, 16), shieldMat);
    shield.position.y = 0.45;
    shield.renderOrder = 14;
    g.add(shield);
    g.userData.shield = shield;
    g.userData.crown = crown;
  }

  setShadows(g, false, false);
  g.scale.setScalar(amiral ? 1.55 : bomber ? 1.1 : 0.92);
  return g;
}

export class AirRaid {
  constructor(bank, scene, target, sparks = null, steam = null) {
    this.bank = bank;
    this.scene = scene;
    this.sparks = sparks;
    this.steam = steam;
    this.target = target || new THREE.Vector3(-1.7, 9.5, -2.3);
    this.group = new THREE.Group();
    this.group.name = "Akıncılar";
    this.tracers = new THREE.Group();
    this.tracers.name = "Akıncı İzleri";
    scene.add(this.group);
    scene.add(this.tracers);
    this.list = [];
    this.nextId = 1;
    this.onAttack = null;
    this.onKilled = null;
    this.onSpawn = null;
    this.onShieldBreak = null;
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._m = new THREE.Vector3();
    this.time = 0;
    this.reduceMotion = false;
  }

  setReducedMotion(on) {
    this.reduceMotion = Boolean(on);
  }

  get count() {
    return this.list.length;
  }

  spawn(type = "akinci", opts = {}) {
    const info = TYPES[type] || TYPES.akinci;
    const amiral = type === "amiral";
    const bomber = type === "bombardiman" || amiral;
    const model = makeSkiff(this.bank, bomber, amiral);
    const side = opts.side ?? (Math.random() < 0.5 ? -1 : 1);
    const off = opts.offset || {};
    const startOffsetX = Number(off.x) || 0;
    const startOffsetY = Number(off.y) || 0;
    const startOffsetZ = Number(off.z) || 0;
    const hoverOffsetX = off.hoverX !== undefined ? Number(off.hoverX) || 0 : startOffsetX * 0.62;
    const hoverOffsetY = off.hoverY !== undefined ? Number(off.hoverY) || 0 : startOffsetY * 0.62;
    const hoverOffsetZ = off.hoverZ !== undefined ? Number(off.hoverZ) || 0 : startOffsetZ * 0.62;
    const start = new THREE.Vector3(
      side * (17 + rand(0, 8)) + startOffsetX,
      this.target.y + rand(5.2, 9.5) + startOffsetY,
      -25 - rand(0, 7) + startOffsetZ,
    );
    const hover = new THREE.Vector3(
      side * rand(3.1, 5.4) + hoverOffsetX,
      this.target.y + rand(2.7, 4.6) + hoverOffsetY,
      -8.6 - rand(0, 2.2) + hoverOffsetZ,
    );
    const tracerMat = new THREE.LineBasicMaterial({
      color: 0xff5a3c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const tracer = new THREE.Line(new THREE.BufferGeometry().setFromPoints([start, this.target]), tracerMat);
    tracer.visible = false;
    tracer.frustumCulled = false;
    this.tracers.add(tracer);

    model.position.copy(start);
    model.lookAt(this.target);
    this.group.add(model);

    const r = {
      id: this.nextId++,
      type: amiral ? "amiral" : type === "bombardiman" ? "bombardiman" : "akinci",
      info,
      group: model,
      radius: info.radius,
      hp: Math.round(info.hp * (opts.hpScale || 1)),
      maxHp: Math.round(info.hp * (opts.hpScale || 1)),
      shield: Math.round((info.shield || 0) * (opts.hpScale || 1)),
      shieldMax: Math.round((info.shield || 0) * (opts.hpScale || 1)),
      shieldMesh: model.userData.shield || null,
      damage: Math.max(3, Math.round(info.damage * (opts.damageScale || 1))),
      reward: info.reward,
      maxAttacks: info.maxAttacks || 4,
      start,
      hover,
      target: this.target,
      age: 0,
      side,
      stage: 0,
      attackTimer: info.approach + rand(0.4, 1.4),
      attackCooldown: 0,
      attacks: 0,
      life: opts.life || info.life,
      alive: true,
      removed: false,
      leaving: false,
      tracer,
      tracerLife: 0,
      hitFlash: 0,
      evade: 0,
      evadeDir: side,
      dodge: 0,
      phase: rand(0, TAU),
      prop: model.getObjectByName("raiderProp"),
      eye: model.userData.eye,
      halo: model.userData.halo,
      home: model.position.clone(),
    };
    this.list.push(r);
    this.onSpawn?.(r);
    return r;
  }

  /** Işın demetinin akıncıya değip değmediğini bulur. */
  hitTest(origin, dir, maxDist = 26) {
    let best = null;
    let bestT = Infinity;
    for (const r of this.list) {
      if (!r.alive || r.leaving) continue;
      const v = this._v.copy(r.group.position).sub(origin);
      v.y += 0.35;
      const t = v.dot(dir);
      if (t < 1.2 || t > maxDist) continue;
      const perp = this._v2.copy(dir).multiplyScalar(t).sub(v).length();
      if (perp < r.radius + 0.55 && t < bestT) {
        bestT = t;
        best = r;
      }
    }
    return best;
  }

  damage(r, amount) {
    if (!r || !r.alive) return false;
    let remaining = Math.max(0, Number(amount) || 0);
    r.hitFlash = 0.18;
    // ışık altında kalınca yana kaçma manevrası
    r.evade = Math.max(r.evade || 0, 0.85);
    r.evadeDir = r.evadeDir || r.side || 1;
    if (r.shield > 0) {
      const absorbed = Math.min(r.shield, remaining);
      r.shield -= absorbed;
      remaining -= absorbed;
      r.shieldFlash = 0.22;
      if (r.shield <= 0) {
        r.shield = 0;
        if (r.shieldMesh) r.shieldMesh.visible = false;
        this.onShieldBreak?.(r);
      }
      if (remaining <= 0) return false;
    }
    r.hp -= remaining;
    if (r.hp > 0) return false;
    this.kill(r);
    return true;
  }

  kill(r) {
    if (!r.alive) return;
    r.alive = false;
    const p = r.group.position.clone();
    this.sparks?.emit(p, {
      count: 34, color: new THREE.Color(0xff9a4a), speed: 4.2, spread: 1.1,
      size: [0.14, 0.34], life: [0.5, 1.2], gravity: -2.1, drag: 0.3,
    });
    this.steam?.emit(p, {
      count: 12, color: new THREE.Color(0x2a2027), speed: 1.3, spread: 1.4,
      size: [0.35, 0.9], life: [0.8, 1.8], gravity: 0.6, drag: 1.2,
    });
    r.leaving = true;
    r.removeTimer = 0.5;
    r.group.visible = false;
    r.tracer.visible = false;
    if (r.shieldMesh) r.shieldMesh.visible = false;
    this.onKilled?.(r);
  }

  /** Işın yardımı için hedef listesi. Çağıran tarafın dizisini yeniden kullanır. */
  appendAimTargets(out = []) {
    for (const r of this.list) {
      if (r.alive && !r.leaving) out.push(r);
    }
    return out;
  }

  aimTargets() {
    return this.appendAimTargets([]);
  }

  fire(r) {
    if (!r || r.removed || !r.alive) return;
    r.attacks += 1;
    const from = this._v.copy(r.group.position);
    from.y += 0.4;
    from.z += 1.2;
    const positions = r.tracer.geometry.attributes.position;
    positions.setXYZ(0, from.x, from.y, from.z);
    positions.setXYZ(1, this.target.x, this.target.y, this.target.z);
    positions.needsUpdate = true;
    r.tracer.visible = true;
    r.tracer.material.opacity = 0.95;
    r.tracerLife = 0.32;
    r.hitFlash = Math.max(r.hitFlash, 0.12);
    this.onAttack?.(r);
  }

  update(dt, time) {
    this.time = time;
    const motion = this.reduceMotion ? 0.35 : 1;
    // Geriye doğru gez: _remove() diziden çıkarırken kare başına kopya gerekmesin.
    for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i];
      if (r.removed) continue;
      if (!r.alive) {
        r.removeTimer -= dt;
        if (r.removeTimer <= 0) this._remove(r);
        continue;
      }
      r.age += dt;
      r.attackCooldown = Math.max(0, r.attackCooldown - dt);
      r.hitFlash = Math.max(0, r.hitFlash - dt);

      if (r.age > r.life && !r.leaving) {
        r.leaving = true;
        r.removeTimer = 1.8;
      }

      if (r.leaving) {
        r.removeTimer -= dt;
        r.group.position.y += dt * 3.2;
        r.group.position.z -= dt * 6.5;
        r.group.scale.multiplyScalar(1 - dt * 0.45);
        if (r.removeTimer <= 0) this._remove(r);
        continue;
      }

      // yaklaşma → hedefin önünde canlı bir süzülme
      const approachK = clamp(r.age / r.info.approach, 0, 1);
      const ease = 1 - Math.pow(1 - approachK, 3);
      const bob = Math.sin(time * 1.8 + r.phase) * 0.3 * motion;
      r.group.position.lerpVectors(r.start, r.hover, ease);
      r.group.position.y += bob + Math.sin(time * 0.8 + r.phase) * 0.15 * motion;
      // varış noktasında neredeyse sabit durmak yerine geniş, yavaş bir daire çiz
      r.group.position.x += Math.sin(time * 0.62 + r.phase) * 0.55 * ease * motion;
      r.group.position.y += Math.sin(time * 1.15 + r.phase * 1.7) * 0.22 * ease * motion;
      r.group.position.z += Math.cos(time * 0.58 + r.phase) * 0.4 * ease * motion;

      // ışık altında yana kaç: dodge yumuşakça büyür, ışık gidince geri döner
      r.evade = Math.max(0, (r.evade || 0) - dt);
      r.dodge = damp(r.dodge || 0, r.evade > 0 ? 2.2 : 0, 3.4, dt);
      if (r.dodge > 0.01) {
        const side = r.evadeDir || r.side || 1;
        r.group.position.x += side * r.dodge * (this.reduceMotion ? 0.7 : 1);
        r.group.position.y += Math.sin(time * 8.5 + r.phase) * 0.16 * r.dodge * motion;
        r.group.position.z += Math.cos(time * 7.2 + r.phase) * 0.12 * r.dodge * motion;
      }

      // hedefe bak; hafif dalış saldırısı
      const diveK = r.attackCooldown > 0 && r.attacks > 0 ? Math.sin((1 - r.attackCooldown / r.info.cooldown) * Math.PI) : 0;
      if (diveK > 0) {
        this._m.copy(r.target).sub(r.group.position).normalize();
        r.group.position.addScaledVector(this._m, diveK * 1.25 * motion);
      }
      r.group.lookAt(r.target);
      r.group.rotation.z = Math.sin(time * 1.15 + r.phase) * 0.12 * motion
        - (r.evadeDir || r.side || 1) * (r.dodge / 2.2) * 0.42 * motion;
      r.group.rotation.x += Math.sin(time * 0.9 + r.phase) * 0.03 * motion;

      if (r.prop) r.prop.rotation.z += dt * (22 + (r.dodge || 0) * 14);
      if (r.halo) {
        const pulse = 0.55 + Math.sin(time * 4 + r.phase) * 0.18 + (r.hitFlash > 0 ? 0.35 : 0);
        r.halo.material.opacity = pulse;
      }
      if (r.eye) r.eye.scale.setScalar(1 + (r.hitFlash > 0 ? 0.5 : 0) + Math.sin(time * 5 + r.phase) * 0.08);
      if (r.shieldMesh) {
        r.shieldFlash = Math.max(0, (r.shieldFlash || 0) - dt);
        const ratio = r.shieldMax > 0 ? r.shield / r.shieldMax : 0;
        const visible = r.shield > 0 && r.alive && !r.leaving;
        r.shieldMesh.visible = visible;
        if (visible) {
          r.shieldMesh.material.opacity = 0.1 + ratio * 0.22 + (r.shieldFlash > 0 ? 0.3 : 0) + Math.sin(time * 3.2 + r.phase) * 0.025;
          const pulse = 1 + Math.sin(time * 2.1 + r.phase) * 0.025 + (r.shieldFlash > 0 ? 0.06 : 0);
          r.shieldMesh.scale.setScalar(pulse);
        }
      }

      if (r.tracerLife > 0) {
        r.tracerLife -= dt;
        r.tracer.material.opacity = Math.max(0, r.tracerLife / 0.32) * 0.95;
        if (r.tracerLife <= 0) r.tracer.visible = false;
      }

      // asılı kaldıktan sonra feneri döv
      if (approachK >= 1 && r.attackCooldown <= 0 && r.attacks < (r.maxAttacks || 4)) {
        this.fire(r);
        r.attackCooldown = r.info.cooldown;
        r.attackTimer = r.info.cooldown;
      }
    }
  }

  _remove(r) {
    if (!r || r.removed) return;
    r.removed = true;
    r.alive = false;
    const i = this.list.indexOf(r);
    if (i >= 0) this.list.splice(i, 1);
    this.group.remove(r.group);
    this.tracers.remove(r.tracer);
    r.tracer.geometry.dispose();
    r.tracer.material.dispose();
    r.group.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose?.());
        else o.material?.dispose?.();
      }
    });
  }

  clear() {
    for (const r of this.list.slice()) this._remove(r);
    this.list.length = 0;
  }
}
