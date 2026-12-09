import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { material, boxUV, legend, setAniso } from './materials.js';
import { buildGarden } from './garden.js';
import { buildFurniture } from './furniture.js';
import { initPanos } from './pano.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#gl');
const isSmall = matchMedia('(max-width: 820px)').matches;

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isSmall ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.localClippingEnabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
setAniso(renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
const persp = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.08, 1500);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
let camera = persp;

const sun = new THREE.DirectionalLight(0xfff1e0, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(isSmall ? 2048 : 4096, isSmall ? 2048 : 4096);
const sc = sun.shadow.camera; sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 220;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xe6edf2, 0x9a8670, 0.55);
scene.add(hemi);
const lamps = new THREE.Group(); scene.add(lamps);

// ---------------------------------------------------------------- post
const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(renderer.getPixelRatio());
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: isSmall ? 8 : 16 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
gtao.blendIntensity = 0.9;
composer.addPass(gtao);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- lighting presets
const LIGHTS = {
  day: { hdri: 'assets/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr', az: 205, el: 41, color: 0xfff1e0, I: 3.2, exp: 1.0, env: 1.0, lamps: false, fog: 0xd9e2ea },
  evening: { hdri: 'assets/hdri/belfast_sunset_puresky_2k.hdr', az: 262, el: 9, color: 0xffb07a, I: 2.4, exp: 1.15, env: 0.75, lamps: true, fog: 0xe8cdb4 },
};
const envCache = {};
const pmrem = new THREE.PMREMGenerator(renderer);
function loadEnv(url) {
  if (envCache[url]) return envCache[url];
  envCache[url] = new Promise((res) => new RGBELoader().load(url, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    res({ bg: t, env: pmrem.fromEquirectangular(t).texture });
  }));
  return envCache[url];
}
async function setLight(key) {
  const L = LIGHTS[key];
  const e = await loadEnv(L.hdri);
  currentBg = e.bg; if (mode !== 'plan') scene.background = e.bg; scene.environment = e.env;
  scene.environmentIntensity = L.env; scene.backgroundIntensity = key === 'evening' ? 0.9 : 1;
  const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
  // three: +x east, -z north
  sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(90);
  sun.color.set(L.color); sun.intensity = L.I;
  renderer.toneMappingExposure = L.exp;
  scene.fog = new THREE.Fog(L.fog, 120, 420);
  lamps.children.forEach((l) => { l.color.set(L.lamps ? 0xffc98a : 0xfff1e2); l.intensity = l.userData.base * (L.lamps ? 1 : 0.55); });
  document.querySelectorAll('#light button').forEach((b) => b.classList.toggle('on', b.dataset.l === key));
}

// ---------------------------------------------------------------- model
const groups = { common: [], A: [], B: [], ctx: [] };
const colliders = [];   // vertical surfaces that stop the walker
const walkable = [];    // surfaces the walker stands on
const WALL = new Set(['facade', 'plaster', 'plaster_in', 'tile_wall', 'stone_dark', 'concrete', 'ctx_wall']);
const FLOOR = new Set(['oak', 'tile', 'terrace', 'paving', 'lawn', 'meadow', 'field', 'asphalt', 'hidden', 'concrete', 'plaster', 'stone_dark', 'garden']);
const PLAN_CUT = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1.25);
const NO_CUT = new Set(['meadow', 'field', 'asphalt']);
let currentBg = null;
const SMOOTH = new Set(['lawn', 'meadow', 'field', 'asphalt', 'leaves']);
let rooms = [];
let variant = 'B';

function progress(f) { $('#loading .bar i').style.width = `${Math.round(f * 100)}%`; }

async function loadModel() {
  const gltf = await new GLTFLoader().loadAsync('assets/model/grinava.glb', (e) => e.total && progress(0.2 + 0.6 * e.loaded / e.total));
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const [grp, key] = o.name.split('|');
    const m = material(key);
    if (SMOOTH.has(key)) {
      // terrain: weld by position and average normals -> no faceting
      let g = o.geometry.clone(); g.deleteAttribute('normal');
      g = mergeVertices(g, 1e-3); g.computeVertexNormals(); o.geometry = g;
    }
    boxUV(o.geometry, m.userData.tile || 1);
    o.material = m;
    o.castShadow = key !== 'glass' && key !== 'fence' && grp !== 'ctx';
    o.receiveShadow = key !== 'glass';
    o.userData.key = key;
    (groups[grp] || groups.common).push(o);
    if (WALL.has(key)) colliders.push(o);
    if (FLOOR.has(key)) walkable.push(o);
  });
  scene.add(gltf.scene);
  rooms = (await (await fetch('data/rooms.json')).json()).rooms;
}

