import * as THREE from "three";
import { clamp, damp, TAU, lerp } from "../core/utils.js";
import { glowSprite } from "./parts.js";

/* ============================================================
   Fenerin hacimsel altın ışık huzmesi ve kristal aynanın
   otomatik yan ışını.
   ============================================================ */

const UP = new THREE.Vector3(0, 1, 0);
const AIM_EDGE = 0.2;

/** Kenara yaklaşırken adımı kısaltan yumuşak sınır. */
function softAimStep(v, lo, hi, delta) {
  const room = delta > 0 ? hi - v : v - lo;
  if (room <= 0) return v;
  const cap = Math.max(0.0001, room * 0.55);
  const limited = Math.sign(delta) * Math.min(Math.abs(delta), cap);
  const factor = clamp(room / AIM_EDGE, 0.12, 1);
  return clamp(v + limited * factor, lo, hi);
}

function coneGeometry(length, radius, radial = 36, rings = 12) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const r = radius * Math.pow(t, 0.82);
    for (let i = 0; i <= radial; i++) {
      const a = (i / radial) * TAU;
      positions.push(Math.cos(a) * r, t * length, Math.sin(a) * r);
      uvs.push(i / radial, t);
      normals.push(Math.cos(a), 0.18, Math.sin(a));
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < radial; i++) {
      const a = j * (radial + 1) + i;
      const b = a + 1;
      const c = a + radial + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}


const sheetVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sheetFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPower;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    float across = vUv.x * 2.0 - 1.0;
    float edge = pow(max(0.0, 1.0 - abs(across)), 1.7);
    float start = smoothstep(0.015, 0.1, vUv.y);
    float end = 1.0 - smoothstep(0.58, 1.0, vUv.y);
    float bands = 0.86 + 0.14 * sin(vUv.x * 18.0 + uTime * 1.4);
    float flicker = 0.92 + 0.08 * sin(uTime * 9.0 + vUv.y * 12.0);
    float streaks = 0.9 + 0.1 * hash(vec2(floor(vUv.x * 24.0), floor(vUv.y * 40.0)));
    float alpha = uOpacity * edge * start * end * bands * flicker * streaks * uPower;
    vec3 col = mix(uColor, uCoreColor, pow(edge, 2.2) * 0.55 + (1.0 - vUv.y) * 0.25);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

function sheetGeometry(width, length, spread) {
  const geo = new THREE.BufferGeometry();
  const hw = width * 0.5;
  const positions = [
    -hw, 0, 0, hw, 0, 0,
    -hw * spread, length, 0, hw * spread, length, 0,
  ];
  const uvs = [0, 0, 1, 0, 0, 1, 1, 1];
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  return geo;
}

const beamVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vViewPos = mv.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mv;
  }
`;

const beamFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPower;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    float along = clamp(vUv.y, 0.0, 1.0);
    float facing = abs(dot(normalize(vNormalView), normalize(-vViewPos)));
    float soft = smoothstep(0.02, 0.72, facing);

    float start = smoothstep(0.015, 0.08, along);
    float end = 1.0 - smoothstep(0.62, 1.0, along);
    float bands = 0.82 + 0.18 * sin(vUv.x * 6.2831 * 9.0 + uTime * 1.7);
    float flicker = 0.9 + 0.1 * sin(uTime * 11.0 + along * 16.0);
    float streaks = 0.9 + 0.1 * hash(vec2(floor(vUv.x * 40.0), floor(along * 26.0)));

    float alpha = uOpacity * start * end * soft * bands * flicker * streaks * uPower;
    vec3 col = mix(uColor, uCoreColor, pow(1.0 - along, 2.2) * 0.85);
    col *= 1.0 + pow(1.0 - along, 4.0) * 0.8;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const dustVertex = /* glsl */ `
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aSize;
  uniform float uTime;
  uniform float uLength;
  uniform float uOn;
  uniform float uScale;
  varying float vAlpha;

  void main() {
    float t = fract(aPhase + uTime * aSpeed * 0.055);
    float ang = aPhase * 31.0 + uTime * (0.15 + aSpeed * 0.2);
    float rad = t * 4.6 * (0.15 + aSize);
    vec3 pos = vec3(cos(ang) * rad, t * uLength, sin(ang) * rad);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * 0.55 * uScale / max(0.2, -mv.z);
    gl_Position = projectionMatrix * mv;
    vAlpha = (1.0 - t * 0.75) * uOn;
  }
