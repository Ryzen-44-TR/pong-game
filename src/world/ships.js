import * as THREE from "three";
import { place, cylinderBetween, glowSprite } from "./parts.js";
import { rand, clamp, TAU, seeded } from "../core/utils.js";

/* ============================================================
   Hava gemileri: Posta Balonu, Bakır Zeplin, Cam Kurye,
   Yıldız Gemisi ve Hayalet Kalyon.
   ============================================================ */

export const SHIP_INFO = {
  balloon: { name: "Posta Balonu", reward: 55, radius: 1.55, ring: 3.4, ringY: 0.3, color: 0xffc46b, unlock: 1, chargeTime: 2.5 },
  zeppelin: { name: "Bakır Zeplin", reward: 78, radius: 1.9, ring: 4.1, ringY: 0.4, color: 0xffc46b, unlock: 2, chargeTime: 2.6 },
  glass: { name: "Cam Kurye", reward: 96, radius: 1.7, ring: 3.8, ringY: 0.3, color: 0x9fe8ff, unlock: 3, chargeTime: 2.3 },
  starship: { name: "Yıldız Gemisi", reward: 122, radius: 2.0, ring: 4.3, ringY: 0.3, color: 0xffe6a0, unlock: 4, chargeTime: 2.8 },
  galleon: { name: "Hayalet Kalyon", reward: 170, radius: 2.2, ring: 4.6, ringY: 0.5, color: 0x9cf5d7, unlock: 5, chargeTime: 3.1, speedMul: 0.88 },
  whale: { name: "Bulut Balinası", reward: 260, radius: 2.9, ring: 5.8, ringY: 0.4, color: 0x9fd8e8, unlock: 6, chargeTime: 3.8, speedMul: 0.72, rare: true },
};

export const SHIP_ORDER = ["balloon", "zeppelin", "glass", "starship", "galleon", "whale"];

function balloonTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#e9ddc2";
  ctx.fillRect(0, 0, 256, 256);
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    if (i % 2 === 0) continue;
    const x = (i / stripes) * 256;
    const g = ctx.createLinearGradient(x, 0, x + 256 / stripes, 0);
    g.addColorStop(0, "#a9503b");
    g.addColorStop(0.5, "#bb6247");
    g.addColorStop(1, "#8f4232");
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 256 / stripes, 256);
  }
  // yatay dikiş bantları
  for (let y = 18; y < 256; y += 34) {
    ctx.fillStyle = "rgba(90,64,40,0.16)";
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = "rgba(255,246,220,0.15)";
    ctx.fillRect(0, y + 2, 256, 1);
  }
  // yıpranma
  const rnd = seeded(12);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 1 + rnd() * 8;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(70,50,30,${rnd() * 0.1})`);
    g.addColorStop(1, "rgba(70,50,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ---------------- gemi modelleri ---------------- */
function buildBalloon(mats, bank) {
  const g = new THREE.Group();
  const envMat = new THREE.MeshStandardMaterial({
    map: balloonTexture(),
    roughness: 0.82,
    metalness: 0.02,
    envMapIntensity: 0.4,
    side: THREE.DoubleSide,
  });
  const profile = [
    [0.06, -1.35], [0.42, -1.2], [0.72, -0.95], [0.92, -0.55], [1.0, 0.05],
    [0.96, 0.6], [0.78, 1.05], [0.5, 1.4], [0.22, 1.58], [0.02, 1.63],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const env = place(new THREE.LatheGeometry(profile, 28), envMat, { pos: [0, 0.45, 0], parent: g });
  env.castShadow = true;

  // sepet
  place(new THREE.CylinderGeometry(0.38, 0.32, 0.5, 10), mats.basket, { pos: [0, -1.55, 0], parent: g });
  place(new THREE.TorusGeometry(0.37, 0.035, 5, 12), mats.woodDark, { pos: [0, -1.32, 0], rot: [Math.PI / 2, 0, 0], parent: g });
  place(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 10), mats.woodDark, { pos: [0, -1.8, 0], parent: g });
  // halatlar
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.3;
    cylinderBetween(
      new THREE.Vector3(Math.cos(a) * 0.78, -0.9, Math.sin(a) * 0.78),
      new THREE.Vector3(Math.cos(a) * 0.34, -1.36, Math.sin(a) * 0.34),
      0.016,
      mats.rope,
      { radial: 4, parent: g }
    );
  }
  // posta çantası
  place(new THREE.BoxGeometry(0.34, 0.3, 0.2), new THREE.MeshStandardMaterial({ color: 0x6c4220, roughness: 0.8 }), {
    pos: [0.38, -1.5, 0.2],
    rot: [0, 0.2, 0.1],
    parent: g,
  });
  place(new THREE.BoxGeometry(0.36, 0.06, 0.22), mats.brassDark, { pos: [0.38, -1.38, 0.2], parent: g });
  // kum torbaları
  for (let i = 0; i < 3; i++) {
    place(new THREE.SphereGeometry(0.11, 8, 6), mats.rope, { pos: [Math.cos(i * 2.1) * 0.44, -1.85, Math.sin(i * 2.1) * 0.44], parent: g });
  }
  // tepe bayrağı
  place(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 5), mats.brassDark, { pos: [0, 1.9, 0], parent: g });
  place(new THREE.PlaneGeometry(0.3, 0.16), new THREE.MeshStandardMaterial({ color: 0xa9503b, side: THREE.DoubleSide }), {
    pos: [0.15, 2.05, 0],
    parent: g,
  });
  // sıcak sepet feneri
  const lamp = glowSprite(bank.glow, 0xffb969, 0.9, 0.7);
  lamp.position.set(0, -1.3, 0.32);
  g.add(lamp);
  const lampCore = place(new THREE.SphereGeometry(0.07, 8, 6), mats.lampCore, { pos: [0, -1.3, 0.3], cast: false, parent: g });
  void lampCore;

  return { group: g, radius: 1.7, centerY: 0.3, ringY: 0.3, ringColor: 0xffc46b, propellers: [] };
}

function buildZeppelin(mats, bank) {
  const g = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(1, 28, 18);
  bodyGeo.scale(2.0, 0.78, 0.78);
  const body = place(bodyGeo, mats.copper, { pos: [0, 0.4, 0], cast: true, parent: g });
  body.name = "body";
  // burun ve kuyruk
  place(new THREE.ConeGeometry(0.55, 1.0, 16), mats.copperDark, {
    pos: [2.35, 0.4, 0],
    rot: [0, 0, -Math.PI / 2],
    parent: g,
  });
  // gövde kuşakları
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    place(new THREE.TorusGeometry(0.785, 0.025, 5, 26), mats.brassDark, {
      pos: [x, 0.4, 0],
      rot: [0, Math.PI / 2, 0],
      parent: g,
    });
  }
  // kuyruk yüzgeçleri
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const fin = place(new THREE.BoxGeometry(0.9, 0.75, 0.04), mats.copperDark, {
      pos: [-1.85, 0.4 + Math.sin(a) * 0.65, Math.cos(a) * 0.65],
      rot: [a, 0, 0],
      parent: g,
    });
    fin.scale.set(1, 1, 1);
  }
  // gondol
  place(new THREE.CapsuleGeometry(0.28, 0.9, 6, 10), mats.brassDark, { pos: [0.15, -0.5, 0], rot: [0, 0, Math.PI / 2], parent: g });
  for (let i = 0; i < 4; i++) {
    place(new THREE.BoxGeometry(0.12, 0.12, 0.02), mats.windowWarm, { pos: [-0.45 + i * 0.32, -0.48, 0.275], cast: false, parent: g });
  }
  // asma desteği
  for (const x of [-0.5, 0.6]) {
    cylinderBetween(new THREE.Vector3(x, -0.24, 0), new THREE.Vector3(x, -0.32, 0), 0.02, mats.iron, { radial: 4, parent: g });
  }
  // pervaneler
  const props = [];
  for (const [i, x] of [[0, -0.9], [1, 0.9]]) {
    const holder = new THREE.Group();
    holder.position.set(x, -0.15, 0.82);
    holder.name = `prop${i}`;
    g.add(holder);
    const hub = place(new THREE.SphereGeometry(0.06, 6, 5), mats.brass, { parent: holder });
    void hub;
    for (let b = 0; b < 3; b++) {
      place(new THREE.BoxGeometry(0.05, 0.42, 0.02), mats.brassDark, {
        pos: [0, 0, 0],
        rot: [0, 0, (b / 3) * TAU],
        parent: holder,
      });
    }
    props.push(holder);
    // pervanenin diğer tarafı
    const holder2 = holder.clone();
    holder2.position.z = -0.82;
    holder2.name = `prop${i}b`;
    g.add(holder2);
    props.push(holder2);
  }
  // üst fener
  place(new THREE.SphereGeometry(0.07, 8, 6), mats.lampCore, { pos: [0, 1.18, 0], cast: false, parent: g });
  const glow = glowSprite(bank.glow, 0xffb45f, 1.0, 0.6);
  glow.position.set(0, 1.18, 0);
  g.add(glow);
  return { group: g, radius: 2.0, centerY: 0.4, ringY: 0.4, ringColor: 0xffc46b, propellers: props };
}

function buildGlass(mats, bank) {
  const g = new THREE.Group();
  const orb = place(new THREE.SphereGeometry(0.82, 24, 18), mats.shipGlass, { pos: [0, 0.35, 0], cast: false, parent: g });
  orb.renderOrder = 2;
  const core = place(new THREE.IcosahedronGeometry(0.33, 1), mats.crystalCore, { pos: [0, 0.35, 0], cast: false, parent: g });
  core.name = "core";
  // pirinç çerçeve
  for (const rot of [[0, 0, 0], [Math.PI / 2, 0, 0], [0, 0, Math.PI / 2]]) {
    place(new THREE.TorusGeometry(0.82, 0.025, 5, 30), mats.brass, {
      pos: [0, 0.35, 0],
      rot,
      parent: g,
    });
  }
  // kanatlar
  for (const s of [-1, 1]) {
    const wing = place(new THREE.BoxGeometry(1.3, 0.05, 0.7), mats.brass, {
      pos: [-0.15, 0.1, s * 1.0],
      rot: [s * 0.16, s * 0.22, 0],
      parent: g,
    });
    wing.scale.set(1, 1, 1);
    place(new THREE.BoxGeometry(0.8, 0.02, 0.4), mats.shipGlass, {
      pos: [-0.15, 0.14, s * 1.05],
      rot: [s * 0.16, s * 0.22, 0],
      cast: false,
      parent: g,
    });
    place(new THREE.SphereGeometry(0.06, 6, 5), mats.lampCore, { pos: [-0.15, 0.1, s * 1.4], cast: false, parent: g });
  }
  // kargo
  place(new THREE.BoxGeometry(0.44, 0.4, 0.38), mats.basket, { pos: [0, -0.9, 0], parent: g });
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      cylinderBetween(new THREE.Vector3(s * 0.22, -0.68, t * 0.2), new THREE.Vector3(s * 0.4, -0.38, t * 0.35), 0.012, mats.rope, { radial: 4, parent: g });
    }
  }
  // itici
  const thruster = glowSprite(bank.glow, 0x7fe6ff, 1.5, 0.5);
  thruster.position.set(-0.85, 0.32, 0);
  g.add(thruster);
  // uçuşan kristal parçacığı
  const spark = glowSprite(bank.spark, 0xcdf7ff, 0.5, 0.75);
  spark.position.set(0.6, 0.9, 0.3);
  g.add(spark);
  return { group: g, radius: 1.8, centerY: 0.3, ringY: 0.3, ringColor: 0x9fe8ff, propellers: [], core };
}

function buildStarship(mats, bank) {
  const g = new THREE.Group();
  // gövde
  const hull = place(new THREE.CapsuleGeometry(0.35, 1.7, 7, 14), mats.woodDark, {
    pos: [0, 0.1, 0],
    rot: [0, 0, Math.PI / 2],
    parent: g,
  });
  hull.scale.set(1, 1, 0.8);
  // alt omurga
  place(new THREE.BoxGeometry(2.3, 0.12, 0.16), mats.brass, { pos: [0, -0.18, 0], parent: g });
  // burun
  place(new THREE.ConeGeometry(0.34, 0.9, 10), mats.brass, { pos: [1.55, 0.1, 0], rot: [0, 0, -Math.PI / 2], parent: g });
  // kıç
  place(new THREE.ConeGeometry(0.36, 0.5, 10), mats.brassDark, { pos: [-1.35, 0.12, 0], rot: [0, 0, Math.PI / 2], parent: g });
  // direk
  place(new THREE.CylinderGeometry(0.035, 0.05, 2.0, 7), mats.woodDark, { pos: [-0.1, 1.05, 0], parent: g });
  // yıldız yelkeni
  const sailGeo = new THREE.PlaneGeometry(1.5, 1.4, 10, 8);
  const sailPos = sailGeo.attributes.position;
  for (let i = 0; i < sailPos.count; i++) {
    const x = sailPos.getX(i);
    const y = sailPos.getY(i);
    sailPos.setZ(i, Math.cos(x * 1.9) * 0.16 + (y + 0.7) * 0.05);
  }
  sailGeo.computeVertexNormals();
  const sail = place(sailGeo, mats.sailGlow, { pos: [-0.1, 1.5, 0], rot: [0, 0.1, 0], cast: false, parent: g });
  sail.renderOrder = 2;
  // yelken çubuğu
  place(new THREE.BoxGeometry(1.55, 0.04, 0.04), mats.brassDark, { pos: [-0.1, 0.86, 0.1], parent: g });
  // yan dengeleyiciler
  for (const s of [-1, 1]) {
    place(new THREE.CapsuleGeometry(0.12, 0.9, 5, 8), mats.brass, {
      pos: [-0.3, 0.0, s * 0.9],
      rot: [0, 0, Math.PI / 2],
      parent: g,
    });
    for (const x of [-0.7, 0.1]) {
      place(new THREE.BoxGeometry(0.6, 0.04, 0.04), mats.brassDark, { pos: [x, 0.1, s * 0.55], rot: [0, s * 0.55, 0], parent: g });
    }
  }
  // yıldız fenerleri
  const lanternPositions = [[0.9, 0.35, 0], [-0.9, 0.2, 0], [-0.1, 2.15, 0]];
  for (const [x, y, z] of lanternPositions) {
    place(new THREE.OctahedronGeometry(0.09, 0), mats.starGold, { pos: [x, y, z], cast: false, parent: g });
    const gl = glowSprite(bank.spark, 0xffe2a0, 0.55, 0.7);
    gl.position.set(x, y, z);
    g.add(gl);
  }
  const halo = glowSprite(bank.glow, 0xffd48a, 2.4, 0.32);
  halo.position.set(-0.9, 0.1, 0);
  g.add(halo);
  return { group: g, radius: 2.1, centerY: 0.3, ringY: 0.3, ringColor: 0xffe6a0, propellers: [], sail };
}

function buildGalleon(mats, bank) {
  const g = new THREE.Group();
  const hullGeo = new THREE.BoxGeometry(2.7, 0.85, 1.15, 6, 2, 3);
  const hp = hullGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i);
    const y = hp.getY(i);
    const z = hp.getZ(i);
    const taper = 1 - Math.pow(Math.abs(x) / 1.5, 2) * 0.42;
    hp.setZ(i, z * taper);
    hp.setY(i, y + (x > 0.8 ? 0.22 : 0) + (x < -0.9 ? 0.14 : 0) - (Math.abs(z) > 0.35 && y < 0 ? 0.18 : 0));
  }
  hullGeo.computeVertexNormals();
  const hull = place(hullGeo, mats.ghost, { pos: [0, 0.05, 0], cast: false, parent: g });
  hull.renderOrder = 2;
  // güverte
  place(new THREE.BoxGeometry(2.3, 0.1, 0.9), mats.ghost, { pos: [0, 0.48, 0], cast: false, parent: g });
  // kıç kasara
  place(new THREE.BoxGeometry(0.7, 0.55, 0.85), mats.ghost, { pos: [-1.0, 0.72, 0], cast: false, parent: g });
  place(new THREE.BoxGeometry(0.8, 0.06, 0.95), mats.ghost, { pos: [-1.0, 1.0, 0], cast: false, parent: g });
  // pruva direği
  place(new THREE.CylinderGeometry(0.03, 0.05, 1.4, 6), mats.ghost, { pos: [1.45, 0.8, 0], rot: [0, 0, -0.5], cast: false, parent: g });
  // üç direk + yelken
  const masts = [
    { x: -0.55, h: 2.3, sailW: 1.4, sailH: 1.1, y: 1.4 },
    { x: 0.25, h: 2.6, sailW: 1.55, sailH: 1.25, y: 1.55 },
    { x: 1.0, h: 2.0, sailW: 1.1, sailH: 0.95, y: 1.25 },
  ];
  const rnd = seeded(17);
  for (const m of masts) {
    place(new THREE.CylinderGeometry(0.035, 0.05, m.h, 6), mats.ghost, { pos: [m.x, 0.5 + m.h / 2, 0], cast: false, parent: g });
    const sailGeo = new THREE.PlaneGeometry(m.sailW, m.sailH, 8, 6);
    const sp = sailGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i);
      const y = sp.getY(i);
      sp.setZ(i, Math.sin((x / m.sailW + 0.5) * Math.PI) * 0.14 + Math.sin(y * 4 + rnd()) * 0.02);
    }
    sailGeo.computeVertexNormals();
    const sail = place(sailGeo, mats.ghostSail, { pos: [m.x, 0.5 + m.y, 0.06], cast: false, parent: g });
    sail.renderOrder = 3;
    // seren
    place(new THREE.BoxGeometry(m.sailW + 0.25, 0.035, 0.035), mats.ghost, {
      pos: [m.x, 0.5 + m.y + m.sailH / 2, 0.06],
      cast: false,
      parent: g,
    });
    // halatlar
    for (const s of [-1, 1]) {
      cylinderBetween(
        new THREE.Vector3(m.x - m.sailW / 2, 0.5 + m.y - m.sailH / 2, 0.06),
        new THREE.Vector3(m.x, 0.5 + m.h - 0.1, 0),
        0.008,
        mats.ghost,
        { radial: 3, parent: g }
      );
      void s;
    }
  }
  // hayalet sis
  const mist = glowSprite(bank.smoke, 0x8de8cb, 4.6, 0.32, THREE.NormalBlending);
  mist.position.set(0, 0.2, -0.6);
  g.add(mist);
  const mist2 = glowSprite(bank.smoke, 0x7fd8c0, 3.4, 0.25, THREE.NormalBlending);
  mist2.position.set(-0.8, 0.9, 0.4);
  g.add(mist2);
  const aura = glowSprite(bank.glow, 0x6fe8c8, 5.0, 0.32);
  aura.position.set(0, 0.5, 0);
  g.add(aura);

  return { group: g, radius: 2.4, centerY: 0.5, ringY: 0.5, ringColor: 0x9cf5d7, propellers: [], ghost: true, mist, mist2, aura };
}


/* ---------------- bulut balinası ---------------- */
function whaleTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#6d88ac");
  grad.addColorStop(0.5, "#8ca6c4");
  grad.addColorStop(0.76, "#bfc4bd");
  grad.addColorStop(1, "#e7dcc2");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const rnd = seeded(77);
  for (let i = 0; i < 110; i++) {
    const x = rnd() * 256;
    const y = rnd() * 170;
    const r = 1 + rnd() * 8;
    ctx.fillStyle = `rgba(48,64,92,${0.04 + rnd() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rnd() * 0.5), rnd() * TAU, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 24; i++) {
    const x = rnd() * 256;
    ctx.strokeStyle = `rgba(236,231,214,${0.03 + rnd() * 0.07})`;
    ctx.lineWidth = 1 + rnd() * 3;
    ctx.beginPath();
    ctx.moveTo(x, 130 + rnd() * 70);
    ctx.quadraticCurveTo(x + 20, 180 + rnd() * 30, x - 10, 240);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function buildWhale(mats, bank) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: whaleTexture(),
    roughness: 0.62,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x7189a9, roughness: 0.78, metalness: 0.02 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xd9cdb1, roughness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f141d, roughness: 0.35, metalness: 0.1 });

  const body = place(new THREE.SphereGeometry(1, 30, 20), bodyMat, {
    pos: [0, 0.42, 0], scale: [2.9, 1.16, 1.04], parent: g,
  });
  body.name = "whaleBody";
  // alt çene / karın
  place(new THREE.SphereGeometry(1, 20, 14), bellyMat, {
    pos: [1.3, -0.2, 0], scale: [1.4, 0.52, 0.82], cast: false, parent: g,
  });
  // gözler ve kaş çıkıntıları
  for (const s of [-1, 1]) {
    place(new THREE.SphereGeometry(0.1, 10, 8), darkMat, {
      pos: [2.18, 0.62, s * 0.73], cast: false, parent: g,
    });
    place(new THREE.SphereGeometry(1, 10, 8), finMat, {
      pos: [2.06, 0.8, s * 0.78], scale: [0.24, 0.09, 0.15], cast: false, parent: g,
    });
  }
  // hava deliği + serpinti
  place(new THREE.SphereGeometry(0.07, 8, 6), mats.iron, { pos: [0.72, 1.5, 0], cast: false, parent: g });
  const spout = glowSprite(bank.glow, 0xcfe8ff, 1.3, 0.2);
  spout.position.set(0.72, 1.82, 0);
  g.add(spout);

  // pirinç koşum ve sarkıt fener
  place(new THREE.TorusGeometry(1.07, 0.035, 6, 36), mats.brass, {
    pos: [0, 0.42, 0], rot: [0, Math.PI / 2, 0], scale: [0.99, 1.12, 1], parent: g,
  });
  place(new THREE.TorusGeometry(0.95, 0.025, 5, 30), mats.brassDark, {
    pos: [-1.45, 0.42, 0], rot: [0, Math.PI / 2, 0], scale: [1, 1.05, 1], parent: g,
  });
  place(new THREE.CylinderGeometry(0.3, 0.24, 0.42, 10), mats.brassDark, { pos: [0, -0.95, 0], parent: g });
  place(new THREE.SphereGeometry(0.09, 8, 6), mats.lampCore, { pos: [0, -1.19, 0], cast: false, parent: g });
  const lamp = glowSprite(bank.glow, 0xffc46b, 1.5, 0.55);
  lamp.position.set(0, -1.19, 0);
  g.add(lamp);
  for (const s of [-1, 1]) {
    cylinderBetween(
      new THREE.Vector3(s * 0.55, 0.02, 0),
      new THREE.Vector3(s * 0.22, -0.74, 0),
      0.014,
      mats.rope,
      { radial: 4, parent: g }
    );
  }

  // yan yüzgeçler
  const fins = [];
  for (const s of [-1, 1]) {
    const holder = new THREE.Group();
    holder.position.set(0.35, -0.3, s * 0.9);
    holder.name = `whaleFin${s}`;
    g.add(holder);
    place(new THREE.SphereGeometry(1, 12, 8), finMat, {
      pos: [0, -0.04, s * 0.5], scale: [0.9, 0.1, 0.62], rot: [s * 0.22, 0, 0], parent: holder,
    });
    fins.push(holder);
  }

  // kuyruk
  const tail = new THREE.Group();
  tail.name = "whaleTail";
  tail.position.set(-2.55, 0.4, 0);
  g.add(tail);
  place(new THREE.ConeGeometry(0.46, 0.9, 12), bodyMat, {
    pos: [-0.32, 0, 0], rot: [0, 0, Math.PI / 2], parent: tail,
  });
  for (const s of [-1, 1]) {
    place(new THREE.SphereGeometry(1, 12, 8), finMat, {
      pos: [-0.82, 0, s * 0.6], scale: [0.52, 0.1, 0.78], rot: [0, s * 0.42, 0], parent: tail,
    });
  }

  return {
    group: g, radius: 2.9, centerY: 0.45, ringY: 0.5,
    ringColor: 0x9fd8e8, propellers: [], fins, tail,
  };
}

