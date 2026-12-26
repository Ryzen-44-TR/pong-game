import * as THREE from "three";
import { rand, clamp, seeded } from "../core/utils.js";

/* ============================================================
   Hacimsel bulut katmanları.
   Yüzlerce yumuşak bulut pulu tek bir çizim çağrısında,
   örneklemeli (instanced) billboard'larla çizilir.
   ============================================================ */

const cloudVertex = /* glsl */ `
  attribute vec3 aPos;
  attribute vec2 aSize;
  attribute float aRot;
  attribute float aShade;
  attribute float aTint;
  attribute float aAlpha;
  attribute float aVariant;
  attribute float aPhase;
  attribute float aSpeed;

  uniform float uTime;
  uniform float uFlat;
  uniform vec3 uLitColor;
  uniform vec3 uShadeColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFog;
  varying float vDeep;

  void main() {
    vec3 pos = aPos;
    pos.x += sin(uTime * 0.019 + aPhase) * (0.6 + aSpeed * 2.2);
    pos.y += cos(uTime * 0.013 + aPhase * 1.7) * 0.35;

    float ang = aRot + sin(uTime * 0.021 + aPhase) * 0.05;
    float cs = cos(ang);
    float sn = sin(ang);
    vec2 q = position.xy;
    vec2 rq = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs) * aSize;

    vec4 mv;
    if (uFlat > 0.5) {
      vec3 world = vec3(pos.x + rq.x, pos.y, pos.z + rq.y);
      mv = viewMatrix * vec4(world, 1.0);
    } else {
      mv = modelViewMatrix * vec4(pos, 1.0);
      mv.xy += rq;
    }

    vUv = uv * 0.5 + vec2(mod(aVariant, 2.0), floor(aVariant * 0.5)) * 0.5;
    vColor = mix(uShadeColor, uLitColor, aShade) * aTint;
    vDeep = 1.0 - smoothstep(-12.0, 2.0, pos.y);
    vColor *= mix(1.0, 0.78, vDeep);
    vAlpha = aAlpha;

    float dist = -mv.z;
    vFog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);

    gl_Position = projectionMatrix * mv;
  }
`;

