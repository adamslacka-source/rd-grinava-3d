// Procedural furniture from data/nabytok.json (local house mm of pudorys.json -> web via rooms.json local_to_web).
// Every piece is built in its own frame: x = width, y = up, z = depth, front facing +z, origin at floor centre.
// All pieces are merged per material, so the whole interior costs only ~25 draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material, boxUV } from './materials.js';

const CEIL = 2.7;   // clear room height (zone boundaries of the model)

export async function buildFurniture(scene, colliders) {
  const res = await fetch('data/nabytok.json');
  if (!res.ok) return null;
  const F = await res.json();
  const R = await (await fetch('data/rooms.json')).json();
  const A = R.local_to_web;
  const buckets = new Map();
  let M = new THREE.Matrix4();
  const put = (key, g) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(M); if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(g); };

  // primitives in piece frame
  const rb = (key, w, h, d, x, y, z, r = 0.02) => { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)); g.translate(x, y + h / 2, z); put(key, g); };
  const bx = (key, w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); put(key, g); };
  const cyl = (key, r1, r2, h, x, y, z, seg = 20) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); g.translate(x, y + h / 2, z); put(key, g); };
  const legs = (key, w, d, h, inset = 0.05, t = 0.03) => {
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => bx(key, t, h, t, sx * (w / 2 - inset), 0, sz * (d / 2 - inset)));
  };
  let seed = 99;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const PIECES = {
    sofa(w, d) {
      legs('black_metal', w, d, 0.1, 0.08, 0.025);
      rb('boucle', w, 0.32, d, 0, 0.1, 0, 0.05);                         // base
      rb('boucle', w, 0.42, 0.2, 0, 0.36, -d / 2 + 0.1, 0.07);          // back
      [-1, 1].forEach((s) => rb('boucle', 0.18, 0.3, d, s * (w / 2 - 0.09), 0.36, 0, 0.06)); // arms
      const n = w > 2.2 ? 3 : 2, cw = (w - 0.36) / n;
      for (let i = 0; i < n; i++) rb('boucle', cw - 0.02, 0.14, d - 0.26, -w / 2 + 0.18 + cw * (i + 0.5), 0.42, 0.06, 0.05);
      for (let i = 0; i < n; i++) rb('boucle_dk', cw * 0.7, 0.36, 0.14, -w / 2 + 0.18 + cw * (i + 0.5), 0.52, -d / 2 + 0.28, 0.06);
    },
    sofa_corner(w, d) { this.sofa(w, Math.min(d, 1.0)); rb('boucle', 0.95, 0.46, d - 1.0, -w / 2 + 0.475, 0.1, d / 2 - (d - 1.0) / 2, 0.05); },
    armchair(w, d) {
      legs('walnut', w, d, 0.16, 0.08, 0.035);
      rb('boucle', w, 0.28, d, 0, 0.16, 0, 0.06);
      rb('boucle', w, 0.46, 0.16, 0, 0.36, -d / 2 + 0.08, 0.07);
      [-1, 1].forEach((s) => rb('boucle', 0.12, 0.24, d * 0.9, s * (w / 2 - 0.06), 0.4, 0.02, 0.05));
    },
    coffee_table(w, d, h) { rb('walnut', w, 0.04, d, 0, h - 0.04, 0, 0.012); rb('walnut', w * 0.6, h - 0.04, d * 0.55, 0, 0, 0, 0.01); },
    side_table(w, d, h) { cyl('walnut', w / 2, w / 2, 0.03, 0, h - 0.03, 0, 28); cyl('black_metal', 0.015, 0.015, h - 0.03, 0, 0, 0, 8); cyl('black_metal', w * 0.3, w * 0.3, 0.015, 0, 0, 0, 20); },
    tv_unit(w, d, h) {
      rb('walnut', w, h - 0.12, d, 0, 0.12, 0, 0.01); bx('black_metal', w - 0.1, 0.12, d - 0.1, 0, 0, -0.03);
      const tvw = Math.min(1.65, w * 0.7); bx('tv_black', tvw, tvw * 0.5625, 0.03, 0, h + 0.35, -d / 2 + 0.03);
    },
    rug(w, d) { rb('rug', w, 0.012, d, 0, 0, 0, 0.004); },
    dining_table(w, d, h) { rb('oak_light', w, 0.045, d, 0, h - 0.045, 0, 0.012); [-1, 1].forEach((s) => rb('oak_light', 0.06, h - 0.045, d * 0.7, s * (w / 2 - 0.25), 0, 0, 0.01)); bx('oak_light', w - 0.6, 0.06, 0.06, 0, h - 0.2, 0); },
    dining_chair(w, d, h) {
      legs('walnut', w, d, 0.44, 0.04, 0.03);
      rb('leather_w', w, 0.06, d, 0, 0.44, 0.01, 0.02);
      rb('leather_w', w * 0.92, 0.36, 0.05, 0, Math.max(0.5, (h || 0.8) - 0.36), -d / 2 + 0.03, 0.02);
      bx('walnut', 0.03, 0.4, 0.03, -w / 2 + 0.05, 0.44, -d / 2 + 0.03); bx('walnut', 0.03, 0.4, 0.03, w / 2 - 0.05, 0.44, -d / 2 + 0.03);
    },
    kitchen_run(w, d, h, note) {
      bx('lacquer_dk', w - 0.02, 0.1, d - 0.08, 0, 0, -0.04);
      const n = Math.max(1, Math.round(w / 0.6)), cw = w / n;
      for (let i = 0; i < n; i++) rb('lacquer', cw - 0.004, h - 0.14, d - 0.02, -w / 2 + cw * (i + 0.5), 0.1, 0, 0.004);
      rb('marble_top', w, 0.04, d + 0.02, 0, h - 0.04, 0.01, 0.004);
      bx('tv_black', 0.6, 0.006, 0.5, w * 0.22, h, 0);                    // cooktop
      bx('steel', 0.7, 0.01, 0.42, -w * 0.25, h - 0.006, 0.02);           // sink
      cyl('steel', 0.012, 0.012, 0.32, -w * 0.25, h, -d / 2 + 0.08, 10);
      if (/upper/i.test(note || '')) for (let i = 0; i < n; i++) rb('lacquer', cw - 0.004, 0.7, 0.34, -w / 2 + cw * (i + 0.5), 1.5, -d / 2 + 0.17, 0.004);
    },
    kitchen_tall(w, d, h) {
      const n = Math.max(1, Math.round(w / 0.6)), cw = w / n;
      for (let i = 0; i < n; i++) rb(i === 1 ? 'walnut' : 'lacquer', cw - 0.004, h, d, -w / 2 + cw * (i + 0.5), 0, 0, 0.004);
      if (n > 1) { bx('tv_black', 0.56, 0.45, 0.01, -w / 2 + cw * 1.5, 0.9, d / 2); bx('tv_black', 0.56, 0.45, 0.01, -w / 2 + cw * 1.5, 1.4, d / 2); }
    },
    kitchen_island(w, d, h) { bx('lacquer_dk', w - 0.1, 0.1, d - 0.1, 0, 0, 0); rb('walnut', w - 0.04, h - 0.14, d - 0.04, 0, 0.1, 0, 0.006); rb('marble_top', w, 0.04, d, 0, h - 0.04, 0, 0.004); },
    bar_stool(w, d, h) { cyl('leather_w', w / 2, w / 2, 0.05, 0, h - 0.05, 0); cyl('black_metal', 0.02, 0.02, h - 0.05, 0, 0, 0, 8); cyl('black_metal', w * 0.4, w * 0.4, 0.01, 0, 0, 0); },
    bed_double(w, d) {
      rb('oak_light', w, 0.28, d, 0, 0, 0.0, 0.02);
      rb('linen', w - 0.06, 0.22, d - 0.1, 0, 0.26, 0.02, 0.05);
      rb('linen_dk', w - 0.02, 0.08, d * 0.62, 0, 0.44, d * 0.17, 0.04);       // duvet / throw
      const np = w > 1.2 ? 2 : 1;
      for (let i = 0; i < np; i++) rb('linen', w / np - 0.2, 0.14, 0.42, -w / 2 + (w / np) * (i + 0.5), 0.47, -d / 2 + 0.32, 0.06);
      rb('boucle', w + 0.1, 1.05, 0.09, 0, 0, -d / 2 - 0.02, 0.03);           // upholstered headboard
    },
    bed_single(w, d) { this.bed_double(w, d); },
    nightstand(w, d, h) { rb('walnut', w, h - 0.06, d, 0, 0.06, 0, 0.01); bx('black_metal', w - 0.08, 0.06, d - 0.08, 0, 0, 0); cyl('lamp_glow', 0.09, 0.11, 0.18, 0, h + 0.18, 0); cyl('black_metal', 0.01, 0.01, 0.18, 0, h, 0, 6); },
    wardrobe(w, d, h) {
      const n = Math.max(1, Math.round(w / 0.5)), cw = w / n;
      bx('lacquer', w, h, d - 0.02, 0, 0, -0.01);
      for (let i = 0; i < n; i++) rb('lacquer', cw - 0.004, h - 0.01, 0.02, -w / 2 + cw * (i + 0.5), 0.005, d / 2 - 0.01, 0.003);
    },
    desk(w, d, h) { rb('oak_light', w, 0.03, d, 0, h - 0.03, 0, 0.008); [-1, 1].forEach((s) => bx('black_metal', 0.03, h - 0.03, d - 0.1, s * (w / 2 - 0.06), 0, 0)); },
    office_chair(w, d) { cyl('black_metal', 0.28, 0.28, 0.02, 0, 0.05, 0, 5); cyl('black_metal', 0.025, 0.025, 0.4, 0, 0.05, 0, 8); rb('boucle_dk', w * 0.9, 0.08, d * 0.85, 0, 0.45, 0, 0.03); rb('boucle_dk', w * 0.85, 0.5, 0.06, 0, 0.55, -d / 2 + 0.06, 0.03); },
    bookshelf(w, d, h) {
      [-1, 1].forEach((s) => bx('walnut', 0.025, h, d, s * (w / 2 - 0.0125), 0, 0));
      bx('walnut', w, h, 0.012, 0, 0, -d / 2 + 0.006);
      const n = Math.max(3, Math.round(h / 0.36));
      for (let i = 0; i <= n; i++) bx('walnut', w - 0.05, 0.022, d, 0, (h - 0.022) * i / n, 0);
      for (let i = 0; i < n; i++) {                                         // books
        let x = -w / 2 + 0.04;
        while (x < w / 2 - 0.12) { const bw = 0.02 + rnd() * 0.035, bh = 0.18 + rnd() * 0.1; if (rnd() < 0.8) bx(rnd() < 0.5 ? 'linen_dk' : (rnd() < 0.5 ? 'lacquer_dk' : 'linen'), bw, bh, d * 0.75, x + bw / 2, (h - 0.022) * i / n + 0.022, 0); x += bw + (rnd() < 0.15 ? 0.12 : 0.003); }
      }
    },
    shelf(w, d, h) { this.bookshelf(w, d, h); },
    bathtub(w, d) { rb('ceramic', w, 0.56, d, 0, 0, 0, 0.12); rb('water_in', w - 0.14, 0.02, d - 0.14, 0, 0.53, 0, 0.08); cyl('steel', 0.015, 0.015, 0.25, w / 2 - 0.12, 0.56, -d / 2 + 0.06, 8); },
    shower(w, d) { rb('ceramic', w, 0.04, d, 0, 0, 0, 0.01); bx('shower_gl', w, 2.0, 0.01, 0, 0.04, d / 2 - 0.005); bx('black_metal', w, 0.02, 0.02, 0, 2.04, d / 2 - 0.005); cyl('black_metal', 0.12, 0.12, 0.01, 0, 2.15, 0, 20); },
    vanity(w, d) {
      rb('walnut', w, 0.42, d, 0, 0.42, 0, 0.01);
      rb('terrazzo', w, 0.03, d + 0.01, 0, 0.84, 0, 0.005);
      const nb = w > 1.1 ? 2 : 1;
      for (let i = 0; i < nb; i++) {
        const x = -w / 2 + (w / nb) * (i + 0.5);
        cyl('ceramic', 0.2, 0.17, 0.13, x, 0.87, 0.02, 32);
        cyl('steel', 0.012, 0.012, 0.22, x, 0.87, -d / 2 + 0.06, 8);
      }
    },
    wc(w, d) { rb('ceramic', w, 0.36, d, 0, 0.04, 0, 0.12); rb('ceramic', w * 0.9, 0.04, d * 0.9, 0, 0.4, 0.01, 0.1); bx('ceramic', w * 0.95, 0.1, 0.02, 0, 0.95, -d / 2 + 0.01); },
    washer(w, d, h) { rb('ceramic', w, h, d, 0, 0, 0, 0.02); const g = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32); g.rotateX(Math.PI / 2); g.translate(0, h * 0.45, d / 2); put('tv_black', g); },
    heat_pump(w, d, h) { rb('ceramic', w, h, d, 0, 0, 0, 0.02); bx('tv_black', 0.18, 0.08, 0.005, 0, h * 0.75, d / 2); },
    bench(w, d, h) { rb('oak_light', w, 0.05, d, 0, h - 0.05, 0, 0.012); [-1, 1].forEach((s) => rb('oak_light', 0.05, h - 0.05, d, s * (w / 2 - 0.12), 0, 0, 0.01)); },
    plant(w, d, h) {
      cyl('pot', w * 0.32, w * 0.26, 0.42, 0, 0, 0, 24);
      cyl('soil_in', w * 0.3, w * 0.3, 0.01, 0, 0.4, 0, 20);
      const H = Math.max(0.8, (h || 1.5) - 0.4);
      cyl('bark_in', 0.015, 0.02, H * 0.7, 0, 0.4, 0, 6);
      for (let i = 0; i < 22; i++) {
        const a = rnd() * Math.PI * 2, r = rnd() * w * 0.45, y = 0.4 + H * (0.35 + rnd() * 0.65);
        const g = new THREE.IcosahedronGeometry(0.09 + rnd() * 0.07, 0); g.scale(1.4, 0.45, 1); g.rotateY(rnd() * 3); g.translate(Math.cos(a) * r, y, Math.sin(a) * r); put('plant_leaf', g);
      }
    },
    pendant(w, d, h) { const z0 = h || 1.6; cyl('black_metal', 0.004, 0.004, CEIL - z0 - 0.2, 0, z0 + 0.2, 0, 4); cyl('black_metal', 0.03, w / 2, 0.2, 0, z0, 0, 28); cyl('lamp_glow', w / 2 - 0.01, w / 2 - 0.01, 0.005, 0, z0, 0, 28); },
    floor_lamp(w, d, h) { cyl('black_metal', 0.14, 0.14, 0.02, 0, 0, 0); cyl('black_metal', 0.012, 0.012, (h || 1.6) - 0.3, 0, 0.02, 0, 6); cyl('lamp_glow', w * 0.3, w * 0.4, 0.3, 0, (h || 1.6) - 0.3, 0, 24); },
    fireplace(w, d, h) { rb('stone_dark', w, h, d, 0, 0, 0, 0.01); bx('tv_black', w * 0.7, h * 0.4, 0.02, 0, h * 0.25, d / 2); bx('embers_in', w * 0.6, 0.02, d * 0.5, 0, h * 0.25, 0.05); rb('stone_dark', w + 0.3, 0.06, d + 0.1, 0, 0, 0.05, 0.01); },
    coat_rack(w, d, h) { this.bench(w, d, 0.45); bx('oak_light', w, 0.04, 0.03, 0, 1.75, -d / 2 + 0.02); },
    shoe_cabinet(w, d, h) { this.wardrobe(w, d, h); },
    mirror(w, d, h, note) { const m = /spodn[áa] hrana ~?(\d+)/.exec(note || ''); const z0 = m ? +m[1] / 1000 : 0.95; rb('mirror', w, h, 0.012, 0, z0, 0, 0.004); bx('black_metal', w + 0.02, h + 0.02, 0.006, 0, z0 - 0.01, -0.008); },
  };

  for (const it of F.items) {
    const w = it.w / 1000, d = it.d / 1000, h = (it.h || 0) / 1000;
    const r = THREE.MathUtils.degToRad(it.rot || 0);
    const ax = [Math.cos(r), Math.sin(r)], az = [-Math.sin(r), Math.cos(r)];
    const L = (v) => new THREE.Vector3(A.x[0] * v[0] + A.x[1] * v[1], 0, A.z[0] * v[0] + A.z[1] * v[1]).normalize();
    let ex = L(ax); const ez = L(az), ey = new THREE.Vector3(0, 1, 0);
    if (new THREE.Vector3().crossVectors(ex, ey).dot(ez) < 0) ex.negate();       // keep the basis right-handed
    const px = A.x[0] * it.x + A.x[1] * it.y + A.x[2], pz = A.z[0] * it.x + A.z[1] * it.y + A.z[2];
    M = new THREE.Matrix4().makeBasis(ex, ey, ez).setPosition(px, 0, pz);
    const fn = PIECES[it.type];
    if (fn) fn.call(PIECES, w, d, h, it.note); else console.warn('no piece', it.type);
  }

  const extra = {
    water_in: () => new THREE.MeshStandardMaterial({ color: 0xdfe9ec, roughness: 0.05 }),
    soil_in: () => new THREE.MeshStandardMaterial({ color: 0x3a2b20, roughness: 1 }),
    bark_in: () => new THREE.MeshStandardMaterial({ color: 0x5b4b3c, roughness: 0.9 }),
    embers_in: () => new THREE.MeshStandardMaterial({ color: 0x221510, emissive: 0xff7a2a, emissiveIntensity: 0.9 }),
  };
  const group = new THREE.Group(); group.name = 'furniture';
  for (const [key, list] of buckets) {
    const geo = mergeGeometries(list.map((g) => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }), false);
    if (!geo) continue;
    const mat = extra[key] ? extra[key]() : material(key);
    boxUV(geo, mat.userData?.tile || 1);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'furniture|' + key; mesh.userData.key = key;
    mesh.castShadow = !['rug', 'shower_gl', 'lamp_glow', 'mirror'].includes(key);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  scene.add(group);
  return group;
}
