import * as THREE from "three";

/* ============================================================
   Gökyüzü kubbesi: gradyan, güneş/moon, yıldızlar, kuzey ışıkları
   ve şimşek parlaması. Tamamı tek bir gölgelendirici geçişi.
   ============================================================ */

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uMoonColor;
  uniform vec3 uMoonDir;
  uniform vec3 uCloudColor;
  uniform float uTime;
  uniform float uSunStrength;
  uniform float uMoonStrength;
  uniform float uStars;
  uniform float uAurora;
  uniform float uFlash;
  uniform float uHaze;

  varying vec3 vDir;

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
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + 11.7;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;

    // ana gradyan
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.055, h));
    col = mix(col, uTop, smoothstep(0.015, 0.155, h));
    col = mix(uGround, col, smoothstep(-0.22, 0.0, h));

    // ufuk pusu
    float hazeBand = exp(-abs(h) * 22.0) * uHaze;
    col = mix(col, uHorizon, hazeBand * 0.34);

    // güneş
    float sd = max(dot(dir, normalize(uSunDir)), 0.0);
    float sunGlow = pow(sd, 8.0) * 0.1 + pow(sd, 64.0) * 0.42 + pow(sd, 650.0) * 1.4;
    float sunDisk = smoothstep(0.99915, 0.99972, sd);
    col += uSunColor * (sunGlow + sunDisk * 3.2) * uSunStrength;
    // ufukta sıcak bant
    col += uSunColor * pow(sd, 3.0) * exp(-abs(h) * 9.0) * 0.16 * uSunStrength;

    // ay
    float md = max(dot(dir, normalize(uMoonDir)), 0.0);
    float moonDisk = smoothstep(0.99955, 0.99985, md);
    float moonHalo = pow(md, 90.0) * 0.5 + pow(md, 12.0) * 0.08;
    float crater = 0.82 + 0.18 * fbm(dir.xz * 42.0);
    col += uMoonColor * (moonDisk * crater * 3.2 + moonHalo) * uMoonStrength;

    // yıldızlar
    if (uStars > 0.001) {
      vec2 sp = vec2(atan(dir.z, dir.x) * 24.0, asin(clamp(dir.y, -1.0, 1.0)) * 24.0);
      vec2 cell = floor(sp);
      vec2 f = fract(sp) - 0.5;
      float hsh = hash21(cell);
      float d = length(f);
      float star = smoothstep(0.13, 0.0, d) * step(0.976, hsh);
      float twinkle = 0.55 + 0.45 * sin(uTime * 1.7 + hsh * 42.0);
      float band = 0.6 + 0.4 * fbm(vec2(cell.x * 0.07, cell.y * 0.07));
      float mask = smoothstep(0.0, 0.18, h);
      col += vec3(0.82, 0.9, 1.0) * star * twinkle * mask * uStars * 1.7 * band;
    }

    // kuzey ışıkları
    if (uAurora > 0.001) {
      vec2 ap = vec2(atan(dir.z, dir.x) * 1.25, h * 3.2);
      float n = fbm(ap * 1.9 + vec2(uTime * 0.035, 0.0));
      float n2 = fbm(ap * 5.5 - vec2(uTime * 0.018, uTime * 0.05));
      float band = smoothstep(0.45, 0.78, n) * smoothstep(0.015, 0.18, h) * smoothstep(0.95, 0.42, h);
      float rays = 0.5 + 0.5 * sin(ap.x * 34.0 + n2 * 11.0 + uTime * 0.55);
      rays *= 0.55 + 0.45 * smoothstep(0.2, 0.8, n2);
      vec3 ac = mix(vec3(0.06, 0.92, 0.58), vec3(0.55, 0.32, 1.0), smoothstep(0.25, 0.8, n2));
      ac += vec3(0.0, 0.15, 0.1) * smoothstep(0.6, 0.95, n);
      col += ac * band * rays * uAurora * 0.9;
    }

    // yüksek ince bulut dokusu (çok hafif)
    float cirrus = fbm(vec2(atan(dir.z, dir.x) * 3.4, h * 9.0 + uTime * 0.008));
    col = mix(col, uCloudColor, smoothstep(0.58, 0.92, cirrus) * smoothstep(0.02, 0.3, h) * 0.16);

    // şimşek
    col += vec3(0.62, 0.72, 1.0) * uFlash * (0.35 + pow(max(sd, 0.0), 2.0) * 0.8 + exp(-abs(h) * 6.0) * 0.5);

    // yumuşak filmik dithering (bantlaşmayı azaltır)
    float dither = (hash21(gl_FragCoord.xy * 0.71) - 0.5) / 255.0;
    col += dither;

    gl_FragColor = vec4(max(col, 0.0), 1.0);
    #include <colorspace_fragment>
  }