const cloudFragment = /* glsl */ `
  precision highp float;

  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uLightning;
  uniform vec3 uFogColor;
  uniform vec3 uLitColor;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vFog;
  varying float vDeep;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.004) discard;

    vec3 col = vColor * tex.rgb;
    // fırtına aydınlanması bulutların içinden geçer
    col += uLitColor * uLightning * tex.a * 0.65;
    col = mix(col, uFogColor, vFog * 0.68);

    float a = tex.a * vAlpha * uOpacity * (1.0 - vFog * 0.5);
    if (a < 0.004) discard;

    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

export class CloudField {
  constructor(texture, options = {}) {
    const {
      count = 200,
      center = [0, 8, -30],
      spread = [40, 10, 12],
      sizeRange = [5, 14],
      flat = false,
      opacity = 0.85,
      alphaRange = [0.4, 0.9],
      shadeBase = 0.5,
      order = 2,
      seed = 7,
    } = options;

    this.count = count;
    this.opacity = opacity;
    const rnd = seeded(seed);
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute("position", quad.attributes.position);
    geo.setAttribute("uv", quad.attributes.uv);
    geo.instanceCount = count;

    const pos = new Float32Array(count * 3);
    const sizes = new Float32Array(count * 2);
    const rot = new Float32Array(count);
    const shade = new Float32Array(count);
    const tint = new Float32Array(count);
    const alpha = new Float32Array(count);
    const variant = new Float32Array(count);
    const phase = new Float32Array(count);
    const speed = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const x = (rnd() - 0.5) * spread[0] * 2 + center[0];
      const y = (rnd() - 0.5) * spread[1] * 2 + center[1];
      const z = (rnd() - 0.5) * spread[2] * 2 + center[2];
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const s = sizeRange[0] + rnd() * (sizeRange[1] - sizeRange[0]);
      sizes[i * 2] = s * (1.15 + rnd() * 0.5);
      sizes[i * 2 + 1] = s * (0.5 + rnd() * 0.32);
      rot[i] = rnd() * Math.PI * 2;
      const heightMix = clamp((y - center[1] + spread[1]) / (spread[1] * 2), 0, 1);
      shade[i] = clamp(shadeBase + heightMix * 0.45 + (rnd() - 0.5) * 0.35, 0, 1);
      tint[i] = 0.82 + rnd() * 0.28;
      alpha[i] = alphaRange[0] + rnd() * (alphaRange[1] - alphaRange[0]);
      variant[i] = Math.floor(rnd() * 4);
      phase[i] = rnd() * Math.PI * 2;
      speed[i] = rnd();
    }

    geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 2));
    geo.setAttribute("aRot", new THREE.InstancedBufferAttribute(rot, 1));
    geo.setAttribute("aShade", new THREE.InstancedBufferAttribute(shade, 1));
    geo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 1));
    geo.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(alpha, 1));
    geo.setAttribute("aVariant", new THREE.InstancedBufferAttribute(variant, 1));
    geo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
    geo.setAttribute("aSpeed", new THREE.InstancedBufferAttribute(speed, 1));

    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -20), 260);

    this.material = new THREE.ShaderMaterial({
      name: "CloudField",
      vertexShader: cloudVertex,
      fragmentShader: cloudFragment,
      uniforms: {
        uMap: { value: texture },
        uTime: { value: 0 },
        uFlat: { value: flat ? 1 : 0 },
        uOpacity: { value: opacity },
        uLightning: { value: 0 },
        uLitColor: { value: new THREE.Color(0xffd6b1) },
        uShadeColor: { value: new THREE.Color(0x5d5170) },
        uFogColor: { value: new THREE.Color(0xd2a08a) },
        uFogDensity: { value: 0.009 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
      fog: false,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.uniforms = this.material.uniforms;
  }

  setTheme(theme) {
    this.uniforms.uLitColor.value.copy(theme.cloudLit);
    this.uniforms.uShadeColor.value.copy(theme.cloudShade);
    this.uniforms.uFogColor.value.copy(theme.fog);
    this.uniforms.uFogDensity.value = theme.fogDensity;
    this.uniforms.uOpacity.value = this.opacity * (theme.cloudOpacity ?? 1);
  }

  setLightning(v) {
    this.uniforms.uLightning.value = v;
  }

  update(time) {
    this.uniforms.uTime.value = time;
  }
}

/* ============================================================
   Fırtına yağmuru
   ============================================================ */
export class RainField {
  constructor(texture) {
    const count = 850;
    this.count = count;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    this.speeds = speeds;
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rand(-30, 30);
      pos[i * 3 + 1] = rand(-6, 30);
      pos[i * 3 + 2] = rand(-35, 20);
      speeds[i] = rand(12, 22);
    }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.material = new THREE.PointsMaterial({
      map: texture,
      color: 0xb8cff5,
      size: 0.52,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.NormalBlending,
      sizeAttenuation: true,
      fog: false,
      toneMapped: false,
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.visible = false;
  }

  update(dt, active) {
    this.points.visible = active;
    if (!active) return;
    const pos = this.points.geometry.attributes.position;
    const arr = pos.array;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      arr[idx + 1] -= this.speeds[i] * dt;
      arr[idx] -= dt * 3.2;
      if (arr[idx + 1] < -8) {
        arr[idx + 1] = rand(20, 32);
        arr[idx] = rand(-30, 30);
        arr[idx + 2] = rand(-35, 20);
      }
      if (arr[idx] < -32) arr[idx] = 32;
    }
    pos.needsUpdate = true;
  }
}

/* ============================================================
   Bulut denizi: ufka kadar uzanan, prosedürel olarak
   gölgelenen yumuşak bulut düzlemi.
   ============================================================ */
const seaVertex = /* glsl */ `
  varying vec3 vWorld;
  varying float vDist;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mv = viewMatrix * world;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const seaFragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uLitColor;
  uniform vec3 uShadeColor;
  uniform vec3 uFogColor;
  uniform float uOpacity;
  uniform float uFogDensity;
  uniform vec3 uSunDir;
  varying vec3 vWorld;
  varying float vDist;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.07 + 17.3;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vWorld.xz * 0.085;
    vec2 drift = vec2(uTime * 0.006, uTime * 0.004);
    float n1 = fbm(p + drift);
    float n2 = fbm(p * 2.25 - drift * 1.6 + 9.4);
    float n3 = fbm(p * 5.3 + drift * 2.1 - 3.7);
    float dens = n1 * 0.58 + n2 * 0.3 + n3 * 0.12;

    float e = 0.03;
    float gx = fbm(p + vec2(e, 0.0) + drift) - n1;
    float gz = fbm(p + vec2(0.0, e) + drift) - n1;
    float bump = clamp((gx + gz) * 9.0, -0.65, 0.65);

    float puff = smoothstep(0.3, 0.7, dens);
    float light = smoothstep(0.3, 0.8, dens + n2 * 0.14 - n3 * 0.04);

    vec3 col = mix(uShadeColor, uLitColor, clamp(light * 0.92 + 0.08, 0.0, 1.0));
    col *= 1.0 + bump * 0.55;
    // güneşe bakan yamaçlar daha sıcak
    vec2 sunXZ = normalize(uSunDir.xz + vec2(0.0001));
    float sunSide = smoothstep(-0.35, 1.0, dot(normalize(vWorld.xz + vec2(0.001)), sunXZ));
    col += uLitColor * sunSide * 0.12;

    // adanın altında kalan bölge kendi gölgesinde
    float nearIsland = 1.0 - smoothstep(3.5, 13.0, length(vWorld.xz));
    col *= 1.0 - nearIsland * 0.38;

    float fog = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist * 2.4);
    col = mix(col, uFogColor, fog * 0.86);

    float alpha = mix(0.52, 0.97, puff) * uOpacity;
    alpha *= smoothstep(128.0, 92.0, length(vWorld.xz));
    alpha *= 1.0 - fog * 0.8;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

