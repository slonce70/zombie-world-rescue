// Спільна сцена для гардероба та Бестіарію. Один контекст на відкритий перегляд.
import * as THREE from 'three';
import { setAnim, updateRig } from '../characters.js';
import { disposeObject } from '../utils.js';
import { t } from '../i18n.js';

function makeShadow() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(2,8,22,.74)');
  gradient.addColorStop(1, 'rgba(2,8,22,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthWrite: false }));
}

export function createStage(canvas, makeModel) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
  const shadow = makeShadow();
  scene.add(shadow, new THREE.HemisphereLight(0xfff6ee, 0x9eb9ed, 2.05));
  const key = new THREE.DirectionalLight(0xffefe0, 2.1);
  key.position.set(4, 6, -4);
  const rim = new THREE.DirectionalLight(0x87e4ff, 3);
  rim.position.set(-4, 4, 3);
  scene.add(key, rim);

  // Другий WebGLRenderer підписується на dispose геометрій, матеріалів і текстур.
  // Даємо йому власні обгортки, щоб кеші гри не утримували вже закриту сцену.
  // Важкі масиви вершин та індексів читаємо зі спільного шаблону без копіювання.
  const materials = new Map();
  let ramp;
  function localize(o) {
    if (!o.isMesh) return;
    const geo = new THREE.BufferGeometry();
    geo.setIndex(o.geometry.index);
    for (const [key, attr] of Object.entries(o.geometry.attributes)) geo.setAttribute(key, attr);
    o.geometry = geo;
    if (!materials.has(o.material)) {
      const mat = o.material.clone();
      mat.userData.shared = true; // до закриття діалогу, зокрема під час гортання
      if (mat.gradientMap) {
        ramp ??= mat.gradientMap.clone();
        mat.gradientMap = ramp;
      }
      materials.set(o.material, mat);
    }
    o.material = materials.get(o.material);
  }

  let rig, height, width, frame = 0, last = 0, running = false;
  const center = new THREE.Vector3();
  function face(angle) {
    rig.group.rotation.y = angle;
    // У щитоносця й робота найбільша деталь попереду. Центруємо весь
    // силует, аби під час обертання щит не заходив під стрілки гортання.
    camera.position.x = center.x * Math.cos(angle) + center.z * Math.sin(angle);
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !rig) return;
    const ratio = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setDrawingBufferSize(w, h, ratio);
    }
    const aspect = w / h;
    const half = Math.max(height * 0.64, width * 0.6 / aspect);
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function render(now) {
    frame = requestAnimationFrame(render);
    if (document.hidden || (!running && reduced.matches) || now - last < 1000 / 30 - 1) return;
    updateRig(rig, Math.min(0.075, (now - last) / 1000));
    last = now;
    renderer.render(scene, camera);
  }
  function clearModel() {
    if (!rig) return;
    scene.remove(rig.group);
    disposeObject(rig.group);
    rig = null;
  }
  return {
    show(id) {
      clearModel();
      rig = makeModel(id);
      rig.group.traverse(localize);
      rig.group.updateMatrixWorld(true);
      // Корона й спорядження виходять за номінальну висоту персонажа.
      const box = new THREE.Box3().setFromObject(rig.group, true);
      box.getCenter(center);
      height = box.max.y - box.min.y;
      width = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z);
      rig.group.position.y = -box.min.y;
      setAnim(rig, running ? 'run' : 'idle');
      scene.add(rig.group);
      camera.position.set(0, height * 0.74, -height * 4);
      camera.lookAt(0, height * 0.45, 0);
      face(id === 'shield' || id === 'robot' ? 0.65 : 0.45);
      shadow.scale.set(height * 0.84, height * 0.12, 1);
      resize();
      if (!frame) frame = requestAnimationFrame(render);
    },
    rotate(delta) {
      face(rig.group.rotation.y + delta);
      renderer.render(scene, camera);
    },
    toggle() {
      running = !running;
      setAnim(rig, running ? 'run' : 'idle');
      updateRig(rig, 0);
      renderer.render(scene, camera);
      return running;
    },
    dispose() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearModel();
      disposeObject(scene);
      for (const mat of materials.values()) mat.dispose();
      ramp?.dispose();
      renderer.forceContextLoss();
      renderer.dispose();
    },
  };
}

export function bindStageControls(stage, canvas, motion) {
  motion.setAttribute('aria-pressed', 'false');
  motion.textContent = '▶ ' + t('Біг');
  motion.onclick = () => {
    const running = stage.toggle();
    motion.setAttribute('aria-pressed', String(running));
    motion.textContent = running ? 'Ⅱ ' + t('Спокій') : '▶ ' + t('Біг');
  };

  let drag;
  canvas.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX };
  };
  canvas.onpointermove = (event) => {
    if (drag?.id !== event.pointerId) return;
    stage.rotate((event.clientX - drag.x) * Math.PI * 2 / canvas.clientWidth);
    drag.x = event.clientX;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.code === 'Space') {
      if (!event.repeat) motion.click();
    } else stage.rotate((event.code === 'ArrowLeft' ? -1 : 1) * Math.PI / 12);
  };
}