function setVariant(v) {
  variant = v;
  groups.A.forEach((o) => (o.visible = v === 'A'));
  groups.B.forEach((o) => (o.visible = v === 'B'));
  document.querySelectorAll('#variant button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  $('#variant-note').textContent = v === 'A'
    ? 'Okná a dvere podľa výpisu okien PD 2018 (21 položiek).'
    : 'Návrh podľa referenčného obrázka: väčšie presklenia s tmavými rámami, HS 15 a 17 v jedálni 3,0 m, terasy T1 a T5 šírky 3,0 m.';
}

// ---------------------------------------------------------------- controls
const orbit = new OrbitControls(persp, canvas);
orbit.enableDamping = true; orbit.dampingFactor = 0.08;
orbit.minDistance = 4; orbit.maxDistance = 140; orbit.maxPolarAngle = THREE.MathUtils.degToRad(86);
orbit.target.set(0, 1.6, 0);
const planCtl = new OrbitControls(ortho, canvas);
planCtl.enableRotate = false; planCtl.screenSpacePanning = true; planCtl.enabled = false;
planCtl.minZoom = 0.5; planCtl.maxZoom = 6;
planCtl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
planCtl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };

const VIEWS = {
  'Nadhľad': { p: [-30, 22, 24], t: [-3, 0, -3] },
  'Vstup': { p: [20, 2.0, -12], t: [0, 1.6, 0] },
  'Záhrada': { p: [-26, 2.4, 14], t: [0, 1.6, 0] },
  'Juh': { p: [6, 1.8, 24], t: [0, 1.8, 0] },
  'Sever': { p: [-6, 3, -26], t: [0, 1.6, 0] },
};

let mode = 'orbit';
const tween = { active: false };
function flyTo(p, t, dur = 1.6, done) {
  const p0 = persp.position.clone(), t0 = orbit.target.clone();
  const t1 = new THREE.Vector3(...t);
  // portrait screens: step back so the whole house still fits
  const k = persp.aspect < 1 ? Math.min(2.2, 1.15 / persp.aspect) : 1;
  const p1 = new THREE.Vector3(...p).sub(t1).multiplyScalar(k).add(t1);
  const start = performance.now();
  tween.active = true;
  tween.step = (now) => {
    const k = Math.min(1, (now - start) / (dur * 1000));
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    persp.position.lerpVectors(p0, p1, e);
    orbit.target.lerpVectors(t0, t1, e);
    persp.lookAt(orbit.target);
    if (k >= 1) { tween.active = false; done && done(); }
  };
}

// walk state
const walker = { pos: new THREE.Vector3(), yaw: 0, pitch: 0, eye: 1.62, keys: new Set(), target: null };
const ray = new THREE.Raycaster();
const down = new THREE.Vector3(0, -1, 0);

function groundAt(x, z, fromY) {
  ray.set(new THREE.Vector3(x, fromY + 1.2, z), down); ray.far = 6;
  const vis = walkable.filter((o) => o.visible);
  const h = ray.intersectObjects(vis, false)[0];
  return h ? h.point.y : null;
}
function blocked(from, dir, dist) {
  const vis = colliders.filter((o) => o.visible);
  for (const hgt of [0.45, 1.1, 1.6]) {
    ray.set(new THREE.Vector3(from.x, from.y + hgt, from.z), dir); ray.far = dist + 0.3;
    if (ray.intersectObjects(vis, false).length) return true;
  }
  return false;
}