/* ---------------- şarj halkası ---------------- */
const ringVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ringFragment = /* glsl */ `
  precision highp float;
  uniform float uProgress;
  uniform float uTime;
  uniform vec3 uColor;
  uniform float uVisible;
  uniform float uUrgent;
  uniform float uTimer;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float norm = fract(atan(p.x, p.y) / 6.2831853 + 1.0);
    float ring = smoothstep(0.016, 0.0, abs(r - 0.83));
    float glow = smoothstep(0.16, 0.0, abs(r - 0.83)) * 0.12;
    float arc = smoothstep(0.062, 0.02, abs(r - 0.83)) * step(norm, uProgress);
    float ticks = step(0.78, sin(norm * 6.2831853 * 30.0)) * smoothstep(0.04, 0.0, abs(r - 0.93)) * 0.16;
    float pulse = 0.8 + 0.2 * sin(uTime * 4.0);
    float urgent = step(0.5, uUrgent);
    float timerArc = urgent * step(norm, uTimer) * smoothstep(0.045, 0.0, abs(r - 0.955)) * (0.65 + 0.35 * sin(uTime * 6.0));
    vec3 col = mix(uColor, vec3(1.0, 0.94, 0.78), arc * 0.45);
    col = mix(col, vec3(1.0, 0.55, 0.26), urgent * 0.6);
    float alpha = (ring * 0.28 + glow + arc * 0.8 * pulse + ticks + timerArc * 0.75) * uVisible;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

/* ---------------- filo ---------------- */
export class ShipFleet {
  constructor(mats, bank, camera) {
    this.dockPoint = new THREE.Vector3(5.35, 2.8, 1.45);
    this.mats = mats;
    this.bank = bank;
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = "Hava Gemileri";
    this.ringRoot = new THREE.Group();
    this.ringRoot.name = "Şarj Halkaları";
    this.ships = [];
    this.nextId = 1;
    this.templates = {
      balloon: buildBalloon(mats, bank),
      zeppelin: buildZeppelin(mats, bank),
      glass: buildGlass(mats, bank),
      starship: buildStarship(mats, bank),
      galleon: buildGalleon(mats, bank),
      whale: buildWhale(mats, bank),
    };
    this._quat = new THREE.Quaternion();
  }

  spawn(type, { x, y, z, dir, speed = 1.7, level = 1 }) {
    const info = SHIP_INFO[type];
    const template = this.templates[type];
    const group = template.group.clone(true);
    group.position.set(x, y, z);
    group.rotation.y = dir > 0 ? 0 : Math.PI;
    this.root.add(group);
    const fins = [];
    group.traverse((obj) => {
      if (obj.name && obj.name.startsWith("whaleFin")) fins.push(obj);
    });
    const tail = group.getObjectByName("whaleTail");

    const ringMat = new THREE.ShaderMaterial({
      name: "ChargeRing",
      vertexShader: ringVertex,
      fragmentShader: ringFragment,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(info.color) },
        uVisible: { value: 1 },
        uUrgent: { value: 0 },
        uTimer: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.NormalBlending,
      toneMapped: false,
      fog: false,
    });
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat);
    ring.scale.setScalar(info.ring);
    ring.renderOrder = 30;
    this.ringRoot.add(ring);

    const halo = glowSprite(this.bank.glow, info.color, info.ring * 0.62, 0);
    halo.position.set(0, template.centerY, 0);
    group.add(halo);

    const ship = {
      id: this.nextId++,
      type,
      group,
      ring,
      ringMat,
      halo,
      info,
      radius: info.radius,
      reward: info.reward,
      ringY: template.ringY,
      centerY: template.centerY,
      speed: speed * (info.speedMul || 1) * rand(0.9, 1.1),
      dir,
      baseY: y,
      baseZ: z,
      phase: rand(0, TAU),
      charge: 0,
      lit: 0,
      delivered: false,
      age: 0,
      fade: template.ghost ? 0 : 1,
      fadeTarget: 1,
      ghost: Boolean(template.ghost),
      fadeMats: [],
      propellers: [],
      fins,
      tail,
      chargeTime: info.chargeTime || 2.5,
      removed: false,
      litTimer: 0,
      urgent: false,
      urgentTime: 0,
    };

    // pervaneleri topla
    group.traverse((obj) => {
      if (obj.name && obj.name.startsWith("prop")) ship.propellers.push(obj);
    });

    // hayalet kalyon için malzemeleri kişiselleştir
    if (ship.ghost) {
      const cache = new Map();
      group.traverse((obj) => {
        if (!obj.isMesh && !obj.isSprite) return;
        const fix = (mat) => {
          if (!mat) return mat;
          if (cache.has(mat)) return cache.get(mat);
          const clone = mat.clone();
          clone.transparent = true;
          clone.depthWrite = false;
          const base = mat.opacity ?? 1;
          clone.opacity = 0;
          cache.set(mat, clone);
          ship.fadeMats.push({ mat: clone, base });
          return clone;
        };
        if (Array.isArray(obj.material)) obj.material = obj.material.map(fix);
        else obj.material = fix(obj.material);
      });
    }

    this.ships.push(ship);
    return ship;
  }

  setUrgent(ship, ratio = 1) {
    if (!ship.ringMat) return;
    ship.ringMat.uniforms.uUrgent.value = ship.urgent ? 1 : 0;
    ship.ringMat.uniforms.uTimer.value = Math.max(0, Math.min(1, ratio));
  }

  setCharge(ship, value) {
    ship.charge = Math.max(0, Math.min(1, value));
    ship.ringMat.uniforms.uProgress.value = ship.charge;
    ship.ringMat.uniforms.uVisible.value = ship.delivered ? 0 : 1;
    ship.haloBase = ship.delivered ? 0 : 0.02 + ship.charge * 0.2;
    ship.halo.material.opacity = ship.haloBase;
    ship.halo.scale.setScalar(ship.info.ring * (0.7 + ship.charge * 0.5));
  }

  deliver(ship) {
    if (ship.delivered) return;
    ship.delivered = true;
    ship.returning = true;
    ship.returnT = 0;
    ship.returnDur = 1.55;
    ship.returnFrom = ship.group.position.clone();
    ship.ringMat.uniforms.uVisible.value = 0;
    ship.halo.material.opacity = 0;
  }

  remove(ship) {
    ship.removed = true;
    this.root.remove(ship.group);
    this.ringRoot.remove(ship.ring);
    ship.ring.geometry.dispose();
    ship.ringMat.dispose();
    const idx = this.ships.indexOf(ship);
    if (idx >= 0) this.ships.splice(idx, 1);
  }

  clear() {
    for (const ship of this.ships.slice()) this.remove(ship);
  }

  update(dt, time) {
    for (const ship of this.ships.slice()) {
      ship.age += dt;

      // teslim edilen gemi iskeleye doğru süzülüp küçülür
      if (ship.returning) {
        ship.returnT += dt;
        const k = clamp(ship.returnT / ship.returnDur, 0, 1);
        const e = k * k * (3 - 2 * k);
        ship.group.position.lerpVectors(ship.returnFrom, this.dockPoint, e);
        ship.group.position.y += Math.sin(Math.PI * k) * 2.1;
        ship.group.scale.setScalar(Math.max(0.06, 1 - e * 0.88));
        ship.group.rotation.y += dt * 0.6;
        for (const p of ship.propellers) p.rotation.z += dt * 18;
        if (k >= 1) this.remove(ship);
        continue;
      }

      ship.group.position.x += ship.dir * ship.speed * dt;
      ship.group.position.y = ship.baseY + Math.sin(time * 0.72 + ship.phase) * 0.32;

      // hafif yalpalama
      ship.group.rotation.z = Math.sin(time * 0.9 + ship.phase) * 0.035;
      ship.group.rotation.x = Math.sin(time * 0.6 + ship.phase * 1.4) * 0.025;
      if (ship.dir < 0) ship.group.rotation.x *= -1;

      // pervaneler ve balina yüzgeçleri
      for (const p of ship.propellers) p.rotation.z += dt * 14;
      if (ship.fins) {
        for (const f of ship.fins) {
          const s = f.name.endsWith("-1") ? -1 : 1;
          f.rotation.x = Math.sin(time * 1.25 + ship.phase + (s > 0 ? 0 : 1.1)) * 0.3;
        }
      }
      if (ship.tail) ship.tail.rotation.x = Math.sin(time * 1.02 + ship.phase) * 0.3;

      // hayalet kalyonun sis içinden çıkışı
      if (ship.ghost) {
        const life = ship.age;
        if (ship.delivered) {
          ship.fadeTarget = 1;
        } else if (life < 2.2) {
          ship.fadeTarget = life / 2.2;
        } else {
          ship.fadeTarget = 1;
        }
        // ekran kenarına yaklaşınca sönükleş
        const edge = 18 - Math.abs(ship.group.position.x);
        if (edge < 4) ship.fadeTarget = Math.min(ship.fadeTarget, Math.max(0, edge / 4));
        ship.fade += (ship.fadeTarget - ship.fade) * Math.min(1, dt * 2.2);
        for (const fm of ship.fadeMats) fm.mat.opacity = fm.base * ship.fade;
        if (ship.halo) ship.halo.material.opacity = (ship.haloBase ?? 0) * ship.fade;
      }

      // halkayı kameraya çevir
      ship.ring.position.set(ship.group.position.x, ship.group.position.y + ship.ringY, ship.group.position.z + 0.05);
      ship.ring.quaternion.copy(this.camera.quaternion);
      ship.ringMat.uniforms.uTime.value = time;

      // ekrandan çıktı mı?
      if (Math.abs(ship.group.position.x) > 20.5) {
        this.remove(ship);
        if (this.onExit) this.onExit(ship);
      }
    }
  }
}
