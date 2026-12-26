import * as THREE from "three";

function tiled(tex, x, y) {
  if (!tex) return null;
  const t = tex.clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  t.needsUpdate = true;
  return t;
}

/* ============================================================
   Ortak malzemeler: gerçek taş, eskitilmiş ahşap, fırçalanmış
   pirinç, yosun, cam ve kristal.
   ============================================================ */
export function createMaterials(bank) {
  const m = {};

  m.stone = new THREE.MeshStandardMaterial({
    map: bank.stone.map,
    normalMap: bank.stone.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xbfae94,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.4,
  });
  m.stoneRock = m.stone.clone();
  m.stoneRock.vertexColors = true;
  m.stoneDark = m.stone.clone();
  m.stoneDark.color = new THREE.Color(0x7e7464);
  m.stoneWarm = m.stone.clone();
  m.stoneWarm.color = new THREE.Color(0xc9ad84);
  m.stoneWall = m.stone.clone();
  m.stoneWall.map = tiled(bank.stone.map, 2.4, 1.1);
  m.stoneWall.normalMap = tiled(bank.stone.normalMap, 2.4, 1.1);
  m.stoneWall.color = new THREE.Color(0xab9c82);

  m.paving = new THREE.MeshStandardMaterial({
    map: bank.paving.map,
    normalMap: bank.paving.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xb0a288,
    roughness: 0.9,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });

  m.grass = new THREE.MeshStandardMaterial({
    map: bank.grass,
    color: 0x8fa273,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.25,
  });
  m.grassEdge = m.grass.clone();
  m.grassEdge.color = new THREE.Color(0x72855a);

  m.wood = new THREE.MeshStandardMaterial({
    map: bank.wood.map,
    normalMap: bank.wood.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0xa88a62,
    roughness: 0.86,
    metalness: 0.02,
    envMapIntensity: 0.3,
  });
  m.woodDark = m.wood.clone();
  m.woodDark.color = new THREE.Color(0x8f7250);
  m.woodLight = m.wood.clone();
  m.woodLight.color = new THREE.Color(0xc9a97c);

  m.brass = new THREE.MeshStandardMaterial({
    map: bank.brass,
    color: 0xe7c58c,
    metalness: 0.92,
    roughness: 0.31,
    envMapIntensity: 1.35,
  });
  m.brassDark = m.brass.clone();
  m.brassDark.color = new THREE.Color(0xa87c45);
  m.brassDark.roughness = 0.46;
  m.iron = new THREE.MeshStandardMaterial({
    color: 0x36322c,
    metalness: 0.78,
    roughness: 0.58,
    envMapIntensity: 0.8,
  });
  m.ironRust = new THREE.MeshStandardMaterial({
    color: 0x5b3d2a,
    metalness: 0.55,
    roughness: 0.8,
    envMapIntensity: 0.5,
  });

  m.rope = new THREE.MeshStandardMaterial({ color: 0x9c7d50, roughness: 0.98, metalness: 0 });
  m.basket = new THREE.MeshStandardMaterial({ map: bank.basket, color: 0xc9a76b, roughness: 0.92 });
  m.sail = new THREE.MeshStandardMaterial({
    map: bank.sail,
    color: 0xf4e7c9,
    roughness: 0.82,
    metalness: 0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.35,
  });
  m.sailGlow = new THREE.MeshStandardMaterial({
    map: bank.sail,
    color: 0xbdefff,
    emissive: 0x4fc8e8,
    emissiveIntensity: 0.55,
    roughness: 0.5,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
  });
  m.ghostSail = new THREE.MeshStandardMaterial({
    map: bank.sail,
    color: 0x8fe6c4,
    emissive: 0x2d8d7a,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    roughness: 0.7,
    depthWrite: false,
  });

  m.windowWarm = new THREE.MeshStandardMaterial({
    color: 0x4a2608,
    emissive: 0xff9a3c,
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.1,
  });
  m.lanternGlass = new THREE.MeshStandardMaterial({
    color: 0xffd79a,
    emissive: 0xffb457,
    emissiveIntensity: 1.15,
    transparent: true,
    opacity: 0.38,
    roughness: 0.08,
    metalness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.6,
  });
  m.lampCore = new THREE.MeshStandardMaterial({
    color: 0xfff2c8,
    emissive: 0xffc46b,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.85,
    roughness: 0.1,
  });
  m.crystal = new THREE.MeshPhysicalMaterial({
    color: 0xcdf3ff,
    metalness: 0.05,
    roughness: 0.06,
    transparent: true,
    opacity: 0.62,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.1,
    emissive: 0x3d9fc4,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  m.crystalCore = new THREE.MeshStandardMaterial({
    color: 0xdffbff,
    emissive: 0x6fd8ff,
    emissiveIntensity: 1.5,
    transparent: true,
    opacity: 0.7,
    roughness: 0.2,
  });
  m.starGold = new THREE.MeshStandardMaterial({
    color: 0xffd980,
    emissive: 0xffa32e,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.24,
    envMapIntensity: 1.4,
  });

  m.envelopeCream = new THREE.MeshStandardMaterial({
    color: 0xead9bb,
    roughness: 0.85,
    metalness: 0,
    envMapIntensity: 0.35,
    side: THREE.DoubleSide,
  });
  m.envelopeRed = new THREE.MeshStandardMaterial({
    color: 0x9a4436,
    roughness: 0.8,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  m.copper = new THREE.MeshStandardMaterial({
    map: bank.brass,
    color: 0xc4793f,
    metalness: 0.85,
    roughness: 0.38,
    envMapIntensity: 1.1,
  });
  m.copperDark = m.copper.clone();
  m.copperDark.color = new THREE.Color(0x8e552a);
  m.ghost = new THREE.MeshStandardMaterial({
    color: 0x9ce8cf,
    emissive: 0x2e8f7c,
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.4,
    roughness: 0.5,
    metalness: 0.1,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  m.shipGlass = new THREE.MeshPhysicalMaterial({
    color: 0xd6f5ff,
    metalness: 0.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.32,
    clearcoat: 1,
    envMapIntensity: 2.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  m.starCore = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x9fdcff,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  return m;
}
