import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { clamp, damp, lerp, smootherstep, rand, TAU } from "../core/utils.js";
import { createMaterials } from "./materials.js";
import { SkyDome } from "./sky.js";
import { CloudField, CloudSea, RainField } from "./clouds.js";
import { Island } from "./island.js";
import { LighthouseShowcase } from "./lighthouseShowcase.js";
import { ShipFleet } from "./ships.js";
import { AirRaid } from "./raiders.js";
import { BeaconBeam, MirrorBeam } from "./beam.js";
import { ParticlePool } from "./particles.js";

/* ============================================================
   Sahne, ışık, hava durumu ve kamera yönetimi.
   Kamera adanın etrafında ~25–30° eğimle durur; ışık huzmesi
   yön değiştirdikçe en fazla 8° yumuşakça eğilir.
   ============================================================ */

const THEMES = {
  sunset: {
    id: "sunset",
    name: "Sıcak Gün Batımı",
    icon: "sunset",
    desc: "Bulut denizi altın bir sisle yanıyor.",
    top: 0x122443,
    mid: 0x8a4a63,
    horizon: 0xff9f61,
    ground: 0x3a2f42,
    sun: 0xffb26b,
    moon: 0xbcd8ff,
    cloud: 0xffc39a,
    sunDir: [0.82, 0.1, -0.56],
    moonDir: [-0.5, 0.4, -0.76],
    sunStrength: 1.05,
    moonStrength: 0,
    stars: 0,
    aurora: 0,
    haze: 0.46,
    cloudLit: 0xffa063,
    cloudShade: 0x2a2740,
    cloudOpacity: 1,
    fog: 0x9a6f70,
    fogDensity: 0.0078,
    hemiSky: 0x8194c4,
    hemiGround: 0x3a2620,
    hemiIntensity: 0.6,
    sunColor: 0xffa15c,
    sunIntensity: 3.8,
    sunPos: [23, 9, 5],
    fillColor: 0x5474b8,
    fillIntensity: 0.5,
    exposure: 0.95,
    rain: false,
    lightning: false,
  },
  twilight: {
    id: "twilight",
    name: "Bakır Alacakaranlık",
    icon: "cloud",
    desc: "Ufuk bakır bir çizgiye dönüşüyor.",
    top: 0x172038,
    mid: 0x72404a,
    horizon: 0xd68a5e,
    ground: 0x3c2a34,
    sun: 0xe49a68,
    moon: 0xc7dcff,
    cloud: 0xd9a389,
    sunDir: [0.82, 0.0, -0.57],
    moonDir: [-0.45, 0.42, -0.79],
    sunStrength: 1.0,
    moonStrength: 0,
    stars: 0.1,
    aurora: 0,
    haze: 0.65,
    cloudLit: 0xd49a83,
    cloudShade: 0x443a50,
    cloudOpacity: 1.05,
    fog: 0x8c5d60,
    fogDensity: 0.0095,
    hemiSky: 0x7b89b4,
    hemiGround: 0x372726,
    hemiIntensity: 0.7,
    sunColor: 0xd98a5a,
    sunIntensity: 1.8,
    sunPos: [22, 11, 8],
    fillColor: 0x5a5f8d,
    fillIntensity: 0.5,
    exposure: 1.0,
    rain: false,
    lightning: false,
  },
  aurora: {
    id: "aurora",
    name: "Kuzey Işıkları",
    icon: "moon",
    desc: "Gökyüzü yeşil ve mor perdelerle örtülü.",
    top: 0x040b1a,
    mid: 0x0a2434,
    horizon: 0x153f4e,
    ground: 0x07131e,
    sun: 0x9fd8ff,
    moon: 0xcfe9ff,
    cloud: 0x2d5c72,
    sunDir: [-0.5, 0.14, -0.85],
    moonDir: [-0.48, 0.34, -0.8],
    sunStrength: 0.18,
    moonStrength: 1,
    stars: 1,
    aurora: 0.95,
    haze: 0.5,
    cloudLit: 0x78a5b6,
    cloudShade: 0x102432,
    cloudOpacity: 1.1,
    fog: 0x0c2230,
    fogDensity: 0.011,
    hemiSky: 0x4c7f9d,
    hemiGround: 0x081420,
    hemiIntensity: 0.6,
    sunColor: 0xa8d6ff,
    sunIntensity: 0.9,
    sunPos: [-14, 20, 9],
    fillColor: 0x2b6d8d,
    fillIntensity: 0.4,
    exposure: 1.18,
    rain: false,
    lightning: false,
  },
  storm: {
    id: "storm",
    name: "Kara Fırtına",
    icon: "storm",
    desc: "Şimşekler bulutları yarıyor. Işığını ayakta tut.",
    top: 0x04060d,
    mid: 0x111724,
    horizon: 0x2b344d,
    ground: 0x080c14,
    sun: 0x8fa2cc,
    moon: 0xa9bde6,
    cloud: 0x27344b,
    sunDir: [-0.35, 0.04, -0.94],
    moonDir: [0.42, 0.5, -0.76],
    sunStrength: 0.12,
    moonStrength: 0.2,
    stars: 0.04,
    aurora: 0,
    haze: 0.55,
    cloudLit: 0x4b5a78,
    cloudShade: 0x0c131f,
    cloudOpacity: 1.18,
    fog: 0x192233,
    fogDensity: 0.015,
    hemiSky: 0x46546f,
    hemiGround: 0x0a0e15,
    hemiIntensity: 0.55,
    sunColor: 0x9db4e0,
    sunIntensity: 0.7,
    sunPos: [-14, 18, 8],
    fillColor: 0x384970,
    fillIntensity: 0.4,
    exposure: 0.95,
    rain: true,
    lightning: true,
  },
};

