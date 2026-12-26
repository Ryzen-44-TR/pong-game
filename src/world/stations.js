import * as THREE from "three";
import { place, cylinderBetween, glowSprite } from "./parts.js";
import { rand, TAU } from "../core/utils.js";

/* ============================================================
   Geliştirilebilir istasyonlar:
   Rüzgar Gülü · Kristal Ayna · Yakıt Deposu
   ============================================================ */

export function createWindmill(mats, bank) {
  const group = new THREE.Group();
  group.name = "Rüzgar Gülü";

  // taş ayak
  place(new THREE.CylinderGeometry(1.0, 1.15, 0.22, 10), mats.stoneDark, { pos: [0, 0.11, 0], cast: false, receive: true, parent: group });

  // dört ahşap ayak
  const legTops = [
    [-0.42, 2.45, -0.42],
    [0.42, 2.45, -0.42],
    [0.42, 2.45, 0.42],
    [-0.42, 2.45, 0.42],
  ];
  const foots = [
    [-0.92, 0.2, -0.92],
    [0.92, 0.2, -0.92],
    [0.92, 0.2, 0.92],
    [-0.92, 0.2, 0.92],
  ];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Vector3(...foots[i]);
    const b = new THREE.Vector3(...legTops[i]);
    cylinderBetween(a, b, 0.085, mats.woodDark, { radial: 6, taper: 0.8, parent: group });
  }
  // çapraz destekler
  cylinderBetween(new THREE.Vector3(-0.75, 1.0, -0.75), new THREE.Vector3(0.7, 1.55, 0.7), 0.035, mats.wood, { radial: 5, parent: group });
  cylinderBetween(new THREE.Vector3(0.75, 1.0, -0.75), new THREE.Vector3(-0.7, 1.55, 0.7), 0.035, mats.wood, { radial: 5, parent: group });

  // platform
  place(new THREE.BoxGeometry(1.35, 0.12, 1.35), mats.wood, { pos: [0, 2.46, 0], parent: group });
  place(new THREE.BoxGeometry(1.5, 0.06, 1.5), mats.woodDark, { pos: [0, 2.39, 0], parent: group });
  // korkuluk
  for (const [x, z] of [[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]]) {
    place(new THREE.CylinderGeometry(0.03, 0.035, 0.5, 5), mats.woodDark, { pos: [x, 2.76, z], parent: group });
  }

  // direk
  place(new THREE.CylinderGeometry(0.1, 0.14, 1.15, 8), mats.woodDark, { pos: [0, 3.05, 0], parent: group });
  place(new THREE.SphereGeometry(0.18, 12, 8), mats.brass, { pos: [0, 3.68, 0], parent: group });

  // pervane
  const rotor = new THREE.Group();
  rotor.position.set(0, 3.68, 0.16);
  group.add(rotor);
  const bladeCount = 12;
  const sparGeo = new THREE.BoxGeometry(0.05, 1.35, 0.05);
  sparGeo.translate(0, 0.68, 0);
  const clothGeo = new THREE.BoxGeometry(0.15, 0.95, 0.02);
  clothGeo.translate(0, 0.8, 0.03);
  for (let i = 0; i < bladeCount; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i / bladeCount) * TAU;
    const spar = place(sparGeo, mats.woodDark, { cast: true, parent: holder });
    spar.rotation.y = 0.18;
    const cloth = place(clothGeo, i % 3 === 0 ? mats.sail : mats.sail, { cast: true, parent: holder });
    cloth.rotation.y = 0.28;
    rotor.add(holder);
  }
  // göbek
  place(new THREE.CylinderGeometry(0.2, 0.2, 0.22, 12), mats.brass, { pos: [0, 0, 0.02], rot: [Math.PI / 2, 0, 0], parent: rotor });
  place(new THREE.SphereGeometry(0.09, 10, 8), mats.brassDark, { pos: [0, 0, 0.16], parent: rotor });

  // kuyruk
  const tail = new THREE.Group();
  tail.position.set(0.42, 3.05, -0.4);
  group.add(tail);
  place(new THREE.BoxGeometry(0.04, 0.04, 0.8), mats.woodDark, { pos: [0, 0, -0.4], parent: tail });
  place(new THREE.BoxGeometry(0.02, 0.44, 0.5), mats.sail, { pos: [0, 0.16, -0.72], parent: tail });

  // fener
  const lamp = glowSprite(bank.glow, 0xffcf87, 0.85, 0.85);
  lamp.position.set(0, 2.82, 0.58);
  group.add(lamp);
  const lampGlass = place(new THREE.BoxGeometry(0.12, 0.18, 0.12), mats.lampCore, { pos: [0, 2.8, 0.52], cast: false, parent: group });
  void lampGlass;

  // dönen parçacık ışığı
  const spark = glowSprite(bank.spark, 0xffe0a0, 0.5, 0.8);
  spark.position.set(0.6, 3.3, 0.3);
  group.add(spark);

  let spin = 0;
  let phase = rand(0, 10);
  return {
    group,
    rotor,
    anchor: new THREE.Vector3(0, 3.68, 0),
    lamp,
    spark,
    update(t, dt, ctx = {}) {
      const speed = (ctx.windSpeed ?? 1) * 0.65;
      spin += dt * speed * 1.6;
      rotor.rotation.z = spin;
      spark.position.set(Math.cos(spin * 0.7 + phase) * 0.9, 3.4 + Math.sin(t * 0.8 + phase) * 0.15, Math.sin(spin * 0.7 + phase) * 0.6 + 0.2);
      spark.material.opacity = 0.35 + Math.sin(t * 2.1 + phase) * 0.18;
      lamp.material.opacity = 0.65 + Math.sin(t * 1.7 + phase) * 0.15;
    },
  };
}