function setMode(m, opts = {}) {
  mode = m;
  document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  orbit.enabled = m === 'orbit';
  planCtl.enabled = m === 'plan';
  // section cut only through the house, furniture and garden; surrounding terrain stays whole
  const cut = m === 'plan' ? [PLAN_CUT] : [];
  scene.traverse((o) => { if (o.isMesh && !NO_CUT.has(o.userData.key) && !o.name.startsWith('ctx|')) { o.material.clippingPlanes = cut; o.material.needsUpdate = true; } });
  scene.background = m === 'plan' ? new THREE.Color(0xe9e7e2) : currentBg;
  camera = m === 'plan' ? ortho : persp;
  persp.fov = m === 'walk' ? 62 : 42; persp.updateProjectionMatrix();
  renderPass.camera = camera; gtao.camera = camera;
  gtao.blendIntensity = m === 'plan' ? 0.6 : 0.9;
  groups.ctx.forEach((o) => (o.visible = m !== 'walk' || true));
  $('#views-sec').style.display = m === 'orbit' ? '' : 'none';
  $('#labels').innerHTML = '';
  if (m === 'plan') {
    ortho.position.set(0, 80, 0); ortho.up.set(0, 0, -1); ortho.lookAt(0, 0, 0);
    planCtl.target.set(0, 0, 0); ortho.zoom = 1; fitOrtho(); planCtl.update();
    makeLabels();
    hint('Kliknutím na miestnosť do nej vstúpiš · ťahaním posúvaš · kolieskom zväčšuješ');
  } else if (m === 'walk') {
    if (!opts.keep) enterRoom(rooms.find((r) => /obýva/i.test(r.name)) || rooms[0], true);
    hint(isSmall ? 'Ťahaním sa rozhliadaš · ťuknutím na podlahu ideš' : 'WASD / šípky – chôdza · ťahanie myšou – rozhliadanie · klik na podlahu – prejsť tam');
  } else {
    $('#room-card').hidden = true;
    flyTo(VIEWS['Nadhľad'].p, VIEWS['Nadhľad'].t);
    hint('Ťahaním otáčaš · kolieskom približuješ · pravé tlačidlo posúva');
  }
}

let hintTimer;
function hint(t) { $('#hint').textContent = t; clearTimeout(hintTimer); hintTimer = setTimeout(() => ($('#hint').textContent = ''), 6000); }

function fitOrtho() {
  const a = innerWidth / innerHeight, h = 17;
  ortho.left = -h * a; ortho.right = h * a; ortho.top = h; ortho.bottom = -h; ortho.updateProjectionMatrix();
}

function makeLabels() {
  const box = $('#labels');
  rooms.forEach((r) => {
    const d = document.createElement('div');
    d.className = 'lbl';
    d.innerHTML = `<b>${r.name}</b><span>${r.no} · ${r.area.toFixed(1).replace('.', ',')} m²</span>`;
    d.onclick = () => { enterRoom(r); };
    d._p = new THREE.Vector3(r.center[0], 0.1, r.center[1]);
    box.appendChild(d);
  });
}
function updateLabels() {
  if (mode !== 'plan') return;
  for (const d of $('#labels').children) {
    const v = d._p.clone().project(camera);
    d.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
    d.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
  }
}

