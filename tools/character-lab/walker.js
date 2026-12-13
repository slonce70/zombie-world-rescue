// Тільки для локальної перевірки. Ігровий клієнт не імпортує завантажувач GLB.
import { BufferAttribute } from 'three';
import { GLTFLoader } from '../../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { cloneRig, updateRig } from '../../src/characters.js';

const loader = new GLTFLoader();
const templates = new Map();

// Експортер віддає масиви Float32. Жорсткі ваги кісток мають лише 0 і 1,
// тож переносяться в нормалізований байт точно. Для нормалей похибка ≤ 1/32767.
// Формат ігрової сітки готуємо один раз, до створення всіх клонів.
function compact(geometry) {
  const { skinWeight, normal } = geometry.attributes;
  if (skinWeight.array instanceof Float32Array && skinWeight.array.every(v => v === 0 || v === 1)) {
    const bytes = Uint8Array.from(skinWeight.array, v => v * 255);
    geometry.setAttribute('skinWeight', new BufferAttribute(bytes, 4, true));
  }
  if (normal.array instanceof Float32Array) {
    const packed = Int16Array.from(normal.array, v => Math.round(Math.max(-1, Math.min(1, v)) * 32767));
    geometry.setAttribute('normal', new BufferAttribute(packed, 3, true));
  }
}

async function loadTemplate(lod) {
  const url = new URL(`./walker-${lod}.glb`, import.meta.url);
  const { scene } = await loader.loadAsync(url.href);
  const skinned = scene.getObjectByProperty('isSkinnedMesh', true);
  const group = skinned.parent;
  const body = group.getObjectByName('body');
  const parts = {};
  for (const name of ['armL', 'armR', 'legL', 'legR', 'torso', 'head']) {
    parts[name] = body.getObjectByName(name);
    if (!parts[name]?.isBone) throw new Error(`У моделі бракує кістки ${name}`);
  }
  compact(skinned.geometry);
  skinned.geometry.userData.shared = true;
  skinned.material.userData.shared = true;
  skinned.castShadow = true;
  // Координати точок згину задає Blender. Кути та фази розраховує гра.
  return {
    group, body, parts, skinned, skeleton: skinned.skeleton, ztype: 'walker',
    height: 2.1, radius: 0.42, spec: { scale: 1, belly: 1.05 },
    base: { armL: 1.35, armR: 1.35, bodyRotX: 0, bodyY: 0 },
  };
}

export async function loadWalker(lod) {
  if (![0, 1, 2].includes(lod)) throw new RangeError('Очікується рівень геометрії 0, 1 або 2');
  if (!templates.has(lod)) {
    templates.set(lod, loadTemplate(lod).catch((error) => {
      templates.delete(lod);
      throw error;
    }));
  }
  const rig = cloneRig(await templates.get(lod));
  updateRig(rig, 0);
  return rig;
}