export function createMirror(mats, bank) {
  const group = new THREE.Group();
  group.name = "Kristal Ayna";

  // ayaklar
  place(new THREE.CylinderGeometry(0.62, 0.78, 0.16, 12), mats.stoneDark, { pos: [0, 0.08, 0], cast: false, receive: true, parent: group });
  place(new THREE.CylinderGeometry(0.42, 0.52, 0.18, 12), mats.brassDark, { pos: [0, 0.25, 0], parent: group });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    const foot = new THREE.Vector3(Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5);
    const top = new THREE.Vector3(Math.cos(a) * 0.15, 1.0, Math.sin(a) * 0.15);
    cylinderBetween(foot, top, 0.045, mats.brass, { radial: 6, parent: group });
  }
  // boyun
  place(new THREE.CylinderGeometry(0.12, 0.18, 0.75, 10), mats.brass, { pos: [0, 0.85, 0], parent: group });
  place(new THREE.TorusGeometry(0.24, 0.035, 6, 16), mats.brassDark, { pos: [0, 1.18, 0], rot: [Math.PI / 2, 0, 0], parent: group });
  place(new THREE.SphereGeometry(0.15, 12, 8), mats.brass, { pos: [0, 1.24, 0], parent: group });

  // çatal
  const holder = new THREE.Group();
  holder.position.set(0, 1.62, 0);
  holder.rotation.set(-0.34, 0.2, 0);
  group.add(holder);

  const rimBack = place(new THREE.TorusGeometry(0.66, 0.045, 8, 28), mats.brass, { cast: true, parent: holder });
  rimBack.rotation.x = 0.0;
  const rimFront = place(new THREE.TorusGeometry(0.58, 0.025, 6, 24), mats.brassDark, { pos: [0, 0, 0.06], parent: holder });
  void rimFront;

  // kristal mercek — yüzeyi çok yüzlü
  const crystalGeo = new THREE.IcosahedronGeometry(0.62, 2);
  crystalGeo.scale(1, 1.05, 0.34);
  const crystal = place(crystalGeo, mats.crystal, { cast: false, parent: holder });
  const core = place(new THREE.IcosahedronGeometry(0.26, 1), mats.crystalCore, { cast: false, parent: holder });
  core.position.z = 0.03;

  const halo = glowSprite(bank.glow, 0x9be8ff, 2.2, 0.55);
  holder.add(halo);
  halo.position.z = 0.18;

  const spark = glowSprite(bank.spark, 0xd8f8ff, 0.6, 0.7);
  holder.add(spark);
  spark.position.set(0.42, 0.3, 0.2);

  // destek kolları
  cylinderBetween(new THREE.Vector3(-0.2, 1.18, 0), new THREE.Vector3(-0.55, 1.62, 0), 0.03, mats.brass, { radial: 5, parent: group });
  cylinderBetween(new THREE.Vector3(0.2, 1.18, 0), new THREE.Vector3(0.55, 1.62, 0), 0.03, mats.brass, { radial: 5, parent: group });

  const origin = new THREE.Vector3(0, 1.62, 0);
  return {
    group,
    holder,
    crystal,
    halo,
    anchor: origin,
    update(t, dt) {
      crystal.rotation.y += dt * 0.22;
      core.rotation.y -= dt * 0.4;
      const pulse = 0.38 + Math.sin(t * 1.8) * 0.12;
      halo.scale.setScalar(2.0 + Math.sin(t * 1.3) * 0.2);
      halo.material.opacity = pulse;
      spark.material.opacity = 0.5 + Math.sin(t * 3.1 + 1.2) * 0.25;
      spark.position.y = 0.3 + Math.sin(t * 1.1) * 0.18;
    },
  };
}

