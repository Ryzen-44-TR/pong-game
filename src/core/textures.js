import * as THREE from "three";
import { seeded, clamp, lerp, smoothstep, waitFrame } from "./utils.js";

/* ============================================================
   Prosedürel doku atölyesi.
   Oyunun tüm yüzeyleri burada, çalışma anında üretilir:
   taş, eskitilmiş ahşap, fırçalanmış pirinç, arnavut kaldırımı,
   yosun, hasır, yelken ve hacimsel bulut atlası.
   ============================================================ */

function makeCanvas(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function textureFrom(canvas, { repeat = [1, 1], srgb = true, anisotropy = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

function gridNoise(seed, size = 128) {
  const rnd = seeded(seed);
  const g = new Float32Array(size * size);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return function sample(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const x0 = ((xi % size) + size) % size;
    const y0 = ((yi % size) + size) % size;
    const x1 = (x0 + 1) % size;
    const y1 = (y0 + 1) % size;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = g[y0 * size + x0];
    const b = g[y0 * size + x1];
    const c = g[y1 * size + x0];
    const d = g[y1 * size + x1];
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  };
}

function fbmSampler(seed) {
  const noise = gridNoise(seed);
  return function fbm(x, y, octaves = 4) {
    let amp = 1;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += noise(x * freq, y * freq) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  };
}

function normalFromLuminance(canvas, strength = 2.0) {
  const w = canvas.width;
  const h = canvas.height;
  const src = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const outCtx = out.getContext("2d");
  const img = outCtx.createImageData(w, h);
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    lum[i] = (src[i * 4] * 0.299 + src[i * 4 + 1] * 0.587 + src[i * 4 + 2] * 0.114) / 255;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const xl = x > 0 ? i - 1 : i;
      const xr = x < w - 1 ? i + 1 : i;
      const yu = y > 0 ? i - w : i;
      const yd = y < h - 1 ? i + w : i;
      let nx = (lum[xl] - lum[xr]) * strength;
      let ny = (lum[yd] - lum[yu]) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      img.data[i * 4] = (nx * 0.5 + 0.5) * 255;
      img.data[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i * 4 + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i * 4 + 3] = 255;
    }
  }
  outCtx.putImageData(img, 0, 0);
  return out;
}

function grain(ctx, w, h, rnd, count, alpha = 0.06) {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rnd() * w);
    const y = Math.floor(rnd() * h);
    const a = rnd() * alpha;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,250,238,${a})` : `rgba(18,14,10,${a})`;
    ctx.fillRect(x, y, 1, 1);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* ---------------- taş ---------------- */
function createStone(aniso) {
  const S = 256;
  const rnd = seeded(1401);
  const fbm = fbmSampler(52);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const n = fbm(u * 6, v * 6, 5);
      const fine = fbm(u * 22 + 4, v * 22 + 9, 2);
      const shade = 0.42 + n * 0.34 + fine * 0.16;
      const warm = (fbm(u * 3 + 11, v * 3, 3) - 0.5) * 0.14;
      const r = clamp(shade + warm + 0.09, 0, 1) * 255;
      const g = clamp(shade + warm * 0.6 + 0.04, 0, 1) * 245;
      const b = clamp(shade - warm * 0.2, 0, 1) * 226;
      const i = (y * S + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // çatlaklar
  ctx.lineCap = "round";
  for (let i = 0; i < 22; i++) {
    let x = rnd() * S;
    let y = rnd() * S;
    const len = 12 + rnd() * 44;
    const dark = 0.16 + rnd() * 0.3;
    ctx.strokeStyle = `rgba(32,27,21,${dark})`;
    ctx.lineWidth = 0.6 + rnd() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < len; s++) {
      x += (rnd() - 0.5) * 7;
      y += 1.4 + rnd() * 3.4;
      ctx.lineTo(x, y);
      if (rnd() > 0.72) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y);
      }
    }
    ctx.stroke();
  }

  // yosun lekeleri
  for (let i = 0; i < 34; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 4 + rnd() * 16;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = 0.05 + rnd() * 0.14;
    g.addColorStop(0, `rgba(86,103,51,${a})`);
    g.addColorStop(1, "rgba(86,103,51,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // açık mineral parçacıkları
  for (let i = 0; i < 900; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    ctx.fillStyle = rnd() > 0.55 ? "rgba(230,222,205,0.11)" : "rgba(24,20,16,0.12)";
    ctx.fillRect(x, y, 1 + (rnd() > 0.9 ? 1 : 0), 1);
  }
  grain(ctx, S, S, rnd, 2200, 0.09);

  const normalCanvas = normalFromLuminance(c, 1.5);
  return {
    map: textureFrom(c, { repeat: [1.6, 1.6], anisotropy: aniso }),
    normalMap: textureFrom(normalCanvas, { repeat: [1.6, 1.6], srgb: false, anisotropy: aniso }),
  };
}

/* ---------------- eskitilmiş ahşap ---------------- */
function createWood(aniso) {
  const S = 512;
  const rnd = seeded(2209);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#5e4128";
  ctx.fillRect(0, 0, S, S);

  const plankH = S / 6;
  for (let p = 0; p < 6; p++) {
    const y = p * plankH;
    const base = 58 + rnd() * 26;
    const g = ctx.createLinearGradient(0, y, 0, y + plankH);
    g.addColorStop(0, `rgb(${base + 46},${base + 20},${base - 8})`);
    g.addColorStop(0.5, `rgb(${base + 26},${base + 2},${base - 22})`);
    g.addColorStop(1, `rgb(${base + 8},${base - 14},${base - 30})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y + 1, S, plankH - 2);

    // damar çizgileri
    for (let i = 0; i < 34; i++) {
      const gy = y + 3 + rnd() * (plankH - 6);
      const amp = 0.7 + rnd() * 2.8;
      const freq = 0.01 + rnd() * 0.03;
      const phase = rnd() * 10;
      ctx.strokeStyle = `rgba(${rnd() > 0.5 ? "28,17,8" : "140,104,64"},${0.06 + rnd() * 0.16})`;
      ctx.lineWidth = 0.5 + rnd() * 1.3;
      ctx.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const yy = gy + Math.sin(x * freq + phase) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // budak
    if (rnd() > 0.35) {
      const kx = 30 + rnd() * (S - 60);
      const ky = y + plankH * 0.5 + (rnd() - 0.5) * 12;
      for (let k = 6; k > 0; k--) {
        ctx.strokeStyle = `rgba(35,21,10,${0.06 + k * 0.02})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(kx, ky, k * 3.2, k * 2.1, rnd() * 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // tahta arası gölge
    ctx.fillStyle = "rgba(10,6,3,0.55)";
    ctx.fillRect(0, y, S, 2);
    ctx.fillStyle = "rgba(208,168,110,0.12)";
    ctx.fillRect(0, y + 2, S, 1);
  }

  // çivi başları
  for (let i = 0; i < 24; i++) {
    const x = 12 + rnd() * (S - 24);
    const y = Math.floor(rnd() * 6) * plankH + 8 + rnd() * (plankH - 16);
    const r = 1.2 + rnd() * 1.4;
    const g = ctx.createRadialGradient(x - 0.5, y - 0.5, 0, x, y, r);
    g.addColorStop(0, "#b7a78d");
    g.addColorStop(0.7, "#645440");
    g.addColorStop(1, "rgba(20,14,8,0.1)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  grain(ctx, S, S, rnd, 5000, 0.07);

  const normalCanvas = normalFromLuminance(c, 1.1);
  return {
    map: textureFrom(c, { repeat: [1, 1], anisotropy: aniso }),
    normalMap: textureFrom(normalCanvas, { repeat: [1, 1], srgb: false, anisotropy: aniso }),
  };
}

/* ---------------- fırçalanmış pirinç ---------------- */
function createBrass(aniso) {
  const S = 256;
  const rnd = seeded(3323);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, "#b98a4e");
  g.addColorStop(0.35, "#8a5f2c");
  g.addColorStop(0.62, "#a9793c");
  g.addColorStop(1, "#6a471d");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // fırçalanmış yatay izler
  for (let i = 0; i < 700; i++) {
    const y = rnd() * S;
    const a = rnd() * 0.13;
    ctx.strokeStyle = rnd() > 0.45 ? `rgba(255,226,168,${a})` : `rgba(44,27,10,${a})`;
    ctx.lineWidth = 0.5 + rnd() * 1.2;
    ctx.beginPath();
    const x0 = rnd() * S;
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + 12 + rnd() * 90, y + (rnd() - 0.5) * 1.2);
    ctx.stroke();
  }
  // patina
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 2 + rnd() * 14;
    const pg = ctx.createRadialGradient(x, y, 0, x, y, r);
    pg.addColorStop(0, `rgba(56,94,72,${0.08 + rnd() * 0.16})`);
    pg.addColorStop(1, "rgba(56,94,72,0)");
    ctx.fillStyle = pg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // parlak vurgu
  const hl = ctx.createLinearGradient(0, 0, S, S);
  hl.addColorStop(0, "rgba(255,240,200,0.2)");
  hl.addColorStop(0.4, "rgba(255,240,200,0)");
  hl.addColorStop(1, "rgba(30,18,6,0.15)");
  ctx.fillStyle = hl;
  ctx.fillRect(0, 0, S, S);
  grain(ctx, S, S, rnd, 1400, 0.05);
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

/* ---------------- arnavut kaldırımı ---------------- */
function createPaving(aniso) {
  const S = 512;
  const rnd = seeded(4411);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#3c352a";
  ctx.fillRect(0, 0, S, S);

  const cols = 5;
  const rows = 7;
  const cw = S / cols;
  const ch = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const jx = (rnd() - 0.5) * 12;
      const jy = (rnd() - 0.5) * 10;
      const x = col * cw + 4 + jx + (r % 2 ? cw * 0.2 : 0);
      const y = r * ch + 4 + jy;
      const w = cw - 8 - rnd() * 5;
      const h = ch - 8 - rnd() * 5;
      const base = 52 + rnd() * 28;
      const shade = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
      shade.addColorStop(0, `rgb(${base + 40},${base + 33},${base + 20})`);
      shade.addColorStop(0.55, `rgb(${base + 18},${base + 12},${base + 2})`);
      shade.addColorStop(1, `rgb(${base - 2},${base - 8},${base - 16})`);
      ctx.fillStyle = shade;
      roundRect(ctx, x, y, w, h, 6 + rnd() * 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(235,222,192,0.09)";
      ctx.lineWidth = 1;
      ctx.stroke();
      // çatlak / leke
      if (rnd() > 0.7) {
        ctx.strokeStyle = "rgba(20,16,12,0.35)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + rnd() * w, y + rnd() * h);
        ctx.lineTo(x + rnd() * w, y + rnd() * h);
        ctx.stroke();
      }
    }
  }
  // derz gölgesi
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let i = 0; i < 400; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    ctx.fillRect(x, y, 2, 2);
  }
  grain(ctx, S, S, rnd, 4200, 0.06);
  const normalCanvas = normalFromLuminance(c, 1.2);
  return {
    map: textureFrom(c, { repeat: [2, 2], anisotropy: aniso }),
    normalMap: textureFrom(normalCanvas, { repeat: [2, 2], srgb: false, anisotropy: aniso }),
  };
}

/* ---------------- yosun / çim ---------------- */
function createGrass(aniso) {
  const S = 256;
  const rnd = seeded(5501);
  const fbm = fbmSampler(27);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const n = fbm(u * 8, v * 8, 4);
      const n2 = fbm(u * 26 + 3, v * 26, 2);
      const t = 0.34 + n * 0.32 + n2 * 0.18;
      const i = (y * S + x) * 4;
      img.data[i] = 52 + t * 54;
      img.data[i + 1] = 72 + t * 62;
      img.data[i + 2] = 34 + t * 28;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0; i < 700; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const h = 2 + rnd() * 4;
    ctx.strokeStyle = `rgba(${100 + rnd() * 40},${130 + rnd() * 40},${54 + rnd() * 20},${0.18 + rnd() * 0.25})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 2, y - h);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 8 + rnd() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(58,52,30,${0.12 + rnd() * 0.12})`);
    g.addColorStop(1, "rgba(58,52,30,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return textureFrom(c, { repeat: [2.5, 2.5], anisotropy: aniso });
}

/* ---------------- hasır ---------------- */
function createBasket(aniso) {
  const S = 128;
  const rnd = seeded(6607);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#9c7a4a";
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8) {
    for (let x = 0; x < S; x += 8) {
      const offset = (Math.floor(y / 8) % 2) * 4;
      const shade = 0.7 + rnd() * 0.4;
      ctx.fillStyle = `rgba(${170 * shade},${132 * shade},${78 * shade},0.9)`;
      ctx.fillRect(x + offset, y, 7, 6);
      ctx.fillStyle = "rgba(50,33,14,0.28)";
      ctx.fillRect(x + offset, y + 6, 7, 1.4);
      ctx.fillStyle = "rgba(255,235,190,0.14)";
      ctx.fillRect(x + offset, y, 7, 1);
    }
  }
  grain(ctx, S, S, rnd, 400, 0.08);
  return textureFrom(c, { repeat: [2, 2], anisotropy: aniso });
}

/* ---------------- yelken ---------------- */
function createSail(aniso) {
  const S = 256;
  const rnd = seeded(7703);
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, "#f2e3c2");
  g.addColorStop(0.55, "#dcc59b");
  g.addColorStop(1, "#b99e73");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // dikişler
  ctx.strokeStyle = "rgba(120,96,62,0.38)";
  ctx.lineWidth = 1.4;
  for (let x = 32; x < S; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, S);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,246,220,0.22)";
    ctx.beginPath();
    ctx.moveTo(x + 2, 0);
    ctx.lineTo(x + 2, S);
    ctx.stroke();
    ctx.strokeStyle = "rgba(120,96,62,0.38)";
  }
  ctx.strokeStyle = "rgba(120,96,62,0.3)";
  for (let y = 54; y < S; y += 66) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(S, y);
    ctx.stroke();
  }
  // yıldız arması
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.fillStyle = "rgba(152,104,36,0.55)";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 52 : 22;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,240,200,0.25)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // yıpranma
  for (let i = 0; i < 40; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 3 + rnd() * 14;
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(88,62,34,${0.04 + rnd() * 0.1})`);
    rg.addColorStop(1, "rgba(88,62,34,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  grain(ctx, S, S, rnd, 1400, 0.06);
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

/* ---------------- bayrak ---------------- */
function createFlag(aniso) {
  const W = 256;
  const H = 160;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#7e2b24");
  g.addColorStop(1, "#4a1713");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(255,215,130,0.85)";
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 36 : 15;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = W / 2 + Math.cos(a) * r;
    const y = H / 2 + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,230,170,0.4)";
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

/* ---------------- bulut atlası (2×2) ---------------- */
function createCloudAtlas(aniso) {
  const CELL = 256;
  const S = 512;
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const fbm = fbmSampler(91);
  const variants = 4;
  for (let v = 0; v < variants; v++) {
    const rnd = seeded(8800 + v * 37);
    const ox = (v % 2) * CELL;
    const oy = Math.floor(v / 2) * CELL;
    const blobs = [];
    const count = 11 + Math.floor(rnd() * 5);
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const cx = 128 + (rnd() - 0.5) * 132 + Math.sin(t * Math.PI) * 18;
      const cy = 132 + (rnd() - 0.5) * 54 - Math.sin(t * Math.PI) * 16;
      const sx = 26 + rnd() * 44;
      const sy = 20 + rnd() * 34;
      const w = 0.65 + rnd() * 0.7;
      blobs.push({ cx, cy, sx, sy, w });
    }
    const img = ctx.createImageData(CELL, CELL);
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        let a = 0;
        for (let b = 0; b < blobs.length; b++) {
          const bl = blobs[b];
          const dx = (x - bl.cx) / bl.sx;
          const dy = (y - bl.cy) / bl.sy;
          const d = dx * dx + dy * dy;
          if (d < 6) a += Math.exp(-d * 1.15) * bl.w;
        }
        const u = x / CELL;
        const w = y / CELL;
        const n = fbm(u * 6 + v * 7, w * 6 + v * 3, 4);
        const n2 = fbm(u * 17 + 5, w * 17 + v, 3);
        a = a * (0.72 + n * 0.5) - n2 * 0.18;
        // kenarlara doğru yumuşak sönüm (atlas sızmasını önler)
        const edge = smoothstep(0, 18, x) * smoothstep(CELL, CELL - 18, x) *
          smoothstep(0, 18, y) * smoothstep(CELL, CELL - 18, y);
        let alpha = smoothstep(0.22, 0.78, a) * edge;
        // üst kısım aydınlık, alt kısım gölgeli
        const rel = (y - 108) / 118;
        let shade = clamp(1.02 - rel * 0.34 + (n - 0.5) * 0.22, 0.42, 1.08);
        // iç yoğunluk vurgusu
        shade *= 0.86 + n2 * 0.2;
        const i = (y * CELL + x) * 4;
        img.data[i] = clamp(shade * 255, 0, 255);
        img.data[i + 1] = clamp(shade * 250, 0, 255);
        img.data[i + 2] = clamp(shade * 246, 0, 255);
        img.data[i + 3] = alpha * 255;
      }
    }
    ctx.putImageData(img, ox, oy);
  }
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

