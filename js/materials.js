// PBR materials keyed by the mesh names written by tools/build_glb.py ('<group>|<material>').
// Geometry has no UVs: boxUV() projects world coordinates per flat face (tile = metres per texture repeat).
import * as THREE from 'three';

const T = 'assets/texw/';
const loader = new THREE.TextureLoader();
const cache = new Map();
let maxAniso = 8;
export function setAniso(n) { maxAniso = n; }

function tex(name, srgb) {
  const key = name + (srgb ? '#s' : '');
  if (cache.has(key)) return cache.get(key);
  const t = loader.load(T + name + '.jpg');
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}

function pbr(set, opt = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: tex(set + '_diff', true),
    normalMap: tex(set + '_nor_gl'),
    roughnessMap: tex(set + '_rough'),
    color: opt.color ?? 0xffffff,
    roughness: opt.roughness ?? 1,
    metalness: opt.metalness ?? 0,
    envMapIntensity: opt.env ?? 1,
  });
  m.normalScale.set(opt.ns ?? 1, opt.ns ?? 1);
  m.userData.tile = opt.tile ?? 2;
  m.userData.swatch = T + set + '_diff.jpg';
  return m;
}

function fabric(color) {
  // plain upholstery: only the knit relief of the boucle set, no printed pattern
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.95, normalMap: tex('wool_boucle_nor_gl') });
  m.normalScale.set(1.2, 1.2); m.userData.tile = 0.35; m.userData.swatch = null; return m;
}

function flat(color, roughness, metalness = 0, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  m.userData.tile = 1;
  return m;
}

function fenceMat() {
  // chain-link (pletivo): diamond wire pattern as alpha-tested canvas texture
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 3.2;
  g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(-32, 32); g.lineTo(0, 0); g.moveTo(96, 32); g.lineTo(64, 0); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso;
  const m = new THREE.MeshStandardMaterial({ color: 0x3a4a3c, roughness: 0.55, metalness: 0.5, alphaMap: t, alphaTest: 0.35, side: THREE.DoubleSide });
  m.userData.tile = 0.11;
  return m;
}

