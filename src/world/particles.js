import * as THREE from "three";
import { rand } from "../core/utils.js";

const particleVertex = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute vec3 aColor;

  uniform float uScale;

  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(0.15, -mv.z);
    gl_PointSize = aSize * uScale / dist;
    gl_Position = projectionMatrix * mv;
    vAlpha = aAlpha;
    vColor = aColor;
  }
`;

const particleFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    float a = tex.a * vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor * tex.rgb, a);
    #include <colorspace_fragment>
  }
`;

export class ParticlePool {
  constructor(texture, { capacity = 260, blending = THREE.AdditiveBlending, opacity = 1 } = {}) {
    this.capacity = capacity;
    this.cursor = 0;
    this.active = 0;
    this.opacity = opacity;

    this.positions = new Float32Array(capacity * 3);
    this.sizes = new Float32Array(capacity);
    this.alphas = new Float32Array(capacity);
    this.colors = new Float32Array(capacity * 3);
    this.data = new Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.data[i] = {
        active: false,
        vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1,
        baseSize: 0.2,
        gravity: 0,
        drag: 0,
        fadeIn: 0.1,
        grow: 0,
      };
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alphas, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(this.colors, 3));
    geo.setDrawRange(0, 0);
    this.geometry = geo;

    this.material = new THREE.ShaderMaterial({
      name: "Particles",
      vertexShader: particleVertex,
      fragmentShader: particleFragment,
      uniforms: {
        uMap: { value: texture },
        uScale: { value: 400 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending,
      toneMapped: false,
      fog: false,
    });

    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
  }

  setScale(scale) {
    this.material.uniforms.uScale.value = scale;
  }

  emit(position, options = {}) {
    const {
      count = 10,
      color = new THREE.Color(0xffd27a),
      speed = 1.4,
      spread = 0.6,
      size = [0.12, 0.3],
      life = [0.6, 1.4],
      gravity = -0.6,
      drag = 0.6,
      direction = null,
      fadeIn = 0.08,
      grow = 0.2,
    } = options;

    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
      const p = this.data[i];
      p.active = true;
      p.life = rand(life[0], life[1]);
      p.maxLife = p.life;
      p.baseSize = rand(size[0], size[1]);
      p.gravity = gravity;
      p.drag = drag;
      p.fadeIn = fadeIn;
      p.grow = grow;

      const dx = (Math.random() - 0.5) * 2;
      const dy = (Math.random() - 0.5) * 2;
      const dz = (Math.random() - 0.5) * 2;
      const len = Math.hypot(dx, dy, dz) || 1;
      const sp = speed * (0.4 + Math.random() * 0.8);
      p.vx = (dx / len) * sp * spread + (direction ? direction.x * speed : 0);
      p.vy = (dy / len) * sp * spread + (direction ? direction.y * speed : 0);
      p.vz = (dz / len) * sp * spread + (direction ? direction.z * speed : 0);

      this.positions[i * 3] = position.x + (Math.random() - 0.5) * spread * 0.8;
      this.positions[i * 3 + 1] = position.y + (Math.random() - 0.5) * spread * 0.8;
      this.positions[i * 3 + 2] = position.z + (Math.random() - 0.5) * spread * 0.8;
      this.sizes[i] = p.baseSize;
      this.alphas[i] = 0;
      this.colors[i * 3] = color.r;
      this.colors[i * 3 + 1] = color.g;
      this.colors[i * 3 + 2] = color.b;
    }
  }

  update(dt) {
    const pos = this.positions;
    const sizes = this.sizes;
    const alphas = this.alphas;
    let active = 0;
    for (let i = 0; i < this.capacity; i++) {
      const d = this.data[i];
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.active = false;
        continue;
      }
      d.vy += d.gravity * dt;
      const damp = Math.max(0, 1 - d.drag * dt);
      d.vx *= damp;
      d.vz *= damp;
      pos[i * 3] += d.vx * dt;
      pos[i * 3 + 1] += d.vy * dt;
      pos[i * 3 + 2] += d.vz * dt;

      const t = d.life / d.maxLife;
      const fade = t > 1 - d.fadeIn ? (1 - t) / d.fadeIn : Math.min(1, t / 0.35);
      alphas[i] = Math.max(0, fade) * this.opacity;
      sizes[i] = d.baseSize * (1 + (1 - t) * d.grow);
      active++;
    }
    this.active = active;
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aAlpha.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.data[i].active = false;
      this.alphas[i] = 0;
    }
    this.active = 0;
    this.cursor = 0;
    this.geometry.attributes.aAlpha.needsUpdate = true;
  }
}
