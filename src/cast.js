// Лише локальні експорти з tools/character-lab. Сітки спільні для всіх сцен,
// стан анімації, кістки і вибір відстані належать окремому актору.
import { BufferAttribute, Sphere, Vector3 } from 'three';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const templates = new Map();
let preparing;
const profiles = {
  walker: { scale: 1, belly: 1.05, armsForward: 1.35, lean: 0 },
  runner: { scale: 0.92, belly: 0.78, armsForward: 0.6, lean: -0.26 },
  tank: { scale: 1.35, belly: 1.65, armsForward: 0.9, lean: 0 },
  king: { scale: 2.7, belly: 1.7, armsForward: 0.9, lean: 0, headR: 0.24 },
  hero: { scale: 1, belly: 1, armsForward: 0, lean: 0, headR: 0.27, outfit: 'rescue' },
};

// Ключ візуальної моделі — країна. Бойовий стиль може бути спільним
// у Португалії та Іспанії, Швеції та Польщі. Він залишається на боці гри.
export const COUNTRY_ACTORS = Object.freeze({
  POL: 'frost', TUR: 'pasha',
  DEU: 'baron', FRA: 'chef', ESP: 'torero', PRT: 'captain', ITA: 'caesar',
  SWE: 'jarl', EGY: 'pharaoh', JPN: 'sumo', CHN: 'emperor',
});

// Один додатковий тип на регіон. Тип у мережі лишається спільним
// для двох сніговиків і двох биків. Модель знає лише клієнт.
export const REGIONAL_ACTORS=Object.freeze({
  POL:'conductor', SWE:'flurry', DEU:'clockwork', FRA:'souffle', ESP:'bravo', PRT:'surf',
  ITA:'laurel', TUR:'vendor', EGY:'linen', JPN:'kabuto', CHN:'kiln',
});

const regionalProfiles={
  snowman:{scale:1,belly:1,armsForward:0,lean:0,kind:'snowman',height:1.95,radius:.5},
  shield:{scale:1.12,belly:1.3,armsForward:1.05,lean:0,headR:.25},
  spitter:{scale:.98,belly:.7,armsForward:.45,lean:-.18,headR:.27},
  toro:{scale:1.18,belly:1.5,armsForward:1.1,lean:-.28,headR:.26},
  gladiator:{scale:1.22,belly:1.35,armsForward:.85,lean:-.12,headR:.24},
  gunner:{scale:1,belly:.85,armsForward:.9,lean:-.08,headR:.27},
  mummy:{scale:1.05,belly:.95,armsForward:1.15,lean:-.1,headR:.27},
  samurai:{scale:1.12,belly:1.02,armsForward:.95,lean:-.08,headR:.24},
  terracotta:{scale:1.14,belly:1.04,armsForward:.95,lean:-.06,headR:.24},
};

export function castTemplate(name) {
  return templates.get(name);
}

function check(valid, error) {
  if (!valid) throw new Error(error);
}

function packGeometry(geo, bones) {
  const { position, normal, color, skinIndex, skinWeight } = geo.attributes;
  const count = position.count;
  check(count > 0 && count <= 20000 && [normal, color, skinIndex, skinWeight].every(a => a.count === count)
    && geo.index.count % 3 === 0 && geo.index.array.every(i => i < count), 'Некоректна сітка');
  check(position.array.every(v => Number.isFinite(v) && Math.abs(v) <= 3)
    && normal.array.every(Number.isFinite) && skinIndex.array.every(i => i < bones), 'Некоректні вершини');
  // Останній байт отримує залишок від округлення, щоб сума впливів була рівно 1.
  const weights = new Uint8Array(4 * count);
  for (let i = 0; i < count; ++i) {
    let sum = 0, packed = 0;
    for (let j = 0; j < 4; ++j) {
      const w = skinWeight.getComponent(i, j);
      check(w >= 0 && w <= 1, 'Некоректна вага');
      sum += w;
      const next = Math.min(255, Math.round(255 * sum));
      weights[i * 4 + j] = next - packed;
      packed = next;
    }
    check(Math.abs(sum - 1) < 0.001 && packed === 255, 'Сума ваг не дорівнює одиниці');
  }
  geo.setAttribute('skinWeight', new BufferAttribute(weights, 4, true));
  geo.setAttribute('normal', new BufferAttribute(Int16Array.from(normal.array,
    v => Math.round(Math.max(-1, Math.min(1, v)) * 32767)), 3, true));
  geo.userData.shared = true;
  return geo;
}

export async function readModel(folder,name,signal) {
  const url = new URL(`../assets/${folder}/${name}.glb`, import.meta.url);
  const response = await fetch(url, { signal });
  check(response.status === 200, `HTTP ${response.status} (${url.pathname})`);
  const data = await response.arrayBuffer();
  const header = new DataView(data);
  check(data.byteLength >= 20 && header.getUint32(0, true) === 0x46546c67 && header.getUint32(8, true) === data.byteLength,
    'Пошкоджений GLB');
  return (await loader.parseAsync(data, '')).scene;
}

