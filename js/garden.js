// Garden built from data/zahrada.json (model metres) -> web coordinates (x = X - cx, z = -(Y - cy)).
// Ground items become thin slabs above the terrain, plants are procedural (seeded, so every load looks the same).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material, boxUV, MATS } from './materials.js';

const TER = -0.2;                       // garden terrain level (PD)
let seed = 1234567;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + (b - a) * rnd();

const GROUND_MAT = {
  lawn: 'lawn', paving: 'terrace', path: 'paving', gravel_strip: 'gravel', gravel: 'gravel_mlat', service_pad: 'gravel',
  mulch: 'mulch', seating_area: 'gravel_mlat', bin_enclosure: 'paving', hedge: 'mulch', shrub_group: 'mulch',
  perennial_bed: 'mulch', pool_coping: 'terrace', pool_surround: 'terrace',
};

export async function buildGarden(scene, walkable, colliders) {
  const res = await fetch('data/zahrada.json');
  if (!res.ok) return null;
  const G = await res.json();
  const R = await (await fetch('data/rooms.json')).json();
  const [cx, cy] = R.origin_model_xy;
  const W = (p) => new THREE.Vector2(p[0] - cx, -(p[1] - cy));   // 2D web (x, z)

  const root = new THREE.Group(); root.name = 'garden';
  const byMat = new Map();
  const add = (key, geo) => { if (!byMat.has(key)) byMat.set(key, []); byMat.get(key).push(geo.index ? geo.toNonIndexed() : geo); };

  // ---- helpers
  const shapeOf = (coords, holes = []) => {
    // shape in (x, -z) so that rotating -90° about X lands it in the xz plane
    const s = new THREE.Shape(coords.map((p) => { const v = W(p); return new THREE.Vector2(v.x, -v.y); }));
    holes.forEach((h) => s.holes.push(new THREE.Path(h.map((p) => { const v = W(p); return new THREE.Vector2(v.x, -v.y); }))));
    return s;
  };
  const slab = (coords, holes, top, thick, bevel = 0) => {
    const g = new THREE.ExtrudeGeometry(shapeOf(coords, holes), { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2); g.translate(0, top - thick, 0);
    return g;
  };
  const polyArea = (c) => { let a = 0; for (let i = 0, j = c.length - 1; i < c.length; j = i++) a += (c[j][0] + c[i][0]) * (c[j][1] - c[i][1]); return Math.abs(a / 2); };
  const inside = (pt, c) => { let ins = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const [xi, yi] = c[i], [xj, yj] = c[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
  const scatter = (c, n, margin = 0) => {
    const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
    const out = []; let guard = 0;
    while (out.length < n && guard++ < n * 60) {
      const p = [rr(Math.min(...xs), Math.max(...xs)), rr(Math.min(...ys), Math.max(...ys))];
      if (inside(p, c) && (!margin || [[margin, 0], [-margin, 0], [0, margin], [0, -margin]].every(([dx, dy]) => inside([p[0] + dx, p[1] + dy], c)))) out.push(p);
    }
    return out;
  };
  const blob = (r, detail = 1, jitter = 0.22) => {
    const g = new THREE.IcosahedronGeometry(r, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + rr(-jitter, jitter); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    // soft foliage shading: normals point away from the clump centre instead of per facet
    const n = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); n.set([v.x, v.y, v.z], i * 3); }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    return g;
  };
  const box = (w, h, d, x, y, z, rotY = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(rotY); g.translate(x, y, z); return g; };
  const rectFrame = (c) => {
    // oriented rectangle from 4 model points -> centre, along-vector, lengths (web)
    const a = W(c[0]), b = W(c[1]), d = W(c[3]);
    const u = new THREE.Vector2().subVectors(b, a), v = new THREE.Vector2().subVectors(d, a);
    const cen = a.clone().add(u.clone().multiplyScalar(0.5)).add(v.clone().multiplyScalar(0.5));
    return { cen, L: u.length(), D: v.length(), rot: -Math.atan2(u.y, u.x), u: u.normalize(), v: v.normalize() };
  };

  function tree(x, z, zb, H, Cd, airy) {
    const trunkH = H * 0.42;
    const tr = new THREE.CylinderGeometry(0.07 + H * 0.008, 0.11 + H * 0.012, trunkH, 9); tr.translate(x, zb + trunkH / 2, z);
    add('bark', tr);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + rr(-0.4, 0.4);
      const br = new THREE.CylinderGeometry(0.035, 0.06, H * 0.35, 6); br.translate(0, H * 0.175, 0);
      br.rotateZ(rr(0.45, 0.75)); br.rotateY(a); br.translate(x, zb + trunkH * 0.95, z);
      add('bark', br);
    }
    const nCl = airy ? 70 : 55;
    const cy0 = trunkH + (H - trunkH) * 0.5;
    for (let k = 0; k < nCl; k++) {
      const a = rr(0, Math.PI * 2), u = Math.cbrt(rr(0.25, 1)), el = Math.acos(rr(-0.7, 1));
      const rad = u * Cd * 0.5 * Math.sin(el), hh = cy0 + u * (H - trunkH) * 0.5 * Math.cos(el);
      const r = rr(Cd * 0.07, Cd * 0.13) * (airy ? 0.85 : 1);
      const bl = blob(r, 1, 0.38); bl.scale(1, 0.75, 1);
      bl.translate(x + Math.cos(a) * rad, zb + hh, z + Math.sin(a) * rad);
      // blend clump normals with the whole crown's normal -> reads as one soft canopy
      const P = bl.attributes.position, N = bl.attributes.normal, cc = new THREE.Vector3(x, zb + cy0, z), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) { t1.fromBufferAttribute(P, i).sub(cc).normalize(); t2.fromBufferAttribute(N, i).multiplyScalar(0.45).addScaledVector(t1, 0.55).normalize(); N.setXYZ(i, t2.x, t2.y, t2.z); }
      add(airy ? 'leaves_light' : (rnd() < 0.5 ? 'leaves_tree' : 'leaves_tree2'), bl);
    }
  }

  const items = G.items || [];
  // ground first, sorted so lawn sits lowest and paths / beds slightly above it
  const order = { lawn: 0, mulch: 1, gravel_strip: 1, gravel: 1, seating_area: 2, service_pad: 2, path: 3, paving: 3, bin_enclosure: 3, pool_coping: 4, pool_surround: 4 };
  for (const it of items) {
    const g = it.geometry; if (!g || g.kind !== 'polygon') continue;
    const mk = GROUND_MAT[it.type];
    if (it.layer === 'ground' && mk) {
      const lift = 0.012 + 0.006 * (order[it.type] ?? 1);
      const top = Math.max(it.z_base ?? TER, TER) + lift;
      add(mk, slab(g.coords, g.holes || [], top, Math.max(0.06, top - TER + 0.04)));
    }
  }

  for (const it of items) {
    const g = it.geometry; if (!g) continue;
    const zb = Math.max(it.z_base ?? TER, TER);
    switch (it.type) {
      case 'hedge': {
        // clipped yew hedge: a slightly inset core + dense foliage clumps clipped to the hedge envelope
        const H = it.height;
        const core = slab(g.coords, [], zb + H - 0.12, H - 0.15, 0.05); add('hedge', core);
        const n = Math.round(polyArea(g.coords) * H * 16);
        scatter(g.coords, n).forEach((p) => {
          const v = W(p), r = rr(0.16, 0.26), y = rr(0.15, H - 0.08);
          const b = blob(r, 1, 0.35); b.translate(v.x, zb + y, v.y); add('hedge_leaf', b);
        });
        break;
      }
      case 'shrub_group': {
        const n = Math.max(3, Math.round(polyArea(g.coords) / 1.1));
        scatter(g.coords, n, 0.35).forEach((p) => {
          const v = W(p), r = rr(0.45, 0.8);
          const b = blob(r, 1); b.scale(1, rr(0.8, 1.15), 1); b.translate(v.x, zb + r * 0.85, v.y);
          add(rnd() < 0.5 ? 'shrub_a' : 'shrub_b', b);
        });
        break;
      }
      case 'perennial_bed': {
        const n = Math.max(6, Math.round(polyArea(g.coords) * 5));
        const flowerKeys = /levand|šalvi|kocúr/i.test(JSON.stringify(it.species || '')) ? ['fl_lav', 'fl_lav', 'perennial'] : ['perennial', 'fl_white', 'fl_pink', 'perennial', 'grass_orn'];
        scatter(g.coords, n, 0.12).forEach((p) => {
          const v = W(p), h = Math.min(it.height || 0.5, 0.7) * rr(0.6, 1.1), r = rr(0.14, 0.24);
          const b = blob(r, 0, 0.3); b.scale(1, h / (2 * r), 1); b.translate(v.x, zb + h / 2, v.y);
          add(flowerKeys[Math.floor(rnd() * flowerKeys.length)], b);
        });
        break;
      }
      case 'tree': {
        const v = W(g.coords);
        // show the tree ~10 years after planting (between planting and mature size)
        const hp = it.height_planting ?? it.height * 0.4, cp = it.crown_diameter_planting ?? it.crown_diameter * 0.3;
        tree(v.x, v.y, zb, hp + 0.55 * (it.height - hp), cp + 0.55 * (it.crown_diameter - cp), /Gleditsia/i.test(it.species?.lat || ''));
        break;
      }
      case 'climber': {
        const c = g.coords;
        for (let i = 0; i < c.length - 1; i++) {
          const a = W(c[i]), b = W(c[i + 1]);
          const L = a.distanceTo(b), n = Math.ceil(L / 0.5);
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n, x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t;
            const bl = blob(rr(0.3, 0.42), 0, 0.3); bl.scale(1, rr(1.6, 2.4), 0.45);
            bl.rotateY(-Math.atan2(b.y - a.y, b.x - a.x)); bl.translate(x, zb + rr(0.5, it.height * 0.75), z);
            add('climber', bl);
          }
        }
        break;
      }
      case 'pergola': {
        const f = rectFrame(g.coords);
        const H = it.height || 2.6;
        const posts = it.posts?.coords || g.coords;
        posts.forEach((p) => { const v = W(p); add('pergola', box(0.14, H, 0.14, v.x, zb + H / 2, v.y, f.rot)); });
        // perimeter beams
        const c4 = g.coords.map(W);
        for (let i = 0; i < 4; i++) {
          const a = c4[i], b = c4[(i + 1) % 4];
          const mid = a.clone().add(b).multiplyScalar(0.5), L = a.distanceTo(b);
          add('pergola', box(L + 0.14, 0.2, 0.1, mid.x, zb + H - 0.1, mid.y, -Math.atan2(b.y - a.y, b.x - a.x)));
        }
        // slats across the short side
        const n = Math.floor(f.L / 0.35);
        for (let k = 1; k < n; k++) {
          const p = c4[0].clone().addScaledVector(f.u, (k / n) * f.L).addScaledVector(f.v, f.D / 2);
          add('pergola', box(0.05, 0.14, f.D + 0.2, p.x, zb + H + 0.07, p.y, f.rot));
        }
        // vine canopy (partial)
        for (let k = 0; k < Math.round(f.L * f.D * 1.6); k++) {
          const p = c4[0].clone().addScaledVector(f.u, rr(0.1, f.L - 0.1)).addScaledVector(f.v, rr(0.1, f.D - 0.1));
          if (rnd() < 0.25) continue;
          const bl = blob(rr(0.28, 0.45), 0, 0.3); bl.scale(1, 0.4, 1); bl.translate(p.x, zb + H + 0.2, p.y);
          add('vine', bl);
        }
        posts.slice(0, 2).forEach((p) => { const v = W(p); const bl = blob(0.18, 0, 0.3); bl.scale(1, H * 2.5, 1); bl.translate(v.x + 0.12, zb + H / 2, v.y); add('vine', bl); });
        break;
      }
      case 'seating': {
        const f = rectFrame(g.coords);
        add('bench', box(f.L, 0.06, f.D, f.cen.x, zb + (it.height || 0.45), f.cen.y, f.rot));
        [-0.38, 0.38].forEach((s) => { const p = f.cen.clone().addScaledVector(f.u, s * f.L); add('pergola', box(0.06, it.height || 0.45, f.D * 0.8, p.x, zb + (it.height || 0.45) / 2, p.y, f.rot)); });
        break;
      }
      case 'raised_bed': {
        const f = rectFrame(g.coords), h = it.height || 0.6, t = 0.03;
        [[0, 0.5], [0, -0.5]].forEach(([, s]) => { const p = f.cen.clone().addScaledVector(f.v, s * (f.D - t)); add('corten', box(f.L, h, t, p.x, zb + h / 2, p.y, f.rot)); });
        [0.5, -0.5].forEach((s) => { const p = f.cen.clone().addScaledVector(f.u, s * (f.L - t)); add('corten', box(t, h, f.D, p.x, zb + h / 2, p.y, f.rot)); });
        add('soil', box(f.L - 2 * t, 0.04, f.D - 2 * t, f.cen.x, zb + h - 0.06, f.cen.y, f.rot));
        for (let k = 0; k < 9; k++) {
          const p = f.cen.clone().addScaledVector(f.u, rr(-0.4, 0.4) * f.L).addScaledVector(f.v, rr(-0.35, 0.35) * f.D);
          const bl = blob(rr(0.1, 0.18), 0, 0.3); bl.translate(p.x, zb + h, p.y); add(rnd() < 0.5 ? 'perennial' : 'vine', bl);
        }
        break;
      }
      case 'shed': {
        const f = rectFrame(g.coords), h = it.height || 2.3;
        add('shed_wood', box(f.L, h - 0.12, f.D, f.cen.x, zb + (h - 0.12) / 2, f.cen.y, f.rot));
        add('metal_dark', box(f.L + 0.3, 0.12, f.D + 0.3, f.cen.x, zb + h - 0.06, f.cen.y, f.rot));
        colliders.push(...[]);
        break;
      }
      case 'fire_pit': {
        const c = g.coords.map(W); const cen = c.reduce((a, b) => a.add(b), new THREE.Vector2()).multiplyScalar(1 / c.length);
        const r = c[0].distanceTo(cen);
        const ring = new THREE.CylinderGeometry(r, r * 1.05, 0.32, 28, 1, true); ring.translate(cen.x, zb + 0.16, cen.y); add('stone_dark', ring);
        const rim = new THREE.TorusGeometry(r - 0.04, 0.06, 6, 28); rim.rotateX(Math.PI / 2); rim.translate(cen.x, zb + 0.32, cen.y); add('stone_dark', rim);
        const bed = new THREE.CircleGeometry(r - 0.05, 24); bed.rotateX(-Math.PI / 2); bed.translate(cen.x, zb + 0.12, cen.y); add('embers', bed);
        break;
      }
      case 'equipment': {
        const f = rectFrame(g.coords); add('equip', box(f.L, it.height || 1, f.D, f.cen.x, zb + (it.height || 1) / 2, f.cen.y, f.rot));
        break;
      }
      case 'bin_enclosure': {
        const f = rectFrame(g.coords), h = it.structure_height || 1.3;
        add('shed_wood', box(f.L, h, 0.04, f.cen.x - f.v.x * f.D / 2, zb + h / 2, f.cen.y - f.v.y * f.D / 2, f.rot));
        [0.5, -0.5].forEach((s) => { const p = f.cen.clone().addScaledVector(f.u, s * f.L); add('shed_wood', box(0.04, h, f.D, p.x, zb + h / 2, p.y, f.rot)); });
        break;
      }
      case 'pool': {
        add('water', slab(g.coords, [], it.water_level ?? (Math.max(zb, TER) + 0.03), 0.02));
        break;
      }
      default:
        if (it.layer === 'object' && g.kind === 'polygon' && g.coords.length === 4) {
          const f = rectFrame(g.coords), h = it.height || 0.5;
          add('equip', box(f.L, h, f.D, f.cen.x, zb + h / 2, f.cen.y, f.rot));
        }
    }
  }

  // ---- context trees (from the ArchiCAD morphs: trunk + crown pairs at the same spot)
  try {
    const ct = await (await fetch('data/trees_ctx.json')).json();
    const m = new Map();
    ct.forEach((t) => { const k = `${Math.round(t.x)}|${Math.round(t.z)}`; const o = m.get(k) || { x: t.x, z: t.z, y0: 1e9, top: -1e9, crown: 0 };
      o.y0 = Math.min(o.y0, t.y0); o.top = Math.max(o.top, t.y0 + t.h); o.crown = Math.max(o.crown, t.crown); m.set(k, o); });
    m.forEach((o) => tree(o.x, o.z, o.y0, Math.max(3, o.top - o.y0), Math.max(2.5, o.crown), false));
  } catch (e) { console.warn('ctx trees', e); }

  // ---- materials for garden-only keys
  const extra = {
    gravel: () => matPbr('gravel_floor_02', 1.2, 0xd8d2c6),
    gravel_mlat: () => matPbr('gravel_floor_02', 1.6, 0xe9dcc0),
    mulch: () => matPbr('forest_ground_04', 1.4, 0x8a7560),
    hedge: () => { const m = new THREE.MeshStandardMaterial({ color: 0x1f3319, roughness: 1 }); m.userData.tile = 1; return m; },
    hedge_leaf: () => leaf(0x34532b),
    shrub_a: () => leaf(0x4d6b31), shrub_b: () => leaf(0x627c3a),
    leaves_tree: () => leaf(0x55763a), leaves_tree2: () => leaf(0x47682f), leaves_light: () => leaf(0x8fa548), vine: () => leaf(0x5e7f35), climber: () => leaf(0x6b8a3d),
    perennial: () => leaf(0x6e8a48), grass_orn: () => leaf(0xb7b07a), fl_lav: () => leaf(0x8b7bb8), fl_white: () => leaf(0xe9e6dc), fl_pink: () => leaf(0xc98fa6),
    pergola: () => { const m = new THREE.MeshStandardMaterial({ color: 0x2f3134, roughness: 0.55, metalness: 0.4 }); m.userData.tile = 1; return m; },
    bench: () => material('oak_light'), shed_wood: () => matPbr('japanese_cedar_planks', 1.6, 0x9b8a78),
    corten: () => { const m = new THREE.MeshStandardMaterial({ color: 0x7b3e1f, roughness: 0.85, metalness: 0.3 }); m.userData.tile = 1; return m; },
    soil: () => { const m = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 1 }); m.userData.tile = 1; return m; },
    embers: () => { const m = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 1, emissive: 0x4a1a05, emissiveIntensity: 0.6 }); m.userData.tile = 1; return m; },
    equip: () => { const m = new THREE.MeshStandardMaterial({ color: 0xdedcd8, roughness: 0.5 }); m.userData.tile = 1; return m; },
    water: () => { const m = new THREE.MeshPhysicalMaterial({ color: 0x1f8597, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }); m.userData.tile = 1; return m; },
  };
  function matPbr(set, tile, color) { const m = material('paving').clone(); const T = 'assets/texw/'; const L = new THREE.TextureLoader();
    const tx = (n, s) => { const t = L.load(T + set + '_' + n + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (s) t.colorSpace = THREE.SRGBColorSpace; return t; };
    m.map = tx('diff', true); m.normalMap = tx('nor_gl'); m.roughnessMap = tx('rough'); m.color.set(color); m.userData.tile = tile; return m; }
  function leaf(c) { const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }); m.userData.tile = 1; return m; }

  for (const [key, geos] of byMat) {
    const geo = mergeGeometries(geos.map((g) => { const q = g.clone(); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; }), false);
    if (!geo) continue;
    const mat = extra[key] ? extra[key]() : material(key);
    boxUV(geo, mat.userData.tile || 1);
    if (/^(shrub|leaves|leaves_tree2|vine|climber|perennial|grass_orn|fl_|hedge_leaf)/.test(key)) {
      // per-vertex colour jitter so foliage is not one flat tone
      const n = geo.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 3) { const k = rr(0.78, 1.12); for (let j = 0; j < 3 && i + j < n; j++) col.set([k, k * rr(0.97, 1.03), k], (i + j) * 3); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); mat.vertexColors = true;
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'garden|' + key; mesh.userData.key = key;
    mesh.castShadow = !['water', 'gravel', 'gravel_mlat', 'mulch', 'lawn', 'terrace', 'paving'].includes(key);
    mesh.receiveShadow = true;
    root.add(mesh);
    if (['lawn', 'terrace', 'paving', 'gravel', 'gravel_mlat', 'mulch'].includes(key)) walkable.push(mesh);
    if (['hedge', 'shed_wood', 'corten'].includes(key)) colliders.push(mesh);
  }
  scene.add(root);
  return root;
}