/* ---------------- ışık lekeleri ---------------- */
function createGlow(aniso) {
  const S = 128;
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,244,214,0.95)");
  g.addColorStop(0.42, "rgba(255,206,126,0.45)");
  g.addColorStop(0.7, "rgba(255,170,80,0.12)");
  g.addColorStop(1, "rgba(255,150,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // yumuşak ışınlar
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    const grd = ctx.createLinearGradient(
      S / 2 - Math.cos(a) * S, S / 2 - Math.sin(a) * S,
      S / 2 + Math.cos(a) * S, S / 2 + Math.sin(a) * S
    );
    grd.addColorStop(0, "rgba(255,210,130,0)");
    grd.addColorStop(0.5, "rgba(255,235,190,0.1)");
    grd.addColorStop(1, "rgba(255,210,130,0)");
    ctx.strokeStyle = grd;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, S / 2 + (i - 1.5) * 8);
    ctx.lineTo(S, S / 2 - (i - 1.5) * 8);
    ctx.stroke();
  }
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

function createSpark(aniso) {
  const S = 128;
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.12, "rgba(255,246,210,0.95)");
  g.addColorStop(0.3, "rgba(255,212,130,0.35)");
  g.addColorStop(1, "rgba(255,180,90,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "rgba(255,250,235,0.85)";
  ctx.fillRect(S / 2 - 1, 0, 2, S);
  ctx.fillRect(0, S / 2 - 1, S, 2);
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

function createStreak(aniso) {
  const W = 16;
  const H = 64;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(200,225,255,0)");
  g.addColorStop(0.3, "rgba(215,235,255,0.65)");
  g.addColorStop(0.75, "rgba(235,245,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(W / 2 - 1.5, 0, 3, H);
  return textureFrom(c, { repeat: [1, 1], srgb: true, anisotropy: aniso });
}

function createSmoke(aniso) {
  const S = 128;
  const c = makeCanvas(S);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,244,225,0.55)");
  g.addColorStop(0.45, "rgba(240,225,205,0.22)");
  g.addColorStop(1, "rgba(220,205,185,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return textureFrom(c, { repeat: [1, 1], anisotropy: aniso });
}

export class TextureBank {
  constructor(renderer) {
    this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.ready = false;
  }

  async preload(onProgress = () => {}) {
    const steps = [
      ["stone", () => createStone(this.aniso)],
      ["wood", () => createWood(this.aniso)],
      ["brass", () => createBrass(this.aniso)],
      ["paving", () => createPaving(this.aniso)],
      ["grass", () => createGrass(this.aniso)],
      ["basket", () => createBasket(this.aniso)],
      ["sail", () => createSail(this.aniso)],
      ["flag", () => createFlag(this.aniso)],
      ["cloud", () => createCloudAtlas(this.aniso)],
      ["glow", () => createGlow(this.aniso)],
      ["spark", () => createSpark(this.aniso)],
      ["streak", () => createStreak(this.aniso)],
      ["smoke", () => createSmoke(this.aniso)],
    ];
    for (let i = 0; i < steps.length; i++) {
      const [name, make] = steps[i];
      this[name] = make();
      onProgress((i + 1) / steps.length, name);
      await waitFrame();
    }
    this.ready = true;
    return this;
  }
}
