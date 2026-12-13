// Однакові камера, освітлення й фаза анімації в обох половинах.
import * as THREE from 'three';
import { makeZombie, setAnim, updateRig } from '../../src/characters.js';
import { RNG } from '../../src/utils.js';
import { loadWalker } from './walker.js';

const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const notice = $('#notice');
const format = new Intl.NumberFormat('uk-UA');
function metrics(rig) {
  const geo = rig.skinned.geometry;
  const bytes = Object.values(geo.attributes).reduce((n, a) => n + a.array.byteLength, geo.index.array.byteLength);
  return `${format.format(geo.index.count / 3)} △ · ${(bytes / 1024).toFixed(1)} КіБ`;
}

async function start() {
  const current = makeZombie('walker', new RNG(723));
  const models = await Promise.all([0, 1, 2].map(loadWalker));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 1.5, -1.5, 0.1, 40);
  camera.position.set(0, 2.45, -12);
  camera.lookAt(0, 1.155, 0);
  const hemisphere = new THREE.HemisphereLight(0xfff4e3, 0x9eb7db, 1.86);
  const key = new THREE.DirectionalLight(0xfff1de, 2.6);
  key.position.set(3.5, 5, -4);
  const rim = new THREE.DirectionalLight(0x9edbff, 3.3);
  rim.position.set(-4, 2.5, 2.4);
  scene.add(key, rim, hemisphere, current.group, models[0].group);
  const platforms = [0x90b4ff, 0x89f5d8].map(color => {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(.764, .778, 72),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .64, toneMapped: false }));
    const disk = new THREE.Mesh(new THREE.CircleGeometry(.77, 72),
      new THREE.MeshBasicMaterial({ color: 0x08142b, transparent: true, opacity: .67 }));
    ring.rotation.x = disk.rotation.x = -Math.PI / 2;
    group.add(ring, disk);
    group.position.y = -.018;
    scene.add(group);
    return group;
  });
  let active = models[0], mode = 'idle', yaw = .42;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = 0, drag = null;
  $('#current').textContent = metrics(current);
  $('#candidate').textContent = metrics(active);
  const reset = () => {
    for (const rig of [current, active]) {
      rig.anim.phase = 1.2;
      rig.anim.speed = mode === 'run' ? 4.6 : 1.7;
      rig.dieSpin = 0.22;
      rig.anim.mode = '';
      setAnim(rig, mode);
      updateRig(rig, 0);
    }
    for (const b of document.querySelectorAll('[data-action]')) b.setAttribute('aria-pressed', b.dataset.action === mode);
  };
  function draw(dt = 0) {
    for (const rig of [current, active]) {
      rig.group.rotation.y = yaw;
      updateRig(rig, dt);
    }
    renderer.render(scene, camera);
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const half = Math.max(1.60, 1.68 * h / w);
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * w / h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    current.group.position.x = platforms[0].position.x = camera.right / 2;
    active.group.position.x = platforms[1].position.x = -camera.right / 2;
    draw();
  }
  reset();
  resize();
  new ResizeObserver(resize).observe(canvas);
  for (const btn of document.querySelectorAll('[data-lod]')) btn.onclick = () => {
    const next = models[Number(btn.dataset.lod)];
    if (next === active) return;
    scene.remove(active.group);
    next.anim = { ...active.anim };
    next.dieSpin = active.dieSpin;
    next.group.position.x = active.group.position.x;
    active = next;
    scene.add(active.group);
    $('#candidate').textContent = metrics(active);
    for (const b of document.querySelectorAll('[data-lod]')) b.setAttribute('aria-pressed', b === btn);
    draw();
  };
  for (const b of document.querySelectorAll('[data-action]')) b.onclick = () => {
    mode = b.dataset.action;
    reset();
    setPause(false);
    draw();
  };
  function setPause(value) {
    paused = value;
    $('#pause').setAttribute('aria-pressed', value);
    $('#pause').textContent = value ? 'Продовжити' : 'Пауза';
  }
  setPause(paused);
  $('#pause').onclick = () => setPause(!paused);
  $('#light').onclick = () => {
    const dark = $('#stage').classList.toggle('night');
    $('#light').setAttribute('aria-pressed', dark);
    hemisphere.intensity = dark ? .55 : 1.86;
    key.color.setHex(dark ? 0x88b6ff : 0xfff1de);
    key.intensity = dark ? 1.45 : 2.6;
    rim.intensity = dark ? 4.5 : 3.3;
    draw();
  };
  $('#reset').onclick = () => {
    yaw = .42;
    mode = 'idle';
    if ($('#stage').classList.contains('night')) $('#light').click();
    $('[data-lod="0"]').click();
    reset();
    setPause(matchMedia('(prefers-reduced-motion: reduce)').matches);
    draw();
  };
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { start: e.clientX, yaw, id: e.pointerId };
  };
  canvas.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    yaw = drag.yaw + (e.clientX - drag.start) * Math.PI * 2 / canvas.clientWidth;
    draw();
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      yaw += e.key === 'ArrowLeft' ? -.25 : .25;
      draw();
    }
  };
  notice.hidden = true;
  function animate(now) {
    requestAnimationFrame(animate);
    if (paused || document.hidden) { last = now; return; }
    if (now - last < 32) return;
    draw(Math.min(.06, (now - last) / 1000));
    last = now;
    if (mode === 'die' && active.anim.dieT >= 1) setPause(true);
  }
  requestAnimationFrame(animate);
}

start().catch(e => {
  notice.textContent = 'Не вдалося завантажити прототип. Перевір локальний сервер і залежності npm.';
  console.error(e);
});
