import * as THREE from "three";
import { fbm3, clamp, smoothstep, rand, seeded, TAU } from "../core/utils.js";
import { place, cylinderBetween, tube, glowSprite } from "./parts.js";
import { createWindmill, createMirror, createFuelDepot } from "./stations.js";

/* ============================================================
   Bulut adası: kayalık gövde, yosunlu zirve, taş teras,
   Gökyüzü Feneri, iskele ve çevre eşyaları.
   ============================================================ */

export class Island {
  constructor(bank, mats) {
    this.bank = bank;
    this.mats = mats;
    this.group = new THREE.Group();
    this.group.name = "Bulut Adası";
    this.anchors = {};
    this.animated = {};
    this.motes = [];
    this.windowGlows = [];
    this.windowFlash = 0;
    this.reduceMotion = false;
    this._build();
  }

  /* ---------------- kayalık gövde ---------------- */
  _buildRock() {
    const radial = 44;
    const rows = 16;
    const topR = 7.08;
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];
    const c = new THREE.Color();
    const moss = new THREE.Color(0x5c6b3c);
    const rockCol = new THREE.Color(0x6f665c);

    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const yBase = -9.8 * Math.pow(t, 0.9);
      const profile = Math.pow(1 - t, 0.6) * (0.92 + 0.1 * Math.sin(t * 8.2));
      let baseRadius = topR * profile;
      if (j === rows) baseRadius = 0.1;
      for (let i = 0; i <= radial; i++) {
        const a = (i / radial) * TAU;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const n = fbm3(ca * 2.1 + 4.7, yBase * 0.34, sa * 2.1 - 1.8, 4);
        const n2 = fbm3(ca * 5.5 - 2.2, yBase * 0.9 + 3.3, sa * 5.5, 3);
        let r = baseRadius * (0.9 + n * 0.24 + n2 * 0.08);
        if (j === 0) r = topR;
        let y = yBase + (j === 0 ? 0 : (n - 0.5) * (0.5 + t * 1.7));
        if (j === rows) {
          r = 0.12 + n * 0.16;
          y = -10.6 - n * 1.4;
        }
        positions.push(ca * r, y, sa * r);
        uvs.push((i / radial) * 3.2, (1 - t) * 3.4);

        const topness = smoothstep(0.0, 0.32, 1 - t);
        c.copy(rockCol).lerp(moss, topness * (0.18 + n * 0.34));
        const dark = 0.48 + 0.52 * Math.pow(1 - t, 0.8);
        c.multiplyScalar(dark * (0.86 + n2 * 0.24));
        colors.push(c.r, c.g, c.b);
      }
    }

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < radial; i++) {
        const a = j * (radial + 1) + i;
        const b = a + 1;
        const d = a + radial + 1;
        const e = d + 1;
        indices.push(a, d, b, b, d, e);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, this.mats.stoneRock);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);

    // alt kayalık çıkıntılar
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.8;
      const x = Math.cos(a) * 1.9;
      const z = Math.sin(a) * 1.9;
      const geo2 = new THREE.ConeGeometry(0.9 + rand(0, 0.9), 3.2 + rand(0, 3.8), 7, 3);
      const spike = place(geo2, this.mats.stoneDark, {
        pos: [x, -7.4 - rand(0, 1.8), z],
        rot: [Math.PI + rand(-0.3, 0.3), rand(0, TAU), rand(-0.2, 0.2)],
        cast: true,
        parent: this.group,
      });
      spike.receiveShadow = true;
    }
  }

  /* ---------------- çim ve taş kenar ---------------- */
  _buildCrown() {
    const geo = new THREE.CircleGeometry(7.0, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      const a = Math.atan2(z, x);
      const edge = 1 + (fbm3(Math.cos(a) * 3, 1.2, Math.sin(a) * 3, 3) - 0.5) * 0.03;
      if (r > 6.7) {
        pos.setX(i, x * edge);
        pos.setZ(i, z * edge);
      }
      pos.setY(i, 0.05 + (fbm3(x * 0.35, 0.5, z * 0.35, 3) - 0.5) * 0.07);
    }
    geo.computeVertexNormals();
    const grass = place(geo, this.mats.grass, { pos: [0, 0, 0], cast: false, receive: true, parent: this.group });
    grass.name = "Çim Zemin";

    // taş bordür
    place(new THREE.CylinderGeometry(7.14, 6.92, 0.72, 56, 1, true), this.mats.stoneWall, {
      pos: [0, -0.32, 0],
      receive: true,
      parent: this.group,
    });
    place(new THREE.TorusGeometry(7.04, 0.15, 8, 64), this.mats.stone, {
      pos: [0, 0.0, 0],
      rot: [Math.PI / 2, 0, 0],
      receive: true,
      parent: this.group,
    });
    place(new THREE.TorusGeometry(7.0, 0.1, 6, 64), this.mats.stoneDark, {
      pos: [0, -0.62, 0],
      rot: [Math.PI / 2, 0, 0],
      parent: this.group,
    });
  }

  /* ---------------- üst teras, merdiven, yol ---------------- */
  _buildTerrace() {
    const cx = -0.8;
    const cz = -1.0;
    const terrace = new THREE.Group();
    terrace.position.set(cx, 0, cz);
    this.group.add(terrace);

    // istinat duvarı
    place(new THREE.CylinderGeometry(4.14, 4.52, 1.35, 48, 1, true), this.mats.stoneWall, {
      pos: [0, 0.675, 0],
      receive: true,
      parent: terrace,
    });
    // yüzeydeki taş bloklar
    const blockGeo = new THREE.BoxGeometry(0.86, 0.34, 0.26);
    const rnd = seeded(77);
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * TAU + (rnd() - 0.5) * 0.08;
      const rr = 4.36;
      const y = 0.18 + Math.floor(rnd() * 3) * 0.38;
      place(blockGeo, this.mats.stone, {
        pos: [Math.cos(a) * rr, y, Math.sin(a) * rr],
        rot: [0, -a + Math.PI / 2, 0],
        scale: [0.8 + rnd() * 0.5, 0.8 + rnd() * 0.4, 0.9],
        receive: true,
        parent: terrace,
      });
    }

    // teras zemini
    const topGeo = new THREE.CircleGeometry(4.16, 48);
    topGeo.rotateX(-Math.PI / 2);
    place(topGeo, this.mats.paving, { pos: [0, 1.35, 0], cast: false, receive: true, parent: terrace });
    place(new THREE.TorusGeometry(4.15, 0.1, 6, 56), this.mats.stone, {
      pos: [0, 1.36, 0],
      rot: [Math.PI / 2, 0, 0],
      receive: true,
      parent: terrace,
    });

    // merdiven (dışa doğru iner)
    const stair = new THREE.Group();
    stair.position.set(2.9, 0, 2.15);
    stair.rotation.y = 0.72;
    this.group.add(stair);
    for (let i = 0; i < 7; i++) {
      const y = 1.22 - i * 0.185;
      place(new THREE.BoxGeometry(1.55, 0.2, 0.48), this.mats.paving, {
        pos: [0, Math.max(0.1, y), i * 0.4],
        receive: true,
        parent: stair,
      });
      place(new THREE.BoxGeometry(1.62, Math.max(0.1, y), 0.1), this.mats.stoneDark, {
        pos: [0, Math.max(0.05, y) / 2, i * 0.4 + 0.18],
        cast: false,
        receive: true,
        parent: stair,
      });
    }
    // merdiven yan duvarları
    for (const sx of [-0.88, 0.88]) {
      place(new THREE.BoxGeometry(0.18, 0.7, 2.9), this.mats.stoneWall, {
        pos: [sx, 0.7, 1.1],
        rot: [-0.32, 0, 0],
        receive: true,
        parent: stair,
      });
    }

    // taş yol
    const pathMat = this.mats.paving;
    const pathPts = [
      [3.5, 3.0], [4.05, 3.6], [4.6, 4.05], [5.2, 4.35], [5.7, 4.0],
    ];
    pathPts.forEach(([x, z], i) => {
      place(new THREE.BoxGeometry(1.35, 0.08, 0.62), pathMat, {
        pos: [x, 0.09, z],
        rot: [0, -0.35 + i * 0.28, 0],
        scale: [0.9, 1, 0.9 + (i % 2) * 0.15],
        receive: true,
        parent: this.group,
      });
    });

    // teras altındaki kemerli kapı
    const doorGroup = new THREE.Group();
    doorGroup.position.set(0.4, 0, 4.26);
    terrace.add(doorGroup);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x2b1a0d, roughness: 0.8, metalness: 0.1 });
    place(new THREE.BoxGeometry(0.95, 1.15, 0.26), doorMat, { pos: [0, 0.62, 0], receive: true, parent: doorGroup });
    place(new THREE.TorusGeometry(0.475, 0.085, 6, 18, Math.PI), this.mats.stone, {
      pos: [0, 1.2, 0.03],
      parent: doorGroup,
    });
    place(new THREE.BoxGeometry(0.17, 1.35, 0.32), this.mats.stone, { pos: [-0.56, 0.7, 0.02], parent: doorGroup });
    place(new THREE.BoxGeometry(0.17, 1.35, 0.32), this.mats.stone, { pos: [0.56, 0.7, 0.02], parent: doorGroup });
    const doorGlow = glowSprite(this.bank.glow, 0xffb35c, 1.1, 0.35);
    doorGlow.position.set(0, 0.7, 0.22);
    doorGroup.add(doorGlow);
    // kapı feneri
    this._lampPost(doorGroup, 0.95, 1.25, 0.12, 0.55);

    this.terrace = terrace;
  }

  /* ---------------- Gökyüzü Feneri ---------------- */
  _buildLighthouse() {
    const lh = new THREE.Group();
    lh.position.set(-1.7, 1.34, -2.3);
    lh.name = "Gökyüzü Feneri";
    this.group.add(lh);
    this.lighthouse = lh;

    // basamak ve kaide
    place(new THREE.CylinderGeometry(2.32, 2.5, 0.16, 24), this.mats.stoneDark, {
      pos: [0, 0.08, 0],
      receive: true,
      parent: lh,
    });
    place(new THREE.CylinderGeometry(1.98, 2.18, 0.52, 24), this.mats.stoneWarm, {
      pos: [0, 0.42, 0],
      receive: true,
      parent: lh,
    });

    // kule profili
    const profile = [
      [1.62, 0.0], [1.6, 0.12], [1.56, 0.55], [1.48, 1.5], [1.4, 2.45],
      [1.31, 3.4], [1.23, 4.35], [1.15, 5.05], [1.21, 5.18], [1.12, 5.42],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const towerGeo = new THREE.LatheGeometry(profile, 36);
    place(towerGeo, this.mats.stone, { pos: [0, 0.66, 0], cast: true, receive: true, parent: lh });

    // taş ve pirinç kuşaklar
    for (const [y, r, mat] of [
      [1.25, 1.51, this.mats.stoneDark],
      [2.55, 1.39, this.mats.brassDark],
      [4.1, 1.25, this.mats.stoneDark],
    ]) {
      place(new THREE.CylinderGeometry(r + 0.035, r + 0.035, 0.13, 36, 1, true), mat, {
        pos: [0, y + 0.66, 0],
        cast: true,
        parent: lh,
      });
    }

    // giriş kapısı
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a2410, roughness: 0.72, metalness: 0.1 });
    place(new THREE.BoxGeometry(0.72, 1.18, 0.16), doorMat, { pos: [0, 0.66 + 0.62, 1.53], receive: true, parent: lh });
    place(new THREE.TorusGeometry(0.37, 0.07, 6, 16, Math.PI), this.mats.stone, {
      pos: [0, 0.66 + 1.21, 1.56],
      parent: lh,
    });
    place(new THREE.BoxGeometry(0.09, 1.28, 0.22), this.mats.stoneWarm, { pos: [-0.42, 0.66 + 0.64, 1.52], parent: lh });
    place(new THREE.BoxGeometry(0.09, 1.28, 0.22), this.mats.stoneWarm, { pos: [0.42, 0.66 + 0.64, 1.52], parent: lh });
    place(new THREE.SphereGeometry(0.035, 8, 6), this.mats.brass, { pos: [0.24, 0.66 + 0.62, 1.63], cast: false, parent: lh });
    const doorGlow = glowSprite(this.bank.glow, 0xffb35c, 0.7, 0.3);
    doorGlow.position.set(0, 0.75, 1.62);
    lh.add(doorGlow);

    // pencereler
    for (const [y, a] of [[2.2, -0.35], [3.3, 0.4], [4.4, -0.15]]) {
      const r = 1.55 - (y / 5.4) * 0.42;
      const g = new THREE.Group();
      g.position.set(Math.sin(a) * r, 0.66 + y, Math.cos(a) * r);
      g.rotation.y = a;
      lh.add(g);
      place(new THREE.BoxGeometry(0.23, 0.42, 0.1), this.mats.stoneDark, { pos: [0, 0, 0.02], cast: false, parent: g });
      place(new THREE.BoxGeometry(0.14, 0.3, 0.1), this.mats.windowWarm, { pos: [0, 0, 0.06], cast: false, parent: g });
      const glow = glowSprite(this.bank.glow, 0xffab4f, 0.45, 0.5);
      glow.position.set(0, 0, 0.12);
      g.add(glow);
      this.windowGlows.push({ glow, base: 0.5, size: 0.45, phase: y * 1.7 });
    }

    // galeri
    place(new THREE.CylinderGeometry(1.82, 1.72, 0.18, 30), this.mats.stoneWarm, {
      pos: [0, 0.66 + 5.5, 0],
      receive: true,
      parent: lh,
    });
    place(new THREE.TorusGeometry(1.78, 0.09, 6, 36), this.mats.brassDark, {
      pos: [0, 0.66 + 5.42, 0],
      rot: [Math.PI / 2, 0, 0],
      parent: lh,
    });
    // destekler
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      cylinderBetween(
        new THREE.Vector3(Math.cos(a) * 1.12, 0.66 + 5.05, Math.sin(a) * 1.12),
        new THREE.Vector3(Math.cos(a) * 1.74, 0.66 + 5.5, Math.sin(a) * 1.74),
        0.045,
        this.mats.brassDark,
        { radial: 5, parent: lh }
      );
    }
    // korkuluk
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU;
      place(new THREE.CylinderGeometry(0.022, 0.028, 0.6, 5), this.mats.iron, {
        pos: [Math.cos(a) * 1.68, 0.66 + 5.84, Math.sin(a) * 1.68],
        parent: lh,
      });
    }
    for (const y of [5.98, 6.1]) {
      place(new THREE.TorusGeometry(1.68, 0.022, 5, 40), this.mats.brassDark, {
        pos: [0, 0.66 + y, 0],
        rot: [Math.PI / 2, 0, 0],
        parent: lh,
      });
    }

    // fener odası tabanı
    place(new THREE.CylinderGeometry(1.28, 1.16, 0.16, 24), this.mats.brass, {
      pos: [0, 0.66 + 6.14, 0],
      parent: lh,
    });

    // cam oda
    const glass = place(new THREE.CylinderGeometry(0.9, 0.9, 1.18, 20, 1, true), this.mats.lanternGlass, {
      pos: [0, 0.66 + 6.8, 0],
      cast: false,
      parent: lh,
    });
    glass.renderOrder = 3;
    // dikmeler
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      place(new THREE.CylinderGeometry(0.028, 0.028, 1.22, 5), this.mats.brass, {
        pos: [Math.cos(a) * 0.9, 0.66 + 6.8, Math.sin(a) * 0.9],
        parent: lh,
      });
    }
    place(new THREE.TorusGeometry(0.9, 0.035, 6, 26), this.mats.brass, {
      pos: [0, 0.66 + 6.24, 0],
      rot: [Math.PI / 2, 0, 0],
      parent: lh,
    });
    place(new THREE.TorusGeometry(0.9, 0.035, 6, 26), this.mats.brass, {
      pos: [0, 0.66 + 7.38, 0],
      rot: [Math.PI / 2, 0, 0],
      parent: lh,
    });

    // kubbe
    place(new THREE.ConeGeometry(1.22, 0.62, 24), this.mats.brass, {
      pos: [0, 0.66 + 7.72, 0],
      parent: lh,
    });
    place(new THREE.SphereGeometry(0.12, 10, 8), this.mats.brass, {
      pos: [0, 0.66 + 8.06, 0],
      parent: lh,
    });
    place(new THREE.CylinderGeometry(0.022, 0.028, 0.5, 6), this.mats.brassDark, {
      pos: [0, 0.66 + 8.34, 0],
      parent: lh,
    });
    place(new THREE.SphereGeometry(0.055, 8, 6), this.mats.starGold, {
      pos: [0, 0.66 + 8.62, 0],
      cast: false,
      parent: lh,
    });
    // rüzgar oku
    const vane = new THREE.Group();
    vane.position.set(0, 0.66 + 8.2, 0);
    lh.add(vane);
    place(new THREE.BoxGeometry(0.62, 0.025, 0.025), this.mats.brass, { parent: vane });
    place(new THREE.ConeGeometry(0.08, 0.18, 4), this.mats.brass, {
      pos: [0.36, 0, 0],
      rot: [0, 0, -Math.PI / 2],
      parent: vane,
    });
    place(new THREE.BoxGeometry(0.2, 0.15, 0.015), this.mats.brass, { pos: [-0.34, 0, 0], parent: vane });
    this.animated.vane = vane;

    // fresnel mercek
    const lensGroup = new THREE.Group();
    lensGroup.position.set(0, 0.66 + 6.82, 0);
    lh.add(lensGroup);
    place(new THREE.CylinderGeometry(0.52, 0.58, 0.92, 16), this.mats.lampCore, { cast: false, parent: lensGroup });
    for (const y of [-0.32, -0.11, 0.11, 0.32]) {
      place(new THREE.TorusGeometry(0.55, 0.04, 5, 18), this.mats.brass, {
        pos: [0, y, 0],
        rot: [Math.PI / 2, 0, 0],
        parent: lensGroup,
      });
    }
    place(new THREE.SphereGeometry(0.16, 12, 8), this.mats.lampCore, { cast: false, parent: lensGroup });
    this.animated.lens = lensGroup;

    const glow = glowSprite(this.bank.glow, 0xffd08a, 1.8, 0.34);
    glow.position.set(0, 0.66 + 6.82, 0);
    lh.add(glow);
    const flare = glowSprite(this.bank.spark, 0xfff0c0, 0.8, 0.42);
    flare.position.set(0, 0.66 + 6.82, 0.5);
    lh.add(flare);
    this.animated.lightGlow = glow;
    this.animated.lightFlare = flare;

    // fener ışığı
    const light = new THREE.PointLight(0xffc27a, 7, 22, 2);
    light.position.set(0, 0.66 + 6.82, 0);
    lh.add(light);
    this.lampLight = light;

    // galeri fenerleri
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      const p = new THREE.Vector3(Math.cos(a) * 1.5, 0.66 + 5.75, Math.sin(a) * 1.5);
      place(new THREE.SphereGeometry(0.075, 8, 6), this.mats.lampCore, { pos: [p.x, p.y, p.z], cast: false, parent: lh });
      const g = glowSprite(this.bank.glow, 0xffb968, 0.65, 0.55);
      g.position.copy(p);
      lh.add(g);
    }

    // ince ve yüksek siluet
    lh.scale.set(0.8, 1.14, 0.8);

    // ışık kaynağı çıpası (grup ölçeğiyle birlikte)
    this.anchors.light = new THREE.Vector3(-1.7, 1.34 + (0.66 + 6.82) * 1.14, -2.3);
  }

  /* ---------------- direkli fener ---------------- */
  _lampPost(parent, x, y, z, height = 1.5) {
    const post = new THREE.Group();
    post.position.set(x, y, z);
    parent.add(post);
    place(new THREE.CylinderGeometry(0.045, 0.06, height, 6), this.mats.iron, { pos: [0, height / 2, 0], parent: post });
    place(new THREE.BoxGeometry(0.22, 0.3, 0.22), this.mats.lampCore, { pos: [0, height + 0.12, 0], cast: false, parent: post });
    place(new THREE.ConeGeometry(0.2, 0.14, 4), this.mats.brass, { pos: [0, height + 0.32, 0], rot: [0, Math.PI / 4, 0], parent: post });
    const glow = glowSprite(this.bank.glow, 0xffbf76, 1.15, 0.65);
    glow.position.set(0, height + 0.12, 0);
    post.add(glow);
    return post;
  }

  /* ---------------- iskele ---------------- */
  _buildDock() {
    const dock = new THREE.Group();
    dock.position.set(5.55, 0.02, 1.55);
    dock.rotation.y = -0.25;
    this.group.add(dock);

    // kirişler
    place(new THREE.BoxGeometry(4.5, 0.18, 0.22), this.mats.woodDark, { pos: [2.05, -0.08, -1.05], parent: dock });
    place(new THREE.BoxGeometry(4.5, 0.18, 0.22), this.mats.woodDark, { pos: [2.05, -0.08, 1.05], parent: dock });

    // kalaslar
    const rnd = seeded(991);
    for (let i = 0; i < 15; i++) {
      place(new THREE.BoxGeometry(0.27, 0.11, 2.36), this.mats.wood, {
        pos: [-0.15 + i * 0.29, 0.02, 0],
        rot: [0, (rnd() - 0.5) * 0.03, 0],
        scale: [1, 1, 0.98 + rnd() * 0.04],
        receive: true,
        parent: dock,
      });
    }

    // ayaklar
    for (const [x, z] of [[0.4, -1.02], [0.4, 1.02], [2.6, -1.02], [2.6, 1.02], [4.1, -0.95], [4.1, 0.95]]) {
      place(new THREE.CylinderGeometry(0.11, 0.14, 4.2, 7), this.mats.woodDark, {
        pos: [x, -2.15, z],
        parent: dock,
      });
      place(new THREE.ConeGeometry(0.13, 0.3, 6), this.mats.stoneDark, {
        pos: [x, 0.12, z],
        parent: dock,
      });
    }
    // çapraz destek
    cylinderBetween(new THREE.Vector3(0.4, -1.2, -1.0), new THREE.Vector3(2.6, -3.0, 1.0), 0.06, this.mats.woodDark, { radial: 5, parent: dock });
    cylinderBetween(new THREE.Vector3(2.6, -1.2, -1.0), new THREE.Vector3(4.1, -3.2, 1.0), 0.06, this.mats.woodDark, { radial: 5, parent: dock });

    // korkuluk
    for (let i = 0; i < 6; i++) {
      const x = 0.2 + i * 0.78;
      place(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 6), this.mats.woodDark, { pos: [x, 0.42, -1.1], parent: dock });
    }
    place(new THREE.BoxGeometry(4.1, 0.07, 0.07), this.mats.wood, { pos: [2.15, 0.74, -1.1], parent: dock });

    // sandık ve varil
    this._crate(dock, 3.1, 0.32, 0.45, 0.62, 0.62);
    this._crate(dock, 3.6, 0.3, -0.35, 0.55, 0.6, 0.4);
    this._barrel(dock, 2.4, 0.34, 0.35, 0.58);
    this._barrel(dock, 1.3, 0.32, 0.5, 0.5);

    // iskele feneri
    const lampPost = this._lampPost(dock, 4.15, 0.06, 0.7, 1.25);
    lampPost.rotation.z = 0.04;

    // halat
    tube([[0.25, 0.75, -1.1], [1.6, 0.68, -1.12], [3.2, 0.72, -1.1], [4.05, 0.75, -1.05]], 0.027, this.mats.rope, {
      tubular: 24,
      radial: 4,
      cast: false,
      parent: dock,
    });

    this.dock = dock;
  }

  _crate(parent, x, y, z, w, h, d = 0.55) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rand(-0.5, 0.5);
    parent.add(g);
    place(new THREE.BoxGeometry(w, h, d), this.mats.wood, { receive: true, parent: g });
    // ahşap çıtalar
    for (const sx of [-w / 2 + 0.04, w / 2 - 0.04]) {
      place(new THREE.BoxGeometry(0.05, h + 0.02, d + 0.02), this.mats.woodDark, { pos: [sx, 0, 0], parent: g });
    }
    for (const sz of [-d / 2 + 0.04, d / 2 - 0.04]) {
      place(new THREE.BoxGeometry(w + 0.02, h + 0.02, 0.045), this.mats.woodDark, { pos: [0, 0, sz], parent: g });
    }
    // pirinç köşe
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        place(new THREE.BoxGeometry(0.08, 0.06, d + 0.03), this.mats.brassDark, {
          pos: [sx * (w / 2 - 0.03), sy * (h / 2 - 0.04), 0],
          cast: false,
          parent: g,
        });
      }
    }
    return g;
  }

  _barrel(parent, x, y, z, h = 0.6) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    place(new THREE.CylinderGeometry(0.22, 0.19, h, 12), this.mats.woodDark, { receive: true, parent: g });
    for (const yy of [-h * 0.32, h * 0.32]) {
      place(new THREE.TorusGeometry(0.215, 0.022, 5, 14), this.mats.iron, {
        pos: [0, yy, 0],
        rot: [Math.PI / 2, 0, 0],
        parent: g,
      });
    }
    place(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), this.mats.wood, { pos: [0, h / 2, 0], parent: g });
    return g;
  }

  /* ---------------- çevre eşyaları ---------------- */
  _buildProps() {
    // sandıklar
    this._crate(this.group, 4.9, 0.32, 0.55, 0.7, 0.62, 0.65);
    this._crate(this.group, 5.4, 0.26, -0.15, 0.5, 0.5, 0.48);
    this._crate(this.group, -3.65, 0.3, 3.0, 0.55, 0.55, 0.5);
    this._barrel(this.group, -3.3, 0.32, 2.35, 0.62);
    this._barrel(this.group, 4.15, 0.3, 2.3, 0.52);
    this._barrel(this.group, -2.2, 0.3, 3.9, 0.5);

    // halat yumağı
    for (let i = 0; i < 3; i++) {
      place(new THREE.TorusGeometry(0.25 + i * 0.015, 0.05, 6, 16), this.mats.rope, {
        pos: [-2.75, 0.28 + i * 0.055, 3.1],
        rot: [Math.PI / 2 + 0.12, 0, 0.25],
        parent: this.group,
      });
    }

    // yaslanmış merdiven
    const ladder = new THREE.Group();
    ladder.position.set(0.9, 0, 3.0);
    ladder.rotation.set(0.28, -0.35, 0.06);
    this.group.add(ladder);
    for (const sx of [-0.24, 0.24]) {
      place(new THREE.BoxGeometry(0.05, 2.2, 0.06), this.mats.woodDark, { pos: [sx, 1.1, 0], parent: ladder });
    }
    for (let i = 0; i < 7; i++) {
      place(new THREE.BoxGeometry(0.5, 0.04, 0.05), this.mats.wood, { pos: [0, 0.25 + i * 0.28, 0], parent: ladder });
    }

    // bayrak direği
    const pole = new THREE.Group();
    pole.position.set(2.35, 1.34, -3.15);
    this.group.add(pole);
    place(new THREE.CylinderGeometry(0.04, 0.055, 2.5, 7), this.mats.brassDark, { pos: [0, 1.25, 0], parent: pole });
    place(new THREE.SphereGeometry(0.075, 8, 6), this.mats.brass, { pos: [0, 2.54, 0], parent: pole });
    const flagGeo = new THREE.PlaneGeometry(1.0, 0.62, 12, 6);
    flagGeo.translate(0.5, 0, 0);
    const flag = place(flagGeo, new THREE.MeshStandardMaterial({
      map: this.bank.flag,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0,
    }), { pos: [0.04, 2.12, 0], parent: pole });
    this.animated.flag = { mesh: flag, base: flagGeo.attributes.position.array.slice() };

    // korkuluk (uçurum kenarı)
    const rail = new THREE.Group();
    rail.position.set(-2.6, 0.05, 4.7);
    rail.rotation.y = 0.15;
    this.group.add(rail);
    for (let i = 0; i < 5; i++) {
      place(new THREE.CylinderGeometry(0.04, 0.05, 0.75, 6), this.mats.woodDark, { pos: [i * 0.8, 0.38, 0], parent: rail });
    }
    place(new THREE.BoxGeometry(3.4, 0.06, 0.06), this.mats.wood, { pos: [1.6, 0.72, 0], parent: rail });
    place(new THREE.BoxGeometry(3.4, 0.05, 0.05), this.mats.wood, { pos: [1.6, 0.42, 0], parent: rail });

    // fener direkleri
    this._lampPost(this.group, -4.35, 0.02, 4.05, 1.15);
    this._lampPost(this.group, 1.35, 0.02, 4.75, 1.0);
    this._lampPost(this.group, -5.15, 0.02, -2.0, 1.05);

    // gözlem teleskobu
    const scope = new THREE.Group();
    scope.position.set(-3.6, 0.04, 4.1);
    this.group.add(scope);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      cylinderBetween(
        new THREE.Vector3(Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28),
        new THREE.Vector3(0, 0.72, 0),
        0.025,
        this.mats.iron,
        { radial: 5, parent: scope }
      );
    }
    const tubeGroup = new THREE.Group();
    tubeGroup.position.set(0, 0.85, 0);
    tubeGroup.rotation.set(-0.4, 0.3, 0.2);
    scope.add(tubeGroup);
    place(new THREE.CylinderGeometry(0.085, 0.055, 0.55, 10), this.mats.brass, { rot: [Math.PI / 2, 0, 0], parent: tubeGroup });
    place(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), this.mats.brassDark, { pos: [0, 0, 0.3], rot: [Math.PI / 2, 0, 0], parent: tubeGroup });
    place(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 10), this.mats.brassDark, { pos: [0, 0, -0.3], rot: [Math.PI / 2, 0, 0], parent: tubeGroup });
  }

  /* ---------------- bitki örtüsü ve kayalar ---------------- */
  _buildScatter() {
    const rnd = seeded(4321);

    // çim tutamları
    const bladeGeo = new THREE.ConeGeometry(0.075, 0.42, 4, 1);
    bladeGeo.translate(0, 0.21, 0);
    const tuftCount = 240;
    const tufts = new THREE.InstancedMesh(bladeGeo, this.mats.grassEdge, tuftCount);
    tufts.castShadow = false;
    tufts.receiveShadow = false;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;
    let guard = 0;
    while (placed < tuftCount && guard < tuftCount * 8) {
      guard++;
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 6.75;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // terasın üstüne çim koyma
      if (Math.hypot(x + 0.8, z + 1.0) < 4.35) continue;
      if (z > 1.2 && x > 2.9 && Math.hypot(x, z) > 4.6) continue;
      dummy.position.set(x, 0.04, z);
      dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * TAU, (rnd() - 0.5) * 0.25);
      const s = 0.5 + rnd() * 1.3;
      dummy.scale.set(s * (0.7 + rnd() * 0.6), s, s * (0.7 + rnd() * 0.6));
      dummy.updateMatrix();
      tufts.setMatrixAt(placed, dummy.matrix);
      color.setHSL(0.22 + rnd() * 0.05, 0.28 + rnd() * 0.18, 0.28 + rnd() * 0.12);
      tufts.setColorAt(placed, color);
      placed++;
    }
    tufts.count = placed;
    tufts.instanceMatrix.needsUpdate = true;
    if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
    this.group.add(tufts);

    // kayalar
    const rockGeo = new THREE.IcosahedronGeometry(0.3, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, this.mats.stone, 34);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    let rplaced = 0;
    guard = 0;
    while (rplaced < 34 && guard < 400) {
      guard++;
      const a = rnd() * TAU;
      const r = 3.0 + rnd() * 4.0;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.hypot(x + 0.8, z + 1.0) < 4.1) continue;
      dummy.position.set(x, 0.04 + rnd() * 0.08, z);
      dummy.rotation.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
      const s = 0.3 + rnd() * 1.0;
      dummy.scale.set(s * (0.8 + rnd() * 0.6), s * (0.55 + rnd() * 0.5), s);
      dummy.updateMatrix();
      rocks.setMatrixAt(rplaced, dummy.matrix);
      rplaced++;
    }
    rocks.count = rplaced;
    rocks.instanceMatrix.needsUpdate = true;
    this.group.add(rocks);

    // sarkan kökler
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + rnd() * 0.2;
      const r = 6.4 + rnd() * 0.55;
      const pts = [
        [Math.cos(a) * r, -0.2, Math.sin(a) * r],
        [Math.cos(a) * (r + 0.25), -1.4 - rnd(), Math.sin(a) * (r + 0.25)],
        [Math.cos(a) * (r + 0.1), -2.8 - rnd() * 1.6, Math.sin(a) * (r + 0.1)],
        [Math.cos(a) * (r - 0.3), -4.0 - rnd() * 2.0, Math.sin(a) * (r - 0.3)],
      ];
      tube(pts, 0.055 + rnd() * 0.05, this.mats.woodDark, { tubular: 18, radial: 4, parent: this.group });
    }

    // sarmaşıklar
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.3;
      const r = 6.8;
      const pts = [
        [Math.cos(a) * r, 0.05, Math.sin(a) * r],
        [Math.cos(a + 0.12) * (r + 0.2), -0.9, Math.sin(a + 0.12) * (r + 0.2)],
        [Math.cos(a - 0.05) * (r + 0.1), -1.9, Math.sin(a - 0.05) * (r + 0.1)],
      ];
      tube(pts, 0.035, this.mats.grassEdge, { tubular: 14, radial: 4, cast: false, parent: this.group });
    }
  }

  /* ---------------- istasyonlar ---------------- */
  _buildStations() {
    const windmill = createWindmill(this.mats, this.bank);
    windmill.group.position.set(-5.05, 0.04, 0.5);
    windmill.group.rotation.y = 0.45;
    windmill.group.scale.setScalar(1.2);
    this.group.add(windmill.group);
    this.windmill = windmill;

    const mirror = createMirror(this.mats, this.bank);
    mirror.group.position.set(1.45, 1.34, 0.85);
    mirror.group.rotation.y = -0.35;
    mirror.group.scale.setScalar(1.22);
    this.group.add(mirror.group);
    this.mirror = mirror;

    const fuel = createFuelDepot(this.mats, this.bank);
    fuel.group.position.set(4.15, 0.04, -1.15);
    fuel.group.rotation.y = -0.7;
    fuel.group.scale.setScalar(1.12);
    this.group.add(fuel.group);
    this.fuel = fuel;

    this.anchors.windmill = new THREE.Vector3(-5.05, 0.04 + 3.68 * 1.2, 0.5);
    this.anchors.mirror = new THREE.Vector3(1.45, 1.34 + 1.62 * 1.22, 0.85);
    this.anchors.fuel = new THREE.Vector3(4.15, 0.04 + 2.2 * 1.12, -1.15);

    this._buildStationTiers();
  }

  /* Seviyeye göre büyüyen istasyonlar: taban ölçeği + üç görsel kademe. */
  _buildStationTiers() {
    this.stationTiers = { wind: [], mirror: [], fuel: [] };

    // Rüzgar Gülü: seviye 3/6/9'da direklere ek yelkenler
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const a = (i / 3) * TAU + 0.5;
      g.position.set(Math.cos(a) * 0.86, 1.55 + i * 0.18, Math.sin(a) * 0.86);
      place(new THREE.CylinderGeometry(0.018, 0.024, 0.8, 5), this.mats.woodDark, { pos: [0, 0.4, 0], parent: g });
      const sail = place(new THREE.BoxGeometry(0.02, 0.34, 0.5), this.mats.sail, { pos: [0, 0.64, 0.27], parent: g });
      sail.rotation.y = 0.3;
      const knob = place(new THREE.SphereGeometry(0.045, 8, 6), this.mats.brass, { pos: [0, 0.82, 0], parent: g });
      void knob;
      g.visible = false;
      this.windmill.group.add(g);
      this.stationTiers.wind.push({ obj: g, need: 3 + i * 3 });
    }

    // Kristal Ayna: seviye 3/6/9'da çevrede yüzen kristal parçaları
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const a = (i / 3) * TAU;
      g.position.set(Math.cos(a) * 0.95, 0.62 + i * 0.16, Math.sin(a) * 0.95);
      const shard = place(new THREE.IcosahedronGeometry(0.14, 0), this.mats.crystal, { parent: g });
      shard.scale.set(0.65, 1.5, 0.65);
      shard.rotation.z = a;
      const glow = glowSprite(this.bank.glow, 0x9be8ff, 0.8, 0.7);
      glow.position.y = 0.1;
      g.add(glow);
      g.visible = false;
      this.mirror.group.add(g);
      this.stationTiers.mirror.push({ obj: g, need: 3 + i * 3 });
    }

    // Yakıt Deposu: seviye 3/6/9'da yan tanklar ve bağlantı boruları
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const side = i % 2 === 0 ? -1 : 1;
      g.position.set(side * (0.92 + i * 0.1), 0.54 + i * 0.06, -0.2 + (i === 2 ? 0.6 : 0));
      const tank = place(new THREE.CapsuleGeometry(0.2, 0.42, 6, 12), this.mats.brass, { parent: g });
      tank.rotation.z = side * 0.08;
      place(new THREE.TorusGeometry(0.2, 0.018, 5, 16), this.mats.brassDark, { pos: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0], parent: g });
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.62, 6), this.mats.brassDark);
      pipe.position.set(-side * 0.24, 0.12, 0);
      pipe.rotation.z = side * 0.75;
      g.add(pipe);
      g.visible = false;
      this.fuel.group.add(g);
      this.stationTiers.fuel.push({ obj: g, need: 3 + i * 3 });
    }
  }

  _updateStationGrowth(dt, ctx = {}) {
    const levels = {
      wind: Math.max(0, Number(ctx.windLevel) || 0),
      mirror: Math.max(0, Number(ctx.mirrorLevel) || 0),
      fuel: Math.max(0, Number(ctx.fuelLevel) || 0),
    };
    const bases = { wind: 1.2, mirror: 1.22, fuel: 1.12 };
    const targets = {
      wind: bases.wind * (1 + Math.min(12, levels.wind) * 0.014),
      mirror: bases.mirror * (1 + Math.min(12, levels.mirror) * 0.014),
      fuel: bases.fuel * (1 + Math.min(12, levels.fuel) * 0.014),
    };
    const lerp = Math.min(1, Math.max(0, dt * 2.4));
    const groups = { wind: this.windmill.group, mirror: this.mirror.group, fuel: this.fuel.group };
    for (const key of ["wind", "mirror", "fuel"]) {
      const group = groups[key];
      const next = group.scale.x + (targets[key] - group.scale.x) * lerp;
      group.scale.setScalar(next);
      for (const tier of this.stationTiers[key]) {
        const want = levels[key] >= tier.need;
        if (tier.obj.visible !== want) tier.obj.visible = want;
      }
      if (key === "wind") this.anchors.windmill.y = 0.04 + 3.68 * next;
      if (key === "mirror") this.anchors.mirror.y = 1.34 + 1.62 * next;
      if (key === "fuel") this.anchors.fuel.y = 0.04 + 2.2 * next;
    }
  }

  /* ---------------- toz zerreleri ---------------- */
  _buildMotes() {
    const count = 90;
    const positions = new Float32Array(count * 3);
    this.moteBase = new Float32Array(count * 3);
    this.motePhase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU);
      const r = rand(1.5, 9.5);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = rand(0.2, 7.5);
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.moteBase[i * 3] = x;
      this.moteBase[i * 3 + 1] = y;
      this.moteBase[i * 3 + 2] = z;
      this.motePhase[i] = rand(0, TAU);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      map: this.bank.glow,
      color: 0xffd18c,
      size: 0.13,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      toneMapped: false,
      fog: false,
    });
    this.motePoints = new THREE.Points(geo, mat);
    this.motePoints.frustumCulled = false;
    this.motePoints.renderOrder = 5;
    this.group.add(this.motePoints);
  }

  _build() {
    this._buildRock();
    this._buildCrown();
    this._buildTerrace();
    this._buildLighthouse();
    this._buildStations();
    this._buildDock();
    this._buildProps();
    this._buildScatter();
    this._buildBirds();
    this._buildMotes();
  }

  _buildBirds() {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x2b2432,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      fog: true,
    });
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 0, 0.08,
      0.95, 0.10, -0.20,
      0.58, -0.03, 0.22,
    ], 3));
    wingGeo.computeVertexNormals();
    const bodyGeo = new THREE.ConeGeometry(0.075, 0.42, 5);
    const flock = new THREE.Group();
    flock.name = "Uçuşan Kuşlar";
    const rnd = seeded(414);
    this.birds = [];
    for (let i = 0; i < 11; i++) {
      const group = new THREE.Group();
      const right = new THREE.Mesh(wingGeo, mat);
      const left = new THREE.Mesh(wingGeo, mat);
      left.scale.x = -1;
      const body = new THREE.Mesh(bodyGeo, mat);
      body.rotation.x = Math.PI / 2;
      body.position.z = 0.02;
      group.add(left, right, body);
      group.scale.setScalar(0.85 + rnd() * 0.65);
      const b = {
        group,
        left,
        right,
        radius: 8.5 + rnd() * 7.5,
        cx: (rnd() - 0.5) * 3.2,
        cz: (rnd() - 0.5) * 3.2,
        y: 11.5 + rnd() * 5.5,
        speed: (0.055 + rnd() * 0.05) * (rnd() < 0.35 ? -1 : 1),
        phase: rnd() * TAU,
        flap: 3.6 + rnd() * 2.8,
      };
      group.position.set(b.cx + Math.cos(b.phase) * b.radius, b.y, b.cz + Math.sin(b.phase) * b.radius * 0.72);
      flock.add(group);
      this.birds.push(b);
    }
    this.group.add(flock);
  }

  /** Teslimat anında pencereler kısa süre parlar. */
  pulseWindows(strength = 1) {
    this.windowFlash = Math.max(this.windowFlash, Math.min(1.2, strength));
  }

  setReducedMotion(on) {
    this.reduceMotion = Boolean(on);
  }

  /* ---------------- animasyon ---------------- */
  update(t, dt, ctx = {}) {
    // mercek dönüşü ve ışık titremesi
    if (this.animated.lens) this.animated.lens.rotation.y -= dt * 0.35;
    if (this.animated.vane) this.animated.vane.rotation.y = Math.sin(t * 0.21) * 0.6 + 0.35;
    const flick = 0.9 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 3.1 + 1.7) * 0.05;
    if (this.lampLight) this.lampLight.intensity = 38 * flick * (ctx.beamPower ?? 1);
    if (this.animated.lightGlow) {
      this.animated.lightGlow.material.opacity = 0.7 * flick;
      this.animated.lightGlow.scale.setScalar(3.2 + Math.sin(t * 5.2) * 0.14);
    }
    if (this.animated.lightFlare) {
      this.animated.lightFlare.material.opacity = 0.35 + Math.sin(t * 9.3) * 0.12;
      this.animated.lightFlare.scale.setScalar(0.75 + Math.sin(t * 4.4) * 0.12);
    }

    // ada pencereleri: sıcak taban parıltı + teslimat "pat"ı
    this.windowFlash = Math.max(0, this.windowFlash - dt * 3.2);
    const wf = this.windowFlash;
    const flashScale = this.reduceMotion ? 0.55 : 1;
    const flickScale = this.reduceMotion ? 0.4 : 1;
    for (const w of this.windowGlows) {
      const flick = 0.9 + Math.sin(t * 3.4 + w.phase) * 0.08 * flickScale;
      w.glow.material.opacity = w.base * flick + wf * 0.85 * flashScale;
      w.glow.scale.setScalar(w.size * (1 + wf * 0.55 * flashScale));
    }

    // bayrak dalgası
    if (this.animated.flag) {
      const { mesh, base } = this.animated.flag;
      const pos = mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const wave = Math.sin(bx * 6.0 - t * 3.1 + by * 1.6) * 0.075 * bx;
        pos.setZ(i, wave);
        pos.setY(i, by + Math.sin(bx * 4.0 - t * 2.3) * 0.03 * bx);
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }

    // kuş sürüsü
    if (this.birds) {
      for (const b of this.birds) {
        const th = b.phase + t * b.speed;
        b.group.position.set(
          b.cx + Math.cos(th) * b.radius,
          b.y + Math.sin(t * 0.55 + b.phase) * 0.38,
          b.cz + Math.sin(th) * b.radius * 0.72
        );
        b.group.rotation.y = -th + (b.speed > 0 ? 0 : Math.PI);
        b.group.rotation.z = Math.sin(t * 0.75 + b.phase) * 0.1;
        const flap = Math.sin(t * b.flap + b.phase) * 0.62;
        b.right.rotation.z = flap;
        b.left.rotation.z = -flap;
      }
    }

    // istasyonlar
    const windSpeed = ctx.windSpeed ?? 1;
    this.windmill.update(t, dt, { windSpeed });
    this.mirror.update(t, dt);
    this.fuel.update(t, dt, { steamPool: ctx.steamPool, fuelLevel: ctx.fuelLevel ?? 0 });
    this._updateStationGrowth(dt, ctx);

    // toz zerreleri
    if (this.motePoints) {
      const arr = this.motePoints.geometry.attributes.position.array;
      for (let i = 0; i < this.motePhase.length; i++) {
        const ph = this.motePhase[i];
        arr[i * 3] = this.moteBase[i * 3] + Math.sin(t * 0.24 + ph) * 0.35;
        arr[i * 3 + 1] = this.moteBase[i * 3 + 1] + Math.sin(t * 0.33 + ph * 1.7) * 0.5;
        arr[i * 3 + 2] = this.moteBase[i * 3 + 2] + Math.cos(t * 0.2 + ph) * 0.3;
      }
      this.motePoints.geometry.attributes.position.needsUpdate = true;
    }
  }
}