const COLOR_KEYS = [
  "top", "mid", "horizon", "ground", "sun", "moon", "cloud",
  "cloudLit", "cloudShade", "fog", "hemiSky", "hemiGround",
  "sunColor", "fillColor",
];
const NUMBER_KEYS = [
  "sunStrength", "moonStrength", "stars", "aurora", "haze",
  "cloudOpacity", "fogDensity", "hemiIntensity", "sunIntensity",
  "fillIntensity", "exposure", "rain",
];

function buildRuntime(cfg) {
  const rt = {
    id: cfg.id,
    name: cfg.name,
    icon: cfg.icon,
    desc: cfg.desc,
    colors: {},
    nums: {},
    sunDir: new THREE.Vector3(...cfg.sunDir).normalize(),
    moonDir: new THREE.Vector3(...cfg.moonDir).normalize(),
    sunPos: new THREE.Vector3(...cfg.sunPos),
  };
  for (const key of COLOR_KEYS) rt.colors[key] = new THREE.Color(cfg[key]);
  for (const key of NUMBER_KEYS) rt.nums[key] = Number(cfg[key]);
  return rt;
}

function cloneRuntime(rt) {
  const out = {
    id: rt.id,
    name: rt.name,
    icon: rt.icon,
    desc: rt.desc,
    colors: {},
    nums: { ...rt.nums },
    sunDir: rt.sunDir.clone(),
    moonDir: rt.moonDir.clone(),
    sunPos: rt.sunPos.clone(),
  };
  for (const key of COLOR_KEYS) out.colors[key] = rt.colors[key].clone();
  return out;
}

export class World {
  constructor(canvas, bank, options = {}) {
    this.canvas = canvas;
    this.bank = bank;
    this.mats = createMaterials(bank);
    this.quality = options.quality === "balanced" ? "balanced" : "high";
    this.playing = false;
    this.stormActive = false;
    this.flash = 0;
    this.strikeTimer = 2;
    this.thunderTimer = -1;
    this.time = 0;
    this.onFlash = null;
    this.onThunder = null;
    this.onStrike = null;
    this.dragging = false;
    this.reduceMotion = false;
    this.motionScale = 1;
    this._beamTargets = [];
    this._islandCtx = null;

    this._initRenderer();
    this._initCamera();
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xd7a086, 0.0072);
    this._initLights();
    this._initWorld();
    this._initComposer();
    this.resize();