export function createFuelDepot(mats, bank) {
  const group = new THREE.Group();
  group.name = "Yakıt Deposu";

  // taş taban
  place(new THREE.CylinderGeometry(1.1, 1.25, 0.22, 10), mats.stoneDark, { pos: [0, 0.11, 0], cast: false, receive: true, parent: group });
  place(new THREE.BoxGeometry(1.5, 0.16, 1.1), mats.woodDark, { pos: [0, 0.28, 0], receive: true, parent: group });

  // ana tank (kapsül)
  const tank = place(new THREE.CapsuleGeometry(0.62, 0.95, 8, 18), mats.brass, { pos: [0, 1.25, 0], parent: group });
  tank.rotation.z = 0.02;
  // kuşaklar
  for (const y of [0.86, 1.25, 1.64]) {
    place(new THREE.TorusGeometry(0.63, 0.035, 6, 24), mats.brassDark, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], parent: group });
  }
  // perçinler
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const y = i % 2 ? 1.02 : 1.46;
    place(new THREE.SphereGeometry(0.025, 5, 4), mats.brassDark, {
      pos: [Math.cos(a) * 0.63, y, Math.sin(a) * 0.63],
      cast: false,
      parent: group,
    });
  }
  // üst kapak + supap
  place(new THREE.CylinderGeometry(0.2, 0.26, 0.16, 10), mats.brassDark, { pos: [0, 1.96, 0], parent: group });
  place(new THREE.SphereGeometry(0.08, 8, 6), mats.brass, { pos: [0, 2.08, 0], parent: group });

  // basınç göstergesi (öne bakar)
  const gauge = new THREE.Group();
  gauge.position.set(0.18, 1.32, 0.62);
  group.add(gauge);
  place(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 16), mats.brassDark, { rot: [Math.PI / 2, 0, 0], parent: gauge });
  const face = place(new THREE.CircleGeometry(0.19, 20), new THREE.MeshStandardMaterial({
    color: 0xf5e6c6,
    roughness: 0.5,
    emissive: 0xffd79a,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
  }), { pos: [0, 0, 0.05], cast: false, parent: gauge });
  void face;
  const needleGeo = new THREE.BoxGeometry(0.02, 0.16, 0.01);
  needleGeo.translate(0, 0.08, 0);
  const needle = place(needleGeo, mats.iron, { pos: [0, 0, 0.07], cast: false, parent: gauge });

  // supap çarkı
  const wheel = new THREE.Group();
  wheel.position.set(-0.62, 0.92, 0.24);
  wheel.rotation.y = Math.PI / 2;
  group.add(wheel);
  place(new THREE.TorusGeometry(0.18, 0.025, 6, 18), mats.brass, { parent: wheel });
  for (let i = 0; i < 4; i++) {
    place(new THREE.BoxGeometry(0.36, 0.02, 0.02), mats.brassDark, { rot: [0, 0, (i / 4) * Math.PI], parent: wheel });
  }
  place(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 6), mats.brass, { rot: [0, 0, Math.PI / 2], parent: wheel });

  // borular
  const pipeMat = mats.brassDark;
  place(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), pipeMat, { pos: [0.62, 0.72, 0.14], rot: [0, 0, 0.5], parent: group });
  place(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 8), pipeMat, { pos: [0.92, 0.45, 0.14], rot: [0, 0, Math.PI / 2], parent: group });
  place(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10), pipeMat, { pos: [1.2, 0.45, 0.14], rot: [0, 0, Math.PI / 2], parent: group });

  // ateş kutusu
  const firebox = new THREE.Group();
  firebox.position.set(-0.42, 0.42, 0.42);
  group.add(firebox);
  place(new THREE.BoxGeometry(0.55, 0.52, 0.48), mats.iron, { receive: true, parent: firebox });
  const fire = place(new THREE.PlaneGeometry(0.32, 0.24), new THREE.MeshStandardMaterial({
    color: 0xffb14d,
    emissive: 0xff7a1f,
    emissiveIntensity: 2.4,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
  }), { pos: [0, -0.02, 0.25], cast: false, parent: firebox });
  void fire;
  place(new THREE.BoxGeometry(0.62, 0.07, 0.55), mats.brassDark, { pos: [0, 0.29, 0], parent: firebox });

  const fireLight = new THREE.PointLight(0xff8a33, 8, 5, 2);
  fireLight.position.set(-0.42, 0.62, 0.9);
  group.add(fireLight);

  // baca
  place(new THREE.CylinderGeometry(0.09, 0.11, 0.9, 8), mats.ironRust, { pos: [0.45, 0.95, 0.2], parent: group });
  place(new THREE.CylinderGeometry(0.14, 0.12, 0.1, 8), mats.ironRust, { pos: [0.45, 1.42, 0.2], parent: group });

  const smokeOrigin = new THREE.Vector3(0.45, 1.55, 0.2);
  const glow = glowSprite(bank.glow, 0xffa050, 1.4, 0.6);
  glow.position.set(-0.42, 0.45, 0.75);
  group.add(glow);
  glow.scale.set(0.9, 0.6, 1);

  let smokeTimer = 0;
  return {
    group,
    anchor: new THREE.Vector3(0.45, 1.55, 0.2),
    fireLight,
    glow,
    update(t, dt, ctx = {}) {
      needle.rotation.z = -0.8 + Math.sin(t * 0.7) * 0.55 + (ctx.fuelLevel ?? 0) * 0.06;
      const flick = 0.85 + Math.sin(t * 13.1) * 0.08 + Math.sin(t * 7.3) * 0.06;
      fireLight.intensity = (6 + (ctx.fuelLevel ?? 0) * 1.3) * flick;
      glow.material.opacity = 0.4 + flick * 0.14;
      glow.scale.set(0.85 + flick * 0.1, 0.55 + flick * 0.08, 1);
      smokeTimer += dt;
      if (ctx.steamPool && smokeTimer > 0.22) {
        smokeTimer = 0;
        const worldSmoke = group.localToWorld(smokeOrigin.clone());
        ctx.steamPool.emit(worldSmoke, {
          count: 1,
          color: new THREE.Color(0xd8d2c4),
          speed: 0.24,
          spread: 0.15,
          size: [0.25, 0.4],
          life: [2.2, 3.4],
          gravity: 0.18,
          drag: 0.9,
          direction: new THREE.Vector3(0.15, 1, 0.05),
          grow: 2.2,
          fadeIn: 0.03,
        });
      }
    },
    smokeOrigin,
  };
}