export class CloudSea {
  constructor(texture) {
    this.uniforms = {
      uTime: { value: 0 },
      uLitColor: { value: new THREE.Color(0xffc08a) },
      uShadeColor: { value: new THREE.Color(0x4a4160) },
      uFogColor: { value: new THREE.Color(0x9a6f70) },
      uOpacity: { value: 1 },
      uFogDensity: { value: 0.0078 },
      uSunDir: { value: new THREE.Vector3(0.7, 0.2, -0.6) },
    };
    this.material = new THREE.ShaderMaterial({
      name: "CloudSea",
      vertexShader: seaVertex,
      fragmentShader: seaFragment,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
      fog: false,
    });
    const geo = new THREE.PlaneGeometry(230, 230, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = -13.2;
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.texture = texture;
  }

  setTheme(theme) {
    this.uniforms.uLitColor.value.copy(theme.cloudLit);
    this.uniforms.uShadeColor.value.copy(theme.cloudShade).multiplyScalar(1.45);
    this.uniforms.uFogColor.value.copy(theme.fog);
    this.uniforms.uFogDensity.value = theme.fogDensity;
    this.uniforms.uOpacity.value = theme.cloudOpacity ?? 1;
  }

  setSunDir(v) {
    if (v) this.uniforms.uSunDir.value.copy(v);
  }

  setLightning(v) {
    this.uniforms.uLitColor.value.offsetHSL(0, 0, v * 0.05);
  }

  update(time) {
    this.uniforms.uTime.value = time;
  }
}
