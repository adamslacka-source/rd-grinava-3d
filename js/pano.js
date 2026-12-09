// 360° interior panoramas (equirectangular JPG rendered in UE Path Tracer) in a fullscreen overlay.
// Own three.js renderer on its own canvas, so the main 3D scene is untouched (it is paused while open).
import * as THREE from 'three';

const small = matchMedia('(max-width: 820px)').matches;
let ui, renderer, scene, cam, sphere, list = [], cur = -1, raf = 0;
const view = { lon: 0, lat: 0, fov: 75 };
let drag = null;
const loader = new THREE.TextureLoader();
const cache = new Map();

function build() {
  ui = document.createElement('div');
  ui.id = 'pano';
  ui.hidden = true;
  ui.innerHTML = `<canvas></canvas>
    <div class="pano-top"><div><span class="eyebrow">Fotorealistická panoráma 360°</span><h3></h3></div>
      <button class="pano-x" aria-label="Zavrieť">✕</button></div>
    <div class="pano-tabs" role="tablist"></div>
    <p class="pano-note"></p>
    <div class="pano-load">Načítavam panorámu…</div>`;
  document.body.appendChild(ui);
  const canvas = ui.querySelector('canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(view.fov, 1, 0.1, 100);
  const geo = new THREE.SphereGeometry(50, 96, 64);
  geo.scale(-1, 1, 1);                       // view from inside
  sphere = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  scene.add(sphere);

  ui.querySelector('.pano-x').onclick = close;
  addEventListener('keydown', (e) => { if (!ui.hidden && e.key === 'Escape') close(); });
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, lon: view.lon, lat: view.lat }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = view.fov / canvas.clientHeight;
    view.lon = drag.lon - (e.clientX - drag.x) * k;
    view.lat = Math.max(-85, Math.min(85, drag.lat + (e.clientY - drag.y) * k));
  });
  canvas.addEventListener('pointerup', () => (drag = null));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.fov = Math.max(35, Math.min(95, view.fov + e.deltaY * 0.04)); }, { passive: false });
  addEventListener('resize', resize);
}

function resize() {
  if (!renderer || ui.hidden) return;
  renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
}

function load(i) {
  const p = list[i]; cur = i;
  ui.querySelector('h3').textContent = p.name;
  ui.querySelector('.pano-note').textContent = p.note || '';
  ui.querySelectorAll('.pano-tabs button').forEach((b, k) => b.classList.toggle('on', k === i));
  view.lon = p.yaw || 0; view.lat = 0;
  const url = small && p.src_small ? p.src_small : p.src;
  const done = (t) => { if (cur !== i) return; sphere.material.map = t; sphere.material.needsUpdate = true; ui.classList.remove('loading'); };
  if (cache.has(url)) return done(cache.get(url));
  ui.classList.add('loading');
  loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); cache.set(url, t); done(t); },
    undefined, () => { ui.querySelector('.pano-load').textContent = 'Panorámu sa nepodarilo načítať.'; });
}

function tick() {
  raf = requestAnimationFrame(tick);
  const phi = THREE.MathUtils.degToRad(90 - view.lat), th = THREE.MathUtils.degToRad(view.lon);
  // after the x-mirror the equirect centre (u = 0.5) lies on -X and u grows towards -Z (= to the right)
  cam.fov = view.fov; cam.updateProjectionMatrix();
  cam.lookAt(-Math.sin(phi) * Math.cos(th), Math.cos(phi), -Math.sin(phi) * Math.sin(th));
  renderer.render(scene, cam);
}

let onState = () => {};
export function close() {
  if (!ui || ui.hidden) return;
  ui.hidden = true; cancelAnimationFrame(raf); onState(false);
}

export function openPano(i = 0) {
  if (!ui) build();
  ui.hidden = false; resize(); load(i); onState(true);
  cancelAnimationFrame(raf); tick();
}

export async function initPanos(container, stateCb) {
  onState = stateCb || onState;
  try {
    const r = await fetch('data/panos.json');
    if (!r.ok) throw new Error(r.status);
    list = (await r.json()).panos || [];
  } catch (e) { list = []; }
  if (!list.length) return false;
  list.forEach((p, i) => {
    const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => openPano(i);
    container.appendChild(b);
  });
  if (!ui) build();
  const tabs = ui.querySelector('.pano-tabs');
  list.forEach((p, i) => { const b = document.createElement('button'); b.textContent = p.name; b.onclick = () => load(i); tabs.appendChild(b); });
  return true;
}