function enterRoom(r, silent) {
  if (!r) return;
  const c = new THREE.Vector2(r.center[0], r.center[1]);
  const glass = [], solid = [];
  scene.traverse((o) => { if (o.isMesh && o.visible) { if (o.userData.key === 'glass') glass.push(o); else if (WALL.has(o.userData.key)) solid.push(o); } });
  let best = null;
  // stand near a corner (or the centre) and look diagonally across the room; prefer long views that also catch a window
  for (const [x, z] of r.outline) {
    const v = new THREE.Vector2(x, z), toC = new THREE.Vector2().subVectors(c, v);
    const len = toC.length(); if (len < 1.2) continue;
    const pos = v.clone().addScaledVector(toC.clone().normalize(), Math.max(0.75, len * 0.22));
    if (roomAt(pos.x, pos.y) !== r) continue;
    const yaw = Math.atan2(-toC.x, -toC.y);
    let score = len * 2;
    for (let a = -0.5; a <= 0.51; a += 0.25) {
      const d = new THREE.Vector3(-Math.sin(yaw + a), 0, -Math.cos(yaw + a));
      ray.set(new THREE.Vector3(pos.x, 1.4, pos.y), d); ray.far = 30;
      const hs = ray.intersectObjects(solid, false)[0], hg = ray.intersectObjects(glass, false)[0];
      const ds = hs ? hs.distance : 30;
      score += Math.min(ds, 9) * 0.25 + (hg && hg.distance < ds && hg.distance > 2 ? 1.2 : 0);
    }
    if (!best || score > best.score) best = { score, pos, yaw };
  }
  if (!best) best = { pos: c.clone(), yaw: 0 };
  walker.pos.set(best.pos.x, 0, best.pos.y);
  walker.yaw = best.yaw;
  walker.pitch = -0.07;
  walker.target = null;
  if (mode !== 'walk') { setMode('walk', { keep: true }); }
  showRoom(r);
  if (!silent) hint(`${r.name} – rozhliadni sa ťahaním`);
}
function showRoom(r) {
  const card = $('#room-card');
  card.hidden = false;
  card.querySelector('.no').textContent = r.no;
  card.querySelector('.nm').textContent = r.name;
  card.querySelector('.ar').textContent = `${r.area.toFixed(2).replace('.', ',')} m²`;
  document.querySelectorAll('#rooms li').forEach((li) => li.classList.toggle('on', li.dataset.no === r.no));
}
function roomAt(x, z) {
  return rooms.find((r) => {
    let inside = false; const o = r.outline;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      const [xi, zi] = o[i], [xj, zj] = o[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  });
}

// pointer input for walk mode
let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (mode === 'walk') { drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now() }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => {
  if (mode !== 'walk' || !drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
  const s = e.pointerType === 'touch' ? 0.006 : 0.0035;
  walker.yaw += dx * s; walker.pitch = THREE.MathUtils.clamp(walker.pitch + dy * s, -1.2, 1.0);
});
canvas.addEventListener('pointerup', (e) => {
  if (mode !== 'walk' || !drag) return;
  if (drag.moved < 6 && performance.now() - drag.t < 400) {
    const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, persp); ray.far = 40;
    const h = ray.intersectObjects(walkable.filter((o) => o.visible), false)[0];
    if (h && h.face && h.face.normal.y > 0.6) walker.target = h.point.clone();
  }
  drag = null;
});
addEventListener('keydown', (e) => { if (mode === 'walk') { walker.keys.add(e.code); walker.target = null; } });
addEventListener('keyup', (e) => walker.keys.delete(e.code));

const fwd = new THREE.Vector3(), side = new THREE.Vector3(), mv = new THREE.Vector3();
let lastRoom = null;
function stepWalk(dt) {
  const k = walker.keys;
  const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? 3.2 : 1.6) * dt;
  fwd.set(-Math.sin(walker.yaw), 0, -Math.cos(walker.yaw));
  side.set(-fwd.z, 0, fwd.x);
  mv.set(0, 0, 0);
  if (k.has('KeyW') || k.has('ArrowUp')) mv.add(fwd);
  if (k.has('KeyS') || k.has('ArrowDown')) mv.sub(fwd);
  if (k.has('KeyD')) mv.add(side);
  if (k.has('KeyA')) mv.sub(side);
  if (k.has('ArrowLeft')) walker.yaw += 1.8 * dt;
  if (k.has('ArrowRight')) walker.yaw -= 1.8 * dt;
  if (walker.target) {
    mv.subVectors(walker.target, walker.pos).setY(0);
    if (mv.length() < 0.15) { walker.target = null; mv.set(0, 0, 0); }
    else { const want = Math.atan2(-mv.x, -mv.z); walker.yaw += Math.atan2(Math.sin(want - walker.yaw), Math.cos(want - walker.yaw)) * Math.min(1, dt * 3); }
  }
  if (mv.lengthSq() > 0) {
    mv.normalize();
    const d = speed;
    // slide along walls: try full move, then each axis
    const tryMove = (v) => {
      if (blocked(walker.pos, v.clone().normalize(), d * v.length())) return false;
      const nx = walker.pos.x + v.x * d, nz = walker.pos.z + v.z * d;
      const g = groundAt(nx, nz, walker.pos.y);
      if (g === null || g - walker.pos.y > 0.42) return false;
      walker.pos.set(nx, g, nz); return true;
    };
    if (!tryMove(mv) && !tryMove(new THREE.Vector3(mv.x, 0, 0)) && !tryMove(new THREE.Vector3(0, 0, mv.z))) walker.target = null;
  } else {
    const g = groundAt(walker.pos.x, walker.pos.z, walker.pos.y);
    if (g !== null) walker.pos.y += (g - walker.pos.y) * Math.min(1, dt * 10);
  }
  persp.position.set(walker.pos.x, walker.pos.y + walker.eye, walker.pos.z);
  persp.rotation.set(0, 0, 0, 'YXZ');
  persp.rotation.order = 'YXZ'; persp.rotation.y = walker.yaw; persp.rotation.x = -walker.pitch;
  const r = roomAt(walker.pos.x, walker.pos.z);
  if (r !== lastRoom) { lastRoom = r; if (r) showRoom(r); else { $('#room-card').hidden = true; document.querySelectorAll('#rooms li').forEach((li) => li.classList.remove('on')); } }
}