export async function loadRigSet(folder,name,levels,required,signal) {
  const meshes = await Promise.all(levels.map(async lod => {
    const scene = await readModel(folder,name+'-'+lod,signal);
    const mesh = scene.getObjectByProperty('isSkinnedMesh', true);
    check(mesh && !Array.isArray(mesh.material) && mesh.material.vertexColors, 'Невідомий формат моделі');
    return mesh;
  }));
  const [skinned] = meshes;
  const skeleton = skinned.skeleton;
  const group = skinned.parent;
  check(required.every(n => skeleton.getBoneByName(n)), 'Неповний скелет');
  const lods = meshes.map(mesh => {
    const s = mesh.skeleton;
    check(s.bones.length === skeleton.bones.length && s.bones.every((b, i) =>
      b.name === skeleton.bones[i].name && s.boneInverses[i].equals(skeleton.boneInverses[i])),
    'Різні скелети в одному наборі');
    return packGeometry(mesh.geometry, s.bones.length);
  });
  return {group,skinned,skeleton,lods};
}

async function loadTemplate(name,signal,spec=profiles[name]) {
  const required = ['body', 'armL', 'armR', 'legL', 'legR', 'head', 'torso'];
  required.push('kneeL', 'kneeR', 'elbowL', 'elbowR', 'footL', 'footR');
  if (name === 'hero') required.push('pack');
  const {group,skinned,skeleton,lods}=await loadRigSet('cast',name,[0,1,2],required,signal);
  group.scale.setScalar(spec.scale);
  skinned.material.userData.shared = true;
  skinned.castShadow = true;
  // Спільна межа для всіх поз, включно з падінням. Не обходимо тисячі
  // вершин кожного клона на першому кадрі та не втрачаємо ноги на межі кадру.
  skinned.boundingSphere = new Sphere(new Vector3(0, 0.6, 0), 2.65);
  return {
    cast: name, group, skinned, skeleton, lods, spec, ztype: name === 'hero' ? undefined : spec === profiles.king ? 'boss' : spec.type || name,
    kind:spec.kind,
    radius: spec.radius ?? 0.42 * spec.scale * Math.max(1, spec.belly * 0.85), height: spec.height ?? 2.1 * spec.scale,
    base: { armL: spec.armsForward, armR: spec.armsForward, bodyRotX: spec.lean, bodyY: 0 },
  };
}

async function loadOrFallback(name, spec) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 5000);
  try {
    return await loadTemplate(name, abort.signal, spec);
  } catch (error) {
    abort.abort();
    console.warn('Резервна модель', name, error.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function prepareCast() {
  preparing ??= Promise.all(Object.keys(profiles).map(async name => {
    const actor = await loadOrFallback(name, profiles[name]);
    if (actor) templates.set(name, actor);
  }));
  return preparing;
}

// Файли інших країн лишаються в офлайн-кеші. Окремий власник шаблону
// на час місії дозволяє звільнити всі три геометрії після виходу на глобус.
export function prepareCountryActor(id) {
  const name = COUNTRY_ACTORS[id];
  return typeof name === 'string' ? loadOrFallback(name, profiles.king) : null;
}

export function prepareRegionalActor(id,type) {
  const name=REGIONAL_ACTORS[id],profile=regionalProfiles[type];
  return typeof name==='string'&&profile?loadOrFallback(name,{...profile,type}):null;
}

export function releaseCountryActor(template) {
  if (!template || templates.get(template.cast)===template) return;
  for (const geo of template.lods) geo.dispose();
  template.skinned.material.dispose();
  template.skeleton.dispose();
}

export function setRigDetail(rig, eye) {
  if (!rig?.lods) return;
  const p = rig.group.position;
  // Король у 2,7 раза вищий. Для такої ж площі в кадрі його видно здалеку.
  const scale = rig.ztype === 'boss' ? rig.spec.scale : 1;
  const d2 = ((p.x - eye.x) ** 2 + (p.y + rig.height * 0.5 - eye.y) ** 2 + (p.z - eye.z) ** 2) / (scale * scale);
  const old = rig.lod;
  // Для першого кадру 8 і 22 м. Далі гістерезис 7–9 і 20–24 м.
  const near = old === undefined ? 8 : old === 0 ? 9 : 7;
  const far = old === undefined ? 22 : old === 2 ? 20 : 24;
  const lod = d2 <= near * near ? 0 : d2 <= far * far ? 1 : 2;
  if (old === lod) return;
  rig.skinned.geometry = rig.lods[lod];
  rig.lod = lod;
}