    this.applyTheme("sunset", true);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = this.quality === "high";
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x0c1524, 1);
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, this.quality === "high" ? 1.75 : 1.15);
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.viewport = { width: 1, height: 1 };
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(62, 0.5625, 0.4, 500);
    this.camera.position.set(0, 14, 24);
    this.cameraTarget = new THREE.Vector3(0, 3.2, 0);
    this.cam = {
      mode: "wide",
      azimuth: 0,
      elevation: THREE.MathUtils.degToRad(20),
      distance: 23.2,
      targetY: 4.6,
      fov: 62,
      tiltAz: 0,
      tiltElev: 0,
      roll: 0,
      shake: 0,
      shakePhase: rand(0, 10),
      intro: { active: false, t: 0, duration: 1.5, fromAz: -0.72 },
      tiltHold: 0,
      idle: true,
    };
    this.camBase = {
      wide: { distance: 23.2, elevation: THREE.MathUtils.degToRad(20), targetY: 4.6 },
      close: { distance: 19.2, elevation: THREE.MathUtils.degToRad(18), targetY: 3.7 },
      showcase: { distance: 15.4, elevation: THREE.MathUtils.degToRad(12), targetY: 4.6 },
    };
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0x9aaede, 0x4a3229, 0.9);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffb679, 2.9);
    this.sun.position.set(20, 16, 8);
    this.sun.castShadow = this.quality === "high";
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -13;
    this.sun.shadow.camera.right = 13;
    this.sun.shadow.camera.top = 15;
    this.sun.shadow.camera.bottom = -13;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 70;
    this.sun.shadow.bias = -0.0007;
    this.sun.shadow.normalBias = 0.035;
    this.sun.target.position.set(0, 2.5, 0);
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.fill = new THREE.DirectionalLight(0x6a7fb8, 0.5);
    this.fill.position.set(-15, 8, 15);
    this.fill.target.position.set(0, 3, 0);
    this.scene.add(this.fill);
    this.scene.add(this.fill.target);

    this.bounce = new THREE.DirectionalLight(0xff9a5a, 0.8);
    this.bounce.position.set(3, 3, 18);
    this.bounce.target.position.set(0, 3, 0);
    this.scene.add(this.bounce);
    this.scene.add(this.bounce.target);

    this.shipLight = new THREE.DirectionalLight(0xffd2a0, 0.65);
    this.shipLight.position.set(4, 16, 20);
    this.shipLight.target.position.set(0, 10, -4);
    this.scene.add(this.shipLight);
    this.scene.add(this.shipLight.target);

    this.flashLight = new THREE.DirectionalLight(0xcfe0ff, 0);
    this.flashLight.position.set(-10, 30, -20);
    this.flashLight.target.position.set(0, 5, -10);
    this.scene.add(this.flashLight);
    this.scene.add(this.flashLight.target);
  }

  _initWorld() {
    this.sky = new SkyDome();
    this.scene.add(this.sky.mesh);

    this.clouds = [];
    this.sea = new CloudSea(this.bank.cloud);
    this.clouds.push(this.sea);
    this.clouds.push(new CloudField(this.bank.cloud, {
      count: 42, center: [0, 12, -58], spread: [48, 13, 18],
      sizeRange: [12, 28], opacity: 0.5, alphaRange: [0.04, 0.22], shadeBase: 0.18, seed: 23, order: 1,
    }));
    this.clouds.push(new CloudField(this.bank.cloud, {
      count: 14, center: [0, 20, -48], spread: [44, 8, 16],
      sizeRange: [10, 22], opacity: 0.3, alphaRange: [0.03, 0.12], shadeBase: 0.3, seed: 34, order: 1,
    }));
    this.clouds.push(new CloudField(this.bank.cloud, {
      count: 60, center: [0, 0, -24], spread: [30, 6, 10],
      sizeRange: [5, 14], opacity: 0.55, alphaRange: [0.1, 0.32], shadeBase: 0.35, seed: 45, order: 3,
    }));
    this.clouds.push(new CloudField(this.bank.cloud, {
      count: 26, center: [0, -3, 12], spread: [16, 3, 5],
      sizeRange: [4, 9], opacity: 0.45, alphaRange: [0.08, 0.22], shadeBase: 0.45, seed: 56, order: 5,
    }));
    this.clouds.forEach((c) => this.scene.add(c.mesh));

    this.rain = new RainField(this.bank.streak);
    this.scene.add(this.rain.points);

    this.island = new Island(this.bank, this.mats);
    this.scene.add(this.island.group);

    // Fenerler ekranı: adanın yerine dönen seçili fener modeli
    this.showcase = new LighthouseShowcase();
    this.showcaseActive = false;
    this.scene.add(this.showcase.group);

    this.beam = new BeaconBeam(this.bank);
    this.beam.setOrigin(this.island.anchors.light);
    this.beam.addTo(this.scene);

    this.mirrorBeam = new MirrorBeam(this.bank);
    this.mirrorBeam.setOrigin(this.island.anchors.mirror);
    this.mirrorBeam.addTo(this.scene);

    // acil kalkan: fenerin çevresinde altın bir kubbe
    this.shieldMix = 0;
    this.shieldActive = false;
    this.shieldMat = new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });
    this.shieldDome = new THREE.Mesh(new THREE.SphereGeometry(5.9, 28, 18), this.shieldMat);
    const lightAnchor = this.island.anchors.light;
    this.shieldDome.position.set(lightAnchor.x, lightAnchor.y - 2.1, lightAnchor.z);
    this.shieldDome.visible = false;
    this.shieldDome.renderOrder = 13;
    this.shieldFlash = 0;
    this.scene.add(this.shieldDome);

    this.fleet = new ShipFleet(this.mats, this.bank, this.camera);
    this.scene.add(this.fleet.root);
    this.scene.add(this.fleet.ringRoot);

    this.sparks = new ParticlePool(this.bank.spark, { capacity: 380, blending: THREE.AdditiveBlending });
    this.steam = new ParticlePool(this.bank.smoke, { capacity: 160, blending: THREE.NormalBlending, opacity: 0.8 });
    this.scene.add(this.sparks.points, this.steam.points);

    // feneri avlamaya gelen akıncılar
    this.raiders = new AirRaid(this.bank, this.scene, this.island.anchors.light, this.sparks, this.steam);

    // şimşek
    this.boltGeo = new THREE.BufferGeometry();
    this.boltGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(32 * 3), 3));
    this.boltMat = new THREE.LineBasicMaterial({
      color: 0xdfeaff, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    });
    this.bolt = new THREE.Line(this.boltGeo, this.boltMat);
    this.bolt.frustumCulled = false;
    this.bolt.renderOrder = 15;
    this.scene.add(this.bolt);

    this.themeTarget = null;
    this.themeFrom = null;
    this.themeT = 1;
    this.themeDuration = 2.0;
    this.currentTheme = null;
  }

  _initComposer() {
    const size = this.renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.basePixelRatio);
    this.composer.setSize(size.x, size.y);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.5, 1.05);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.outputPass);
    this.bloom.enabled = this.quality === "high";
  }

  /* ---------------- boyut ---------------- */
  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const width = Math.max(1, parent.clientWidth);
    const height = Math.max(1, parent.clientHeight);
    this.viewport.width = width;
    this.viewport.height = height;
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(this.basePixelRatio);
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    const base = this._targetFov();
    this.camera.fov = base;
    this.cam.fov = base;
    this.camera.updateProjectionMatrix();

    const pxScale = height * this.basePixelRatio * 0.5 * this.camera.projectionMatrix.elements[5];
    this.sparks.setScale(pxScale * 0.9);
    this.steam.setScale(pxScale * 0.9);
    this.beam.setDustScale(pxScale * 0.6);
  }

  _targetFov() {
    const aspect = clamp(this.viewport.width / this.viewport.height, 0.4, 1.2);
    // yatay görüşü sabit tut: 9:16'da ~62°, daha uzun telefonlarda genişler
    const halfTan = 0.338;
    const fov = 2 * Math.atan(halfTan / aspect);
    const deg = clamp(THREE.MathUtils.radToDeg(fov), 46, 72);
    return this.cam.mode === "close" || this.cam.mode === "showcase" ? Math.min(74, deg * 1.02) : deg;
  }

  setQuality(q) {
    this.quality = q;
    this.basePixelRatio = Math.min(window.devicePixelRatio || 1, q === "high" ? 1.75 : 1.15);
    this.renderer.shadowMap.enabled = q === "high";
    this.sun.castShadow = q === "high";
    this.scene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => { m.needsUpdate = true; });
      }
    });
    if (this.bloom) this.bloom.enabled = q === "high";
    this.resize();
  }

  setCameraMode(mode) {
    this.cam.mode = mode === "close" ? "close" : mode === "showcase" ? "showcase" : "wide";
    this.resize();
  }

  setShowcaseMode(active, lantern = null) {
    const on = Boolean(active);
    this.showcaseActive = on;
    this.cam.mode = on ? "showcase" : this.cam.mode === "showcase" ? "wide" : this.cam.mode;
    this.cam.idle = !on;
    if (on) {
      this.cam.tiltAz = 0;
      this.cam.tiltElev = 0;
      this.cam.roll = 0;
      this.cam.intro.active = false;
    }
    this.showcase.group.visible = on;
    this.island.group.visible = !on;
    this.fleet.root.visible = !on;
    this.fleet.ringRoot.visible = !on;
    this.raiders.group.visible = !on;
    this.beam.group.visible = !on;
    this.beam.spot.visible = !on;
    this.mirrorBeam.group.visible = !on;
    this.shieldDome.visible = false;
    this.bolt.visible = !on;
    this.rain.points.visible = false;
    if (on) {
      this.setCameraMode("showcase");
      if (lantern) this.showcase.setLantern(lantern);
    }
    this.resize();
  }

  setShowcaseLantern(lantern) {
    if (lantern) this.showcase.setLantern(lantern);
  }

  setBeamTint(lantern) {
    if (!lantern) return;
    this.beam.setColors(lantern.beam, lantern.core, lantern.glow);
  }

  flashShield() {
    this.shieldFlash = 1;
  }

  /** Teslimat anında adanın pencerelerini bir an parlatır. */
  pulseWindows(strength = 1) {
    this.island?.pulseWindows?.(strength);
  }

  toggleCameraMode() {
    this.setCameraMode(this.cam.mode === "wide" ? "close" : "wide");
    return this.cam.mode;
  }

  startIntro() {
    if (this.reduceMotion) {
      this.cam.intro.active = false;
      this.beam.resetAim(true);
      this.cam.tiltAz = 0;
      this.cam.tiltElev = 0;
      this.cam.roll = 0;
      return;
    }
    this.cam.intro.active = true;
    this.cam.intro.t = 0;
    this.cam.intro.fromAz = this.cam.azimuth - 0.72;
    this.beam.resetAim(true);
    this.cam.tiltAz = 0;
    this.cam.tiltElev = 0;
    this.cam.roll = 0;
  }

  isIntro() {
    return this.cam.intro.active;
  }

  /** Düşük FPS'te giriş animasyonunu bekletmeden oyunu başlat. */
  finishIntro() {
    this.cam.intro.active = false;
    this.cam.intro.t = this.cam.intro.duration;
  }

  setIdle(idle) {
    this.cam.idle = idle;
  }

  setReducedMotion(on) {
    this.reduceMotion = Boolean(on);
    // Kamera ve gövde salınımları "Hareket: Azaltılmış"ta %65 kısılır;
    // oyunun okunabilirliği için ışık/gemi konumu korunur, sadece süs hareketi azalır.
    this.motionScale = this.reduceMotion ? 0.35 : 1;
    this.fleet?.setReducedMotion?.(this.reduceMotion);
    this.raiders?.setReducedMotion?.(this.reduceMotion);
    this.island?.setReducedMotion?.(this.reduceMotion);
    if (this.reduceMotion) {
      this.cam.shake = 0;
      this.cam.tiltHold = 0;
    }
  }

  addShake(amount) {
    if (this.reduceMotion) return;
    this.cam.shake = Math.min(0.5, this.cam.shake + amount);
  }

  setDragging(dragging) {
    const on = Boolean(dragging);
    // Parmağı kaldırınca kamera yarım saniye daha ışığı izler, sonra döner.
    if (!on && this.dragging) this.cam.tiltHold = this.reduceMotion ? 0.16 : 0.5;
    this.dragging = on;
    this.beam?.setInputActive(on);
  }

  setStorm(active) {
    this.stormActive = active;
    this.rain.points.visible = active;
    if (active) {
      this.flash = 0;
      this.strikeTimer = 1.6;
      this.thunderTimer = -1;
    } else {
      this.flash = 0;
      this.boltMat.opacity = 0;
      this.rain.points.visible = false;
    }
  }

  /* ---------------- hava durumu ---------------- */
  applyTheme(id, instant = false) {
    const cfg = THEMES[id] || THEMES.sunset;
    const target = buildRuntime(cfg);
    if (instant || !this.currentTheme || this.currentTheme.id === target.id) {
      this.currentTheme = cloneRuntime(target);
      this.themeTarget = null;
      this.themeFrom = cloneRuntime(target);
      this.themeT = 1;
      this._envPending = false;
      const envChanged = !this._envTex || (this.currentTheme && this.currentTheme.id !== target.id);
      this._applyThemeValues();
      if (envChanged) this.refreshEnvironment();
    } else {
      this.themeFrom = cloneRuntime(this.currentTheme);
      this.themeTarget = target;
      this.themeT = 0;
      this.themeDuration = 2.2;
      this._envPending = true;
    }
  }

  _applyThemeValues() {
    const th = this.currentTheme;
    this.sky.setColors({
      top: th.colors.top.getHex(),
      mid: th.colors.mid.getHex(),
      horizon: th.colors.horizon.getHex(),
      ground: th.colors.ground.getHex(),
      sun: th.colors.sun.getHex(),
      moon: th.colors.moon.getHex(),
      cloud: th.colors.cloud.getHex(),
      sunDir: th.sunDir,
      moonDir: th.moonDir,
      sunStrength: th.nums.sunStrength,
      moonStrength: th.nums.moonStrength,
      stars: th.nums.stars,
      aurora: th.nums.aurora,
      haze: th.nums.haze,
    });
    for (const field of this.clouds) field.setTheme({
      cloudLit: th.colors.cloudLit,
      cloudShade: th.colors.cloudShade,
      cloudOpacity: th.nums.cloudOpacity,
      fog: th.colors.fog,
      fogDensity: th.nums.fogDensity,
    });
    for (const field of this.clouds) field.setSunDir?.(th.sunDir);
    this.scene.fog.color.copy(th.colors.fog);
    this.scene.fog.density = th.nums.fogDensity;
    this.renderer.toneMappingExposure = th.nums.exposure;
    this.hemi.color.copy(th.colors.hemiSky);
    this.hemi.groundColor.copy(th.colors.hemiGround);
    this.hemi.intensity = th.nums.hemiIntensity;
    this.sun.color.copy(th.colors.sunColor);
    this.sun.intensity = th.nums.sunIntensity;
    this.sun.position.copy(th.sunPos);
    this.sun.target.position.set(0, 2.5, 0);
    this.fill.color.copy(th.colors.fillColor);
    this.fill.intensity = th.nums.fillIntensity;
    this.rain.points.visible = this.stormActive;
    if (this.scene.environmentIntensity !== undefined) this.scene.environmentIntensity = 0.26;
  }

  _updateThemeTransition(dt) {
    if (!this.themeTarget || this.themeT >= 1) return;
    this.themeT = Math.min(1, this.themeT + dt / this.themeDuration);
    const t = smootherstep(0, 1, this.themeT);
    const a = this.themeFrom;
    const b = this.themeTarget;
    const cur = this.currentTheme;
    for (const key of COLOR_KEYS) cur.colors[key].copy(a.colors[key]).lerp(b.colors[key], t);
    for (const key of NUMBER_KEYS) cur.nums[key] = lerp(a.nums[key], b.nums[key], t);
    cur.sunDir.copy(a.sunDir).lerp(b.sunDir, t).normalize();
    cur.moonDir.copy(a.moonDir).lerp(b.moonDir, t).normalize();
    cur.sunPos.copy(a.sunPos).lerp(b.sunPos, t);
    cur.id = b.id;
    cur.name = b.name;
    cur.icon = b.icon;
    cur.desc = b.desc;
    this._applyThemeValues();
    if (this.themeT >= 1 && this._envPending) {
      this._envPending = false;
      this.refreshEnvironment();
    }
  }

  refreshEnvironment() {
    if (!this.sky) return;
    try {
      const tex = this.sky.captureEnvironment(this.renderer);
      if (this._envTex) this._envTex.dispose();
      this._envTex = tex;
      this.scene.environment = tex;
    } catch (err) {
      console.warn("Ortam haritası üretilemedi.", err);
    }
  }

  clearFlash() {
    this.flash = 0;
    this.boltMat.opacity = 0;
    this.flashLight.intensity = 0;
    this.sky.setFlash(0);
    for (const field of this.clouds) field.setLightning(0);
  }

  /* ---------------- kamera ---------------- */
  _updateCamera(dt, time) {
    const cam = this.cam;
    const preset = this.camBase[cam.mode];
    cam.distance = damp(cam.distance, preset.distance, 2.4, dt);
    cam.targetY = damp(cam.targetY, preset.targetY, 2.4, dt);
    const baseElev = preset.elevation;

    // giriş dönüşü
    let introAz = 0;
    let introDist = 0;
    if (cam.intro.active) {
      cam.intro.t += dt;
      const t = clamp(cam.intro.t / cam.intro.duration, 0, 1);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      introAz = cam.intro.fromAz * (1 - e);
      introDist = (1 - e) * 2.6;
      if (t >= 1) cam.intro.active = false;
    }

    // boşta yumuşak süzülme (hareket azaltmada daha da sessiz)
    const motion = this.motionScale || 1;
    let idleAz = 0;
    let idleElev = 0;
    if (cam.idle) {
      idleAz = Math.sin(time * 0.07) * 0.055 * motion;
      idleElev = Math.sin(time * 0.05 + 1.3) * 0.02 * motion;
    }

    // ışık huzmesine göre en fazla ~12° eğilme; bırakınca bekle
    const yawRatio = clamp(this.beam.yaw / 1.15, -1, 1);
    const pitchRatio = clamp((this.beam.pitch - 0.08) / 0.5, -1, 1);
    cam.tiltHold = Math.max(0, (cam.tiltHold || 0) - dt);
    const tiltScale = (this.dragging || cam.tiltHold > 0 ? 1 : 0) * motion;
    const targetTiltAz = yawRatio * 0.195 * tiltScale;
    const targetTiltElev = -pitchRatio * 0.0825 * tiltScale;
    const targetRoll = -yawRatio * 0.0825 * tiltScale;
    cam.tiltAz = damp(cam.tiltAz, targetTiltAz, 2.2, dt);
    cam.tiltElev = damp(cam.tiltElev, targetTiltElev, 2.2, dt);
    cam.roll = damp(cam.roll, targetRoll, 2.2, dt);

    // fov
    const targetFov = this._targetFov();
    if (Math.abs(this.camera.fov - targetFov) > 0.01) {
      this.camera.fov = damp(this.camera.fov, targetFov, 3, dt);
      this.camera.updateProjectionMatrix();
    }

    const elev = baseElev + cam.tiltElev + idleElev;
    const az = cam.azimuth + introAz + idleAz + cam.tiltAz;
    const dist = cam.distance + introDist;
    const target = this.cameraTarget;
    target.set(0, cam.targetY - pitchRatio * 0.35, 0);

    const cx = target.x + Math.sin(az) * Math.cos(elev) * dist;
    const cy = target.y + Math.sin(elev) * dist;
    const cz = target.z + Math.cos(az) * Math.cos(elev) * dist;

    cam.shake = Math.max(0, cam.shake - dt * 1.5);
    cam.shake *= Math.exp(-dt * 2.2);
    const sh = cam.shake;
    const sPhase = cam.shakePhase + time * 34;
    const shakeX = (Math.sin(sPhase * 1.7) + Math.sin(sPhase * 3.1) * 0.5) * sh;
    const shakeY = (Math.cos(sPhase * 2.3) + Math.sin(sPhase * 4.1) * 0.4) * sh;
    const shakeZ = Math.sin(sPhase * 1.3) * sh * 0.5;

    this.camera.position.set(cx + shakeX, cy + shakeY, cz + shakeZ);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(target);
    this.camera.rotateZ(cam.roll + shakeX * 0.5 + Math.sin(sPhase * 0.8) * sh * 0.2);
    this.camera.updateMatrixWorld();
  }

  /* ---------------- şimşek ---------------- */
  _strike() {
    const strength = rand(0.55, 1);
    this.flash = Math.max(this.flash, strength);
    this.boltMat.opacity = 0.85;
    const count = 22;
    const baseX = rand(-24, 22);
    const baseZ = rand(-52, -34);
    const pts = this.boltGeo.attributes.position.array;
    let x = baseX;
    let y = rand(21, 29);
    let z = baseZ;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      if (i > 0) {
        x += rand(-2.6, 2.6);
        y -= rand(0.4, 1.7);
        z += rand(-1.2, 1.2);
        if (Math.random() > 0.82) x += rand(-5, 5);
      }
      pts[i * 3] = x;
      pts[i * 3 + 1] = y;
      pts[i * 3 + 2] = z;
      void t;
    }
    this.boltGeo.setDrawRange(0, count);
    this.boltGeo.attributes.position.needsUpdate = true;
    this.boltGeo.computeBoundingSphere();
    this.thunderTimer = rand(0.45, 1.5);
    if (this.onFlash) this.onFlash(strength);
    if (this.onStrike) this.onStrike(strength);
  }

  setShield(active) {
    this.shieldActive = Boolean(active);
    if (this.shieldActive && this.shieldDome) this.shieldDome.visible = true;
  }

  _updateShield(dt, time) {
    if (!this.shieldDome) return;
    const target = this.shieldActive ? 1 : 0;
    this.shieldMix += (target - this.shieldMix) * Math.min(1, dt * 5.5);
    this.shieldFlash = Math.max(0, this.shieldFlash - dt * 2.6);
    if (this.shieldMix > 0.01 || this.shieldActive || this.shieldFlash > 0.01) {
      this.shieldDome.visible = true;
      const pulse = 0.82 + 0.18 * Math.sin(time * 4.2);
      const flash = this.shieldFlash;
      this.shieldMat.color.setHex(flash > 0.01 ? 0xff5240 : 0xffd27a);
      this.shieldMat.opacity = (0.055 + 0.14 * this.shieldMix + flash * 0.14) * pulse;
      this.shieldDome.scale.setScalar(1 + (1 - this.shieldMix) * 0.1 + Math.sin(time * 3.1) * 0.012 + Math.sin(time * 70) * flash * 0.035);
      this.shieldDome.rotation.y += dt * 0.16;
    } else {
      this.shieldDome.visible = false;
    }
  }

  _updateStorm(dt, time) {
    this.flash = Math.max(0, this.flash - dt * 3.2);
    this.boltMat.opacity = Math.max(0, this.boltMat.opacity - dt * 5);
    this.sky.setFlash(this.flash * 1.15);
    for (const field of this.clouds) field.setLightning(this.flash * 0.9);
    this.flashLight.intensity = this.flash * 4.5;

    if (this.thunderTimer > 0) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = -1;
        this.addShake(0.13);
        if (this.onThunder) this.onThunder();
      }
    }

    if (!this.stormActive) {
      if (this.boltMat.opacity <= 0.001) this.boltMat.opacity = 0;
      return;
    }

    this.strikeTimer -= dt;
    if (this.strikeTimer <= 0 && this.boltMat.opacity < 0.05) {
      this._strike();
      this.strikeTimer = rand(2.2, 4.6);
    }
    this.rain.update(dt, true);
    if (this.boltMat.opacity > 0.01) this.boltMat.opacity -= dt * 0.6;
    if (this.onFlash && this.flash > 0.02) this.onFlash(this.flash * 0.35);
  }

  /* ---------------- güncelleme ---------------- */
  update(dt, time, sim = {}) {
    this.time = time;
    this._updateThemeTransition(dt);

    this.sky.update(time, this.camera);
    for (const field of this.clouds) {
      field.update(time);
    }

    if (this.showcaseActive) {
      this.showcase.update(dt, time);
      this._updateStorm(dt, time);
      this._updateCamera(dt, time);
      return;
    }

    const islandCtx = this._islandCtx || (this._islandCtx = { steamPool: this.steam });
    islandCtx.steamPool = this.steam;
    islandCtx.windSpeed = sim.windSpeed ?? 1;
    islandCtx.windLevel = sim.windLevel ?? 0;
    islandCtx.mirrorLevel = sim.mirrorLevel ?? 0;
    islandCtx.fuelLevel = sim.fuelLevel ?? 0;
    islandCtx.beamPower = sim.beamPower ?? 1;
    this.island.update(time, dt, islandCtx);
    this.mirrorBeam.setOrigin(this.island.anchors.mirror);

    // Kare başına yeni dizi/target nesnesi üretmeden huzme hedeflerini yeniden kullan.
    const beamTargets = this._beamTargets;
    beamTargets.length = 0;
    for (const ship of this.fleet.ships) beamTargets.push(ship);
    this.raiders.appendAimTargets(beamTargets);
    this.beam.update(dt, time, beamTargets, sim.beamBoost ?? 0);
    this.mirrorBeam.update(dt, time);

    if (sim.mirrorTarget) {
      this.mirrorBeam.setTarget(sim.mirrorTarget, sim.mirrorStrength ?? 0.5);
    } else {
      this.mirrorBeam.active = false;
    }

    this.fleet.update(dt, time, this.beam.origin);
    this.raiders.update(dt, time);
    this._updateShield(dt, time);
    this.sparks.update(dt);
    this.steam.update(dt);

    this._updateStorm(dt, time);
    this._updateCamera(dt, time);
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  projectToScreen(v3) {
    const v = v3.clone().project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * this.viewport.width,
      y: (-v.y * 0.5 + 0.5) * this.viewport.height,
      visible: v.z < 1 && v.z > -1,
    };
  }

  getTheme() {
    return this.currentTheme;
  }

  getShipBand() {
    if (this.cam.mode === "close") {
      return { yMin: 9.4, yMax: 12.3, zMin: -16, zMax: -6.5 };
    }
    return { yMin: 9.6, yMax: 13.0, zMin: -19, zMax: -7.5 };
  }
}