// ---------------------------------------------------------------- UI
function buildUI() {
  document.querySelectorAll('#modes button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  document.querySelectorAll('#variant button').forEach((b) => (b.onclick = () => setVariant(b.dataset.v)));
  document.querySelectorAll('#light button').forEach((b) => (b.onclick = () => setLight(b.dataset.l)));
  const vw = $('#views');
  Object.entries(VIEWS).forEach(([n, v]) => {
    const b = document.createElement('button'); b.textContent = n;
    b.onclick = () => { if (mode !== 'orbit') setMode('orbit'); flyTo(v.p, v.t); };
    vw.appendChild(b);
  });
  const ol = $('#rooms');
  rooms.forEach((r) => {
    const li = document.createElement('li'); li.dataset.no = r.no;
    li.innerHTML = `<span class="no">${r.no}</span><span>${r.name}</span><span class="ar">${r.area.toFixed(1).replace('.', ',')} m²</span>`;
    li.onclick = () => enterRoom(r);
    ol.appendChild(li);
  });
  const ul = $('#mats');
  legend().forEach((m) => {
    const li = document.createElement('li');
    const sw = m.swatch ? `background-image:url(${m.swatch});background-blend-mode:multiply;background-color:${m.tint}` : `background:${m.color}`;
    li.innerHTML = `<i style="${sw}"></i><span>${m.label}</span>`;
    ul.appendChild(li);
  });
  initPanos($('#panos'), (open) => { paused = open; if (!open) requestAnimationFrame(frame); })
    .then((ok) => { if (ok) $('#panos-sec').hidden = false; });
  $('#panel-toggle').onclick = () => $('#panel').classList.toggle('closed');
  if (isSmall) $('#panel').classList.add('closed');
}

function addLamps() {
  rooms.forEach((r) => {
    const l = new THREE.PointLight(0xffc98a, 1, Math.max(4.5, Math.sqrt(r.area) * 1.6), 1.4);
    l.userData.base = 1.4 + r.area * 0.16;
    l.position.set(r.center[0], 1.9, r.center[1]);
    lamps.add(l);
  });
}

addEventListener('resize', () => {
  persp.aspect = innerWidth / innerHeight; persp.updateProjectionMatrix(); fitOrtho();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let paused = false;
function frame(now) {
  if (paused) return;
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mode === 'orbit') { if (tween.active) tween.step(now); else orbit.update(); }
  else if (mode === 'plan') planCtl.update();
  else stepWalk(dt);
  // keep the sun's shadow box around what is being looked at
  const focus = mode === 'orbit' ? orbit.target : mode === 'walk' ? walker.pos : planCtl.target;
  sun.target.position.set(focus.x, 0, focus.z);
  const off = sun.position.clone().sub(sun.target.position).normalize().multiplyScalar(90);
  sun.position.copy(sun.target.position).add(off);
  composer.render();
  updateLabels();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
(async function boot() {
  progress(0.05);
  await setLight('day');
  progress(0.2);
  await loadModel();
  progress(0.85);
  try { await buildGarden(scene, walkable, colliders); } catch (e) { console.warn('garden', e); }
  try { await buildFurniture(scene, colliders); } catch (e) { console.warn('furniture', e); }
  addLamps();
  await setLight('day');
  buildUI();
  setVariant('B');
  persp.position.set(60, 40, 70); persp.lookAt(0, 0, 0);
  setMode('orbit');
  progress(1);
  setTimeout(() => $('#loading').classList.add('done'), 250);
  requestAnimationFrame(frame);
  window.__app = { scene, persp, orbit, setMode, enterRoom, rooms: () => rooms, setVariant, setLight, flyTo, walker, VIEWS };
})();
