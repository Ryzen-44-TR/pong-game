import * as THREE from "three";
import { TAU } from "../core/utils.js";

/* ============================================================
   Fenerler ekranının 3D vitrini.
   Taş kaide, dövme pirinç halkalar, buzlu cam fener odası ve
   yavaşça dönen hacimsel hüzme. Her RPG feneri kendi rengini,
   camını ve süslerini bu modele uygular.
   ============================================================ */


export class LighthouseShowcase {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = "Fener Vitrini";
    this.group.visible = false;
    this.group.position.set(0, 0.4, 0);
    this.group.scale.setScalar(1.12);

    this.model = new THREE.Group();
    this.model.rotation.y = 0.62;
    this.group.add(this.model);

    this.stoneMat = new THREE.MeshStandardMaterial({
      color: 0x6f5a45, roughness: 0.93, metalness: 0.04, flatShading: true,
    });
    this.towerMat = new THREE.MeshStandardMaterial({
      color: 0x9b7a52, roughness: 0.82, metalness: 0.08, flatShading: true,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xc79a54, roughness: 0.32, metalness: 0.92,
    });
    this.darkBrassMat = new THREE.MeshStandardMaterial({
      color: 0x7d5a2c, roughness: 0.44, metalness: 0.85,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd77a,
      emissive: 0xffb84d,
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0xffe6a6,
      emissive: 0xffc25c,
      emissiveIntensity: 1.6,
      roughness: 0.18,
      metalness: 0.3,
      flatShading: true,
    });
    this.beamMat = new THREE.MeshBasicMaterial({
      color: 0xffc266,
      transparent: true,
      opacity: 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    });
    this.beamCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfff2c4,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    });

    this._buildBase();
    this._buildTower();
    this._buildLanternRoom();
    this._buildBeam();

    this.extra = new THREE.Group();
    this.model.add(this.extra);
    this.orbiters = [];
    this.ribbons = [];

    this.light = new THREE.PointLight(0xffc266, 18, 20, 1.8);
    this.light.position.set(0, 7.5, 0);
    this.model.add(this.light);

    this.pulse = 0;
    this.cfg = null;
  }

  _buildBase() {
    // yüzen kaya kaidesi
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(2.5, 1), this.stoneMat);
    rock.scale.set(1.25, 0.42, 1.05);
    rock.position.y = -0.52;
    rock.rotation.set(0.1, 0.4, -0.08);
    this.model.add(rock);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.9, 0.42, 8), this.stoneMat);
    plinth.position.y = 0.02;
    plinth.rotation.y = Math.PI / 8;
    this.model.add(plinth);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.05, 6, 32), this.brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.26;
    this.model.add(ring);

    // minik taş basamaklar
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.7 - i * 0.08, 0.14, 0.45), this.stoneMat);
      const a = -0.9 + i * 0.16;
      step.position.set(Math.sin(a) * 1.35, 0.1 + i * 0.13, Math.cos(a) * 1.35);
      step.rotation.y = a;
      this.model.add(step);
    }
  }

  _buildTower() {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 1.03, 5.3, 10, 1), this.towerMat);
    tower.position.y = 2.9;
    this.model.add(tower);

    // taş dikişleri / çıkıntılar
    for (let i = 0; i < 5; i++) {
      const y = 0.65 + i * 1.02;
      const r = 1.02 - i * 0.072;
      const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 5, 10), this.darkBrassMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      band.rotation.z = i * 0.2;
      this.model.add(band);
    }

    // pirinç kuşaklar
    for (const [y, r] of [[2.1, 0.82], [4.35, 0.66]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.055, 7, 28), this.brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      this.model.add(ring);
    }

    // dar kemerli pencereler
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.35;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.1), this.glassMat);
      win.position.set(Math.sin(a) * 0.8, 3.35, Math.cos(a) * 0.8);
      win.rotation.y = a;
      this.model.add(win);
    }

    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.02, 0.2, 10), this.darkBrassMat);
    gallery.position.y = 5.35;
    this.model.add(gallery);

    // korkuluk
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.46, 0.055), this.brassMat);
      post.position.set(Math.sin(a) * 1.1, 5.63, Math.cos(a) * 1.1);
      this.model.add(post);
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.04, 5, 34), this.brassMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 5.85;
    this.model.add(rail);
  }

  _buildLanternRoom() {
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 1.28, 10, 1, true), this.glassMat);
    glass.position.y = 6.5;
    this.model.add(glass);

    // pirinç kafes çubukları
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.3, 0.055), this.brassMat);
      bar.position.set(Math.sin(a) * 0.77, 6.5, Math.cos(a) * 0.77);
      this.model.add(bar);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.02, 0.72, 10), this.brassMat);
    roof.position.y = 7.5;
    this.model.add(roof);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), this.crystalMat);
    finial.position.y = 7.95;
    this.model.add(finial);

    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), this.crystalMat);
    this.crystal.position.y = 6.52;
    this.model.add(this.crystal);

    this.lens = new THREE.Mesh(
      new THREE.SphereGeometry(0.23, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xfff6d8, toneMapped: false })
    );
    this.lens.position.y = 6.52;
    this.model.add(this.lens);
  }

  _buildBeam() {
    this.beamGroup = new THREE.Group();
    this.beamGroup.position.y = 6.52;
    this.model.add(this.beamGroup);

    const length = 9.2;
    for (const dir of [1, -1]) {
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 0.05, length, 24, 1, true), this.beamMat);
      outer.geometry.translate(0, length / 2, 0);
      outer.rotation.x = dir * Math.PI / 2;
      outer.renderOrder = 4;
      this.beamGroup.add(outer);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.02, length, 18, 1, true), this.beamCoreMat);
      core.geometry.translate(0, length / 2, 0);
      core.rotation.x = dir * Math.PI / 2;
      core.renderOrder = 5;
      this.beamGroup.add(core);
    }

    // fenerin çevresindeki sıcak hale
    this.halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 18, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffc266, transparent: true, opacity: 0.025,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      })
    );
    this.halo.position.y = 6.52;
    this.halo.visible = false;
    this.beamGroup.add(this.halo);
  }

  _clearExtras() {
    for (const child of this.extra.children.slice()) {
      this.extra.remove(child);
      child.geometry?.dispose?.();
      if (child.material && child.material !== this.brassMat && child.material !== this.crystalMat) {
        child.material.dispose?.();
      }
    }
    this.extra.clear();
    this.orbiters = [];
    this.ribbons = [];
  }

  _addOrbiter(mesh, radius, y, speed) {
    mesh.position.set(radius, y, 0);
    this.extra.add(mesh);
    this.orbiters.push({ mesh, radius, y, speed, phase: Math.random() * TAU });
    return mesh;
  }

  _buildExtras(style) {
    this._clearExtras();
    const accent = new THREE.MeshStandardMaterial({
      color: this.cfg?.glass || 0xffd77a,
      emissive: this.cfg?.glow || 0xffc266,
      emissiveIntensity: 0.85,
      roughness: 0.24,
      metalness: 0.4,
      flatShading: true,
      transparent: true,
      opacity: 0.92,
    });
    const soft = new THREE.MeshBasicMaterial({
      color: this.cfg?.glow || 0xffc266,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    if (style === "ice") {
      for (let i = 0; i < 7; i++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 + (i % 3) * 0.06, 0), accent);
        this.extra.add(shard);
        this.orbiters.push({
          mesh: shard,
          radius: 1.35 + (i % 3) * 0.2,
          y: 1.3 + i * 0.7,
          speed: 0.35 + i * 0.04,
          phase: (i / 7) * TAU,
        });
      }
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.2, 5), accent);
      spire.position.y = 8.4;
      this.extra.add(spire);
    } else if (style === "storm") {
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35 + i * 0.2, 0.035, 6, 30), accent);
        ring.rotation.x = Math.PI / 2 + (i - 1) * 0.3;
        ring.position.y = 2.6 + i * 1.8;
        this.extra.add(ring);
        this.orbiters.push({ mesh: ring, radius: 0, y: 0, speed: (i + 1) * 0.25, phase: i });
      }
      for (let i = 0; i < 4; i++) {
        const coil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), accent);
        this._addOrbiter(coil, accent, 1.5, 5.9, 1.1 + i * 0.1, 1);
      }
    } else if (style === "aurora") {
      for (let i = 0; i < 3; i++) {
        const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 6.5, 1, 12), soft);
        ribbon.position.set(-0.8 + i * 0.8, 4.6, 0.2);
        ribbon.rotation.z = -0.35 + i * 0.34;
        ribbon.rotation.y = 0.4 + i * 0.5;
        this.extra.add(ribbon);
        this.ribbons.push({ mesh: ribbon, phase: i * 1.7 });
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.03, 5, 40), accent);
      ring.rotation.x = 1.25;
      ring.position.y = 6.7;
      this.extra.add(ring);
    } else if (style === "star") {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.1, 4), accent);
        spike.position.set(Math.sin(a) * 0.62, 6.52, Math.cos(a) * 0.62);
        spike.rotation.z = Math.PI / 2;
        spike.rotation.y = a;
        this.extra.add(spike);
      }
      for (let i = 0; i < 5; i++) {
        const mote = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), accent);
        this._addOrbiter(mote, accent, 1.7 + i * 0.08, 2.2 + i * 0.9, 0.7 + i * 0.08, 1);
      }
    } else if (style === "dawn") {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.07, 1.5, 4), accent);
        ray.position.set(Math.sin(a) * 0.85, 6.52, Math.cos(a) * 0.85);
        ray.rotation.z = Math.PI / 2;
        ray.rotation.y = a;
        this.extra.add(ray);
      }
      const crown = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.045, 6, 36), this.brassMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 8.12;
      this.extra.add(crown);
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6 + i * 0.24, 0.022, 5, 40), soft);
        ring.rotation.x = 1.3;
        ring.position.y = 6.4;
        this.extra.add(ring);
      }
    } else if (style === "moon") {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 28), accent);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(0, 8.45, 0);
      this.extra.add(disc);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.025, 5, 40), soft);
      halo.rotation.x = 1.35;
      halo.position.y = 8.45;
      this.extra.add(halo);
      for (let i = 0; i < 4; i++) {
        const mote = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), accent);
        this._addOrbiter(mote, accent, 1.55, 2.0 + i * 1.1, 0.5 + i * 0.06, 1);
      }
    } else if (style === "prism") {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.1, 3), accent);
        fin.position.set(Math.sin(a) * 1.12, 5.8, Math.cos(a) * 1.12);
        fin.rotation.z = Math.PI / 2;
        fin.rotation.y = a;
        this.extra.add(fin);
      }
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), accent);
      prism.position.y = 8.3;
      this.extra.add(prism);
      this.orbiters.push({ mesh: prism, radius: 0, y: 0, speed: 0.6, phase: 0 });
    } else if (style === "copper") {
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.44 + i * 0.1, 0.05, 6, 24), this.brassMat);
        coil.rotation.x = 1.1;
        coil.position.y = 7.1 + i * 0.22;
        this.extra.add(coil);
      }
      for (let i = 0; i < 5; i++) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), accent);
        this._addOrbiter(spark, accent, 1.35, 2.0 + i * 0.85, 0.9 + i * 0.1, 1);
      }
    } else if (style === "amber") {
      for (let i = 0; i < 5; i++) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.1 + (i % 2) * 0.04, 8, 6), accent);
        this._addOrbiter(orb, accent, 1.55, 2.2 + i * 0.9, 0.55 + i * 0.08, 1);
      }
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.55, 8), this.brassMat);
      lantern.position.set(0.9, 5.95, 0);
      this.extra.add(lantern);
    } else {
      // güneş: sıcak taç ve yüzen korlar
      const crown = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 6, 36), this.brassMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 8.1;
      this.extra.add(crown);
      for (let i = 0; i < 4; i++) {
        const mote = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), accent);
        this._addOrbiter(mote, accent, 1.5, 2.1 + i * 1.1, 0.45 + i * 0.06, 1);
      }
    }

    this.extra.userData.accent = accent;
    this.extra.userData.soft = soft;
  }

  setLantern(cfg) {
    if (!cfg) return;
    this.cfg = cfg;
    const towerColor = new THREE.Color(cfg.tower);
    const stoneColor = new THREE.Color(cfg.stone);
    const brassColor = new THREE.Color(cfg.brass);
    const glassColor = new THREE.Color(cfg.glass);
    const beamColor = new THREE.Color(cfg.beam);
    const coreColor = new THREE.Color(cfg.core);
    const glowColor = new THREE.Color(cfg.glow);

    this.towerMat.color.copy(towerColor);
    this.stoneMat.color.copy(stoneColor);
    this.brassMat.color.copy(brassColor);
    this.darkBrassMat.color.copy(brassColor).multiplyScalar(0.55);
    this.glassMat.color.copy(glassColor);
    this.glassMat.emissive.copy(glowColor);
    this.crystalMat.color.copy(coreColor);
    this.crystalMat.emissive.copy(glassColor);
    this.beamMat.color.copy(beamColor);
    this.beamCoreMat.color.copy(coreColor);
    this.halo.material.color.copy(glowColor);
    this.lens.material.color.copy(coreColor);
    this.light.color.copy(glowColor);
    this._buildExtras(cfg.style);
  }

  update(dt, time) {
    if (!this.group.visible) return;
    this.model.rotation.y += dt * 0.22;
    this.beamGroup.rotation.y += dt * 0.36;
    this.crystal.rotation.y += dt * 0.7;
    this.crystal.rotation.x = Math.sin(time * 0.6) * 0.16;
    this.lens.scale.setScalar(1 + Math.sin(time * 2.2) * 0.07);
    this.pulse = 0.8 + 0.2 * Math.sin(time * 1.9);
    this.beamMat.opacity = 0.11 + this.pulse * 0.045;
    this.beamCoreMat.opacity = 0.15 + this.pulse * 0.06;
    this.halo.material.opacity = 0.018 + this.pulse * 0.014;
    this.light.intensity = 14 + this.pulse * 8;
    this.crystalMat.emissiveIntensity = 1.3 + this.pulse * 0.6;

    for (const o of this.orbiters) {
      if (o.radius > 0) {
        const a = time * o.speed + o.phase;
        o.mesh.position.set(Math.cos(a) * o.radius, o.y + Math.sin(time * 0.9 + o.phase) * 0.12, Math.sin(a) * o.radius);
        o.mesh.rotation.y += dt * 0.9;
      } else {
        o.mesh.rotation.z += dt * (0.2 + o.speed * 0.4);
        o.mesh.rotation.y += dt * 0.25;
      }
    }
    for (const r of this.ribbons) {
      r.mesh.rotation.z += Math.sin(time * 0.5 + r.phase) * dt * 0.1;
      r.mesh.material.opacity = 0.16 + 0.08 * Math.sin(time * 0.8 + r.phase);
    }
  }
}