// label = shown in the materials legend (only the ones that matter for the design)
export const MATS = {
  roof:       { m: () => pbr('grey_roof_tiles_02', { tile: 2.2, color: 0x6a6d72, ns: 1.2 }), label: 'Krytina – škridla antracit' },
  facade:     { m: () => pbr('painted_plaster_wall', { tile: 3.2, color: 0xffffff, ns: 0.45 }), label: 'Fasáda – jemná omietka' },
  plaster:    { m: () => pbr('painted_plaster_wall', { tile: 3.2, color: 0xf2efe8, ns: 0.5 }) },
  plaster_in: { m: () => pbr('plastered_wall', { tile: 2.5, color: 0xf6f3ee, ns: 0.25, env: 0.9 }), label: 'Interiér – vápenná omietka' },
  ceiling:    { m: () => flat(0xfbfaf7, 0.95, 0, { envMapIntensity: 0.6 }) },
  stone_dark: { m: () => pbr('castle_wall_slates', { tile: 1.6, color: 0x7d7d80, ns: 1.4 }), label: 'Sokel a piliere – tmavá bridlica' },
  soffit:     { m: () => pbr('japanese_cedar_planks', { tile: 2.0, color: 0xc8a682, ns: 0.8 }), label: 'Podhľad previsu – céder' },
  oak:        { m: () => pbr('oak_wood_planks', { tile: 2.4, color: 0xf3e6d2, ns: 0.6, env: 0.9 }), label: 'Podlaha – dubové dosky' },
  tile:       { m: () => pbr('large_grey_tiles', { tile: 1.2, color: 0x9a9a98, roughness: 0.6 }), label: 'Kúpeľne – veľkoformát 60×120' },
  tile_wall:  { m: () => pbr('marble_01', { tile: 1.6, color: 0xffffff, roughness: 0.5 }), label: 'Kúpeľne – obklad mramor' },
  terrace:    { m: () => pbr('granite_tile_04', { tile: 1.8, color: 0x6c6c6c }), label: 'Terasy – tmavá žula' },
  paving:     { m: () => pbr('rectangular_paving', { tile: 2.4, color: 0xc9c4bb }), label: 'Spevnené plochy – dlažba' },
  lawn:       { m: () => pbr('lawn', { tile: 3.5, color: 0xd6dcc6, ns: 0.8 }), label: 'Trávnik' },
  meadow:     { m: () => pbr('lawn', { tile: 5, color: 0xcfcfae, ns: 0.6 }) },
  field:      { m: () => pbr('lawn', { tile: 7, color: 0xe6d6a0, ns: 0.5 }) },
  asphalt:    { m: () => pbr('asphalt_02', { tile: 5, color: 0x9a9a9a }) },
  concrete:   { m: () => pbr('brushed_concrete', { tile: 3, color: 0xd8d6d0 }) },
  hidden:     { m: () => flat(0x8a8780, 1) },
  frame:      { m: () => flat(0x2a2c2f, 0.42, 0.35), label: 'Rámy okien – hliník RAL 7016' },
  metal_dark: { m: () => flat(0x33363a, 0.5, 0.5) },
  steel:      { m: () => flat(0xc3c6c9, 0.28, 1) },
  sill_in:    { m: () => pbr('oak_wood_planks', { tile: 1.2, color: 0xf0e2cc, ns: 0.3 }) },
  wood_door:  { m: () => pbr('oak_wood_planks', { tile: 2.4, color: 0xe0cfb5, ns: 0.3 }) },
  glass:      { m: () => new THREE.MeshPhysicalMaterial({ color: 0xa9bcc4, roughness: 0.0, metalness: 0, transparent: true, opacity: 0.22, envMapIntensity: 2.4, side: THREE.DoubleSide, depthWrite: false, specularIntensity: 1 }), label: 'Zasklenie – trojsklo' },
  fence:      { m: () => fenceMat() },
  bark:       { m: () => flat(0x5b4b3c, 0.95) },
  leaves:     { m: () => flat(0x5d7a3c, 0.85, 0, { flatShading: true }) },
  // furniture
  boucle:     { m: () => fabric(0xe9e2d6), label: 'Čalúnenie – vlna bouclé' },
  boucle_dk:  { m: () => fabric(0x8f887d) },
  linen:      { m: () => pbr('rough_linen', { tile: 0.8, color: 0xf3efe8, ns: 0.6 }) },
  linen_dk:   { m: () => pbr('rough_linen', { tile: 0.8, color: 0xb9ad9b, ns: 0.6 }) },
  rug:        { m: () => pbr('poly_wool_herringbone', { tile: 0.9, color: 0xe2dbcf, ns: 0.7 }) },
  walnut:     { m: () => pbr('american_walnut_veneer', { tile: 1.2, color: 0xffffff, roughness: 0.7, ns: 0.4 }), label: 'Nábytok – orechová dyha' },
  oak_light:  { m: () => pbr('white_oak_veneer', { tile: 1.2, color: 0xffffff, roughness: 0.75, ns: 0.4 }) },
  leather_w:  { m: () => pbr('leather_white', { tile: 0.5, color: 0xd9cbb8, ns: 0.5 }) },
  terrazzo:   { m: () => pbr('terrazzo_tiles', { tile: 0.8, color: 0xffffff, roughness: 0.4 }) },
  marble_top: { m: () => pbr('marble_01', { tile: 1.4, color: 0xffffff, roughness: 0.35 }), label: 'Pracovná doska – mramor' },
  lacquer:    { m: () => flat(0xe8e4dc, 0.48) },
  lacquer_dk: { m: () => flat(0x3c3f42, 0.5) },
  ceramic:    { m: () => flat(0xf7f7f5, 0.12, 0, { envMapIntensity: 1.3 }) },
  black_metal:{ m: () => flat(0x1e1f21, 0.42, 0.7) },
  mirror:     { m: () => flat(0xffffff, 0.02, 1, { envMapIntensity: 1.4 }) },
  tv_black:   { m: () => flat(0x0b0c0d, 0.15, 0.2) },
  lamp_glow:  { m: () => flat(0xfff3dc, 0.8, 0, { emissive: 0xffd9a0, emissiveIntensity: 1.6 }) },
  pot:        { m: () => flat(0x4a4744, 0.8) },
  plant_leaf: { m: () => flat(0x4f6e33, 0.7, 0, { flatShading: true }) },
  shower_gl:  { m: () => new THREE.MeshPhysicalMaterial({ color: 0xe8eef0, roughness: 0.02, transparent: true, opacity: 0.18, envMapIntensity: 2, side: THREE.DoubleSide, depthWrite: false }) },
  ctx_wall:   { m: () => flat(0xebe8e2, 0.95) },
  ctx_roof:   { m: () => flat(0x9a8478, 0.9) },
};

const built = new Map();
export function material(key) {
  if (!built.has(key)) built.set(key, (MATS[key] || MATS.plaster).m());
  return built.get(key);
}

// world-space box projection: flat faces -> exact, no stretching
export function boxUV(geo, tile) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i) * Math.sign(n.getX(i) || 1); v = p.getY(i); }
    else { u = -p.getX(i) * Math.sign(n.getZ(i) || 1); v = p.getY(i); }
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function legend() {
  return Object.entries(MATS).filter(([, v]) => v.label).map(([k, v]) => {
    const m = material(k);
    const sw = m.userData.swatch;
    const col = '#' + (m.color ? m.color.getHexString() : 'cccccc');
    return { label: v.label, swatch: sw, color: col, tint: col };
  });
}