`;

const dustFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * tex.rgb, a);
    #include <colorspace_fragment>
  }
`;

export class BeaconBeam {
  constructor(bank) {
    this.bank = bank;
    this.origin = new THREE.Vector3(-1.7, 8.8, -2.3);
    // huzme adanın arkasındaki gemi şeridine doğru bakar (-z)
    const baseYaw = 0.3;
    const basePitch = 0.09;
    const cp = Math.cos(basePitch);
    this.dir = new THREE.Vector3(Math.sin(baseYaw) * cp, Math.sin(basePitch), -Math.cos(baseYaw) * cp).normalize();
    this.yaw = baseYaw;
    this.pitch = basePitch;
    this.targetYaw = baseYaw;
    this.targetPitch = basePitch;
    this.power = 1;
    this.width = 1;
    this.inputActive = false;
    this.glideYaw = 0;
    this.glidePitch = 0;
    this.glideTime = 0;
    this.glideDur = 0.5;
    this.lastAimYaw = 0;
    this.lastAimPitch = 0;
    this.lastAimAt = -1;
    this.warmth = 0;
    this._warmColor = new THREE.Color(0xff8a3a);
    this._baseLayerColors = [];
    this._baseCoreColors = [];
    this._baseFlare = null;
    this._baseSoft = null;
    this._baseDust = null;
    this._baseSpot = null;
    this.signal = false;
    this.signalMix = 0;
    this.length = 44;
    this.group = new THREE.Group();
    this.group.name = "Işık Huzmesi";
    this.group.position.copy(this.origin);

    this.layers = [];
    const specs = [
      { radius: 8.4, opacity: 0.022, core: false },
      { radius: 5.2, opacity: 0.034, core: false },
      { radius: 2.8, opacity: 0.05, core: false },
      { radius: 1.0, opacity: 0.075, core: true },
    ];
    for (const s of specs) {
      const mat = new THREE.ShaderMaterial({
        name: "BeamLayer",
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
        uniforms: {
          uColor: { value: new THREE.Color(s.core ? 0xffe3a3 : 0xffc06a) },
          uCoreColor: { value: new THREE.Color(0xfff6d9) },
          uTime: { value: 0 },
          uOpacity: { value: s.opacity },
          uPower: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(coneGeometry(this.length, s.radius, 32, 14), mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 20;
      this.group.add(mesh);
      this.layers.push({ mesh, mat, baseRadius: s.radius, baseOpacity: s.opacity });
    }

    // kaynak parlaması
    this.flare = glowSprite(bank.glow, 0xffd98f, 1.5, 0.3);
    this.flare.position.set(0, 0, 0);
    this.group.add(this.flare);

    // her açıdan görünen yumuşak huzme sütunu (kameraya bakan sprite'lar)
    this.soft = [];
    const softSpecs = [
      [1.6, 2.6, 0.16], [3.2, 3.4, 0.14], [5.4, 4.6, 0.12],
      [8.4, 6.2, 0.10], [12.5, 8.0, 0.085], [17.5, 10.0, 0.07], [24, 12.5, 0.055],
    ];
    for (const [dist, size, op] of softSpecs) {
      const mat = new THREE.SpriteMaterial({
        map: bank.glow,
        color: 0xffcf8d,
        transparent: true,
        opacity: op,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        fog: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(0, 0, -dist);
      sp.scale.setScalar(size);
      sp.renderOrder = 22;
      this.group.add(sp);
      this.soft.push({ sprite: sp, mat, base: op, size, dist });
    }

    // huzme içindeki toz
    const count = 240;
    const geo = new THREE.BufferGeometry();
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      phases[i] = Math.random();
      speeds[i] = 0.4 + Math.random() * 1.4;
      sizes[i] = 0.5 + Math.random() * 1.7;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    geo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    this.dustMat = new THREE.ShaderMaterial({
      name: "BeamDust",
      vertexShader: dustVertex,
      fragmentShader: dustFragment,
      uniforms: {
        uMap: { value: bank.glow },
        uColor: { value: new THREE.Color(0xffe3ae) },
        uTime: { value: 0 },
        uLength: { value: this.length * 0.86 },
        uOn: { value: 0.85 },
        uScale: { value: 500 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });
    this.dust = new THREE.Points(geo, this.dustMat);
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 21;
    this.group.add(this.dust);

    // gemileri aydınlatan ışık
    this.spot = new THREE.SpotLight(0xffce8a, 55, 60, 0.26, 0.8, 1.4);
    this.spot.position.copy(this.origin);
    this.spotTarget = new THREE.Object3D();
    this.spotTarget.position.copy(this.origin).add(this.dir.clone().multiplyScalar(30));
    this.spot.target = this.spotTarget;

    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._aimDir = new THREE.Vector3();
    this._aimBest = new THREE.Vector3();
    this._smoothDir = this.dir.clone();
    this.time = 0;
    this.intensity = 0.9;
  }

  addTo(scene) {
    scene.add(this.group);
    scene.add(this.spot);
    scene.add(this.spotTarget);
  }

  setOrigin(v) {
    this.origin.copy(v);
    this.group.position.copy(v);
    this.spot.position.copy(v);
  }

  setSignal(on) {
    this.signal = Boolean(on);
  }

  setColors(color, core = 0xfff6d9, glow = color) {
    const base = new THREE.Color(color);
    const coreCol = new THREE.Color(core);
    const glowCol = new THREE.Color(glow);
    this._baseLayerColors.length = 0;
    this._baseCoreColors.length = 0;
    for (const layer of this.layers) {
      this._baseLayerColors.push((layer.baseRadius < 2 ? coreCol : base).clone());
      this._baseCoreColors.push(coreCol.clone());
    }
    this._baseFlare = glowCol.clone();
    this._baseSoft = glowCol.clone();
    this._baseDust = coreCol.clone();
    this._baseSpot = base.clone();
    this._applyWarmth();
  }

  /** Seri uzadıkça huzmeyi ve spot ışığını sıcak turuncuya çeker. */
  setWarmth(value) {
    const v = clamp(value, 0, 1);
    if (Math.abs(v - this.warmth) < 0.008) return;
    this.warmth = v;
    this._applyWarmth();
  }

  _applyWarmth() {
    if (!this._baseLayerColors.length) return;
    const w = this.warmth;
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];
      layer.mat.uniforms.uColor.value.copy(this._baseLayerColors[i]).lerp(this._warmColor, w * 0.42);
      layer.mat.uniforms.uCoreColor.value.copy(this._baseCoreColors[i]).lerp(this._warmColor, w * 0.22);
    }
    if (this._baseFlare && this.flare?.material?.color) this.flare.material.color.copy(this._baseFlare).lerp(this._warmColor, w * 0.45);
    if (this._baseSoft) for (const s of this.soft) s.mat.color.copy(this._baseSoft).lerp(this._warmColor, w * 0.4);
    if (this._baseDust && this.dustMat) this.dustMat.uniforms.uColor.value.copy(this._baseDust).lerp(this._warmColor, w * 0.35);
    if (this._baseSpot && this.spot) this.spot.color.copy(this._baseSpot).lerp(this._warmColor, w * 0.5);
  }

  setPower(power, width) {
    this.power = power;
    this.width = width;
  }

  /** Sürükleme bittiğinde huzme kısa bir süre süzülüp dursun. */
  setInputActive(active) {
    const on = Boolean(active);
    if (on === this.inputActive) return;
    this.inputActive = on;
    if (on) {
      this.glideTime = 0;
      return;
    }
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    const fresh = now - this.lastAimAt < 90;
    this.glideYaw = fresh ? clamp(this.lastAimYaw * 14, -0.13, 0.13) : 0;
    this.glidePitch = fresh ? clamp(this.lastAimPitch * 14, -0.08, 0.08) : 0;
    this.glideTime = fresh ? this.glideDur : 0;
  }

  aim(dx, dy) {
    // Kenara yaklaşırken adım hem kısalır hem küçülür: sert duvar yerine fren.
    const beforeYaw = this.targetYaw;
    const beforePitch = this.targetPitch;
    this.targetYaw = softAimStep(this.targetYaw, -1.15, 1.15, dx * 0.0052);
    this.targetPitch = softAimStep(this.targetPitch, -0.2, 0.9, -dy * 0.0042);
    this.lastAimYaw = this.targetYaw - beforeYaw;
    this.lastAimPitch = this.targetPitch - beforePitch;
    this.lastAimAt = typeof performance !== "undefined" ? performance.now() : 0;
  }

  setAim(yaw, pitch) {
    this.targetYaw = clamp(yaw, -1.15, 1.15);
    this.targetPitch = clamp(pitch, -0.2, 0.9);
  }

  resetAim(instant = false) {
    this.targetYaw = 0.3;
    this.targetPitch = 0.09;
    if (instant) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
    }
  }

  /** Işının verilen noktaya olan uzaklığı (isabet testi için). */
  hitRadiusAt(t) {
    return 0.45 + t * 0.105 * this.width;
  }

  getBaseDir() {
    const cp = Math.cos(this.pitch);
    return this._v.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp).normalize();
  }

  update(dt, time, ships, extraBoost = 0) {
    this.time = time;
    let yawTarget = this.targetYaw;
    let pitchTarget = this.targetPitch;
    if (this.glideTime > 0) {
      this.glideTime = Math.max(0, this.glideTime - dt);
      const k = this.glideTime / this.glideDur;
      const ease = k * k;
      yawTarget = clamp(this.targetYaw + this.glideYaw * ease, -1.15, 1.15);
      pitchTarget = clamp(this.targetPitch + this.glidePitch * ease, -0.2, 0.9);
    }
    // Sürüklerken daha çevik (13,5), bırakınca yumuşak süzülme (8,5).
    const follow = this.inputActive ? 13.5 : 8.5;
    this.yaw = damp(this.yaw, yawTarget, follow, dt);
    this.pitch = damp(this.pitch, pitchTarget, follow, dt);
    this.signalMix = damp(this.signalMix, this.signal ? 1 : 0, 7, dt);

    const dir = this._aimDir.copy(this.getBaseDir());

    // Yumuşak nişan yardımı: ışık gemiye yaklaştıkça çekim kademesiz artar.
    // Sabit eşik + sabit çekim, gemi huzmeye girince sıçrama hissi veriyordu.
    if (ships && ships.length) {
      let best = null;
      let bestGain = 0;
      const maxAngle = 0.3;
      for (const ship of ships) {
        if (ship.delivered || ship.removed || ship.alive === false || ship.leaving) continue;
        const v = this._v.copy(ship.group.position).sub(this.origin);
        v.y += ship.centerY ?? 0.4;
        const d = v.length();
        if (d < 1) continue;
        v.divideScalar(d);
        const ang = Math.acos(clamp(dir.dot(v), -1, 1));
        if (ang >= maxAngle) continue;
        const closeness = 1 - ang / maxAngle;
        const gain = closeness * closeness * (3 - 2 * closeness) * 0.6;
        if (gain > bestGain) {
          bestGain = gain;
          // v, this._v'yi paylaşıyor; kopyalamazsak son gemi kazanır.
          best = this._aimBest.copy(v);
        }
      }
      if (best && bestGain > 0.001) {
        dir.lerp(best, bestGain).normalize();
      }
    }

    this.dir.copy(dir);
    this._q.setFromUnitVectors(UP, dir);
    this.group.quaternion.copy(this._q);

    const power = this.power + extraBoost + this.signalMix * 0.9 + this.warmth * 0.12;
    for (const layer of this.layers) {
      layer.mat.uniforms.uTime.value = time;
      layer.mat.uniforms.uPower.value = power;
      if (layer.isSheet) {
        layer.mat.uniforms.uOpacity.value = layer.baseOpacity * (0.94 + 0.06 * Math.sin(time * 5.1));
        layer.mesh.scale.set(this.width, 1, this.width);
      } else {
        layer.mat.uniforms.uOpacity.value = layer.baseOpacity * (0.9 + 0.1 * Math.sin(time * 6.3));
        layer.mesh.scale.set(this.width, 1, this.width);
      }
    }
    this.flare.material.opacity = 0.28 + Math.sin(time * 5.3) * 0.05 + this.signalMix * 0.28;
    this.flare.scale.setScalar(1.35 + Math.sin(time * 3.7) * 0.08 + this.signalMix * 0.55);
    for (const s of this.soft) {
      s.mat.opacity = s.base * (0.72 + Math.min(1.5, power) * 0.32) * (0.88 + Math.sin(time * 1.9 - s.dist * 0.22) * 0.12);
      s.sprite.scale.setScalar(s.size * (0.94 + this.width * 0.06));
    }

    this.dustMat.uniforms.uTime.value = time;
    this.dustMat.uniforms.uOn.value = 0.2 + Math.min(1, power) * 0.25;

    this.spot.position.copy(this.origin);
    this.spotTarget.position.copy(this.origin).addScaledVector(dir, 30);
    this.spotTarget.updateMatrixWorld();
    this.spot.intensity = 55 * power * (1 + this.warmth * 0.1);

    return dir;
  }

  setDustScale(scale) {
    this.dustMat.uniforms.uScale.value = scale;
  }
}

/* ============================================================
   Kristal Ayna'nın otomatik yan ışını
   ============================================================ */
export class MirrorBeam {
  constructor(bank) {
    this.group = new THREE.Group();
    this.group.name = "Yan Işın";
    this.origin = new THREE.Vector3();
    this.active = false;
    this.intensity = 0;

    this.mat = new THREE.ShaderMaterial({
      name: "MirrorBeam",
      vertexShader: beamVertex,
      fragmentShader: beamFragment,
      uniforms: {
        uColor: { value: new THREE.Color(0x9fe8ff) },
        uCoreColor: { value: new THREE.Color(0xeaffff) },
        uTime: { value: 0 },
        uOpacity: { value: 0.16 },
        uPower: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    });
    const geo = coneGeometry(1, 0.55, 20, 8);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 19;
    this.group.add(this.mesh);

    this.flare = glowSprite(bank.glow, 0x9fe8ff, 1.8, 0.7);
    this.group.add(this.flare);
    this._q = new THREE.Quaternion();
    this._up = new THREE.Vector3(0, 1, 0);
    this._target = new THREE.Vector3();
    this._dir = new THREE.Vector3();
  }

  addTo(scene) {
    scene.add(this.group);
  }

  setOrigin(v) {
    this.origin.copy(v);
  }

  setTarget(v, strength = 0) {
    if (!v) {
      this.active = false;
      return;
    }
    this.active = true;
    this._target.copy(v);
    this.intensity = strength;
    this._dir.copy(v).sub(this.origin);
    const dist = this._dir.length();
    if (dist < 0.5) {
      this.active = false;
      return;
    }
    this._dir.divideScalar(dist);
    this.group.position.copy(this.origin);
    this._q.setFromUnitVectors(this._up, this._dir);
    this.group.quaternion.copy(this._q);
    this.mesh.scale.set(1.6, dist, 1.6);
    this.flare.position.set(0, 0, 0);
    this.mesh.visible = true;
  }

  update(dt, time) {
    this.group.visible = this.active;
    this.mat.uniforms.uTime.value = time;
    this.mat.uniforms.uPower.value = this.intensity;
    this.mat.uniforms.uOpacity.value = 0.13 + 0.05 * Math.sin(time * 4.2);
    this.flare.material.opacity = this.active ? 0.4 + Math.sin(time * 3.4) * 0.15 : 0;
    this.group.position.copy(this.origin);
  }
}