`;

export class SkyDome {
  constructor() {
    const geo = new THREE.SphereGeometry(140, 48, 32);
    this.material = new THREE.ShaderMaterial({
      name: "SkyGradient",
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x1c2b4b) },
        uMid: { value: new THREE.Color(0x8a5c6d) },
        uHorizon: { value: new THREE.Color(0xffb278) },
        uGround: { value: new THREE.Color(0x5a4550) },
        uSunColor: { value: new THREE.Color(0xffc684) },
        uSunDir: { value: new THREE.Vector3(0.7, 0.14, -0.7).normalize() },
        uMoonColor: { value: new THREE.Color(0xcfe4ff) },
        uMoonDir: { value: new THREE.Vector3(-0.4, 0.5, -0.7).normalize() },
        uCloudColor: { value: new THREE.Color(0xffd7bb) },
        uTime: { value: 0 },
        uSunStrength: { value: 1 },
        uMoonStrength: { value: 0 },
        uStars: { value: 0 },
        uAurora: { value: 0 },
        uFlash: { value: 0 },
        uHaze: { value: 0.6 },
      },
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
    this.mesh.matrixAutoUpdate = false;
    this.uniforms = this.material.uniforms;

    this.envMaterial = this.material.clone();
    this.envMaterial.uniforms = this.material.uniforms;
    this.envMesh = new THREE.Mesh(geo, this.envMaterial);
    this.envScene = new THREE.Scene();
    this.envScene.add(this.envMesh);
  }

  update(time, camera) {
    this.uniforms.uTime.value = time;
    this.mesh.position.copy(camera.position);
    this.mesh.updateMatrix();
    this.mesh.updateMatrixWorld(true);
  }

  setFlash(value) {
    this.uniforms.uFlash.value = value;
  }

  setColors({ top, mid, horizon, ground, sun, moon, sunDir, moonDir, sunStrength, moonStrength, stars, aurora, cloud, haze }) {
    if (top !== undefined) this.uniforms.uTop.value.set(top);
    if (mid !== undefined) this.uniforms.uMid.value.set(mid);
    if (horizon !== undefined) this.uniforms.uHorizon.value.set(horizon);
    if (ground !== undefined) this.uniforms.uGround.value.set(ground);
    if (sun !== undefined) this.uniforms.uSunColor.value.set(sun);
    if (moon !== undefined) this.uniforms.uMoonColor.value.set(moon);
    if (sunDir) this.uniforms.uSunDir.value.copy(sunDir).normalize();
    if (moonDir) this.uniforms.uMoonDir.value.copy(moonDir).normalize();
    if (sunStrength !== undefined) this.uniforms.uSunStrength.value = sunStrength;
    if (moonStrength !== undefined) this.uniforms.uMoonStrength.value = moonStrength;
    if (stars !== undefined) this.uniforms.uStars.value = stars;
    if (aurora !== undefined) this.uniforms.uAurora.value = aurora;
    if (cloud !== undefined) this.uniforms.uCloudColor.value.set(cloud);
    if (haze !== undefined) this.uniforms.uHaze.value = haze;
  }

  captureEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const target = pmrem.fromScene(this.envScene, 0.04, 1, 300);
    pmrem.dispose();
    return target.texture;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.envMaterial.dispose();
  }
}
