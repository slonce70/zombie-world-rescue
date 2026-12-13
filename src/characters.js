// Процедурні персонажі та анімації «Порятунку світу»
import * as THREE from 'three';
import { castTemplate } from './cast.js';
import { applyBends } from './castMotion.js';
import { workColors, workwear } from './story/workwear.js';
import { t } from './i18n.js';
import { toonMat, cachedGeo, capsule, sphere, box, cone, cylinder, bakeGroupMeshes, bakeGroupGeometry, getBakedMat } from './renderkit.js';
import { lerp } from './utils.js';
export { toonMat, bakeGroupMeshes } from './renderkit.js';

const PART_NAMES = ['legL', 'legR', 'armL', 'armR', 'torso', 'head'];

// Для близьких планів м'які переходи на тканині та відблиски вздовж краю.
// Колір запечено у вершинах. Усі частини ділять один матеріал без додаткових текстур.
const rescueMat = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.72, metalness: 0, dithering: true,
});
rescueMat.userData.shared = true;

// Запікає кожну рухому частину ріга окремо, додатки на корпусі утворюють сьомий меш.
export function bakeRig(rig, castAll = false) {
  const outline = (rig.spec?.outfit ? 0.014 : 0.028) / Math.max(0.7, rig.spec?.scale || 1);
  for (const key of PART_NAMES) {
    const shadow = castAll || key === 'torso' || key === 'head';
    const mesh = bakeGroupMeshes(rig.parts[key], { castShadow: shadow, outline });
    if (mesh && rig.spec?.outfit) mesh.material = rescueMat;
  }
  // прямі меші на тілі (плечі боса, кулі сніговика тощо)
  const direct = rig.body.children.filter((c) => c.isMesh);
  if (direct.length) {
    const g = new THREE.Group();
    g.name = 'extras';
    for (const m of direct) g.add(m);
    rig.body.add(g);
    bakeGroupMeshes(g, { castShadow: true, outline });
  }
  return rig;
}

// Порядок кісток у скелеті: корінь body (0) + 6 частин. Індекс = skinIndex вершин частини.
const BONE_NAMES = ['body', 'legL', 'legR', 'armL', 'armR', 'torso', 'head'];

// Конвертує Group у Bone НА МІСЦІ: створює Bone, копіює name/transform, переносить дітей,
// підміняє у батька та у переданих посиланнях. Повертає нову кістку.
// Bone extends Object3D, тож updateRig (мутує rotation/position/scale) працює без змін.
function groupToBone(grp) {
  const bone = new THREE.Bone();
  bone.name = grp.name;
  bone.position.copy(grp.position);
  bone.quaternion.copy(grp.quaternion);
  bone.scale.copy(grp.scale);
  // перенести дітей (меші/під-групи), зберігаючи порядок
  while (grp.children.length) bone.add(grp.children[0]);
  const parent = grp.parent;
  if (parent) {
    const idx = parent.children.indexOf(grp);
    parent.remove(grp);
    parent.add(bone);
    // add() штовхнув у кінець — повернути на місце, щоб ієрархія/порядок не з'їхали
    if (idx >= 0 && idx < parent.children.length - 1) {
      parent.children.splice(parent.children.indexOf(bone), 1);
      parent.children.splice(idx, 0, bone);
    }
  }
  return bone;
}

// Для дальнього плану залишаємо ті самі деталі силуету й прив’язки,
// але рідшу сітку. Кеш живе рівно стільки, скільки й вихідний примітив.
// Обидві сітки готуються лише для шаблону, ніколи в момент зміни LOD.
const lowShapes = new WeakMap();
function distantShape({ geometry: g }) {
  if (lowShapes.has(g)) return lowShapes.get(g);
  const p = g.parameters;
  let shape = g;
  switch (g.type) {
    case 'SphereGeometry':
      shape = new THREE.SphereGeometry(p.radius, p.radius >= .2 ? 8 : 5, p.radius >= .2 ? 5 : 3);
      break;
    case 'CapsuleGeometry':
      shape = new THREE.CapsuleGeometry(p.radius, p.length, 1, 6);
      break;
    case 'CylinderGeometry':
      shape = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, Math.min(7, p.radialSegments));
      break;
    case 'ConeGeometry':
      shape = new THREE.ConeGeometry(p.radius, p.height, Math.min(6, p.radialSegments));
      break;
    case 'TorusGeometry':
      shape = new THREE.TorusGeometry(p.radius, p.tube, 4, 8, p.arc);
      break;
    case 'TubeGeometry':
      shape = new THREE.TubeGeometry(p.path, 4, p.radius, 3, p.closed);
      break;
  }
  lowShapes.set(g, shape);
  return shape;
}

// Запікає весь риг у ОДИН SkinnedMesh (1 main + 1 shadow call на зомбі).
// Скелет: body(root) + 6 кісток-частин, які І Є вузлами rig.body/rig.parts[key].
// Rigid-bind: кожна вершина частини повністю належить своїй кістці (weight=[1,0,0,0]).
// Геометрія печеться у ПРОСТОРІ group (root-local, bind-поза), boneInverses з тієї ж пози —
// статичний зомбі ідентичний до-скінінговому, анімований рухає частинами так само.
function bakeRigSkinned(rig, distant = false) {
  const outline = rig.spec.outfit === 'village' ? 0 : (rig.spec.outfit ? 0.014 : 0.028) / Math.max(0.7, rig.spec.scale);
  const group = rig.group;
  const body = rig.body;

  // 1) конвертувати body + частини у Bone на місці (до випікання геометрії — трансформи ті самі)
  const newBody = groupToBone(body);
  rig.body = newBody;
  for (const key of PART_NAMES) {
    const b = groupToBone(rig.parts[key]);
    rig.parts[key] = b;
  }
  // мапа ім'я→кістка у канонічному порядку BONE_NAMES
  const boneByName = { body: rig.body };
  for (const key of PART_NAMES) boneByName[key] = rig.parts[key];
  const bones = BONE_NAMES.map((n) => boneByName[n]);
  const boneIndex = {};
  BONE_NAMES.forEach((n, i) => { boneIndex[n] = i; });

  // 2) актуалізувати локальні матриці кісток (bind-поза) для випікання у group-простір
  newBody.updateMatrix();
  for (const key of PART_NAMES) rig.parts[key].updateMatrix();

  // 3) зібрати геометрію: кожну частину печемо у part-local, підіймаємо у group-простір
  //    матрицею (body.matrix · part.matrix), нормалі — normalMatrix. skinIndex = кістка частини.
  const chunks = [], lowChunks = [];
  const bindMat = new THREE.Matrix4();
  const normMat = new THREE.Matrix3();
  const pushBaked = (dst, baked, mat4, boneIdx) => {
    if (!baked) return;
    const pos = baked.position; // Float32Array (mutable, свіжий з bakeGroupGeometry)
    const nor = baked.normal;
    normMat.getNormalMatrix(mat4);
    const v = new THREE.Vector3();
    const nn = new THREE.Vector3();
    for (let i = 0; i < baked.count; i++) {
      v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(mat4);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      nn.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).applyMatrix3(normMat).normalize();
      nor[i * 3] = nn.x; nor[i * 3 + 1] = nn.y; nor[i * 3 + 2] = nn.z;
    }
    dst.push({ baked, boneIdx });
  };
  const bake = (part, matrix, idx) => {
    pushBaked(chunks, bakeGroupGeometry(part, { outline }), matrix, idx);
    if (distant) pushBaked(lowChunks, bakeGroupGeometry(part, { geometryFor: distantShape }), matrix, idx);
  };
  const stripMeshes = (o) => {
    const kill = [];
    o.traverse((c) => { if (c.isMesh) kill.push(c); });
    for (const m of kill) m.parent.remove(m);
  };
  for (const key of PART_NAMES) {
    const part = rig.parts[key];
    bindMat.multiplyMatrices(newBody.matrix, part.matrix);
    bake(part, bindMat, boneIndex[key]);
    stripMeshes(part); // прибрати вихідні меші — тепер вони у SkinnedMesh
  }
  // прямі меші на тілі (extras) — приписати до кістки body
  const direct = newBody.children.filter((c) => c.isMesh);
  if (direct.length) {
    const g = new THREE.Group();
    g.name = 'extras';
    for (const m of direct) g.add(m);
    newBody.add(g);
    g.updateMatrix();
    bake(g, newBody.matrix, boneIndex.body);
    newBody.remove(g);
  }

  const geo = joinSkin(chunks);
  if (distant) {
    // Крупний і середній план використовують вихідну сітку з контуром.
    const low = joinSkin(lowChunks);
    low.userData.shared = true;
    rig.lods = [geo, geo, low];
  }

  // 5) SkinnedMesh — дитина group (сиблінг body), тінь повносилуетна
  const skinned = new THREE.SkinnedMesh(geo, rig.spec.outfit ? rescueMat : getBakedMat());
  skinned.name = 'skin';
  // Межа всього руху. Three інакше скінить усі вершини кожного нового клона на CPU.
  skinned.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .6, 0), 2.65);
  skinned.castShadow = true;
  skinned.receiveShadow = false;
  group.add(skinned);
  // bind у поточній (bind) позі: bindMatrix = matrixWorld меша, boneInverses з пози шаблону
  group.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skinned.bind(skeleton, skinned.matrixWorld);

  rig.skinned = skinned;
  rig.skeleton = skeleton;
  return rig;
}

function joinSkin(chunks) {
  // Плоскі буфери та атрибути для скінінгу.
  let total = 0;
  for (const c of chunks) total += c.baked.count;
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const Index = total >= 65535 ? Uint32Array : Uint16Array;
  const index = new Index(chunks.reduce((n, c) => n + c.baked.index.length, 0));
  let cursor = 0;
  // Усі сім кісток і жорстка вага 0 або 1 точно вміщаються в байт.
  const skinIndex = new Uint8Array(total * 4);
  const skinWeight = new Uint8Array(total * 4);
  let off = 0;
  for (const c of chunks) {
    const n = c.baked.count;
    for (const i of c.baked.index) index[cursor++] = off + i;
    position.set(c.baked.position, off * 3);
    normal.set(c.baked.normal, off * 3);
    color.set(c.baked.color, off * 3);
    for (let i = 0; i < n; i++) {
      skinIndex[(off + i) * 4] = c.boneIdx; // [bone,0,0,0]
      skinWeight[(off + i) * 4] = 255;         // [1,0,0,0]
    }
    off += n;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4, true));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

// Звільняє per-клон Skeleton (і його boneTexture — DataTexture з bind-матрицями кісток,
// див. bakeRigSkinned/cloneRig: КОЖЕН клон отримує власний new THREE.Skeleton). Геометрію
// й матеріал SkinnedMesh НЕ чіпаємо — вони спільні (кеш шаблону), як і в disposeObject.
// Викликати при остаточному прибиранні зомбі зі сцени (не на смерть — на deadT>ttl/gone).
export function disposeRigSkeleton(rig) {
  if (rig && rig.skeleton && rig.skeleton.dispose) rig.skeleton.dispose();
}

// Клон ріга-шаблона: ділить геометрії/матеріали, нова ієрархія та анімаційний стан
export function cloneRig(tpl) {
  const group = tpl.group.clone(true);
  const body = group.children.find((c) => c.name === 'body') || group.children[0];
  const parts = {};
  body.traverse((o) => {
    if (PART_NAMES.includes(o.name)) parts[o.name] = o;
  });
  const rig = {
    group, body, parts,
    spec: tpl.spec, height: tpl.height, radius: tpl.radius, ztype: tpl.ztype, kind: tpl.kind,
    anim: { mode: 'idle', t: 0, phase: Math.random() * 6.28, speed: 0, attackT: -1, dieT: -1, aimPitch: 0 },
    base: tpl.base,
    dieSpin: (Math.random() - 0.5) * 0.8,
  };
  // Скінований риг: клонований SkinnedMesh далі вказує на скелет ШАБЛОНУ → ребіндимо
  // на клоновані кістки (у стилі SkeletonUtils). Інакше УСІ зомбі анімуються синхронно.
  if (tpl.skinned) {
    const cloned = group.getObjectByProperty('isSkinnedMesh', true);
    // зібрати клоновані кістки у ТОМУ Ж порядку, що й у шаблону (за іменами)
    const cloneByName = {};
    group.traverse((o) => { if (o.isBone) cloneByName[o.name] = o; });
    const clonedBones = tpl.skeleton.bones.map((b) => cloneByName[b.name]);
    // У живого актора matrixWorld вже містить переміщення в рівні.
    // Скін прив'язаний до початкової пози шаблона, інакше зсув подвоюється.
    cloned.bind(new THREE.Skeleton(clonedBones, tpl.skeleton.boneInverses), tpl.skinned.bindMatrix);
    if (tpl.lods) {
      rig.lods = tpl.lods;
      rig.cast = tpl.cast;
    }
    rig.skinned = cloned;
    rig.skeleton = cloned.skeleton;
  }
  return rig;
}

// ============================================================
// Гуманоїд. Стоїть на y=0, дивиться у бік -Z.
// Конвенції: rotation.x > 0 — кінцівка вперед (-Z); тіло падає назад при rotation.x > 0.
// ============================================================
function makeHumanoid(spec) {
  const s = Object.assign({
    scale: 1, skin: 0xffc9a3, shirt: 0x4a90d9, pants: 0x3b4252, shoes: 0x6b4f3a,
    belly: 1, headR: 0.27, armsForward: 0, lean: 0,
    eyeWhite: 0xffffff, eyeL: 0.062, eyeR: 0.062, pupilColor: 0x222222,
    brow: 0, browColor: 0x46342a, mouth: 'smile', mouthColor: 0x7a2c2c,
    teeth: false, tongue: false, nose: true, cast: 'some',
  }, spec);

  const root = new THREE.Group();
  const body = new THREE.Group(); // для бобу/падіння — обертається навколо ніг
  body.name = 'body';
  root.add(body);

  const skinM = toonMat(s.skin);
  const shirtM = toonMat(s.shirt);
  const pantsM = toonMat(s.pants);
  const shoesM = toonMat(s.shoes);

  const parts = {};
  const castAll = s.cast === 'all';

  // Ноги
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.name = side < 0 ? 'legL' : 'legR';
    g.position.set(0.14 * side, 0.92, 0);
    body.add(g);
    parts[g.name] = g;
    if (s.outfit) continue;
    const leg = capsule(0.105, 0.5, pantsM);
    leg.position.y = -0.42;
    leg.castShadow = castAll;
    const foot = box(0.17, 0.12, 0.3, shoesM);
    foot.position.set(0, -0.84, -0.05);
    foot.castShadow = false;
    const sole = box(0.19, 0.045, 0.33, toonMat(0x2a2622));
    sole.position.set(0, -0.92, -0.05);
    g.add(leg, foot, sole);
  }

  // Тулуб
  const torsoG = new THREE.Group();
  torsoG.name = 'torso';
  torsoG.position.y = 0.95;
  const torso = s.outfit ? capsule(0.25, 0.42, shirtM, 3, 10) : capsule(0.25, 0.42, shirtM);
  torso.position.y = 0.36;
  torso.scale.set(s.belly, 1, s.belly * 0.92);
  torso.castShadow = true;
  torsoG.add(torso);
  if (s.bellySkin) {
    const bel = sphere(0.26 * s.belly, skinM, 14, 10);
    bel.position.set(0, 0.2, -0.1 * s.belly);
    bel.scale.set(0.85, 0.7, 0.8);
    torsoG.add(bel);
  }
  body.add(torsoG);
  parts.torso = torsoG;

  // Руки
  const shoulderY = 1.52;
  const shoulderX = 0.25 * s.belly + 0.1;
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.name = side < 0 ? 'armL' : 'armR';
    g.position.set(shoulderX * side, shoulderY, 0);
    body.add(g);
    parts[g.name] = g;
    g.rotation.x = s.armsForward;
    if (s.outfit) continue;
    const arm = capsule(0.085, 0.46, s.sleeves === 'skin' ? skinM : shirtM);
    arm.position.y = -0.3;
    arm.castShadow = castAll;
    const cuff = cylinder(0.095, 0.095, 0.06, s.sleeves === 'skin' ? skinM : shirtM, 10);
    cuff.position.y = -0.52;
    const hand = sphere(0.105, skinM, 12, 9);
    hand.position.y = -0.6;
    g.add(arm, cuff, hand);
  }

  // Голова (з шиєю)
  const headG = new THREE.Group();
  headG.name = 'head';
  headG.position.y = 1.74;
  const neck = cylinder(0.09, 0.11, 0.14, skinM, 10);
  neck.position.y = -0.06;
  headG.add(neck);
  const head = s.outfit ? sphere(s.headR, skinM, 16, 12) : sphere(s.headR, skinM, 20, 16);
  head.position.y = 0.14;
  head.castShadow = true;
  headG.add(head);

  // Обличчя (фронт = -Z)
  const fz = -s.headR + 0.045;
  const eyeWhiteM = toonMat(s.eyeWhite);
  const pupilM = toonMat(s.pupilColor);
  for (const side of [-1, 1]) {
    const er = side < 0 ? s.eyeL : s.eyeR;
    const eye = s.outfit ? sphere(er, eyeWhiteM, 10, 7) : sphere(er, eyeWhiteM, 12, 9);
    eye.position.set(0.105 * side, 0.2, fz);
    const pupil = sphere(er * 0.45, pupilM, 8, 6);
    pupil.position.set(0.105 * side + (s.crossEyed ? -0.018 * side : 0), 0.2, fz - er * 0.75);
    const glint = sphere(er * 0.16, eyeWhiteM, 6, 5);
    glint.position.set(0.105 * side + er * 0.16, 0.2 + er * 0.2, fz - er * 0.95);
    if (s.outfit) {
      eye.userData.outlineScale = 0.32;
      pupil.userData.outlineScale = glint.userData.outlineScale = 0;
      glint.position.z -= er * 0.23;
    }
    if (s.outfit === 'rescue') {
      eye.position.y -= 0.01;
      eye.scale.set(1, 1.12, 0.83);
      eye.userData.outlineScale = 0.075;
      headG.add(eye);
    } else headG.add(eye, pupil, glint);
    if (s.brow !== 0) {
      const brow = box(0.11, 0.025, 0.03, toonMat(s.browColor));
      brow.position.set(0.105 * side, 0.2 + er + 0.035, fz - 0.02);
      brow.rotation.z = -s.brow * side;
      if (s.outfit) {
        brow.position.y -= 0.047;
        brow.position.z -= 0.049;
        brow.userData.outlineScale = 0.12;
      }
      headG.add(brow);
    }
  }
  if (s.nose) {
    const nose = sphere(0.035, skinM, 8, 6);
    nose.position.set(0, 0.12, fz - 0.05);
    if (s.outfit === 'rescue') {
      nose.userData.outlineScale = 0.03;
      nose.scale.set(0.84, 0.69, 0.61);
      nose.material = toonMat(0xf29770);
    }
    headG.add(nose);
  }
  // вуха — маленькі, для силуету; opt-in (ears:true), бо шоломи/каптури/навушники конфліктують
  if (s.ears === true) {
    for (const side of [-1, 1]) {
      const ear = sphere(0.055, skinM, 8, 6);
      ear.position.set((s.headR - 0.01) * side, 0.13, 0);
      ear.scale.set(0.5, 1, 0.75);
      headG.add(ear);
    }
  }
  const mouthM = toonMat(s.mouthColor);
  if (s.mouth === 'smile') {
    // вигнута усмішка-дуга по поверхні обличчя (а не плаский брусок)
    const pts = [];
    for (let i = 0; i <= 6; i++) {
      const u = i / 6 - 0.5;
      pts.push(new THREE.Vector3(u * 0.15, 0.045 - Math.cos(u * Math.PI) * 0.045, fz - 0.018 + Math.abs(u) * 0.02));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.014, 6), mouthM);
    if (s.outfit === 'rescue') {
      m.userData.outlineScale = 0;
      m.position.y = 0.022;
      m.position.z = -0.006;
    }
    headG.add(m);
  } else if (s.mouth === 'crooked') {
    const m = box(0.15, 0.055, 0.025, mouthM);
    m.position.set(0.03, 0.02, fz - 0.02);
    m.rotation.z = 0.25;
    headG.add(m);
    if (s.teeth) {
      const t1 = box(0.03, 0.035, 0.02, toonMat(0xfff7d6));
      t1.position.set(-0.02, 0.035, fz - 0.035);
      t1.rotation.z = 0.25;
      headG.add(t1);
    }
  } else if (s.mouth === 'open') {
    const m = sphere(0.06, mouthM, 10, 8);
    m.position.set(0, 0.0, fz - 0.01);
    m.scale.set(1, 1.25, 0.5);
    headG.add(m);
    if (s.teeth) {
      const t1 = box(0.025, 0.03, 0.02, toonMat(0xfff7d6));
      t1.position.set(-0.025, 0.045, fz - 0.04);
      headG.add(t1);
    }
  }
  if (s.tongue) {
    const tg = box(0.05, 0.11, 0.03, toonMat(0xe87a90));
    tg.position.set(0.04, -0.06, fz - 0.03);
    tg.rotation.x = 0.35;
    headG.add(tg);
  }
  body.add(headG);
  parts.head = headG;

  root.scale.setScalar(s.scale);

  const rig = {
    group: root, body, parts, spec: s,
    height: 2.1 * s.scale,
    radius: 0.42 * s.scale * Math.max(1, s.belly * 0.85),
    anim: { mode: 'idle', t: 0, phase: Math.random() * 6.28, speed: 0, attackT: -1, dieT: -1, aimPitch: 0 },
    base: {
      armL: s.armsForward, armR: s.armsForward,
      bodyRotX: s.lean, bodyY: 0,
    },
    dieSpin: (Math.random() - 0.5) * 0.8,
  };
  body.rotation.x = s.lean;
  return rig;
}

export function setAnim(rig, mode) {
  if (rig.anim.mode === mode) return;
  rig.anim.mode = mode;
  rig.anim.t = 0;
  rig.anim.armLZ = rig.anim.armRZ = undefined; // інакше поза рук танцю/самоката залипає на наступний режим
  if (mode === 'attack') rig.anim.attackT = 0;
  if (mode === 'die') rig.anim.dieT = 0;
}

const sstep = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function updateRig(rig, dt) {
  if (rig.kind === 'snowman') {
    updateSnowmanRig(rig, dt);
    return;
  }
  const a = rig.anim;
  const p = rig.parts;
  const b = rig.base;
  a.t += dt;

  let legL = 0, legR = 0, armL = b.armL, armR = b.armR;
  let bodyRotX = b.bodyRotX, bodyRotZ = 0, bodyY = 0, headRotZ = 0, headRotX = 0;
  let headRotY = 0, squash = 1; // squash-and-stretch тіла (мультяшна пружність)

  switch (a.mode) {
    case 'idle': {
      a.phase += dt * 1.6;
      bodyRotZ = Math.sin(a.phase) * 0.025;
      armL += Math.sin(a.phase) * 0.06;
      armR += Math.sin(a.phase + 1.3) * 0.06;
      headRotZ = Math.sin(a.phase * 0.7) * 0.05;
      headRotY = Math.sin(a.phase * 0.33) * 0.22; // роззирається довкола
      bodyY = Math.sin(a.phase * 2) * 0.01;
      squash = 1 + Math.sin(a.phase * 2) * 0.008; // ледь помітне «дихання»
      break;
    }
    case 'walk':
    case 'run': {
      const spd = Math.max(0.5, a.speed);
      a.phase += dt * spd * (2.6 / Math.sqrt(rig.spec.scale));
      const amp = a.mode === 'run' ? 0.85 : 0.55;
      // Мінус X нахиляє корпус до -Z. Бігун уже низько нахилений у базовій позі.
      bodyRotX = Math.min(b.bodyRotX, a.mode === 'run' ? -0.14 : -0.05);
      headRotX = -bodyRotX * 0.55;
      const sw = Math.sin(a.phase);
      legL = sw * amp;
      legR = -sw * amp;
      if (rig.ztype === 'runner') {
        // Бігун працює руками навхрест із кроком, до швидкої ноги тягнеться протилежна рука.
        armL = b.armL - sw * amp * 0.92;
        armR = b.armR + sw * amp * 0.92;
        headRotX = 0.21;
      } else if (rig.ztype === 'tank') {
        // Важкий короткий крок, із запізненням плечей.
        legL *= 0.76;
        legR *= 0.76;
        armL -= Math.sin(a.phase - 0.4) * 0.26;
        armR += Math.sin(a.phase - 0.4) * 0.26;
      } else if (b.armL > 0.5) { // руки-вперед (зомбі)
        armL = b.armL + Math.sin(a.phase) * 0.15;
        armR = b.armR + Math.sin(a.phase + 2.5) * 0.15;
      } else {
        armL = -sw * amp * 0.7;
        armR = sw * amp * 0.7;
      }
      bodyY = Math.abs(Math.cos(a.phase)) * 0.05 * amp;
      bodyRotZ = sw * (rig.spec.belly > 1.2 ? 0.09 : 0.03);
      headRotZ = sw * 0.04;
      if (rig.ztype === 'walker') {
        // Волоцюга кульгає на праву ногу та тягнеться лівою рукою.
        legR *= 0.76;
        armL += 0.14;
        armR -= 0.16;
        headRotZ += 0.115;
        bodyRotZ += Math.sin(a.phase + 0.4) * 0.047;
      }
      // squash-and-stretch: присідає на кроці, витягується у стрибку
      squash = 1 + Math.cos(a.phase * 2) * 0.03 * amp;
      break;
    }
    case 'attack': {
      a.attackT += dt / 0.55;
      const t = Math.min(1, a.attackT);
      const raise = t < 0.4 ? lerp(b.armL, 2.4, t / 0.4) : lerp(2.4, 0.5, (t - 0.4) / 0.6);
      armL = raise;
      armR = raise * 0.95;
      bodyRotX = b.bodyRotX - Math.sin(t * Math.PI) * 0.3;
      headRotX = Math.sin(t * Math.PI) * 0.28; // голова пірнає в удар
      squash = t < 0.4 ? 1 + t * 0.12 : 1 + (1 - t) * 0.08 - 0.04; // замах-витяг, удар-присід
      a.phase += dt * 2;
      legL = Math.sin(a.phase) * 0.15;
      legR = -Math.sin(a.phase) * 0.15;
      break;
    }
    case 'stagger': {
      const side = a.staggerSide || a.flinchSide || 'front';
      const kick = Math.exp(-a.t * 5);
      if (side === 'front') bodyRotX += 0.34 * kick;
      else if (side === 'back') bodyRotX -= 0.28 * kick;
      else bodyRotZ += (side === 'left' ? -1 : 1) * 0.38 * kick;
      headRotZ -= bodyRotZ * 0.7;
      armL += 0.35 * kick;
      armR += 0.5 * kick;
      squash *= 1 - 0.08 * kick;
      break;
    }
    case 'die': {
      a.dieT += dt / 0.85;
      const t = Math.min(1, a.dieT);
      const side = a.deathSide || 'front';
      const fallX = side === 'back' ? -1 : (side === 'left' || side === 'right') ? 0.35 : 1;
      const fallZ = side === 'left' ? -1.25 : side === 'right' ? 1.25 : rig.dieSpin;
      // падає з мультяшним відскоком наприкінці
      bodyRotX = b.bodyRotX + sstep(0, 0.75, t) * 1.62 * fallX
        + Math.sin(sstep(0.72, 1, t) * Math.PI) * 0.14 * fallX;
      bodyRotZ = sstep(0, 1, t) * fallZ;
      armL = b.armL + t * 1.2;
      armR = b.armR + t * 0.8;
      legL = t * 0.4;
      legR = -t * 0.3;
      break;
    }
    case 'cheer': {
      a.phase += dt * 7;
      armL = 2.9 + Math.sin(a.phase) * 0.25;
      armR = 2.9 + Math.sin(a.phase + 1) * 0.25;
      bodyY = Math.abs(Math.sin(a.phase * 0.5)) * 0.18;
      headRotZ = Math.sin(a.phase * 0.5) * 0.1;
      break;
    }
    case 'cower': {
      a.phase += dt * 22;
      bodyY = -0.3;
      bodyRotX = b.bodyRotX - 0.35;
      armL = 0.9; armR = 0.9;
      bodyRotZ = Math.sin(a.phase) * 0.02;
      legL = 0.5; legR = -0.4;
      break;
    }
    case 'dance': { // 💃 емоції-танці героя
      const style = a.danceStyle || 'shuffle';
      a.phase += dt * 9;
      const ph = a.phase;
      if (style === 'shuffle') {
        // класичний денс: ноги човгають, руки махають навхрест
        legL = Math.sin(ph) * 0.5;
        legR = -Math.sin(ph) * 0.5;
        armL = 0.6 + Math.sin(ph) * 0.9;
        armR = 0.6 - Math.sin(ph) * 0.9;
        bodyY = Math.abs(Math.sin(ph)) * 0.09;
        headRotZ = Math.sin(ph * 0.5) * 0.12;
      } else if (style === 'spin') {
        // дзиґа: руки в боки, обертання робить Player
        armL = 0.4; armR = 0.4;
        a.armLZ = 1.45; a.armRZ = -1.45;
        bodyY = Math.abs(Math.sin(ph * 0.7)) * 0.07;
      } else if (style === 'robot') {
        // робот: різкі квантовані пози
        const q = Math.floor(ph * 0.7) % 4;
        const poses = [
          [1.6, 0.2, 0.2, -1.1], [0.2, 1.6, 1.1, -0.2],
          [1.6, 1.6, 0.6, -0.6], [0.2, 0.2, 0.1, -0.1],
        ];
        [armL, armR] = [poses[q][0], poses[q][1]];
        a.armLZ = poses[q][2]; a.armRZ = poses[q][3];
        headRotZ = (q % 2 ? 0.18 : -0.18);
        bodyY = 0;
      } else if (style === 'wave') {
        // хвиля: руки котять хвилю, тіло гойдається
        armL = 1.5 + Math.sin(ph) * 0.5;
        armR = 1.5 + Math.sin(ph + 1.6) * 0.5;
        a.armLZ = 0.8 + Math.sin(ph + 0.8) * 0.4;
        a.armRZ = -0.8 + Math.sin(ph + 2.4) * 0.4;
        bodyRotZ = Math.sin(ph * 0.5) * 0.12;
        headRotZ = Math.sin(ph * 0.5 + 0.5) * 0.12;
      } else if (style === 'jump') {
        // стрибунець: радісні підскоки, руки вгору
        const j = Math.abs(Math.sin(ph * 0.8));
        bodyY = j * 0.3;
        armL = 2.6 + Math.sin(ph) * 0.3;
        armR = 2.6 + Math.cos(ph) * 0.3;
        legL = j * 0.5; legR = j * 0.5;
      } else if (style === 'lightning') {
        // ⚡ блискавка: різкі кутасті пози — руки зигзагом, стрибки в присіді
        const step = Math.floor(ph * 1.1) % 4;
        armL = step === 0 ? 2.6 : step === 1 ? 0.6 : step === 2 ? 1.8 : 0.2;
        armR = step === 0 ? 0.2 : step === 1 ? 1.8 : step === 2 ? 0.6 : 2.6;
        a.armLZ = step % 2 ? 0.9 : -0.4;
        a.armRZ = step % 2 ? -0.4 : 0.9;
        bodyY = step % 2 ? 0.1 : -0.06;
        bodyRotZ = (step - 1.5) * 0.12;
        headRotX = step % 2 ? -0.15 : 0.12;
        legL = step % 2 ? 0.5 : -0.1;
        legR = step % 2 ? -0.1 : 0.5;
      } else if (style === 'chicken') {
        // курча: лікті-крильця плескають, голова дзьобає
        armL = 0.4; armR = 0.4;
        a.armLZ = 1.1 + Math.sin(ph * 1.4) * 0.55;
        a.armRZ = -1.1 - Math.sin(ph * 1.4) * 0.55;
        headRotX = 0.25 + Math.sin(ph * 1.4) * 0.25;
        legL = Math.sin(ph * 0.7) * 0.3;
        legR = -Math.sin(ph * 0.7) * 0.3;
        bodyY = Math.abs(Math.sin(ph * 0.7)) * 0.05;
      }
      break;
    }
    case 'ride': { // 🛴 на самокаті: стоїть на дошці, руки на кермі
      const steer = a.steer || 0;
      legL = 0.45;  // передня нога
      legR = -0.2;  // задня нога
      armL = 1.1 - steer * 0.15;
      armR = 1.1 + steer * 0.15;
      a.armLZ = 0.3; a.armRZ = -0.3;
      bodyRotZ = -steer * 0.16;
      bodyRotX = b.bodyRotX - 0.06;
      headRotZ = -steer * 0.1;
      a.phase += dt * 2;
      bodyY = Math.sin(a.phase) * 0.008;
      break;
    }
    case 'aim': { // герой у виді від 3-ї особи зі зброєю
      const spd = Math.max(0.5, a.speed);
      if (a.speed > 0.3) {
        a.phase += dt * spd * 2.6;
        const amp = a.speed > 6 ? 0.8 : 0.5;
        const sw = Math.sin(a.phase);
        legL = sw * amp;
        legR = -sw * amp;
        bodyY = Math.abs(Math.cos(a.phase)) * 0.045 * amp;
        bodyRotX = b.bodyRotX - (a.speed > 6 ? 0.1 : 0.04);
      } else {
        a.phase += dt * 1.6;
        bodyY = Math.sin(a.phase * 2) * 0.008;
      }
      armR = 1.5 + a.aimPitch;
      armL = 1.25 + a.aimPitch * 0.8;
      headRotX = -a.aimPitch * 0.35;
      break;
    }
  }

  // здригання від влучання (виставляється у zombies._damage через a.flinchT)
  if (a.flinchT > 0) {
    a.flinchT = Math.max(0, a.flinchT - dt);
    const f = a.flinchT / 0.18;
    const side = a.flinchSide || 'front';
    if (side === 'front') bodyRotX += f * 0.24;
    else if (side === 'back') bodyRotX -= f * 0.2;
    else bodyRotZ += f * (side === 'left' ? -0.28 : 0.28);
    headRotX += f * (side === 'back' ? 0.38 : -0.5);
    headRotZ -= bodyRotZ * 0.45;
    squash *= 1 - f * 0.06;
  }

  // Third-person weapon overlays. Player only sets these short countdowns;
  // the shared procedural rig supplies the pose without another animation system.
  if (a.mode === 'aim') {
    if (a.fireT > 0) {
      if (a.fireT > (a._firePrev || 0)) a.fireDuration = a.fireT;
      a.fireT = Math.max(0, a.fireT - dt);
      const f = a.fireT / (a.fireDuration || 0.12);
      a._firePrev = a.fireT;
      armR -= 0.32 * f;
      armL -= 0.14 * f;
      bodyRotX += 0.08 * f;
    }
    if (a.reloadT > 0) {
      if (a.reloadT > (a._reloadPrev || 0)) a.reloadDuration = a.reloadT;
      a.reloadT = Math.max(0, a.reloadT - dt);
      const duration = Math.max(a.reloadDuration || 1, 0.001);
      const wave = Math.sin(Math.PI * (1 - a.reloadT / duration));
      a._reloadPrev = a.reloadT;
      armR = lerp(armR, 0.35, wave);
      armL = lerp(armL, 0.65, wave);
      bodyRotZ += wave * 0.12;
    } else if (a.drawT > 0) {
      a.drawT = Math.max(0, a.drawT - dt);
      const f = a.drawT / (a.drawDuration || 0.28);
      armR = lerp(armR, 0.2, f);
      armL = lerp(armL, 0.35, f);
      bodyRotZ += f * 0.1;
    }
  }

  p.legL.rotation.x = legL;
  p.legR.rotation.x = legR;
  p.armL.rotation.x = armL;
  p.armR.rotation.x = armR;
  if (a.mode === 'aim') {
    p.armL.rotation.z = 0.55; // ліва рука підтримує зброю
    p.armR.rotation.z = -0.12;
  } else if ((a.mode === 'dance' || a.mode === 'ride') && a.armLZ !== undefined) {
    p.armL.rotation.z = a.armLZ;
    p.armR.rotation.z = a.armRZ;
  } else {
    p.armL.rotation.z = 0.07;
    p.armR.rotation.z = -0.07;
  }
  rig.body.rotation.x = bodyRotX;
  rig.body.rotation.z = bodyRotZ;
  rig.body.position.y = bodyY;
  p.head.rotation.z = headRotZ;
  p.head.rotation.x = headRotX;
  p.head.rotation.y = headRotY;
  // squash-and-stretch: об'єм зберігається (ширшає, коли присідає); extSquash — зовнішній імпульс (приземлення)
  const sq = squash * (a.extSquash || 1);
  rig.body.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5);
  if (rig.cast) applyBends(rig);
  if (rig.spec.outfit === 'village' && (a.mode === 'run' || a.mode === 'walk')) {
    // Короткий крок під час евакуації. Опорна нога майже вертикальна,
    // через що корпус не підстрибує на пів висоти сходинки.
    const swing = Math.sin(a.phase) * .42;
    const free = Math.cos(a.phase);
    p.legL.rotation.x = swing - bodyRotX - Math.max(0, free) * .36;
    p.legR.rotation.x = -swing - bodyRotX - Math.max(0, -free) * .36;
    const support = free > 0 ? -swing : swing;
    const edge = support < 0 ? -.215 : .115;
    rig.body.position.y = (.9425 * Math.cos(support) + edge * Math.sin(support)
      - .92 * Math.cos(bodyRotX)) * sq;
  }
}

// ============================================================
// Конкретні персонажі
// ============================================================
const ZOMBIE_SKINS = [0x7fc25c, 0x8ed068, 0x6cb050, 0x96d957];
const ZOMBIE_SHIRTS = [0x8d6bb8, 0x5a7fb0, 0x9c5d52, 0x607a4e, 0x7a6a8f];
const ZOMBIE_PANTS = [0x4a4458, 0x504a40, 0x3e4a55];

// Шаблони зомбі: 3 варіанти на тип, запечені один раз — нові зомбі клонуються
const zombieTemplates = new Map();
export function makeZombie(type, rng, variant = '', regional = null) {
  const template = !variant && (regional?.ztype === type ? regional : castTemplate(type));
  if (template) {
    rng.int(0, 2); // та сама початкова вибірка окремого генератора зовнішності
    const rig = cloneRig(template);
    updateRig(rig, 0);
    return rig;
  }
  const templateKey = variant ? `${type}:${variant}` : type;
  if (!zombieTemplates.has(templateKey)) zombieTemplates.set(templateKey, [null, null, null]);
  const arr = zombieTemplates.get(templateKey);
  const idx = rng.int(0, 2);
  if (!arr[idx]) {
    const rig = buildZombie(type, rng, variant);
    // У сніговика torso і ноги порожні, решта кісток працює з його анімацією танення.
    bakeRigSkinned(rig, true);
    if (rig._postBake) rig._postBake(rig);
    // Клони ділять геометрію шаблону між місіями, скелет має кожен свій.
    rig.group.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; });
    arr[idx] = rig;
  }
  return cloneRig(arr[idx]);
}

// ============================================================
// Сніговик-зомбі: кидає сніжки, тане при смерті
// ============================================================
function buildSnowman(rng) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.name = 'body';
  root.add(body);
  // прохолодніший за сніг на землі — щоб силует читався на білому
  const snowM = toonMat(0xd6e2ef);
  const coalM = toonMat(0x232a30);

  const bottom = sphere(0.46, snowM, 16, 12);
  bottom.position.y = 0.45;
  bottom.castShadow = true;
  const middle = sphere(0.34, snowM, 14, 10);
  middle.position.y = 1.02;
  middle.castShadow = true;
  body.add(bottom, middle);
  // вуглинки-ґудзики
  for (let i = 0; i < 3; i++) {
    const btn = sphere(0.04, coalM, 6, 5);
    btn.position.set(0, 0.85 + i * 0.17, -0.31);
    body.add(btn);
  }
  // шарф
  const scarfM = toonMat(rng.pick([0xd84f4f, 0x8d6bb8, 0x4a8ad4]));
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 8, 16), scarfM);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.32;
  const scarfTail = box(0.12, 0.3, 0.05, scarfM);
  scarfTail.position.set(0.14, 1.16, -0.22);
  scarfTail.rotation.z = 0.2;
  body.add(scarf, scarfTail);

  // голова
  const headG = new THREE.Group();
  headG.name = 'head';
  headG.position.y = 1.5;
  const head = sphere(0.27, snowM, 16, 12);
  head.position.y = 0.12;
  head.castShadow = true;
  headG.add(head);
  // зомбі-очі: одна вуглинка, одне зелене світяче
  const eye1 = sphere(0.05, coalM, 6, 5);
  eye1.position.set(-0.1, 0.18, -0.23);
  const eye2 = sphere(0.065, toonMat(0x7fff6a, 0x44ff22, 0.7), 8, 6);
  eye2.position.set(0.1, 0.18, -0.22);
  headG.add(eye1, eye2);
  // морква (трохи погризена — коротка)
  const nose = cone(0.05, 0.22, toonMat(0xff8c42), 8);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.1, -0.33);
  headG.add(nose);
  // кривий рот з вуглинок
  for (let i = 0; i < 4; i++) {
    const m = sphere(0.025, coalM, 5, 4);
    m.position.set(-0.09 + i * 0.06, -0.02 + Math.sin(i * 2) * 0.025, -0.24);
    headG.add(m);
  }
  // відерце на голові
  const bucket = cylinder(0.19, 0.24, 0.22, toonMat(0x46506b), 10);
  bucket.position.set(0.05, 0.38, 0);
  bucket.rotation.z = -0.25;
  headG.add(bucket);
  body.add(headG);

  // руки-гілки
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.name = side < 0 ? 'armL' : 'armR';
    g.position.set(0.3 * side, 1.1, 0);
    const stickM = toonMat(0x6b4a2a);
    const stick = cylinder(0.025, 0.035, 0.55, stickM, 6);
    stick.position.set(side * 0.22, 0.05, 0);
    stick.rotation.z = side * 1.25;
    const twig = cylinder(0.018, 0.022, 0.2, stickM, 5);
    twig.position.set(side * 0.4, 0.18, 0);
    twig.rotation.z = side * 0.5;
    g.add(stick, twig);
    body.add(g);
  }
  // порожні "ноги" для сумісності з апдейтером
  for (const n of ['legL', 'legR']) {
    const g = new THREE.Group();
    g.name = n;
    body.add(g);
  }
  const rig = {
    group: root, body,
    parts: {
      torso: body.children.find((c) => c.name === 'body') || body, head: headG,
      armL: body.children.find((c) => c.name === 'armL'),
      armR: body.children.find((c) => c.name === 'armR'),
      legL: body.children.find((c) => c.name === 'legL'),
      legR: body.children.find((c) => c.name === 'legR'),
    },
    spec: { scale: 1 },
    height: 1.95, radius: 0.5,
    anim: { mode: 'idle', t: 0, phase: Math.random() * 6.28, speed: 0, attackT: -1, dieT: -1, aimPitch: 0 },
    base: { armL: 0, armR: 0, bodyRotX: 0, bodyY: 0 },
    dieSpin: (Math.random() - 0.5) * 0.8,
    kind: 'snowman', ztype: 'snowman',
  };
  // торс — фіктивна група (анімуємо body напряму), але названа для клонування
  rig.parts.torso = new THREE.Group();
  rig.parts.torso.name = 'torso';
  body.add(rig.parts.torso);
  return rig;
}

function updateSnowmanRig(rig, dt) {
  const a = rig.anim;
  a.t += dt;
  const p = rig.parts;
  let bodyRotZ = 0, bodyRotX = 0, bodyY = 0;
  let armL = -0.15, armR = -0.15, headRotZ = 0;
  switch (a.mode) {
    case 'idle':
      a.phase += dt * 1.4;
      bodyRotZ = Math.sin(a.phase) * 0.04;
      headRotZ = Math.sin(a.phase * 0.8) * 0.08;
      break;
    case 'walk':
    case 'run': {
      a.phase += dt * Math.max(1.5, a.speed) * 2.2;
      bodyRotZ = Math.sin(a.phase) * 0.14; // перевалюється з боку на бік
      bodyRotX = -0.08;
      bodyY = Math.abs(Math.sin(a.phase)) * 0.07;
      armL = -0.15 + Math.sin(a.phase) * 0.2;
      armR = -0.15 - Math.sin(a.phase) * 0.2;
      headRotZ = -bodyRotZ * 0.6;
      break;
    }
    case 'attack': {
      a.attackT += dt / 0.55;
      const t = Math.min(1, a.attackT);
      // замах назад і кидок уперед
      if (t < 0.45) {
        bodyRotX = lerp(0, 0.3, t / 0.45);
        armR = lerp(-0.15, -1.6, t / 0.45);
      } else {
        bodyRotX = lerp(0.3, -0.35, (t - 0.45) / 0.55);
        armR = lerp(-1.6, 1.8, (t - 0.45) / 0.55);
      }
      armL = -0.4;
      break;
    }
    case 'stagger': {
      const side = a.staggerSide || a.flinchSide || 'front';
      const kick = Math.exp(-a.t * 5);
      if (side === 'front') bodyRotX = 0.3 * kick;
      else if (side === 'back') bodyRotX = -0.24 * kick;
      else bodyRotZ = (side === 'left' ? -1 : 1) * 0.34 * kick;
      headRotZ = -bodyRotZ * 0.7;
      armL += 0.25 * kick;
      armR += 0.35 * kick;
      break;
    }
    case 'die': {
      a.dieT += dt / 0.9;
      const t = Math.min(1, a.dieT);
      // тане: тіло сплющується, голова скочується
      rig.body.scale.set(1 + t * 0.45, Math.max(0.25, 1 - t * 0.6), 1 + t * 0.45);
      p.head.position.y = 1.5 + 1.1 * t - 2.6 * t * t;
      p.head.position.z = -t * 0.9;
      p.head.rotation.x = -t * 1.8;
      armL = -1.2 * t;
      armR = 1.2 * t;
      break;
    }
  }
  if (a.flinchT > 0) {
    a.flinchT = Math.max(0, a.flinchT - dt);
    const f = a.flinchT / 0.18;
    const side = a.flinchSide || 'front';
    if (side === 'front') bodyRotX += 0.2 * f;
    else if (side === 'back') bodyRotX -= 0.16 * f;
    else bodyRotZ += (side === 'left' ? -1 : 1) * 0.24 * f;
    headRotZ -= bodyRotZ * 0.5;
  }
  rig.body.rotation.z = bodyRotZ;
  rig.body.rotation.x = bodyRotX;
  rig.body.position.y = bodyY;
  if (p.armL) p.armL.rotation.x = armL;
  if (p.armR) p.armR.rotation.x = armR;
  p.head.rotation.z = headRotZ;
}

// ============================================================
// Щит щитоносця: металеві двері з тріщинами (2 стадії пошкоджень).
// НЕ запікається — кріпиться до клона після spawn, щоб тріщини були індивідуальні.
// ============================================================
// Шаблон будується один раз і запікається у 3 меші (основа + 2 стадії тріщин),
// клонується на кожного щитоносця — інакше 20 щитів = сотні draw calls.
let shieldTpl = null;
function buildShieldTpl() {
  const base = new THREE.Group();
  const steelM = toonMat(0x7d8aa0);
  const rimM = toonMat(0x55617a);
  const plate = box(1.15, 1.45, 0.09, steelM);
  base.add(plate);
  // окантовка
  for (const sy of [-0.69, 0.69]) {
    const rim = box(1.2, 0.1, 0.11, rimM);
    rim.position.y = sy;
    base.add(rim);
  }
  for (const sx of [-0.55, 0.55]) {
    const rim = box(0.1, 1.45, 0.11, rimM);
    rim.position.x = sx;
    base.add(rim);
  }
  // заклепки
  const rivetM = toonMat(0xb8c4d4);
  for (const [rx, ry] of [[-0.45, 0.58], [0.45, 0.58], [-0.45, -0.58], [0.45, -0.58]]) {
    const rivet = sphere(0.04, rivetM, 6, 5);
    rivet.position.set(rx, ry, -0.06);
    base.add(rivet);
  }
  // знак "СТОП-рука" по центру (кумедний)
  const sign = cylinder(0.22, 0.22, 0.02, toonMat(0xd84f4f), 12);
  sign.rotation.x = Math.PI / 2;
  sign.position.z = -0.06;
  base.add(sign);
  const palm = box(0.12, 0.18, 0.02, toonMat(0xf5efe0));
  palm.position.z = -0.075;
  base.add(palm);
  bakeGroupMeshes(base, { castShadow: true });
  // тріщини: стадія 1 (з'являються при 2/3 міцності)
  const crackM = toonMat(0x2a3138);
  const cracks1 = new THREE.Group();
  cracks1.name = 'cracks1';
  for (const [cx, cy, rot, len] of [[-0.2, 0.3, 0.6, 0.5], [0.05, 0.12, -0.3, 0.4], [-0.35, -0.1, 1.2, 0.35]]) {
    const c = box(len, 0.035, 0.02, crackM);
    c.position.set(cx, cy, -0.057);
    c.rotation.z = rot;
    cracks1.add(c);
  }
  bakeGroupMeshes(cracks1);
  // тріщини: стадія 2 (1/3 — щит ледь тримається)
  const cracks2 = new THREE.Group();
  cracks2.name = 'cracks2';
  for (const [cx, cy, rot, len] of [[0.25, -0.3, 0.9, 0.55], [0.1, 0.45, -0.8, 0.45], [-0.1, -0.5, 0.25, 0.5], [0.38, 0.25, 1.4, 0.35], [-0.3, 0.55, -1.1, 0.3]]) {
    const c = box(len, 0.04, 0.02, crackM);
    c.position.set(cx, cy, -0.06);
    c.rotation.z = rot;
    cracks2.add(c);
  }
  bakeGroupMeshes(cracks2);
  // тріщини: стадія 3 (щит от-от розлетиться — павутина по всій площі)
  const cracks3 = new THREE.Group();
  cracks3.name = 'cracks3';
  for (const [cx, cy, rot, len] of [[0, 0, 0.45, 0.9], [-0.15, 0.2, -1.2, 0.7], [0.3, 0.5, 0.2, 0.5], [-0.4, -0.4, -0.5, 0.6], [0.2, -0.55, 1.1, 0.45], [-0.45, 0.45, 0.85, 0.4], [0.45, -0.05, -0.95, 0.5]]) {
    const c = box(len, 0.045, 0.02, crackM);
    c.position.set(cx, cy, -0.062);
    c.rotation.z = rot;
    cracks3.add(c);
  }
  bakeGroupMeshes(cracks3);
  const g = new THREE.Group();
  g.add(base, cracks1, cracks2, cracks3);
  return g;
}

export function makeShieldMesh(fireproof = false) {
  if (!shieldTpl) shieldTpl = buildShieldTpl();
  const g = shieldTpl.clone(true);
  const cracks1 = g.children.find((c) => c.name === 'cracks1');
  const cracks2 = g.children.find((c) => c.name === 'cracks2');
  const cracks3 = g.children.find((c) => c.name === 'cracks3');
  cracks1.visible = false;
  cracks2.visible = false;
  cracks3.visible = false;
  // 🔵 анти-вогонь щит — синювато-металевий, щоб дитина бачила різницю (вогнемет його не бере)
  if (fireproof) {
    const iceM = toonMat(0x5a8fd6, 0x2a5aa0, 0.25);
    const base = g.children.find((c) => c.name !== 'cracks1' && c.name !== 'cracks2' && c.name !== 'cracks3');
    if (base) base.traverse((o) => { if (o.isMesh) o.material = iceM; });
  }
  return { group: g, cracks1, cracks2, cracks3 };
}

// 🔥 Вогонь горіння вампіра на сонці — per-instance група (cone/toonMat = SHARED geo/mat).
// Чіпляється у zombies.spawn() на rig.body (як щит), тоглиться/флікериться у zombies.update().
// .visible=false за замовч. Будуємо у spawn (НЕ в buildZombie), бо bakeRig/cloneRig запекли б групу.
export function makeBurnFx() {
  const flameM = toonMat(0xff7a18, 0xffd24a, 0.9); // помаранч→жовтий, сильний emissive
  const g = new THREE.Group();
  g.visible = false;
  for (const [fx, fy, fz, fr, fh] of [
    [0, 0.95, 0, 0.34, 1.05],   // голова/плечі — найбільший язик
    [0.22, 0.45, 0.05, 0.24, 0.8],
    [-0.22, 0.5, -0.05, 0.24, 0.85],
    [0, 0.1, 0.12, 0.26, 0.75],
  ]) {
    const flame = cone(fr, fh, flameM, 6);
    flame.position.set(fx, fy, fz);
    g.add(flame);
  }
  return g;
}

// 👹 Аура еліта (v287): пласке світне кільце під ногами. Геометрія спільна (кеш),
// матеріал per-instance (свій колір) — все одно дешево, бо еліти обмежені кількістю.
let eliteAuraGeo = null;
export function makeEliteAura(colorHex = 0xffd23f) {
  if (!eliteAuraGeo) { eliteAuraGeo = new THREE.RingGeometry(0.5, 0.72, 22); eliteAuraGeo.userData.shared = true; }
  const m = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(eliteAuraGeo, m);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  return ring;
}

// 🔖 Іконка-спрайт над головою (емодзі). Текстури кешуються за символом — без зайвих канвасів.
const iconTexCache = new Map();
function iconTexture(emoji) {
  if (iconTexCache.has(emoji)) return iconTexCache.get(emoji);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = '46px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 32, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.userData.shared = true; // кеш модуля переживає teardown рівня — не диспозити з рівнем
  iconTexCache.set(emoji, tex);
  return tex;
}
export function makeIconSprite(emoji) {
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTexture(emoji), transparent: true, depthTest: false, depthWrite: false }));
  spr.scale.set(0.55, 0.55, 1);
  return spr;
}

// Силуети орди. Усі деталі стають частиною тих самих семи кісток.
// Колір і зачіска різняться між шаблонами, форма читається і здалеку.
function dressHorde(rig, type, rng) {
  const { torso, head } = rig.parts;
  const heavy = type === 'tank', fast = type === 'runner';
  const ink = toonMat(0x182039), denim = toonMat(rig.spec.pants);
  const skin = toonMat(rig.spec.skin), cloth = toonMat(rig.spec.shirt);
  const trim = toonMat(heavy ? 0xffc23a : fast ? 0xffedc6 : 0x46efce);
  const hair = toonMat(heavy ? 0x242035 : fast ? 0xe14435 : 0x123c43);
  function put(group, mesh, x, y, z, edge = 0.52) {
    mesh.position.set(x, y, z);
    mesh.userData.outlineScale = edge;
    group.add(mesh);
    return mesh;
  }
  function oval(parent, mat, x, y, z, w, h, d, edge) {
    const m = put(parent, sphere(1, mat, 9, 6), x, y, z, edge);
    m.scale.set(w, h, d);
    return m;
  }
  const band = (parent, mat, y, w, h, d, z = 0) => {
    const m = put(parent, cylinder(1, 1, h, mat, 12), 0, y, z, 0.32);
    m.scale.set(w, 1, d);
    return m;
  };

  // Пояс перекриває стики стегон і не пливе за кроком.
  const waist = heavy ? 0.37 : fast ? 0.218 : 0.27;
  band(torso, denim, -0.062, waist, 0.2, waist * 0.78);
  band(torso, ink, 0.024, waist * 1.04, 0.08, waist * 0.84);
  put(torso, box(0.098, 0.06, 0.034, trim), 0, 0.025, -waist * 0.84, 0.15);
  for (const side of [-1, 1]) {
    const arm = side < 0 ? rig.parts.armL : rig.parts.armR;
    const leg = side < 0 ? rig.parts.legL : rig.parts.legR;
    if (heavy) leg.position.x *= 1.42;
    // Гомілки й черевики мають різну ширину для трьох типів.
    const w = heavy ? 0.154 : fast ? 0.088 : 0.113;
    put(leg, cylinder(w * 1.08, w * 0.87, 0.74, denim, 9), 0, -0.39, 0);
    band(leg, fast ? trim : ink, -0.69, w * 1.06, 0.096, w * 1.06);
    oval(leg, fast ? cloth : ink, 0, -0.81, -0.055, w * 1.18, 0.116, w + 0.09);
    put(leg, box(w * 2.12, 0.05, w * 2 + 0.14, fast ? trim : toonMat(0x34344f)), 0, -0.891, -0.053);
    if (!fast) put(leg, box(w * 1.42, 0.12, 0.058, heavy ? ink : cloth), 0, -0.4, -w, 0.26).rotation.z = side * 0.14;

    // Плечі з'єднують руки з курткою навіть у крайньому замаху.
    const r = heavy ? 0.143 : fast ? 0.076 : 0.09;
    arm.position.x -= 0.038 * side;
    put(arm, cylinder(r, r * 1.08, 0.47, skin, 9), 0, -0.313, 0);
    oval(arm, cloth, 0, -0.047, 0, r * 1.49, 0.185, r * 1.46, 0.8);
    band(arm, trim, -0.16, r * 1.36, 0.047, r * 1.36);
    band(arm, heavy ? ink : cloth, -0.485, r * 1.16, heavy ? 0.145 : 0.07, r * 1.16);
    if (heavy) band(arm, trim, -0.481, r * 1.19, 0.045, r * 1.19);
    oval(arm, skin, 0, -0.61, 0, r * 1.21, r * 1.23, r);
    oval(arm, skin, -side * r, -0.592, -r * 0.47, r * 0.53, r * 0.72, r * 0.54, 0.28);
    // Вуха й западинки на скронях.
    const hr = rig.spec.headR;
    oval(head, skin, side * (hr - 0.008), 0.13, 0.012, 0.062, 0.078, 0.044);
    oval(head, toonMat(0x318366), side * (hr + 0.016), 0.128, -0.02, 0.021, 0.037, 0.014, 0);
  }

  if (heavy) {
    // Широкий жилет, підтяжки й ламана лінія нижньої щелепи.
    oval(torso, cloth, 0, 0.395, -0.055, 0.464, 0.408, 0.408);
    band(torso, trim, 0.266, 0.47, 0.066, 0.406, -0.055);
    for (const side of [-1, 1]) {
      const strap = put(torso, box(0.095, 0.45, 0.06, ink), side * 0.22, 0.503, -0.377);
      strap.rotation.x = 0.36;
      strap.rotation.z = -side * 0.18;
      put(torso, box(0.116, 0.066, 0.047, trim), side * 0.21, 0.444, -0.435, 0.1);
    }
    oval(head, skin, 0, 0.011, -0.094, 0.235, 0.124, 0.176);
    band(head, hair, 0.352, 0.211, 0.14, 0.194, 0.026);
  } else if (fast) {
    // Номер на майці й пов'язка з двома хвостами за потилицею.
    band(head, cloth, 0.286, 0.254, 0.086, 0.254);
    band(head, trim, 0.294, 0.257, 0.022, 0.257);
    for (const side of [-1, 1]) {
      const tail = put(head, box(0.068, 0.028, 0.32, cloth), side * 0.06, 0.29, 0.35);
      tail.rotation.set(side * 0.21, side * 0.33, 0);
    }
    for (let i = -2; i <= 2; i++) {
      const spike = put(head, cone(0.093, 0.29 - Math.abs(i) * 0.042, hair, 6), 0, 0.417 - i * i * 0.018, i * 0.091);
      spike.rotation.x = 0.56 + i * 0.22;
    }
    put(torso, box(0.16, 0.045, 0.034, trim), 0, 0.494, -0.184, 0.12);
    put(torso, box(0.048, 0.19, 0.036, trim), -0.015, 0.392, -0.19, 0.12).rotation.z = 0.41;
  } else {
    // Волоцюга в розстебнутій куртці з високим коміром.
    band(torso, trim, 0.666, 0.257, 0.11, 0.235);
    put(torso, box(0.133, 0.489, 0.035, ink), 0, 0.364, -0.233);
    for (const side of [-1, 1]) {
      const lapel = put(torso, box(0.087, 0.238, 0.047, trim), side * 0.092, 0.557, -0.238, 0.24);
      lapel.rotation.z = -side * 0.38;
    }
    put(torso, box(0.13, 0.109, 0.042, ink), 0.152, 0.287, -0.195).rotation.y = -0.54;
    const dir = rng.chance(0.5) ? 1 : -1;
    oval(head, hair, 0, 0.319, 0.052, 0.262, 0.143, 0.242);
    for (let i = 0; i < 4; i++) {
      const tuft = put(head, cone(0.101, 0.262, hair, 6), dir * (0.177 - i * 0.103), 0.38 + i * 0.015, -0.122 + i * 0.061);
      tuft.rotation.set(0.17, 0, dir * (0.89 - i * 0.104));
    }
  }

  // Відкритий рот із нерівними зубами, без накладених контурів на дрібних деталях.
  const front = heavy ? -0.27 : -0.246;
  const mouth = oval(head, toonMat(0x421937), 0, 0.024, front, heavy ? 0.153 : 0.109, fast ? 0.079 : 0.052, 0.036, 0.2);
  mouth.rotation.z = heavy ? 0 : -0.18;
  for (const side of [-1, 1]) {
    const tooth = put(head, box(0.041, 0.045, 0.024, toonMat(0xffefbf)), side * 0.053,
      heavy ? -0.001 : 0.055 - side * 0.009, front - 0.033, 0.08);
    tooth.rotation.z = side * 0.12;
  }
  if (fast) oval(head, toonMat(0xff687c), 0.012, -0.023, front - 0.029, 0.048, 0.045, 0.016, 0.15);
}

function buildZombie(type, rng, variant = '') {
  if (type === 'snowman') return buildSnowman(rng);
  if (type === 'mummy') {
    // 🧻 мумія: вся в бинтах, очі світяться з-під пов'язок
    const wrapCol = rng.pick([0xe2dac4, 0xd9d2bc, 0xe8e0cc]);
    const rig = makeHumanoid({
      scale: 1.05, belly: 0.95, armsForward: 1.15, lean: -0.1,
      skin: wrapCol, shirt: wrapCol, pants: wrapCol, shoes: 0xc9c2ac,
      eyeWhite: 0x7fe8ff, eyeL: 0.09, eyeR: 0.09,
      pupilColor: 0x115a7a, mouth: 'crooked', teeth: false,
      brow: 0.42, sleeves: 'skin', nose: false,
    });
    // смуги бинтів навхрест по тулубу, руках і голові
    const bandM = toonMat(0xcfc6a8);
    for (let i = 0; i < 3; i++) {
      const band = box(0.46, 0.06, 0.4, bandM);
      band.position.set(0, 0.08 + i * 0.18, 0);
      band.rotation.y = i % 2 ? 0.35 : -0.3;
      rig.parts.torso.add(band);
    }
    const headBand = box(0.4, 0.07, 0.38, bandM);
    headBand.position.set(0, 0.12, 0);
    headBand.rotation.y = 0.25;
    rig.parts.head.add(headBand);
    // звисаючий хвостик бинта
    const loose = box(0.07, 0.4, 0.03, bandM);
    loose.position.set(0.2, -0.32, -0.15);
    loose.rotation.z = 0.25;
    rig.parts.armR.add(loose);
    rig.ztype = 'mummy';
    return rig;
  }
  const skin = rng.pick(ZOMBIE_SKINS);
  const common = {
    skin,
    shirt: rng.pick(ZOMBIE_SHIRTS),
    pants: rng.pick(ZOMBIE_PANTS),
    shoes: 0x4a3b30,
    eyeWhite: 0xf2f7c8,
    eyeL: 0.085, eyeR: 0.055,
    pupilColor: 0x37474f,
    crossEyed: rng.chance(0.5),
    mouth: 'crooked', teeth: true,
    brow: 0.3,
    sleeves: 'skin',
    nose: false,
    ears: false, // масові зомбі: без дрібної геометрії, щоб mobile-бюджет мав запас
  };
  // пошарпаність: латки на одязі, чубчик волосся і рвана бахрома сорочки — додаються після збирання
  const addZombieWear = (r) => {
    const patchM = toonMat(0x3a3430);
    for (let i = 0; i < 2; i++) {
      const patch = box(0.12 + rng.next() * 0.08, 0.1 + rng.next() * 0.06, 0.03, patchM);
      patch.position.set(rng.range(-0.16, 0.16), rng.range(0.18, 0.5), rng.chance(0.5) ? -0.26 : 0.24);
      patch.rotation.z = rng.range(-0.5, 0.5);
      r.parts.torso.add(patch);
    }
    const tuft = box(0.06, 0.09, 0.05, toonMat(0x4a5a3a));
    tuft.position.set(rng.range(-0.1, 0.1), 0.4, rng.range(-0.05, 0.05));
    tuft.rotation.z = rng.range(-0.4, 0.4);
    r.parts.head.add(tuft);
    // рваний край сорочки: зубці-трикутники по низу (запікаються в торс)
    const hemM = toonMat(r.spec.shirt);
    const hemR = 0.24 * r.spec.belly;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2);
      const tooth = cone(0.045, 0.1 + rng.next() * 0.06, hemM, 4);
      tooth.rotation.x = Math.PI; // гострим кінцем донизу
      tooth.position.set(Math.sin(ang) * hemR, 0.06, Math.cos(ang) * hemR * 0.9);
      r.parts.torso.add(tooth);
    }
  };
  let rig;
  if (type === 'runner' || type === 'walker' || type === 'tank') {
    const look = type === 'runner'
      ? { scale: 0.92, belly: 0.78, armsForward: 0.6, lean: -0.26, shirt: 0xda2b41, skin: 0x96cf51 }
      : type === 'tank'
        ? { scale: 1.35, belly: 1.65, armsForward: 0.9, headR: 0.26, shirt: 0xd8611c, skin: 0x50b287 }
        : { scale: 1, belly: 1.05, armsForward: 1.35, shirt: rng.pick([0x7647b4, 0x5943a4, 0x435cc2]) };
    rig = makeHumanoid({
      ...common, ...look, outfit: type, pants: 0x354061, brow: -0.29, browColor: 0x142336,
      eyeL: 0.083, eyeR: 0.067, mouth: 'custom', pupilColor: 0x172039,
    });
    rig.ztype = type;
    dressHorde(rig, type, rng);
    return rig;
  } else if (type === 'headphones') {
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.02, belly: 0.95, armsForward: 0.7, shirt: 0x5a7fb0,
      eyeL: 0.07, eyeR: 0.07, brow: 0.35,
      ears: false, // навушники сидять на вухах
    }));
    const cupM = toonMat(0x202633);
    const padM = toonMat(0x4fd8ff, 0x2288cc, 0.35);
    const band = box(0.48, 0.05, 0.08, cupM);
    band.position.set(0, 0.37, 0);
    rig.parts.head.add(band);
    for (const side of [-1, 1]) {
      const cup = sphere(0.09, padM, 8, 6);
      cup.position.set(0.27 * side, 0.12, 0);
      cup.scale.set(0.55, 1, 1);
      rig.parts.head.add(cup);
    }
  } else if (type === 'boxer') {
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.08, belly: 1.2, armsForward: 1.45, shirt: 0xb43a38, pants: 0x2f3340,
      eyeL: 0.075, eyeR: 0.075, brow: 0.55,
    }));
    const gloveM = toonMat(0xd62f2f, 0x8f1717, 0.35);
    for (const arm of [rig.parts.armL, rig.parts.armR]) {
      const glove = sphere(0.16, gloveM, 10, 8);
      glove.position.set(0, -0.64, -0.05);
      glove.scale.set(1.25, 0.9, 1.1);
      arm.add(glove);
    }
  } else if (type === 'moonbrute') {
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.38, belly: 1.55, armsForward: 0.8, headR: 0.23,
      skin: 0x8da08d, shirt: 0xdfe5ea, pants: 0xb9c1c8, shoes: 0x596773,
      eyeWhite: 0xff6d5f, pupilColor: 0x46120e, hair: false,
    }));
    const helmet = sphere(0.3, toonMat(0xe7ebef), 14, 10);
    helmet.position.y = 0.2;
    const visor = sphere(0.25, toonMat(0x5fb6df, 0x1b6e98, 0.45), 12, 8);
    visor.position.set(0, 0.17, -0.14); visor.scale.set(0.9, 0.68, 0.6);
    const tank = box(0.34, 0.65, 0.25, toonMat(0x64717b));
    tank.position.set(0, 0.4, 0.3);
    rig.parts.head.add(helmet, visor);
    rig.parts.torso.add(tank);
  } else if (type === 'stone') {
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.35, belly: 1.65, armsForward: 0.9, headR: 0.22,
      skin: 0x777b80, shirt: 0x5f646a, pants: 0x4c5055, shoes: 0x3d4145,
      eyeWhite: 0xffb347, pupilColor: 0x5a2d00, hair: false,
      bellySkin: true, eyeL: 0.055, eyeR: 0.075,
    }));
  } else if (type === 'shield') {
    // щитоносець: кремезний будівельник з каскою, руки тримають щит
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.12, belly: 1.3, armsForward: 1.05, headR: 0.25,
      shirt: 0xc97f2f, pants: 0x3e4a55,
      eyeL: 0.07, eyeR: 0.07, brow: 0.45,
    }));
    // будівельна каска
    const helmM = toonMat(0xffd23f);
    const helm = sphere(0.27, helmM, 14, 10);
    helm.position.y = 0.24;
    helm.scale.set(1.05, 0.7, 1.05);
    const brim = cylinder(0.3, 0.32, 0.04, helmM, 14);
    brim.position.y = 0.18;
    rig.parts.head.add(helm, brim);
  } else if (type === 'spitter') {
    // плювака: худий, отруйно-зелений, з величезним ротом
    rig = makeHumanoid(Object.assign(common, {
      scale: 0.98, belly: 0.7, armsForward: 0.45, lean: -0.18,
      skin: 0xa3d94e, shirt: 0x4a6e3a, headR: 0.3,
      eyeL: 0.095, eyeR: 0.06, eyeWhite: 0xe8ffc8, pupilColor: 0x2e5a1e,
      mouth: 'open', teeth: false, tongue: true, brow: 0.5,
    }));
    // роздутий зоб з отрутою
    const sacM = toonMat(0xc4e86a, 0x86d14e, 0.35);
    const sac = sphere(0.16, sacM, 10, 8);
    sac.position.set(0, -0.08, -0.18);
    sac.scale.set(1, 1.2, 0.9);
    rig.parts.head.add(sac);
    // крапля отрути на підборідді
    const drip = cone(0.04, 0.1, sacM, 6);
    drip.rotation.x = Math.PI;
    drip.position.set(0.06, -0.18, -0.22);
    rig.parts.head.add(drip);
  } else if (type === 'gunner') {
    // 🔫 стрілець: хитрий зомбі з кепкою і пістолетом
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.0, belly: 0.85, armsForward: 0.9, lean: -0.08,
      shirt: 0x5a7fb0, eyeL: 0.06, eyeR: 0.08, brow: 0.4,
    }));
    // кепка задом наперед
    const capM = toonMat(0x3e4a55);
    const capTop = sphere(0.27, capM, 14, 10);
    capTop.position.y = 0.21;
    capTop.scale.set(1, 0.6, 1);
    const brim = box(0.28, 0.035, 0.17, capM);
    brim.position.set(0, 0.25, 0.29); // козирок назад!
    rig.parts.head.add(capTop, brim);
    // пістолет у правій руці
    const gunM = toonMat(0x4a5160);
    const barrel = box(0.07, 0.07, 0.3, gunM);
    barrel.position.set(0, -0.62, -0.18);
    const grip = box(0.06, 0.16, 0.08, toonMat(0x33271c));
    grip.position.set(0, -0.66, -0.02);
    rig.parts.armR.add(barrel, grip);
  } else if (type === 'archer') {
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.0, belly: 0.85, armsForward: 0.9, lean: -0.08,
      shirt: 0x6b4b2a, pants: 0x3e4a36, eyeL: 0.07, eyeR: 0.07, brow: 0.45,
    }));
    const bowM = toonMat(0x8a5a32);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 6, 18, Math.PI), bowM);
    bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
    bow.position.set(0, -0.55, -0.12);
    const string = box(0.02, 0.62, 0.02, toonMat(0xe5d7bd));
    string.position.set(0, -0.55, -0.12);
    rig.parts.armL.add(bow, string);
    const arrow = box(0.035, 0.035, 0.72, toonMat(0x6b4328));
    arrow.position.set(0, -0.58, -0.3);
    rig.parts.armR.add(arrow);
    rig._postBake = (r) => {
      const helmet = new THREE.Group();
      helmet.name = 'helmetArmor';
      const metal = toonMat(0x737b86);
      const cap = sphere(0.28, metal, 14, 10);
      cap.position.y = 0.23;
      cap.scale.set(1.05, 0.7, 1.05);
      const rim = cylinder(0.3, 0.31, 0.055, metal, 14);
      rim.position.y = 0.17;
      helmet.add(cap, rim);
      bakeGroupMeshes(helmet, { castShadow: true });
      r.parts.head.add(helmet);
    };
  } else if (type === 'ironclad') {
    // 🦾 броньовик: кремезний, повільний, у залізному нагруднику (чіпляється після запікання)
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.22, belly: 1.45, armsForward: 0.85, headR: 0.24,
      shirt: 0x4a4458, eyeL: 0.06, eyeR: 0.06, brow: 0.5,
    }));
    // нагрудник додаємо ПІСЛЯ bakeRig окремими групами — щоб ламався на клонах
    rig._postBake = (r) => {
      const ironM = toonMat(0x5d6a80);
      const trimM = toonMat(0x8a96aa);
      const plate = new THREE.Group();
      plate.name = 'chestPlate';
      const front = box(0.56, 0.62, 0.13, ironM);
      front.position.set(0, 0.34, -0.3);
      const backP = box(0.56, 0.62, 0.11, ironM);
      backP.position.set(0, 0.34, 0.28);
      plate.add(front, backP);
      const ridge = box(0.1, 0.6, 0.04, trimM);
      ridge.position.set(0, 0.34, -0.37);
      plate.add(ridge);
      for (const side of [-1, 1]) {
        const shoulder = box(0.16, 0.1, 0.42, trimM);
        shoulder.position.set(side * 0.24, 0.62, 0);
        plate.add(shoulder);
      }
      for (const [rx, ry] of [[-0.2, 0.5], [0.2, 0.5], [-0.2, 0.16], [0.2, 0.16]]) {
        const rivet = sphere(0.035, trimM, 6, 5);
        rivet.position.set(rx, ry, -0.37);
        plate.add(rivet);
      }
      bakeGroupMeshes(plate, { castShadow: true });
      // тріщини нагрудника (2 стадії)
      const crackM = toonMat(0x232830);
      const mkCracks = (name, list) => {
        const g = new THREE.Group();
        g.name = name;
        for (const [cx, cy, rot, len] of list) {
          const c = box(len, 0.03, 0.02, crackM);
          c.position.set(cx, cy, -0.375);
          c.rotation.z = rot;
          g.add(c);
        }
        bakeGroupMeshes(g);
        g.visible = false;
        return g;
      };
      const cr1 = mkCracks('chestCracks1', [[-0.12, 0.42, 0.5, 0.25], [0.1, 0.26, -0.4, 0.22], [-0.16, 0.18, 1.1, 0.2]]);
      const cr2 = mkCracks('chestCracks2', [[0.14, 0.45, 0.9, 0.3], [0, 0.3, -0.9, 0.3], [-0.1, 0.5, 0.2, 0.26], [0.16, 0.14, 1.3, 0.22]]);
      r.parts.torso.add(plate, cr1, cr2);
    };
  } else if (type === 'wizard') {
    // 🧙 зомбі-чарівник: худорлявий у балахоні, з гострим капюшоном і світним посохом-орбом
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.06, belly: 0.8, armsForward: 0.7, lean: -0.05,
      skin: 0x8fb56a, shirt: 0x4b2c7a, pants: 0x3a2360, shoes: 0x2a1a45,
      eyeWhite: 0xe6d6ff, eyeL: 0.085, eyeR: 0.085, pupilColor: 0x7b2fd6, brow: 0.5,
    }));
    const robeM = toonMat(0x4b2c7a);
    const trimM = toonMat(0x9b6bff, 0x6a2fd0, 0.35);
    // мантія — спідниця-конус від пояса донизу
    const robe = cone(0.42, 0.95, robeM, 12);
    robe.position.set(0, -0.4, 0);
    rig.parts.torso.add(robe);
    // капюшон — гострий конус на голові + кільце-комір
    const hood = cone(0.3, 0.45, robeM, 10);
    hood.position.set(0, 0.34, 0.02);
    const hoodTip = sphere(0.05, robeM, 6, 5);
    hoodTip.position.set(0, 0.58, 0.04);
    rig.parts.head.add(hood, hoodTip);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 14), robeM);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.02, 0);
    rig.parts.head.add(collar);
    // зірочки на мантії
    for (let i = 0; i < 3; i++) {
      const star = box(0.06, 0.06, 0.02, trimM);
      star.position.set(rng.range(-0.18, 0.18), rng.range(0.1, 0.4), -0.27);
      star.rotation.z = 0.78;
      rig.parts.torso.add(star);
    }
    // посох у правій руці: довге древко + світний орб
    const staffM = toonMat(0x5a3a22);
    const staff = cylinder(0.035, 0.045, 1.25, staffM, 8);
    staff.position.set(0.04, -0.4, -0.16);
    const orbM = toonMat(0x9b6bff, 0x9b6bff, 1.0);
    const orb = sphere(0.13, orbM, 12, 10);
    orb.position.set(0.04, 0.28, -0.16);
    const orbHalo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 6, 14), trimM);
    orbHalo.position.copy(orb.position);
    orbHalo.rotation.x = 0.6;
    rig.parts.armR.add(staff, orb, orbHalo);
    rig.ztype = 'wizard';
    addZombieWear(rig);
    return rig;
  } else if (type === 'toro') {
    // 🐂 торо: кремезний зомбі-бичок, нахилений уперед, з рогами — готовий до ривка
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.18, belly: 1.5, armsForward: 1.1, headR: 0.26, lean: -0.28,
      skin: 0x6e5a52, shirt: 0x4a3a34, pants: 0x37302a, shoes: 0x232020,
      eyeWhite: 0xffd24a, eyeL: 0.07, eyeR: 0.07, pupilColor: 0xc62828, brow: 0.55,
      bellySkin: true, nose: false, mouth: 'open', teeth: true,
      ears: false, // у торо власні бичачі вуха
    }));
    const hornM = toonMat(0xe8dcc4);   // кістяні роги
    const noseM = toonMat(0x2a2422);
    // велика бичача морда
    const snout = box(0.26, 0.18, 0.16, toonMat(0x5a4a42));
    snout.position.set(0, -0.05, -0.27);
    rig.parts.head.add(snout);
    // ніздрі-кільце
    const nring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 12), toonMat(0xc9b06a, 0x8a6a2a, 0.2));
    nring.position.set(0, -0.1, -0.35);
    nring.rotation.x = Math.PI / 2;
    rig.parts.head.add(nring);
    for (const side of [-1, 1]) {
      const nostril = sphere(0.025, noseM, 5, 4);
      nostril.position.set(side * 0.07, -0.04, -0.35);
      rig.parts.head.add(nostril);
    }
    // 🐂 вигнуті роги
    for (const side of [-1, 1]) {
      const horn = cone(0.06, 0.34, hornM, 7);
      horn.position.set(side * 0.2, 0.22, -0.08);
      horn.rotation.z = side * -1.15;
      horn.rotation.x = -0.35;
      rig.parts.head.add(horn);
      const tip = sphere(0.05, hornM, 6, 5);
      tip.position.set(side * 0.36, 0.34, -0.12);
      rig.parts.head.add(tip);
    }
    // вуха обабіч
    for (const side of [-1, 1]) {
      const ear = box(0.12, 0.07, 0.04, toonMat(0x5a4a42));
      ear.position.set(side * 0.27, 0.06, 0.02);
      ear.rotation.z = side * 0.4;
      rig.parts.head.add(ear);
    }
    // горб на спині (бичача загривок)
    const hump = sphere(0.26, toonMat(0x5a4a42), 10, 8);
    hump.position.set(0, 0.5, 0.16);
    hump.scale.set(1.1, 0.7, 1);
    rig.parts.torso.add(hump);
    rig.ztype = 'toro';
    addZombieWear(rig);
    return rig;
  } else if (type === 'gladiator') {
    // 🛡️ зомбі-гладіатор: кремезний боєць у бронзовому шоломі з гребенем,
    // зі щитом у лівій руці й коротким мечем (гладіусом) у правій.
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.22, belly: 1.35, armsForward: 0.85, headR: 0.24, lean: -0.12,
      skin: 0x7a6354, shirt: 0x8a5a32, pants: 0x6e4a2a, shoes: 0x3a2a1c,
      eyeWhite: 0xffe08a, pupilColor: 0xc62828, brow: 0.5,
      sleeves: 'skin', mouth: 'open', teeth: true, nose: false,
      ears: false, // шолом із нащічниками закриває вуха
    }));
    const bronzeM = toonMat(0xc89b4a, 0x8a6a2a, 0.25);   // бронза/латунь
    const bronzeD = toonMat(0xb0863a);
    const crestM = toonMat(0xc62828);   // багряний кінський гребінь
    const addArmor = (r, separate) => {
      const helmetArmor = new THREE.Group();
      helmetArmor.name = 'helmetArmor';
      const helm = sphere(0.3, bronzeM, 14, 10);
      helm.position.y = 0.2;
      helm.scale.set(1.04, 0.82, 1.04);
      helmetArmor.add(helm);
      const rim = cylinder(0.31, 0.33, 0.06, bronzeD, 14);
      rim.position.y = 0.1;
      helmetArmor.add(rim);
      for (const side of [-1, 1]) {
        const cheek = box(0.07, 0.18, 0.18, bronzeD);
        cheek.position.set(side * 0.26, -0.02, -0.04);
        helmetArmor.add(cheek);
      }
      const nasal = box(0.06, 0.2, 0.06, bronzeD);
      nasal.position.set(0, 0.02, -0.27);
      helmetArmor.add(nasal);
      for (let i = 0; i < 7; i++) {
        const h = 0.26 - Math.abs(i - 3) * 0.04;
        const tuft = box(0.05, h, 0.07, crestM);
        tuft.position.set(0, 0.46, 0.16 - i * 0.05);
        helmetArmor.add(tuft);
      }
      if (separate) bakeGroupMeshes(helmetArmor, { castShadow: true });
      r.parts.head.add(helmetArmor);

      const chestPlate = new THREE.Group();
      chestPlate.name = 'chestPlate';
      const cuirass = box(0.5, 0.5, 0.16, bronzeM);
      cuirass.position.set(0, 0.34, -0.26);
      chestPlate.add(cuirass);
      const pauldron = sphere(0.18, bronzeD, 8, 6);
      pauldron.position.set(0.36, 0.56, 0);
      pauldron.scale.set(1.2, 0.7, 1.2);
      chestPlate.add(pauldron);
      if (separate) bakeGroupMeshes(chestPlate, { castShadow: true });
      r.parts.torso.add(chestPlate);
    };
    // Лише castleKnight тримає броню окремо; звичайний gladiator лишається однодроуколовим.
    if (variant === 'castleKnight') rig._postBake = (r) => addArmor(r, true);
    else addArmor(rig, false);
    // 🛡️ круглий щит (parma) у лівій руці
    const shield = cylinder(0.34, 0.34, 0.07, bronzeD, 16);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, -0.42, -0.18);
    const boss = sphere(0.1, bronzeM, 10, 8);   // умбон у центрі щита
    boss.position.set(0, -0.42, -0.26);
    rig.parts.armL.add(shield, boss);
    // ⚔️ короткий меч (гладіус) у правій руці
    const bladeM = toonMat(0xc9d0d8);
    const blade = box(0.07, 0.62, 0.03, bladeM);
    blade.position.set(0, -0.78, 0);
    const hilt = box(0.16, 0.07, 0.07, toonMat(0x6b4226));
    hilt.position.set(0, -0.46, 0);
    const pommel = sphere(0.06, bronzeD, 8, 6);
    pommel.position.set(0, -0.4, 0);
    rig.parts.armR.add(blade, hilt, pommel);
    rig.ztype = 'gladiator';
    addZombieWear(rig);
    return rig;
  } else if (type === 'samurai') {
    // 🇯🇵 самурай-зомбі: темна броня, пов'язка хачімаки й довга катана.
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.12, belly: 1.02, armsForward: 0.95, headR: 0.24, lean: -0.08,
      skin: 0x8fb56a, shirt: 0x263044, pants: 0x1f2635, shoes: 0x171b24,
      eyeWhite: 0xfff0e0, pupilColor: 0xc62828, brow: 0.55,
      mouth: 'open', teeth: true, nose: false,
    }));
    const armorM = toonMat(0x2d3448, 0x141824, 0.15);
    const redM = toonMat(0xc62828);
    const bladeM = toonMat(0xc9d0d8, 0xffffff, 0.2);
    const headband = box(0.48, 0.07, 0.07, redM);
    headband.position.set(0, 0.22, -0.23);
    rig.parts.head.add(headband);
    const hairM = toonMat(0x1f1713);
    const bun = sphere(0.09, hairM, 8, 6);
    bun.position.set(0, 0.37, 0.08);
    rig.parts.head.add(bun);
    const cuirass = box(0.52, 0.5, 0.14, armorM);
    cuirass.position.set(0, 0.32, -0.27);
    rig.parts.torso.add(cuirass);
    const skirtM = toonMat(0x394150);
    const skirt = box(0.48, 0.34, 0.38, skirtM);
    skirt.position.set(0, -0.18, 0);
    rig.parts.torso.add(skirt);
    const blade = box(0.055, 0.82, 0.025, bladeM);
    blade.position.set(0, -0.86, -0.02);
    blade.rotation.z = -0.12;
    const hilt = box(0.14, 0.07, 0.06, toonMat(0x6b2233));
    hilt.position.set(0, -0.47, 0);
    rig.parts.armR.add(blade, hilt);
    const scabbard = box(0.08, 0.72, 0.06, toonMat(0x2a1717));
    scabbard.position.set(-0.28, -0.05, 0.18);
    scabbard.rotation.z = -0.65;
    rig.parts.torso.add(scabbard);
    rig.ztype = 'samurai';
    addZombieWear(rig);
    return rig;
  } else if (type === 'terracotta') {
    // 🇨🇳 теракотовий воїн-зомбі: обпалена глиняна шкіра, ламельна броня, шолом і спис.
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.14, belly: 1.04, armsForward: 0.95, headR: 0.24, lean: -0.06,
      skin: 0xc08a5a, shirt: 0x9a6a3c, pants: 0x7a5230, shoes: 0x4a3320,
      eyeWhite: 0xffe9b8, pupilColor: 0x3a2a1a, brow: 0.5,
      mouth: 'open', teeth: true, nose: false,
      ears: false, // глиняний шолом закриває вуха
    }));
    const clayM = toonMat(0xb87f4e, 0x8a5a32, 0.12);
    const helmM = toonMat(0x8a5a32, 0x5a3a22, 0.14);
    const bladeM = toonMat(0xc9d0d8, 0xffffff, 0.2);
    // ламельний нагрудник
    const cuirass = box(0.52, 0.5, 0.15, clayM);
    cuirass.position.set(0, 0.32, -0.26);
    rig.parts.torso.add(cuirass);
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c <= 1; c++) {
        const lamel = box(0.15, 0.11, 0.05, clayM);
        lamel.position.set(c * 0.17, 0.46 - r * 0.17, -0.34);
        rig.parts.torso.add(lamel);
      }
    }
    // глиняний шолом із гребенем
    const helm = sphere(0.27, helmM, 10, 8);
    helm.scale.set(1, 0.85, 1);
    helm.position.set(0, 0.16, 0);
    rig.parts.head.add(helm);
    const crest = cone(0.05, 0.16, helmM, 4);
    crest.position.set(0, 0.42, 0.02);
    rig.parts.head.add(crest);
    // спис у правій руці (древко + наконечник)
    const shaft = box(0.05, 0.95, 0.05, toonMat(0x5a3a22));
    shaft.position.set(0, -0.78, 0);
    const tip = cone(0.06, 0.22, bladeM, 6);
    tip.position.set(0, -1.32, 0);
    rig.parts.armR.add(shaft, tip);
    rig.ztype = 'terracotta';
    addZombieWear(rig);
    return rig;
  } else if (type === 'shaman') {
    // 🪬 зомбі-шаман: темна роба з капюшоном, у руці тримає ТОТЕМ безсмертя —
    // золотий стовпчик зі смарагдовим обличчям-гемом; вбитий раз — воскресає.
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.08, belly: 0.85, armsForward: 0.8, lean: -0.06,
      skin: 0x6e7f55, shirt: 0x2a3322, pants: 0x1f261a, shoes: 0x161b12,
      eyeWhite: 0xd8ffcf, eyeL: 0.08, eyeR: 0.08, pupilColor: 0x2fae57, brow: 0.55,
    }));
    const robeM = toonMat(0x2a3322, 0x141a10, 0.18);   // темна роба
    const goldM = toonMat(0xe8c14a, 0xb8902a, 0.4);     // золото тотема
    const goldD = toonMat(0xb8902a);
    const emerM = toonMat(0x2fae57, 0x2fae57, 0.85);    // смарагд (світиться)
    // мантія — спідниця-конус від пояса донизу
    const robe = cone(0.42, 0.96, robeM, 12);
    robe.position.set(0, -0.4, 0);
    rig.parts.torso.add(robe);
    // капюшон — гострий конус на голові + кільце-комір
    const hood = cone(0.31, 0.46, robeM, 10);
    hood.position.set(0, 0.34, 0.02);
    const hoodTip = sphere(0.05, robeM, 6, 5);
    hoodTip.position.set(0, 0.58, 0.04);
    rig.parts.head.add(hood, hoodTip);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 14), robeM);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.02, 0);
    rig.parts.head.add(collar);
    // смарагдові обереги на мантії
    for (let i = 0; i < 3; i++) {
      const gem = box(0.06, 0.06, 0.02, emerM);
      gem.position.set(rng.range(-0.18, 0.18), rng.range(0.1, 0.4), -0.27);
      gem.rotation.z = 0.78;
      rig.parts.torso.add(gem);
    }
    // 🪬 ТОТЕМ БЕЗСМЕРТЯ у правій руці: золотий стовпчик зі смарагдовим обличчям-гемом
    const totemBody = box(0.16, 0.5, 0.13, goldM);
    totemBody.position.set(0.05, -0.5, -0.18);
    const totemHead = box(0.22, 0.2, 0.16, goldM);
    totemHead.position.set(0.05, -0.18, -0.18);
    const totemArms = box(0.34, 0.07, 0.1, goldD);
    totemArms.position.set(0.05, -0.34, -0.18);
    const totemFace = box(0.13, 0.13, 0.02, emerM);
    totemFace.position.set(0.05, -0.18, -0.27);
    const totemGem = sphere(0.07, emerM, 10, 8);
    totemGem.position.set(0.05, 0.0, -0.18);
    rig.parts.armR.add(totemBody, totemArms, totemHead, totemFace, totemGem);
    rig.ztype = 'shaman';
    addZombieWear(rig);
    return rig;
  } else if (type === 'vampire') {
    // 🧛 зомбі-вампір: швидкий нічний хижак. Бліда шкіра, ТЕМНА НАКИДКА за спиною
    // з високим коміром, ЧЕРВОНІ світні очі, прилизане чорне волосся й натяк на ікла.
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.04, belly: 0.82, armsForward: 0.7, lean: -0.12, headR: 0.23,
      skin: 0xd8d3df, shirt: 0x1a1622, pants: 0x14121c, shoes: 0x0e0c14,
      eyeWhite: 0xff5a3c, eyeL: 0.085, eyeR: 0.085, pupilColor: 0xff1a0a, brow: 0.55,
      mouth: 'crooked', teeth: true, nose: false, sleeves: 'shirt',
    }));
    const capeM = toonMat(0x140a14, 0x080308, 0.12);   // майже чорна тканина накидки
    const liningM = toonMat(0x6a0d1f, 0x3a0610, 0.25);  // криваво-червона підкладка
    const hairM = toonMat(0x100c12);                    // прилизане чорне волосся
    const fangM = toonMat(0xfff4ec, 0xfff4ec, 0.15);    // білі ікла
    // НАКИДКА — конус від плечей донизу за спиною (фронт = -Z, тож накидка ззаду = +Z)
    const cape = cone(0.4, 1.1, capeM, 12);
    cape.position.set(0, -0.16, 0.16);
    cape.scale.set(1, 1, 0.55);                         // приплюснута до спини
    cape.rotation.x = -0.12;
    rig.parts.torso.add(cape);
    // червона підкладка — тонший конус трохи попереду тканини
    const lining = cone(0.3, 0.9, liningM, 10);
    lining.position.set(0, -0.18, 0.06);
    lining.scale.set(1, 1, 0.5);
    rig.parts.torso.add(lining);
    // високий стоячий комір накидки за головою (дві трапеції-крила)
    for (const side of [-1, 1]) {
      const collar = box(0.06, 0.34, 0.26, capeM);
      collar.position.set(side * 0.2, 0.18, 0.18);
      collar.rotation.z = side * 0.45;
      collar.rotation.x = -0.25;
      rig.parts.torso.add(collar);
    }
    // прилизане чорне волосся «вдовиний клин» на голові
    const hairCap = sphere(0.26, hairM, 12, 10);
    hairCap.scale.set(1.02, 0.7, 1.04);
    hairCap.position.set(0, 0.18, 0.04);
    rig.parts.head.add(hairCap);
    const widowPeak = cone(0.05, 0.12, hairM, 5);
    widowPeak.rotation.x = Math.PI;
    widowPeak.position.set(0, 0.22, -0.21);
    rig.parts.head.add(widowPeak);
    // двоє іклів під ротом (фронт = -Z)
    for (const side of [-1, 1]) {
      const fang = cone(0.022, 0.075, fangM, 5);
      fang.rotation.x = Math.PI;
      fang.position.set(side * 0.05, -0.12, -0.22);
      rig.parts.head.add(fang);
    }
    rig.ztype = 'vampire';
    addZombieWear(rig);
    return rig;
  } else if (type === 'robot') {
    // 🤖 ЗОМБІ-РОБОТ: важкий бойовий мех. У сталевій кабіні стирчить голова
    // зомбі-пілота (зелена). ОДНА рука = великий МЕЧ, ДРУГА = ГАРМАТА-дуло.
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.7, belly: 1.0, armsForward: 0.35, headR: 0.2, lean: 0,
      skin: 0x5fae4a, shirt: 0x394150, pants: 0x2a313c, shoes: 0x20262e,
      eyeWhite: 0xd8ffcf, eyeL: 0.06, eyeR: 0.06, pupilColor: 0x2fae57, brow: 0.5,
      mouth: 'open', teeth: true, nose: false,
      ears: false, // голова в сталевій кабіні
    }));
    const steelM = toonMat(0x9aa3ad, 0x3a4148, 0.08);  // основний корпус
    const steelD = toonMat(0x5c636b);                  // темна сталь (стики/таз)
    const trimM = toonMat(0xb9c2cc, 0xffffff, 0.12);   // світлі канти
    const warnM = toonMat(0xffb300);                   // попереджувальні смуги
    const visorM = toonMat(0xff3322, 0xff2a18, 0.95);  // світний червоний візор
    // коробчастий корпус-кабіна навколо тулуба пілота
    const chest = box(0.78, 0.7, 0.6, steelM);
    chest.position.set(0, 0.34, -0.04);
    rig.parts.torso.add(chest);
    const chestTrim = box(0.84, 0.1, 0.64, trimM);
    chestTrim.position.set(0, 0.06, -0.04);
    rig.parts.torso.add(chestTrim);
    const warnBand = box(0.62, 0.09, 0.02, warnM);
    warnBand.position.set(0, 0.5, -0.35);
    rig.parts.torso.add(warnBand);
    for (const side of [-1, 1]) {
      const pauldron = box(0.26, 0.26, 0.4, steelD);
      pauldron.position.set(side * 0.46, 0.52, -0.02);
      rig.parts.torso.add(pauldron);
    }
    const pelvis = box(0.7, 0.32, 0.5, steelD);
    pelvis.position.set(0, -0.12, 0);
    rig.parts.torso.add(pelvis);
    for (const side of [-1, 1]) {
      const thigh = box(0.26, 0.5, 0.3, steelM);
      thigh.position.set(0, -0.22, 0);
      const shin = box(0.22, 0.42, 0.26, steelD);
      shin.position.set(0, -0.66, 0);
      const footPlate = box(0.32, 0.16, 0.46, steelM);
      footPlate.position.set(0, -0.9, -0.06);
      rig.parts[side < 0 ? 'legL' : 'legR'].add(thigh, shin, footPlate);
    }
    // кабіна-візор: світна червона смуга на фронті голови (фронт = -Z)
    const helm = box(0.5, 0.42, 0.46, steelM);
    helm.position.set(0, 0.16, 0.02);
    rig.parts.head.add(helm);
    const visor = box(0.46, 0.12, 0.04, visorM);
    visor.position.set(0, 0.18, -0.22);
    rig.parts.head.add(visor);
    const visorTrim = box(0.5, 0.04, 0.04, trimM);
    visorTrim.position.set(0, 0.27, -0.22);
    rig.parts.head.add(visorTrim);
    const antenna = cylinder(0.012, 0.012, 0.3, steelD, 6);
    antenna.position.set(0.18, 0.46, 0.08);
    const antTip = sphere(0.04, visorM, 8, 6);
    antTip.position.set(0.18, 0.62, 0.08);
    rig.parts.head.add(antenna, antTip);
    // 🗡️ ПРАВА рука = великий МЕЧ
    const armCasingR = box(0.2, 0.34, 0.2, steelM);
    armCasingR.position.set(0, -0.34, 0);
    const guard = box(0.34, 0.08, 0.12, steelD);
    guard.position.set(0, -0.62, -0.04);
    const blade = box(0.1, 1.0, 0.04, trimM);
    blade.position.set(0, -1.12, -0.04);
    const bladeTip = cone(0.05, 0.22, trimM, 4);
    bladeTip.position.set(0, -1.73, -0.04);
    rig.parts.armR.add(armCasingR, guard, blade, bladeTip);
    // 🔫 ЛІВА рука = ГАРМАТА-дуло
    const armCasingL = box(0.22, 0.34, 0.22, steelM);
    armCasingL.position.set(0, -0.34, 0);
    const cannon = cylinder(0.14, 0.16, 0.7, steelD, 12);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(0, -0.6, -0.34);
    const muzzle = cylinder(0.17, 0.14, 0.16, steelM, 12);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, -0.6, -0.72);
    const muzzleGlow = sphere(0.1, toonMat(0xffd24a, 0xffd24a, 0.8), 10, 8);
    muzzleGlow.position.set(0, -0.6, -0.78);
    rig.parts.armL.add(armCasingL, cannon, muzzle, muzzleGlow);
    rig.ztype = 'robot';
    return rig;
  } else if (type === 'imp') {
    // 🧟 шкет: дрібний і дуже швидкий зомбі — впізнавано МАЛЕНЬКИЙ (≈0.66 зросту),
    // велика голова й вирячені очі надають хижого «дитячого» вигляду
    rig = makeHumanoid(Object.assign(common, {
      scale: 0.66, belly: 0.78, armsForward: 1.5, headR: 0.3, lean: -0.18,
      eyeWhite: 0xfff0a0, eyeL: 0.1, eyeR: 0.1, pupilColor: 0xc62828, brow: 0.2,
    }));
    rig.ztype = 'imp';
    addZombieWear(rig);
    return rig;
  } else if (type === 'splitter') {
    // 🪓 розділювач: кремезний зеленошкірий здоровань із важким тесаком і шрамом-швом посередині
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.3, belly: 1.6, armsForward: 1.1, headR: 0.24,
      skin: 0x7bbf5a, shirt: 0x3f6e3a, pants: 0x2e3a2a,
      eyeL: 0.06, eyeR: 0.08, brow: 0.55, bellySkin: true,
    }));
    // тесак у правій руці (руків'я + широке лезо)
    const handleM = toonMat(0x5a3b22);
    const bladeM = toonMat(0xcfd6de, 0x9aa6b2, 0.3);
    const handle = box(0.06, 0.42, 0.06, handleM);
    handle.position.set(0, -0.66, -0.12);
    const blade = box(0.34, 0.3, 0.05, bladeM);
    blade.position.set(0, -0.9, -0.12);
    rig.parts.armR.add(handle, blade);
    // «шов» по тулубу — натяк, що зомбі розколеться
    const seamM = toonMat(0x2e4a24);
    const seam = box(0.05, 0.5, 0.34, seamM);
    seam.position.set(0, 0.1, 0);
    rig.parts.torso.add(seam);
    rig.ztype = 'splitter';
    addZombieWear(rig);
    return rig;
  } else if (type === 'exploder') {
    // 💥 підривник: худий, прудкий, з роздутим світним «зарядом» на пузі (миготить перед вибухом)
    rig = makeHumanoid(Object.assign(common, {
      scale: 0.98, belly: 0.9, armsForward: 1.5, lean: -0.34,
      skin: 0xd08a4a, shirt: 0x6a3320, pants: 0x33241a,
      eyeWhite: 0xffd0a0, eyeL: 0.09, eyeR: 0.09, pupilColor: 0xc62828, brow: 0.35,
      mouth: 'open', teeth: true,
    }));
    // мідні «дужки» навколо заряду — печуться разом з тілом (не анімуються)
    const ringM = toonMat(0x8a5a2a);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 6, 12), ringM);
    cage.position.set(0, 0.02, -0.2);
    rig.parts.torso.add(cage);
    // світний заряд-бомба на пузі — ОКРЕМИЙ меш ПІСЛЯ запікання (як нагрудник броньовика),
    // щоб zombies.js міг знайти його за іменем і миготіти перед вибухом.
    rig._postBake = (r) => {
      const coreM = toonMat(0xff5a2a, 0xff2a00, 0.9);
      const core = sphere(0.24, coreM, 12, 10);
      core.name = 'bombCore';
      core.position.set(0, 0.02, -0.24);
      r.parts.torso.add(core);
    };
    rig.ztype = 'exploder';
    addZombieWear(rig);
    return rig;
  } else { // walker
    rig = makeHumanoid(Object.assign(common, {
      scale: 1.0, belly: 1.05, armsForward: 1.35,
    }));
  }
  // скуйовджене волосся-пасма
  const hairM = toonMat(0x3f5e30);
  const nTufts = rng.int(2, 4);
  for (let i = 0; i < nTufts; i++) {
    const tuft = box(0.07, 0.16, 0.07, hairM);
    tuft.position.set(rng.range(-0.15, 0.15), 0.36, rng.range(-0.12, 0.12));
    tuft.rotation.set(rng.range(-0.5, 0.5), 0, rng.range(-0.5, 0.5));
    rig.parts.head.add(tuft);
  }
  // латка на сорочці
  if (rng.chance(0.5)) {
    const patch = box(0.12, 0.12, 0.03, toonMat(0xc9a86a));
    patch.position.set(rng.range(-0.1, 0.1), 0.35, -0.26 * rig.spec.belly);
    patch.rotation.z = rng.range(-0.4, 0.4);
    rig.parts.torso.add(patch);
  }
  rig.ztype = type;
  addZombieWear(rig);
  return rig;
}

const BOSS_SPECS = {
  king: {
    skin: 0x5da045, shirt: 0x6b3548, pants: 0x3a3344, shoes: 0x2e2620,
    eyeWhite: 0xffd24a, pupilColor: 0xc62828, browColor: 0x2e4620,
  },
  frost: {
    skin: 0x8fd0d8, shirt: 0x3a5a8c, pants: 0x2e3a55, shoes: 0x223044,
    eyeWhite: 0xd9f4ff, pupilColor: 0x1a4a8a, browColor: 0x2e4a60,
  },
  iron: {
    skin: 0x9aa3ad, shirt: 0x4a5160, pants: 0x37404f, shoes: 0x2a3138,
    eyeWhite: 0xffb84a, pupilColor: 0xb33a1e, browColor: 0x37404f,
  },
  chef: {
    skin: 0x9fce62, shirt: 0xf2efe4, pants: 0x46506b, shoes: 0x2e2620,
    eyeWhite: 0xfff4d6, pupilColor: 0x6e3a1a, browColor: 0x5a4030,
  },
  // 🇹🇷 Паша Кебаб: оксамитовий жилет, феска і шампур
  sultan: {
    skin: 0x7eb054, shirt: 0x8c2f3e, pants: 0x3a3050, shoes: 0x2e2620,
    eyeWhite: 0xffe9b8, pupilColor: 0x8a4a1a, browColor: 0x3a2a20,
  },
  // 🇪🇬 Фараон Тут-Анх-Зомб: бинти і золото
  pharaoh: {
    skin: 0xb8c49a, shirt: 0xe8e0cc, pants: 0xd9d2bc, shoes: 0xc9b88a,
    eyeWhite: 0x9be8ff, pupilColor: 0x1a6a8a, browColor: 0x8a6a2a,
  },
  // 🇪🇸 Матадор-зомбі: бичача шкура, золотий «traje de luces» (костюм світла)
  matador: {
    skin: 0x6e5a52, shirt: 0xffd23f, pants: 0xc62828, shoes: 0x2a2220,
    eyeWhite: 0xffd24a, pupilColor: 0xc62828, browColor: 0x2e2620,
  },
  // 🇮🇹 Цезар-зомбі (бос Італії): бронзова кіраса, багряна туніка, золото імператора
  gladiator: {
    skin: 0x7a6354, shirt: 0x8c2f3e, pants: 0xc89b4a, shoes: 0x3a2a1c,
    eyeWhite: 0xffe08a, pupilColor: 0xc62828, browColor: 0x2e2620,
  },
  // 🇯🇵 Сумо-зомбі (бос Японії): рожево-засмагла шкіра рікісі, маваші-пояс, тьонмаге
  sumo: {
    skin: 0xd9a48f, shirt: 0x6b2233, pants: 0x2e2838, shoes: 0x2a2220,
    eyeWhite: 0xfff0e0, pupilColor: 0x3a2a20, browColor: 0x2e2620,
  },
  // 🦖 Зомбі-тиранозавр (фінал): луската зелень, кістяні пластини, гнила паща
  rex: {
    skin: 0x4e7a3a, shirt: 0x3a5a2c, pants: 0x2e4622, shoes: 0x23381c,
    eyeWhite: 0xffe24a, pupilColor: 0xc62828, browColor: 0x24381c,
  },
  // 🇨🇳 Теракотовий Імператор (фінал кампанії): глиняна шкіра, нефритово-золота імператорська броня
  emperor: {
    skin: 0xc08a5a, shirt: 0x2f6b4a, pants: 0x8a2f2f, shoes: 0x5a3a22,
    eyeWhite: 0xffe9b8, pupilColor: 0x3a2a1a, browColor: 0x4a2e1c,
  },
  // 🧪 Мега-Слизняк (фінал Глави 3): весела напівпрозора зелена клякса в окулярах
  slime: {
    skin: 0x5fe07a, shirt: 0x3aa858, pants: 0x2e8a46, shoes: 0x246e38,
    eyeWhite: 0xffffff, pupilColor: 0x1a3a22, browColor: 0x2e6238,
  },
  // 🌍 Світовий бос: заражений реактором мутант
  radiation: {
    skin: 0x78c957, shirt: 0x263b26, pants: 0x31422e, shoes: 0x222820,
    eyeWhite: 0xd6ff5a, pupilColor: 0x0b3614, browColor: 0x13351a,
  },
  // 🌍 Світовий бос: крижаний командир
  iceGeneral: {
    skin: 0xa8e8ff, shirt: 0x244a7a, pants: 0x1f304f, shoes: 0x17243c,
    eyeWhite: 0xf0fbff, pupilColor: 0x0f4a9e, browColor: 0x224a66,
  },
  // 🌍 Світовий бос: важкий механічний титан
  mechTitan: {
    skin: 0x9aa3ad, shirt: 0x3b4656, pants: 0x252d38, shoes: 0x171d25,
    eyeWhite: 0xffd24a, pupilColor: 0xff3a1e, browColor: 0x151a22,
  },
};

export function makeBoss(style = 'king', localActor = null) {
  if (style === true) style = 'frost'; // сумісність зі старим прапорцем frost
  if (!BOSS_SPECS[style]) style = 'king';
  const template = localActor || (style === 'king' && castTemplate('king'));
  if (template) {
    const boss = cloneRig(template);
    updateRig(boss, 0);
    return boss;
  }
  const colors = BOSS_SPECS[style];
  const rig = makeHumanoid(Object.assign({
    scale: 2.7, belly: 1.7, armsForward: 0.9, headR: 0.24,
    eyeL: 0.075, eyeR: 0.075,
    mouth: 'open', teeth: true, brow: 0.45,
    bellySkin: style !== 'iron', sleeves: 'skin', nose: false,
    ears: false, // у босів свій головний декор — вушка конфліктували б
  }, colors));
  if (style === 'chef') {
    // ковпак шеф-кухаря замість корони
    const hatM = toonMat(0xf7f4ea);
    const hatBand = cylinder(0.2, 0.22, 0.12, hatM, 12);
    hatBand.position.set(0, 0.36, 0);
    const hatTop = sphere(0.24, hatM, 12, 9);
    hatTop.position.set(0, 0.52, 0);
    hatTop.scale.set(1, 0.85, 1);
    const hatPuff = sphere(0.13, hatM, 8, 6);
    hatPuff.position.set(0.14, 0.58, 0.05);
    rig.parts.head.add(hatBand, hatTop, hatPuff);
    // вуса
    const mouM = toonMat(0x5a4030);
    for (const side of [-1, 1]) {
      const mou = box(0.12, 0.04, 0.03, mouM);
      mou.position.set(side * 0.09, 0.06, -0.21);
      mou.rotation.z = side * 0.35;
      rig.parts.head.add(mou);
    }
    // фартух з плямою
    const apron = box(0.62, 0.55, 0.04, toonMat(0xf2efe4));
    apron.position.set(0, 0.28, -0.44);
    const stain = sphere(0.09, toonMat(0xc9605a), 8, 6);
    stain.position.set(0.1, 0.32, -0.47);
    stain.scale.set(1, 1.3, 0.3);
    rig.parts.torso.add(apron, stain);
    // багет у руці
    const baguetteM = toonMat(0xd9a35e);
    const baguette = capsule(0.07, 0.55, baguetteM, 4, 8);
    baguette.position.set(0, -0.62, 0);
    rig.parts.armL.add(baguette);
  } else if (style === 'sultan') {
    // 🍢 феска з китицею
    const fezM = toonMat(0xb4262f);
    const fez = cylinder(0.2, 0.24, 0.22, fezM, 12);
    fez.position.set(0, 0.42, 0);
    fez.rotation.z = 0.1;
    const tassel = sphere(0.06, toonMat(0xffd23f), 6, 5);
    tassel.position.set(0.16, 0.5, 0);
    rig.parts.head.add(fez, tassel);
    // закручені вуса
    const mouM = toonMat(0x2e2620);
    for (const side of [-1, 1]) {
      const mou = box(0.14, 0.045, 0.03, mouM);
      mou.position.set(side * 0.1, 0.05, -0.21);
      mou.rotation.z = side * 0.55;
      const curl = sphere(0.035, mouM, 6, 5);
      curl.position.set(side * 0.18, 0.1, -0.21);
      rig.parts.head.add(mou, curl);
    }
    // золотий пояс-кушак і жилет
    const sash = box(0.66, 0.16, 0.5, toonMat(0xffd23f, 0xcc8800, 0.2));
    sash.position.set(0, 0.06, 0);
    rig.parts.torso.add(sash);
    // 🍢 величезний шампур із шматками кебаба в руці
    const skewer = cylinder(0.035, 0.035, 1.05, toonMat(0x9aa3ad), 6);
    skewer.position.set(0, -0.62, 0);
    const meatM = toonMat(0xa85636);
    for (let i = 0; i < 3; i++) {
      const meat = sphere(0.1, meatM, 8, 6);
      meat.position.set(0, -0.45 - i * 0.22, 0);
      meat.scale.set(1, 0.8, 1);
      rig.parts.armL.add(meat);
    }
    rig.parts.armL.add(skewer);
  } else if (style === 'pharaoh') {
    // 👑 немес — смугаста хустка фараона
    const nemesM = toonMat(0x3f7fc4);
    const goldM = toonMat(0xffd23f, 0xcc8800, 0.3);
    const hood = sphere(0.3, nemesM, 12, 9);
    hood.position.set(0, 0.28, 0.04);
    hood.scale.set(1.05, 0.85, 1.1);
    rig.parts.head.add(hood);
    for (const side of [-1, 1]) {
      const flap = box(0.16, 0.42, 0.07, nemesM);
      flap.position.set(side * 0.22, 0.0, 0.0);
      flap.rotation.z = side * 0.12;
      rig.parts.head.add(flap);
    }
    const band = box(0.45, 0.09, 0.3, goldM);
    band.position.set(0, 0.34, -0.12);
    rig.parts.head.add(band);
    // золота кобра на чолі
    const cobra = cone(0.045, 0.16, goldM, 6);
    cobra.position.set(0, 0.44, -0.22);
    rig.parts.head.add(cobra);
    // бинти мумії поверх тіла
    const wrapM = toonMat(0xd9d2bc);
    for (let i = 0; i < 3; i++) {
      const wrap = box(0.58, 0.07, 0.5, wrapM);
      wrap.position.set(0, 0.05 + i * 0.22, 0);
      wrap.rotation.y = (i % 2 ? 0.18 : -0.14);
      rig.parts.torso.add(wrap);
    }
    // золотий комір-усех
    const collar = cylinder(0.34, 0.42, 0.1, goldM, 12);
    collar.position.set(0, 0.62, 0);
    rig.parts.torso.add(collar);
    // посох-анкх у руці
    const staff = cylinder(0.03, 0.03, 1.0, goldM, 6);
    staff.position.set(0, -0.6, 0);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.03, 6, 12), goldM);
    loop.position.set(0, -1.12, 0);
    rig.parts.armL.add(staff, loop);
  } else if (style === 'matador') {
    // 🐂 МАТАДОР-ЗОМБІ: велетенський зомбі-бик у золотому костюмі тореадора
    const hornM = toonMat(0xe8dcc4);
    const goldM = toonMat(0xffd23f, 0xcc8800, 0.3);
    const capeM = toonMat(0xc62828);   // червоний плащ-мулета
    // величезні бичачі роги
    for (const side of [-1, 1]) {
      const horn = cone(0.1, 0.5, hornM, 8);
      horn.position.set(side * 0.24, 0.34, -0.06);
      horn.rotation.z = side * -1.1;
      horn.rotation.x = -0.3;
      rig.parts.head.add(horn);
      const tip = sphere(0.08, hornM, 7, 6);
      tip.position.set(side * 0.46, 0.5, -0.1);
      rig.parts.head.add(tip);
    }
    // бичача морда + ніздряне кільце
    const snout = box(0.3, 0.2, 0.18, toonMat(0x5a4a42));
    snout.position.set(0, -0.04, -0.27);
    rig.parts.head.add(snout);
    const nring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), goldM);
    nring.position.set(0, -0.1, -0.37);
    nring.rotation.x = Math.PI / 2;
    rig.parts.head.add(nring);
    // montera — чорний капелюх тореадора
    const hat = sphere(0.26, toonMat(0x2a2620), 14, 10);
    hat.position.set(0, 0.34, 0);
    hat.scale.set(1, 0.8, 1.05);
    rig.parts.head.add(hat);
    for (const side of [-1, 1]) {
      const bobble = sphere(0.1, toonMat(0x2a2620), 8, 6);
      bobble.position.set(side * 0.26, 0.34, 0);
      rig.parts.head.add(bobble);
    }
    // золота вишивка на куртці (traje de luces) + еполети
    for (const side of [-1, 1]) {
      const epaulet = sphere(0.16, goldM, 8, 6);
      epaulet.position.set(side * 0.34, 0.5, 0);
      epaulet.scale.set(1, 0.6, 1);
      rig.parts.torso.add(epaulet);
    }
    for (let i = 0; i < 3; i++) {
      const braid = box(0.4, 0.05, 0.02, goldM);
      braid.position.set(0, 0.42 - i * 0.18, -0.3);
      rig.parts.torso.add(braid);
    }
    // червоний кушак
    const sash = box(0.6, 0.16, 0.5, capeM);
    sash.position.set(0, 0.0, 0);
    rig.parts.torso.add(sash);
    // 🔴 червоний плащ-мулета на лівій руці
    const cape = box(0.55, 0.85, 0.05, capeM);
    cape.position.set(0, -0.5, 0.05);
    cape.rotation.x = 0.12;
    rig.parts.armL.add(cape);
    // 🗡️ бандерилья (прикрашений дротик) у правій руці
    const dartM = toonMat(0x8a6a3a);
    const dart = cylinder(0.025, 0.025, 0.9, dartM, 6);
    dart.position.set(0, -0.6, 0);
    const dartTip = cone(0.05, 0.14, toonMat(0xb0b0b8), 6);
    dartTip.position.set(0, -1.08, 0);
    dartTip.rotation.x = Math.PI;
    for (const c of [0xc62828, 0xffd23f]) {
      const ribbon = box(0.12, 0.18, 0.02, toonMat(c));
      ribbon.position.set(c === 0xc62828 ? -0.07 : 0.07, -0.1, 0);
      rig.parts.armR.add(ribbon);
    }
    rig.parts.armR.add(dart, dartTip);
  } else if (style === 'gladiator') {
    // 👑 ЦЕЗАР-ЗОМБІ: велетенський зомбі-імператор-гладіатор у бронзовій кірасі,
    // зі шоломом-гребенем, лавровим вінком і великим списом-пілумом.
    const bronzeM = toonMat(0xc89b4a, 0x8a6a2a, 0.3);
    const bronzeD = toonMat(0xb0863a);
    const goldM = toonMat(0xffd23f, 0xcc8800, 0.3);
    const crestM = toonMat(0xc62828);     // багряний гребінь
    const laurelM = toonMat(0x57a83e);    // лавровий вінок
    // 🪖 величезний бронзовий шолом
    const helm = sphere(0.34, bronzeM, 16, 12);
    helm.position.y = 0.2;
    helm.scale.set(1.05, 0.86, 1.05);
    rig.parts.head.add(helm);
    const rim = cylinder(0.36, 0.38, 0.07, bronzeD, 16);
    rim.position.y = 0.08;
    rig.parts.head.add(rim);
    const nasal = box(0.07, 0.24, 0.07, bronzeD);
    nasal.position.set(0, 0.0, -0.31);
    rig.parts.head.add(nasal);
    // 🔺 високий поздовжній гребінь (crista)
    for (let i = 0; i < 9; i++) {
      const h = 0.4 - Math.abs(i - 4) * 0.05;
      const tuft = box(0.06, h, 0.09, crestM);
      tuft.position.set(0, 0.56, 0.22 - i * 0.055);
      rig.parts.head.add(tuft);
    }
    // 🌿 лавровий вінок поверх шолома (золото імперії)
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 6, 16), laurelM);
    wreath.rotation.x = Math.PI / 2 - 0.1;
    wreath.position.y = 0.28;
    rig.parts.head.add(wreath);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const leaf = box(0.07, 0.04, 0.12, laurelM);
      leaf.position.set(Math.cos(a) * 0.33, 0.3, Math.sin(a) * 0.33);
      leaf.rotation.y = -a;
      rig.parts.head.add(leaf);
    }
    // бронзова мускульна кіраса з золотим орлом (aquila)
    const cuirass = box(0.66, 0.6, 0.16, bronzeM);
    cuirass.position.set(0, 0.36, -0.4);
    rig.parts.torso.add(cuirass);
    const eagle = box(0.22, 0.22, 0.05, goldM);
    eagle.position.set(0, 0.42, -0.49);
    eagle.rotation.z = 0.78;
    rig.parts.torso.add(eagle);
    // багряний імператорський плащ (палудаментум) за спиною
    const cloak = box(0.74, 1.0, 0.06, crestM);
    cloak.position.set(0, 0.1, 0.44);
    rig.parts.torso.add(cloak);
    // золоті наплічники-фібули
    for (const side of [-1, 1]) {
      const fib = sphere(0.14, goldM, 8, 6);
      fib.position.set(side * 0.4, 0.62, 0.1);
      rig.parts.torso.add(fib);
    }
    // птеруги (шкіряні смуги спідниці-броні)
    for (let i = -2; i <= 2; i++) {
      const strip = box(0.14, 0.34, 0.05, toonMat(0x8a5a32));
      strip.position.set(i * 0.16, -0.18, -0.34);
      rig.parts.torso.add(strip);
    }
    // 🔱 великий спис-пілум у правій руці
    const spearM = toonMat(0x8a6a3a);
    const shaft = cylinder(0.05, 0.05, 1.6, spearM, 8);
    shaft.position.set(0, -0.5, 0);
    const tip = cone(0.09, 0.32, toonMat(0xc9d0d8), 8);
    tip.position.set(0, -1.4, 0);
    tip.rotation.x = Math.PI;
    rig.parts.armR.add(shaft, tip);
    // 🛡️ великий прямокутний щит (scutum) у лівій руці
    const scutum = box(0.55, 0.85, 0.08, crestM);
    scutum.position.set(0, -0.5, -0.16);
    const scBoss = sphere(0.12, goldM, 10, 8);
    scBoss.position.set(0, -0.5, -0.24);
    rig.parts.armL.add(scutum, scBoss);
  } else if (style === 'sumo') {
    // 🇯🇵 СУМО-ЗОМБІ: велетень-рікісі. Пузо вже задано belly:1.7; підсилюємо торс
    // і вішаємо маваші-пояс (лобовий «щит» у стилі щитоносця, але суто візуальний).
    rig.parts.torso.scale.set(1.22, 1.04, 1.22);
    const hairM = toonMat(0x2a221c);
    const bun = sphere(0.1, hairM, 10, 8); bun.position.set(0, 0.4, 0.02);
    const knot = cylinder(0.04, 0.05, 0.12, hairM, 8); knot.position.set(0, 0.34, 0.08); knot.rotation.x = 0.5;
    rig.parts.head.add(bun, knot);
    for (const side of [-1, 1]) {
      const cheek = sphere(0.11, toonMat(0xd9a48f), 8, 6); // пухкі щоки
      cheek.position.set(side * 0.16, -0.04, -0.14);
      rig.parts.head.add(cheek);
    }
    const beltM = toonMat(0x6b2233, 0x3a121c, 0.2);
    const belt = box(0.78, 0.34, 0.62, beltM); belt.position.set(0, -0.18, 0); // маваші-пояс
    rig.parts.torso.add(belt);
    for (let i = -2; i <= 2; i++) {
      const cord = box(0.05, 0.3, 0.04, toonMat(0xe8c84a)); // сагарі — золоті шнури спереду
      cord.position.set(i * 0.13, -0.42, -0.32);
      rig.parts.torso.add(cord);
    }
  } else if (style === 'rex') {
    // 🦖 ЗОМБІ-ТИРАНОЗАВР: гуманоїд-база з рептильною мордою, спинними пластинами,
    // хвостом і крихітними лапками. Скелет/анімації переюзані (бос-charger б'є й розганяється).
    const scaleM = toonMat(0x4e7a3a);
    const boneM = toonMat(0xe8dcc4);
    // видовжена паща із зубами (-Z — перед)
    const snout = box(0.34, 0.2, 0.34, scaleM);
    snout.position.set(0, -0.05, -0.26);
    rig.parts.head.add(snout);
    for (let i = -1; i <= 1; i++) {
      const tooth = cone(0.03, 0.1, boneM, 5);
      tooth.position.set(i * 0.09, -0.14, -0.4);
      tooth.rotation.x = Math.PI;
      rig.parts.head.add(tooth);
    }
    // гребінь на голові + кісткові пластини вздовж спини (+Z — спина)
    const crest = cone(0.06, 0.14, boneM, 4);
    crest.position.set(0, 0.4, 0.16);
    rig.parts.head.add(crest);
    for (let i = 0; i < 4; i++) {
      const plate = cone(0.09 - i * 0.012, 0.2, boneM, 4);
      plate.position.set(0, 0.52 - i * 0.3, 0.34);
      plate.rotation.x = -0.5;
      rig.parts.torso.add(plate);
    }
    // хвіст: звужувані сегменти позаду й донизу
    let ty = -0.2, tz = 0.42;
    for (let i = 0; i < 5; i++) {
      const seg = box(0.22 - i * 0.035, 0.2 - i * 0.03, 0.26, scaleM);
      seg.position.set(0, ty, tz);
      rig.parts.torso.add(seg);
      tz += 0.22; ty -= 0.05;
    }
    // крихітні лапки тиранозавра
    rig.parts.armL.scale.set(0.55, 0.55, 0.55);
    rig.parts.armR.scale.set(0.55, 0.55, 0.55);
  } else if (style === 'emperor') {
    // 🇨🇳 ТЕРАКОТОВИЙ ІМПЕРАТОР: глиняний воїн-владар. Ламельна броня з обпаленої глини,
    // імператорська корона мяньгуань (дошка зі звисами-перлами), нефритовий цзянь-меч.
    const clayM = toonMat(0xc08a5a, 0x8a5a32, 0.12);
    const jadeM = toonMat(0x2f8a5a, 0x14502e, 0.18);
    const goldM = toonMat(0xffc933, 0xffa000, 0.25);
    const bladeM = toonMat(0x7fd9a0, 0xc9f5d8, 0.22);
    // ламельний нагрудник із глиняних пластин
    const cuirass = box(0.6, 0.56, 0.16, clayM);
    cuirass.position.set(0, 0.34, -0.26);
    rig.parts.torso.add(cuirass);
    for (let r = 0; r < 3; r++) {
      for (let c = -1; c <= 1; c++) {
        const lamel = box(0.16, 0.12, 0.05, clayM);
        lamel.position.set(c * 0.18, 0.5 - r * 0.18, -0.35);
        rig.parts.torso.add(lamel);
      }
    }
    // нефритовий нагрудний диск
    const disc = cylinder(0.11, 0.11, 0.04, jadeM, 12);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(0, 0.34, -0.36);
    rig.parts.torso.add(disc);
    // корона мяньгуань: пласка дошка + золотий обідок
    const band = cylinder(0.16, 0.17, 0.1, goldM, 10);
    band.position.set(0, 0.42, 0);
    rig.parts.head.add(band);
    const board = box(0.5, 0.05, 0.34, toonMat(0x1f2530, 0x0e1218, 0.1));
    board.position.set(0, 0.52, -0.04);
    rig.parts.head.add(board);
    // звиси-перли (лю) спереду й позаду дошки
    for (const dz of [-0.16, 0.16]) {
      for (let i = -2; i <= 2; i++) {
        const bead = sphere(0.022, goldM, 6, 5);
        bead.position.set(i * 0.1, 0.43, dz + (dz < 0 ? -0.02 : 0.02));
        rig.parts.head.add(bead);
      }
    }
    // нефритовий цзянь-меч у правій руці
    const blade = box(0.07, 0.78, 0.03, bladeM);
    blade.position.set(0, -0.84, -0.02);
    const guard = box(0.18, 0.05, 0.07, goldM);
    guard.position.set(0, -0.44, 0);
    const grip = box(0.07, 0.16, 0.07, toonMat(0x5a3a22));
    grip.position.set(0, -0.34, 0);
    const pommel = sphere(0.05, jadeM, 8, 6);
    pommel.position.set(0, -0.25, 0);
    rig.parts.armR.add(blade, guard, grip, pommel);
    // глиняні наплічники-ламелі
    for (const side of [-1, 1]) {
      const pad = box(0.22, 0.16, 0.26, clayM);
      pad.position.set(0.4 * side, 1.56, 0);
      rig.body.add(pad);
    }
  } else if (style === 'slime') {
    // 🧪 МЕГА-СЛИЗНЯК: велика напівпрозора зелена крапля-тіло на скелеті боса.
    // Кумедна клякса в окулярах — весела, НЕ страшна. Капають краплі слизу.
    const jellyM = new THREE.MeshToonMaterial({
      color: 0x5fe07a, emissive: 0x2ecf5a, emissiveIntensity: 0.55,
      transparent: true, opacity: 0.72, depthWrite: false,
    });
    const dripM = toonMat(0x66ff8a, 0x2ecf5a, 0.5);
    // велике напівпрозоре тіло-крапля поверх торса
    const blob = sphere(0.62, jellyM, 18, 14);
    blob.position.set(0, 0.32, 0);
    blob.scale.set(1.15, 1.3, 1.05);
    rig.parts.torso.add(blob);
    // менша краплина-«голова» зверху (окуляри чіпляємо на неї нижче через rig.parts.head)
    const dome = sphere(0.34, jellyM, 16, 12);
    dome.position.set(0, 0.05, 0);
    dome.scale.set(1.1, 1.15, 1.05);
    rig.parts.head.add(dome);
    // обличчя — НА САМОМУ ТІЛІ-краплі (слизень = клякса з лицем на пузі), і воно
    // МУСИТЬ стирчати назовні краплі (r≈0.71 після scale) — інакше напівпрозорий
    // слиз його ковтає і бос читається як нудна зелена куля (зловлено скріншотом)
    const eyeM = toonMat(0xffffff, 0xffffff, 0.25);
    const pupilM = toonMat(0x18251c);
    const frameM = toonMat(0x2e3a30);
    for (const side of [-1, 1]) {
      // великі білі очі, що випинаються з краплі
      const eye = sphere(0.2, eyeM, 12, 10);
      eye.position.set(0.26 * side, 0.6, -0.5);
      rig.parts.torso.add(eye);
      const pupil = sphere(0.08, pupilM, 8, 6);
      pupil.position.set(0.26 * side, 0.6, -0.68);
      rig.parts.torso.add(pupil);
      // кругла оправа окулярів вченого — ПОВЕРХ очей
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.035, 6, 16), frameM);
      ring.position.set(0.26 * side, 0.6, -0.62);
      rig.parts.torso.add(ring);
    }
    const bridge = box(0.16, 0.04, 0.04, frameM);
    bridge.position.set(0, 0.6, -0.66);
    rig.parts.torso.add(bridge);
    // широка добродушна усмішка
    const smile = box(0.42, 0.08, 0.06, pupilM);
    smile.position.set(0, 0.22, -0.62);
    rig.parts.torso.add(smile);
    // краплі слизу, що стікають по тілу
    for (const [dx, dy, dz] of [[-0.4, -0.1, -0.2], [0.42, 0.0, -0.15], [-0.2, -0.3, 0.3], [0.3, -0.35, 0.1]]) {
      const drip = sphere(0.08, dripM, 8, 6);
      drip.position.set(dx, dy, dz);
      drip.scale.set(1, 1.5, 1);
      rig.parts.torso.add(drip);
    }
    // калюжка слизу біля ніг
    const puddle = cylinder(0.5, 0.5, 0.04, dripM, 16);
    puddle.position.set(0, -0.02, 0);
    rig.body.add(puddle);
  } else if (style === 'radiation') {
    const toxicM = toonMat(0x79ff4d, 0x39ff18, 0.9);
    const darkM = toonMat(0x1f2a22);
    const metalM = toonMat(0x56636a, 0x1a2226, 0.15);
    const mask = box(0.36, 0.18, 0.12, darkM);
    mask.position.set(0, 0.03, -0.28);
    rig.parts.head.add(mask);
    for (const side of [-1, 1]) {
      const filter = cylinder(0.06, 0.07, 0.14, metalM, 8);
      filter.position.set(side * 0.17, -0.02, -0.34);
      filter.rotation.x = Math.PI / 2;
      rig.parts.head.add(filter);
      const eye = sphere(0.08, toxicM, 10, 8);
      eye.position.set(side * 0.1, 0.2, -0.24);
      rig.parts.head.add(eye);
    }
    const tankM = toonMat(0x5d6f62, 0x39ff18, 0.15);
    const tank = cylinder(0.18, 0.18, 0.62, tankM, 12);
    tank.position.set(0, 0.22, 0.5);
    tank.rotation.x = Math.PI / 2;
    rig.parts.torso.add(tank);
    const symbol = new THREE.Group();
    const disk = cylinder(0.16, 0.16, 0.035, toxicM, 18);
    disk.rotation.x = Math.PI / 2;
    symbol.add(disk);
    for (let i = 0; i < 3; i++) {
      const blade = box(0.06, 0.2, 0.03, darkM);
      blade.position.y = 0.08;
      blade.rotation.z = i * 2.094;
      symbol.add(blade);
    }
    symbol.position.set(0, 0.38, -0.48);
    rig.parts.torso.add(symbol);
    for (const side of [-1, 1]) {
      const claw = cone(0.08, 0.22, toxicM, 6);
      claw.position.set(0, -0.72, -0.04);
      claw.rotation.x = Math.PI;
      rig.parts[side < 0 ? 'armL' : 'armR'].add(claw);
    }
  } else if (style === 'iceGeneral') {
    const iceM = toonMat(0xcdf6ff, 0x80ddff, 0.65);
    const blueM = toonMat(0x2f6fb0, 0x163a78, 0.2);
    const silverM = toonMat(0xb8d4e8, 0x6dbce8, 0.18);
    const helm = sphere(0.34, silverM, 16, 12);
    helm.position.y = 0.2;
    helm.scale.set(1.05, 0.86, 1.05);
    rig.parts.head.add(helm);
    for (const side of [-1, 1]) {
      const horn = cone(0.08, 0.42, iceM, 7);
      horn.position.set(side * 0.24, 0.34, -0.02);
      horn.rotation.z = side * -0.95;
      horn.rotation.x = -0.25;
      rig.parts.head.add(horn);
    }
    const crest = box(0.12, 0.5, 0.12, iceM);
    crest.position.set(0, 0.55, 0.08);
    crest.rotation.x = 0.35;
    rig.parts.head.add(crest);
    const breast = box(0.68, 0.58, 0.14, blueM);
    breast.position.set(0, 0.35, -0.43);
    rig.parts.torso.add(breast);
    for (let i = -2; i <= 2; i++) {
      const shard = cone(0.055, 0.28, iceM, 6);
      shard.position.set(i * 0.13, 0.78 - Math.abs(i) * 0.04, -0.4);
      rig.parts.torso.add(shard);
    }
    const sword = box(0.09, 1.05, 0.04, iceM);
    sword.position.set(0, -0.86, -0.02);
    const guard = box(0.28, 0.06, 0.08, silverM);
    guard.position.set(0, -0.4, 0);
    rig.parts.armR.add(sword, guard);
    const shield = cylinder(0.26, 0.26, 0.08, iceM, 6);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0, -0.48, -0.2);
    rig.parts.armL.add(shield);
  } else if (style === 'mechTitan') {
    const steelM = toonMat(0x687482, 0x202a34, 0.16);
    const darkM = toonMat(0x202832);
    const warnM = toonMat(0xffc933, 0xff8a00, 0.35);
    const coreM = toonMat(0xff4a2a, 0xff1e00, 0.9);
    rig.parts.torso.scale.set(1.18, 1.08, 1.18);
    const visor = box(0.38, 0.11, 0.05, coreM);
    visor.position.set(0, 0.17, -0.29);
    rig.parts.head.add(visor);
    const jaw = box(0.34, 0.14, 0.12, darkM);
    jaw.position.set(0, -0.06, -0.25);
    rig.parts.head.add(jaw);
    for (const side of [-1, 1]) {
      const antenna = cylinder(0.025, 0.025, 0.42, steelM, 6);
      antenna.position.set(side * 0.19, 0.46, 0.02);
      antenna.rotation.z = side * -0.32;
      rig.parts.head.add(antenna);
      const shoulder = box(0.34, 0.22, 0.34, steelM);
      shoulder.position.set(0.5 * side, 1.58, 0);
      rig.body.add(shoulder);
    }
    const chest = box(0.74, 0.62, 0.2, steelM);
    chest.position.set(0, 0.34, -0.42);
    rig.parts.torso.add(chest);
    const core = cylinder(0.16, 0.16, 0.06, coreM, 18);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.34, -0.55);
    rig.parts.torso.add(core);
    for (const x of [-0.23, 0.23]) {
      const stripe = box(0.09, 0.54, 0.035, warnM);
      stripe.position.set(x, 0.34, -0.58);
      stripe.rotation.z = x < 0 ? -0.24 : 0.24;
      rig.parts.torso.add(stripe);
    }
    const cannon = cylinder(0.11, 0.13, 0.7, darkM, 10);
    cannon.position.set(0, -0.56, -0.08);
    cannon.rotation.x = Math.PI / 2;
    rig.parts.armR.add(cannon);
    const fist = box(0.28, 0.22, 0.28, steelM);
    fist.position.set(0, -0.72, -0.02);
    rig.parts.armL.add(fist);
  } else {
    // корона: золота / льодяна / залізна
    const crownM = style === 'frost'
      ? toonMat(0xaee8ff, 0x66ccff, 0.5)
      : style === 'iron'
        ? toonMat(0x6e7a8a, 0x222a36, 0.15)
        : toonMat(0xffc933, 0xffa000, 0.25);
    const crown = new THREE.Group();
    const band = cylinder(0.14, 0.16, 0.09, crownM, 10);
    crown.add(band);
    for (let i = 0; i < 5; i++) {
      const spike = cone(0.035, style === 'frost' ? 0.16 : 0.1, crownM, 6);
      const ang = (i / 5) * Math.PI * 2;
      spike.position.set(Math.cos(ang) * 0.13, 0.08, Math.sin(ang) * 0.13);
      crown.add(spike);
    }
    crown.position.set(0, 0.42, 0);
    crown.rotation.z = 0.12;
    rig.parts.head.add(crown);
  }
  // шипи на плечах (льодяні для Мороза, броньовані для Барона)
  const spikeM = style === 'frost' ? toonMat(0xc9ecf7)
    : style === 'iron' ? toonMat(0x7d8aa0) : toonMat(0x4a4458);
  for (const side of [-1, 1]) {
    const pad = sphere(style === 'iron' ? 0.2 : 0.16, spikeM, 10, 8);
    pad.position.set(0.46 * side, 1.58, 0);
    pad.scale.set(1.2, 0.7, 1.2);
    rig.body.add(pad);
    const sp = cone(0.05, style === 'iron' ? 0.22 : 0.16, spikeM, 6);
    sp.position.set(0.46 * side, 1.7, 0);
    rig.body.add(sp);
  }
  if (style === 'frost') {
    // бурульки на руках
    for (const side of [-1, 1]) {
      const ice = cone(0.06, 0.22, toonMat(0xc9ecf7), 6);
      ice.position.set(0, -0.55, 0);
      ice.rotation.x = Math.PI;
      rig.parts[side < 0 ? 'armL' : 'armR'].add(ice);
    }
  }
  if (style === 'iron') {
    // нагрудна броня з заклепками
    const plateM = toonMat(0x6e7a8a);
    const plate = box(0.66, 0.5, 0.1, plateM);
    plate.position.set(0, 0.36, -0.42);
    rig.parts.torso.add(plate);
    const rivetM = toonMat(0xb8c4d4);
    for (const [rx, ry] of [[-0.22, 0.5], [0.22, 0.5], [-0.22, 0.2], [0.22, 0.2]]) {
      const rv = sphere(0.035, rivetM, 6, 5);
      rv.position.set(rx, ry, -0.46);
      rig.parts.torso.add(rv);
    }
  }
  rig.ztype = 'boss';
  bakeRig(rig);
  return rig;
}

// ============================================================
// Спорядження героя (видиме у виді 3-ї особи)
// ============================================================
function gearMesh(parent, ...parts) {
  const group = new THREE.Group();
  group.add(...parts);
  const mesh = bakeGroupMeshes(group, { castShadow: true, outline: 0.012 });
  parent.add(mesh);
  return mesh;
}

export function attachHeroGear(rig, kind) {
  if (kind === 'spacesuit') {
    // Закритий шолом замінює голову разом із будь-яким капелюхом та окулярами.
    for (const child of rig.parts.head.children) child.visible = false;
    if (rig.cast === 'hero') {
      // У GLB кепка й рюкзак — частини єдиної сітки. Приховуємо їх лише
      // на скелеті цього клона, шолом рухаємо незалежною точкою кріплення.
      const head = rig.parts.head;
      head.scale.setScalar(0.001);
      rig.skeleton.getBoneByName('pack').scale.setScalar(0.001);
      rig.parts.head = new THREE.Group();
      rig.parts.head.position.copy(head.position);
      head.parent.add(rig.parts.head);
    }
    rig.hasSpacesuit = true;
    const white = toonMat(0xe9edf2), navy = toonMat(0x203654);
    const pack = packPanel(0.45, 0.56, 0.26, navy);
    pack.position.set(0, 0.35, 0.19);
    const tank = packPanel(0.36, 0.45, 0.065, white);
    tank.position.set(0, 0.35, 0.442);
    const band = box(0.4, 0.09, 0.075, toonMat(0xff8c42));
    band.position.set(0, 0.34, 0.48);
    const chest = packPanel(0.47, 0.52, 0.12, white);
    chest.position.set(0, 0.36, -0.375);
    const display = packPanel(0.29, 0.16, 0.04, navy);
    display.position.set(0, 0.38, -0.422);
    const meter = box(0.18, 0.05, 0.02, toonMat(0x46dcdf));
    meter.position.set(-0.02, 0.38, -0.437);
    const helmet = sphere(0.34, white, 16, 12);
    helmet.position.y = 0.165;
    const visor = sphere(0.31, navy, 16, 10);
    visor.position.set(0, 0.17, -0.169);
    visor.scale.set(0.96, 0.81, 0.79);
    const glint = sphere(0.065, toonMat(0x77c8ef), 8, 6);
    glint.position.set(0.124, 0.279, -0.36);
    glint.scale.set(0.95, 0.57, 0.36);
    glint.rotation.set(0.47, -0.43, -0.52);
    return [
      gearMesh(rig.parts.head, helmet, visor, glint),
      gearMesh(rig.parts.torso, pack, tank, band, chest, display, meter),
    ];
  }
  if (kind === 'vest') {
    const vestM = toonMat(0x2e4a6e), strapM = toonMat(0x1a2c40);
    const front = packPanel(0.42, 0.46, 0.1, vestM);
    front.position.set(0, 0.36, -0.29);
    const backP = packPanel(0.42, 0.46, 0.08, vestM);
    backP.position.set(0, 0.36, 0.18);
    const parts = [front, backP];
    for (const side of [-1, 1]) {
      const pocket = box(0.14, 0.14, 0.04, strapM);
      pocket.position.set(side * 0.11, 0.28, -0.315);
      const strap = box(0.1, 0.06, 0.5, strapM);
      strap.position.set(side * 0.16, 0.6, 0);
      parts.push(pocket, strap);
    }
    return [gearMesh(rig.parts.torso, ...parts)];
  }
  if (kind === 'helmet') {
    if (rig.hasSpacesuit) return [];
    const helmM = toonMat(0x556b3a);
    const helm = new THREE.Mesh(cachedGeo('hero-helmet', () =>
      new THREE.SphereGeometry(0.34, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)), helmM);
    helm.position.y = 0.354;
    helm.scale.y = 0.7;
    const rim = cylinder(0.34, 0.35, 0.087, helmM, 16);
    rim.position.set(0, 0.345, -0.055);
    rim.scale.z = 1.177;
    const star = cylinder(0.053, 0.055, 0.02, toonMat(0xffd23f), 5);
    star.rotation.x = Math.PI / 2 + 0.58;
    star.position.set(0, 0.459, -0.31);
    return [gearMesh(rig.parts.head, helm, rim, star)];
  }
  if (kind === 'sneakers') {
    const shoeM = toonMat(0xff8c42, 0xcc5500, 0.3);
    const out = [];
    for (const leg of [rig.parts.legL, rig.parts.legR]) {
      const shoe = box(0.2, 0.14, 0.34, shoeM);
      shoe.position.set(0, -0.83, -0.06);
      const stripe = box(0.22, 0.05, 0.1, toonMat(0xffffff));
      stripe.position.set(0, -0.8, -0.2);
      const foot = rig.cast === 'hero' && rig.skeleton.getBoneByName(leg === rig.parts.legL ? 'footL' : 'footR');
      if (foot) {
        shoe.position.y -= foot.position.y + foot.parent.position.y;
        stripe.position.y -= foot.position.y + foot.parent.position.y;
      }
      out.push(gearMesh(foot || leg, shoe, stripe));
    }
    return out;
  }
  return [];
}

// ---------- Палітра кастом-героя (фіксована, нуль вільного тексту) ----------
export const HERO_PALETTE = {
  skin: [0xffc9a3, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffd9b3, 0xd9f0a3, 0xbfa6ff],
  shirt: [0x2f80c3, 0xe14b4b, 0x46b340, 0xf5a623, 0x8e44ad, 0x16a085, 0xec407a, 0x34495e],
  pants: [0x474f63, 0x2d3436, 0x6b4f3a, 0x2c3e50, 0x7f8c8d, 0x512e5f, 0x1e6f5c, 0x9b2d2d],
  shoes: [0x303642, 0xffffff, 0xe14b4b, 0x2f80c3, 0xf5a623, 0x2d3436],
  hatColor: [0x2f80c3, 0xe14b4b, 0x46b340, 0xf5a623, 0x8e44ad, 0xf4c430, 0xffffff, 0x34495e],
};

// частини редактора героя (id → метадані для UI; геометрію будує buildHeroHat / faceSpec)
export const HERO_BODY_TYPES = {
  regular: { name: t('Звичайний'), icon: '🙂' },
  compact: { name: t('Спритний'), icon: '⚡' },
  armor: { name: t('Броньований'), icon: '🛡️' },
};
export const HERO_HAIR = {
  none: { name: t('Без волосся'), icon: '🚫' },
  spikes: { name: t('Їжачок'), icon: '✨' },
  bob: { name: t('Каре'), icon: '💇' },
  mohawk: { name: t('Ірокез'), icon: '🔥' },
};
export const HERO_ACCESSORIES = {
  none: { name: t('Без аксесуара'), icon: '➖' },
  scarf: { name: t('Шарф'), icon: '🧣' },
  star: { name: t('Зірка'), icon: '⭐' },
  shoulder: { name: t('Наплічник'), icon: '🦾' },
};
export const HERO_BACKS = {
  none: { name: t('Без спини'), icon: '➖' },
  pack: { name: t('Рюкзак'), icon: '🎒' },
  cape: { name: t('Плащ'), icon: '🦸' },
  jetpack: { name: t('Ранці-ракети'), icon: '🚀' },
};
export const HERO_HATS = {
  none: { name: t('Без шапки'), icon: '🚫' },
  cap: { name: t('Кепка'), icon: '🧢' },
  beanie: { name: t('Шапочка'), icon: '🧶' },
  cowboy: { name: t('Капелюх'), icon: '🤠' },
  crown: { name: t('Корона'), icon: '👑' },
  ears: { name: t('Вушка'), icon: '🐻' },
  party: { name: t('Ковпак'), icon: '🥳' },
};
export const HERO_FACES = {
  smile: { name: t('Усмішка'), icon: '🙂' },
  grin: { name: t('Сміх'), icon: '😄' },
  cool: { name: t('Крутий'), icon: '😎' },
};

// будує обрану шапку на голові героя (headG = rig.parts.head), колір hatColor
export function buildHeroHat(headG, hatId, hatColor) {
  const m = toonMat(hatColor != null ? hatColor : 0x2f80c3);
  if (hatId === 'cap') {
    // Купол огортає навіть голову compact. Нижня кромка лишає брови відкритими.
    const top = new THREE.Mesh(cachedGeo('hero-cap', () => new THREE.LatheGeometry([
      [0.17, 0.295], [0.28, 0.295], [0.284, 0.355], [0.254, 0.419],
      [0.184, 0.479], [0.1, 0.505], [0, 0.51],
    ].map(([r, y]) => new THREE.Vector2(r, y)), 16)), m);
    const brim = cylinder(0.2, 0.205, 0.032, m, 16);
    brim.position.set(0, 0.36, -0.288);
    brim.scale.z = 0.72;
    brim.userData.outlineScale = 0.35;
    const trim = toonMat(0x18345a);
    const button = cylinder(0.035, 0.045, 0.028, trim, 8);
    button.position.y = 0.515;
    const strap = box(0.22, 0.048, 0.04, trim);
    strap.position.set(0, 0.342, 0.266);
    strap.userData.outlineScale = 0.2;
    headG.add(top, brim, button, strap);
    // Світлий шеврон над козирком.
    for (const side of [-1, 1]) {
      const chevron = box(0.088, 0.033, 0.028, toonMat(0xfff4d1));
      chevron.rotation.set(-0.48, 0, -side * 0.54);
      chevron.position.set(side * 0.032, 0.425, -0.254);
      chevron.userData.outlineScale = 0.12;
      headG.add(chevron);
    }
  } else if (hatId === 'beanie') {
    const top = sphere(0.27, m, 16, 10); top.position.y = 0.45; top.scale.set(1, 0.5, 1); headG.add(top);
    const band = cylinder(0.27, 0.27, 0.06, toonMat(0xffffff), 16); band.position.y = 0.37; headG.add(band);
    const pom = sphere(0.06, toonMat(0xffffff), 10, 8); pom.position.y = 0.61; headG.add(pom);
  } else if (hatId === 'cowboy') {
    const brim = cylinder(0.32, 0.32, 0.03, m, 18); brim.position.y = 0.4; brim.scale.set(1.16, 1, 0.68); headG.add(brim);
    const crown = cylinder(0.17, 0.2, 0.16, m, 14); crown.position.y = 0.51; headG.add(crown);
  } else if (hatId === 'crown') {
    const gold = toonMat(0xf4c430, 0xf4c430, 0.25);
    const band = cylinder(0.24, 0.24, 0.08, gold, 14); band.position.y = 0.42; headG.add(band);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const sp = cone(0.04, 0.1, gold, 5); sp.position.set(Math.cos(a) * 0.22, 0.53, Math.sin(a) * 0.22); headG.add(sp); }
  } else if (hatId === 'ears') {
    for (const side of [-1, 1]) { const ear = sphere(0.105, m, 10, 8); ear.position.set(0.2 * side, 0.43, -0.01); headG.add(ear); const inr = sphere(0.06, toonMat(0xeaa6b0), 8, 6); inr.position.set(0.2 * side, 0.44, -0.07); headG.add(inr); }
  } else if (hatId === 'party') {
    const cone1 = cone(0.14, 0.32, m, 14); cone1.position.y = 0.54; headG.add(cone1);
    const pom = sphere(0.05, toonMat(0xffffff), 8, 6); pom.position.y = 0.73; headG.add(pom);
  }
}

// параметри обличчя для makeHumanoid (+ чи додавати окуляри для 'cool')
function faceSpec(faceId) {
  if (faceId === 'grin') return { mouth: 'open', teeth: true, glasses: false };
  if (faceId === 'cool') return { mouth: 'smile', teeth: false, glasses: true };
  return { mouth: 'smile', teeth: false, glasses: false };
}

function bodySpec(bodyId) {
  if (bodyId === 'compact') return { scale: 0.94, belly: 0.9, headR: 0.29 };
  if (bodyId === 'armor') return { scale: 1.04, belly: 1.18, headR: 0.265, armsForward: 0.04 };
  return {};
}

function buildHeroHair(headG, hairId, color) {
  const m = toonMat(color != null ? color : 0x3b2a1f);
  if (hairId === 'spikes') {
    for (let i = -2; i <= 2; i++) {
      const tuft = cone(0.04, 0.16, m, 6);
      tuft.position.set(i * 0.055, 0.36 - Math.abs(i) * 0.018, -0.03);
      tuft.rotation.z = -i * 0.18;
      headG.add(tuft);
    }
  } else if (hairId === 'bob') {
    const cap = sphere(0.29, m, 14, 10);
    cap.position.set(0, 0.2, 0.04);
    cap.scale.set(1.06, 0.62, 1.03);
    headG.add(cap);
    for (const side of [-1, 1]) {
      const lock = box(0.08, 0.22, 0.06, m);
      lock.position.set(side * 0.22, 0.08, -0.02);
      headG.add(lock);
    }
  } else if (hairId === 'mohawk') {
    for (let i = -2; i <= 2; i++) {
      const fin = cone(0.045, 0.2, m, 6);
      fin.position.set(0, 0.32, i * 0.06);
      fin.rotation.x = 0.2;
      headG.add(fin);
    }
  }
}

function buildHeroAccessory(rig, id, color) {
  const accent = toonMat(color != null ? color : 0xffd23f, color != null ? color : 0xffaa00, 0.25);
  if (id === 'scarf') {
    const scarf = cylinder(0.19, 0.22, 0.08, accent, 14);
    scarf.position.y = -0.08;
    rig.parts.head.add(scarf);
    const tail = box(0.08, 0.34, 0.04, accent);
    tail.position.set(0.18, 0.24, 0.18);
    tail.rotation.x = 0.24;
    rig.parts.torso.add(tail);
  } else if (id === 'star') {
    const star = cylinder(0.08, 0.08, 0.03, accent, 5);
    star.rotation.x = Math.PI / 2;
    star.position.set(0, 0.43, -0.27);
    rig.parts.torso.add(star);
  } else if (id === 'shoulder') {
    for (const side of [-1, 1]) {
      const pad = sphere(0.12, accent, 10, 8);
      pad.position.set(0.28 * side, 0.46, -0.02);
      pad.scale.set(1.2, 0.65, 0.9);
      rig.parts.torso.add(pad);
    }
  }
}

// Пласкі грані й зрізані кути зберігають силует рюкзака навіть здалеку.
function packPanel(w, h, d, material) {
  const geometry = cachedGeo(`hero-pack|${w}|${h}|${d}`, () => {
    const x = w / 2, y = h / 2, r = 0.04;
    const shape = new THREE.Shape([
      [-x + r, -y], [x - r, -y], [x, -y + r], [x, y - r],
      [x - r, y], [-x + r, y], [-x, y - r], [-x, -y + r],
    ].map(([u, v]) => new THREE.Vector2(u, v)));
    return new THREE.ExtrudeGeometry(shape, {
      depth: d, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1,
    });
  });
  const panel = new THREE.Mesh(geometry, material);
  panel.userData.outlineScale = 0.3;
  return panel;
}

function buildHeroBack(rig, id, color) {
  if (id === 'pack') {
    const shell = toonMat(color ?? 0x55a04b);
    const trim = toonMat(0x1b3452);
    const light = toonMat(0xfff4d1);
    const torso = rig.parts.torso;
    const pack = packPanel(0.39, 0.46, 0.15, trim);
    pack.position.set(0, 0.36, 0.174);
    const pocket = packPanel(0.335, 0.25, 0.044, shell);
    pocket.position.set(0, 0.281, 0.324);
    const flap = packPanel(0.37, 0.162, 0.066, shell);
    flap.position.set(0, 0.511, 0.324);
    const latch = box(0.092, 0.062, 0.025, toonMat(0xffb546));
    latch.position.set(0, 0.438, 0.396);
    const cross = new THREE.Mesh(cachedGeo('hero-rescue-mark', () => {
      const shape = new THREE.Shape([
        [-1, -3], [1, -3], [1, -1], [3, -1], [3, 1], [1, 1],
        [1, 3], [-1, 3], [-1, 1], [-3, 1], [-3, -1], [-1, -1],
      ].map(([x, y]) => new THREE.Vector2(x * 0.032, y * 0.032)));
      return new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: false });
    }), light);
    cross.position.set(0, 0.278, 0.374);
    cross.userData.outlineScale = 0.15;
    latch.userData.outlineScale = 0.15;
    torso.add(pack, pocket, flap, latch, cross);
    // Лямки йдуть поверх плечей та огинають тулуб усіх трьох статур.
    const beltGeo = cachedGeo('hero-pack-strap', () => new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        [0, 0.5, 0.255], [0, 0.655, 0.14], [0, 0.716, 0], [0, 0.655, -0.135],
        [0, 0.51, -0.195], [0, 0.275, -0.195], [0, 0.18, -0.13],
      ].map((v) => new THREE.Vector3(...v))), 10, 0.037, 6));
    for (const side of [-1, 1]) {
      const belt = new THREE.Mesh(beltGeo, trim);
      belt.position.x = side * 0.15 * rig.spec.belly;
      belt.userData.outlineScale = 0.2;
      belt.scale.set(1.12, 1, rig.spec.belly);
      const patch = box(0.085, 0.052, 0.036, light);
      patch.position.set(belt.position.x, 0.493, -0.222 * rig.spec.belly);
      patch.userData.outlineScale = 0.2;
      torso.add(belt, patch);
    }
  } else if (id === 'cape') {
    const cape = box(0.52, 0.82, 0.045, toonMat(color != null ? color : 0xd84f4f));
    cape.position.set(0, 0.1, 0.29);
    cape.rotation.x = -0.08;
    rig.parts.torso.add(cape);
  } else if (id === 'jetpack') {
    const shell = toonMat(0x7d8aa0);
    const flame = toonMat(0x4fd8ff, 0x2288cc, 0.65);
    for (const side of [-1, 1]) {
      const tank = cylinder(0.07, 0.07, 0.38, shell, 10);
      tank.position.set(0.1 * side, 0.34, 0.34);
      tank.rotation.x = 0.02;
      rig.parts.torso.add(tank);
      const glow = cone(0.045, 0.12, flame, 8);
      glow.position.set(0.1 * side, 0.08, 0.34);
      glow.rotation.x = Math.PI;
      rig.parts.torso.add(glow);
    }
  }
}

// ---------- Скіни героя ----------
export const HERO_SKINS = {
  classic: { name: t('Класик'), icon: '🧢', desc: t('Перевірений герой у кепці') },
  ninja: { name: t('Ніндзя'), icon: '🥷', desc: t('Тихий, як тінь') },
  astro: { name: t('Космонавт'), icon: '👨‍🚀', desc: t('Прямо з орбіти') },
  pirate: { name: t('Пірат'), icon: '🏴‍☠️', desc: t('Йо-хо-хо!') },
  robot: { name: t('Робот'), icon: '🤖', desc: t('Біп-буп, зомбі!') },
  frog: { name: t('Жабеня'), icon: '🐸', desc: t('Ква проти зомбі (з Мегабокса)') },
  super: { name: t('Супергерой'), icon: '🦸', desc: t('Плащ майорить! (з Мегабокса)') },
  military: { name: t('Військовий'), icon: '🪖', desc: t('Купи в магазині за кристали') },
  wizard: { name: t('Чарівник'), icon: '🧙', desc: t('Купи в магазині за кристали') },
  muscle: { name: t('Качок'), icon: '💪', desc: t('Купи в магазині за кристали') },
  hunter: { name: t('Нічний мисливець'), icon: '🌙', desc: t('Шторм, хвиля 12') },
  thunder: { name: t('Громовідвід'), icon: '⚡', desc: t('Шторм, хвиля 16') },
  legend: { name: t('Легенда'), icon: '🏆', desc: t('Зоряний шлях, рівень 25') },
  knight: { name: t('Лицар'), icon: '🛡️', desc: t('Зоряний шлях, рівень 30') },
  gold: { name: t('Золотий герой'), icon: '✨', desc: t('Купи в магазині') },
  silver: { name: t('Срібний герой'), icon: '🥈', desc: t('Випадає з великого бокса') },
  medic: { name: t('Медик'), icon: '💚', desc: t('Випадає з маленького бокса') },
  ghost: { name: t('Привид'), icon: '👻', desc: t('Випадає з Мегабокса') },
  samurai: { name: t('Самурай'), icon: '🎌', desc: t('Випадає з Мегабокса') },
  cactus: { name: t('Кактус'), icon: '🌵', desc: t('Випадає зі скін-бокса') },
  traveler: { name: t('Мандрівник'), icon: '🧳', desc: t('Випадає зі скін-бокса') },
  rainbow: { name: t('Веселковий'), icon: '🌈', desc: t('Випадає зі скін-бокса') },
  gardener: { name: t('Садівник'), icon: '🪴', desc: t('Випадає зі скін-бокса') },
  zombie: { name: t('Зомбі'), icon: '🧟', desc: t('Випадає зі скін-бокса') },
  angel: { name: t('Ангел'), icon: '🪽', desc: t('Збери всі акції Ангела в магазині') },
  demon: { name: t('Демон'), icon: '😈', desc: t('Збери всі акції Демона в магазині') },
  radiation: { name: t('Радіаційний'), icon: '☢️', desc: t('Комплект з маскою, kill-калюжею і радіаційним відродженням') },
  custom: { name: t('Мій герой'), icon: '🎨', desc: t('Твої кольори') },
};

// ---------- Танці (емоції) ----------
export const DANCES = {
  shuffle: { name: t('Денс'), icon: '🕺', desc: t('Класика перемоги') },
  spin: { name: t('Дзиґа'), icon: '🌪️', desc: t('Крутись, як вихор!') },
  robot: { name: t('Робот'), icon: '🤖', desc: t('Біп-буп-денс') },
  wave: { name: t('Хвиля'), icon: '🌊', desc: t('Котить хвилю руками') },
  jump: { name: t('Стрибунець'), icon: '🦘', desc: t('Радісні підскоки (з Мегабокса)') },
  chicken: { name: t('Курча'), icon: '🐤', desc: t('Кудкудак! (з Мегабокса)') },
  lightning: { name: t('Блискавка'), icon: '⚡', desc: t('Шторм, хвиля 8') },
};

// ---------- Сліди куль ----------
export const TRACERS = {
  classic: { name: t('Класичні'), icon: '➖' },
  gold: { name: t('Золоті'), icon: '✨' },
  rainbow: { name: t('Веселкові'), icon: '🌈' },
  storm: { name: t('Штормові'), icon: '🌩️' },
  neon: { name: t('Неонові'), icon: '🟢' },
  royal: { name: t('Королівські'), icon: '👑' },
};

// Одяг класичного рятівника. Профілі з різною шириною на колінах,
// зап'ястях і щиколотках залишаються на старих точках згину.
function dressRescuer({ parts: { head, torso, armL, armR, legL, legR }, spec }) {
  const navy = toonMat(0x162740), blue = toonMat(spec.shirt), denim = toonMat(0x374b69);
  const gold = toonMat(0xff9827), ivory = toonMat(0xfff4d1), hair = toonMat(0x58332c);
  function put(parent, mesh, x, y, z, outline = 0.25) {
    mesh.position.set(x, y, z);
    mesh.userData.outlineScale = outline;
    parent.add(mesh);
    return mesh;
  }
  function oval(parent, mat, x, y, z, sx, sy, sz, edge = 0.2) {
    const m = put(parent, sphere(1, mat, 8, 6), x, y, z, edge);
    m.scale.set(sx, sy, sz);
    return m;
  }
  function profile(parent, name, mat, points) {
    const geo = cachedGeo('rescuer-' + name, () => new THREE.LatheGeometry(
      points.map(([r, y]) => new THREE.Vector2(r, y)), 10));
    return put(parent, new THREE.Mesh(geo, mat), 0, 0, 0, 0.56);
  }
  // Потилиця і пасма під кепкою.
  oval(head, hair, 0, 0.178, 0.105, 0.276, 0.211, 0.202);
  for (const side of [-1, 1]) {
    const arm = side < 0 ? armL : armR, leg = side < 0 ? legL : legR;
    oval(head, hair, side * 0.215, 0.236, -0.07, 0.058, 0.111, 0.078).rotation.z = side * 0.14;
    oval(head, toonMat(spec.skin), side * 0.26, 0.128, -0.02, 0.055, 0.068, 0.042);
    oval(head, toonMat(0xde8564), side * 0.281, 0.126, -0.045, 0.019, 0.033, 0.018, 0);
    // Відблиск і райдужка. Брови й усмішка без подвійного темного канта.
    oval(head, toonMat(0x286080), side * 0.102, 0.19, -0.274, 0.042, 0.049, 0.016, 0);
    oval(head, navy, side * 0.099, 0.197, -0.286, 0.029, 0.036, 0.012, 0);
    oval(head, toonMat(0xffffff), side * 0.099 + 0.011, 0.212, -0.297, 0.011, 0.012, 0.006, 0);
    oval(head, hair, side * 0.106, 0.271, -0.223, 0.062, 0.017, 0.022, 0).rotation.z = side * 0.17;
    oval(head, toonMat(0xf89774), side * 0.148, 0.101, -0.216, 0.041, 0.018, 0.011, 0).rotation.y = -side * 0.59;

    // Рукави з відбивними смугами, рукавички з відкритими пальцями.
    profile(arm, 'sleeve', blue, [
      [0.072, -0.52], [0.106, -0.46], [0.1, -0.34], [0.088, -0.305],
      [0.103, -0.267], [0.115, -0.07], [0.112, 0.005], [0.067, 0.068], [0, 0.084],
    ]);
    put(arm, cylinder(0.116, 0.114, 0.051, ivory, 10), 0, -0.157, 0);
    put(arm, cylinder(0.112, 0.104, 0.052, gold, 10), 0, -0.468, 0);
    oval(arm, navy, 0, -0.575, -0.008, 0.096, 0.128, 0.112, 0.43);
    oval(arm, toonMat(spec.skin), -side * 0.061, -0.62, -0.087, 0.047, 0.065, 0.045);
    for (let j = -1; j <= 1; j++) {
      oval(arm, toonMat(spec.skin), 0, -0.661, -0.007 + j * 0.053, 0.072, 0.043, 0.036, 0.1);
    }
    // Брюки-карго з накладними кишенями й захистом коліна.
    profile(leg, 'pants', denim, [
      [0.091, -0.71], [0.122, -0.654], [0.106, -0.61], [0.114, -0.535],
      [0.109, -0.407], [0.13, -0.255], [0.133, -0.078], [0.105, 0],
    ]).scale.z = 1.08;
    put(leg, box(0.064, 0.167, 0.183, navy), side * 0.12, -0.217, 0);
    put(leg, box(0.073, 0.043, 0.197, toonMat(0x5c728b)), side * 0.122, -0.157, 0);
    put(leg, box(0.012, 0.047, 0.038, gold), side * 0.159, -0.191, 0, 0.1);
    oval(leg, navy, 0, -0.479, -0.104, 0.093, 0.108, 0.054);
    put(leg, box(0.099, 0.027, 0.021, toonMat(0x647b93)), 0, -0.465, -0.154);
    put(leg, cylinder(0.119, 0.112, 0.136, navy, 10), 0, -0.732, 0);
    put(leg, cylinder(0.124, 0.122, 0.033, gold, 10), 0, -0.684, 0);
    oval(leg, navy, 0, -0.812, -0.068, 0.133, 0.103, 0.218, 0.53);
    const sole = put(leg, cylinder(0.139, 0.13, 0.063, ivory, 10), 0, -0.88, -0.067);
    sole.scale.z = 1.66;
    for (let i = 0; i < 2; i++) {
      put(leg, box(0.141, 0.019, 0.029, toonMat(0x738aab)), 0, -0.718 - i * 0.019, -0.134 - i * 0.04, 0.06);
    }
  }
  const collar = put(torso, cylinder(0.223, 0.194, 0.105, navy, 12), 0, 0.688, 0.006);
  collar.scale.z = 0.9;
  for (const side of [-1, 1]) {
    const flap = put(torso, box(0.091, 0.144, 0.043, toonMat(0x65bbf4)), 0.068 * side, 0.628, -0.185);
    flap.rotation.set(0.36, 0, -side * 0.5);
  }
  put(torso, box(0.038, 0.54, 0.024, navy), 0, 0.352, -0.228, 0.15);
  put(torso, box(0.054, 0.091, 0.029, gold), 0, 0.531, -0.245);
  put(torso, box(0.024, 0.026, 0.016, navy), 0, 0.513, -0.262, 0);
}

export function makeHero(skinId = 'classic', heroColors = null) {
  const template = skinId === 'classic' && castTemplate('hero');
  if (template) {
    const rig = cloneRig(template);
    rig.heroSkin = skinId;
    updateRig(rig, 0);
    return rig;
  }
  const builders = {
    classic() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0x2f80c3, pants: 0x474f63, shoes: 0x303642,
        outfit: 'rescue', eyeL: 0.067, eyeR: 0.067, mouth: 'smile', mouthColor: 0x733231,
        brow: 0, cast: 'all',
      });
      buildHeroHat(rig.parts.head, 'cap', 0xff8c42);
      dressRescuer(rig);
      return rig;
    },
    ninja() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0x2b2f3a, pants: 0x20242e, shoes: 0x16181f,
        eyeL: 0.06, eyeR: 0.06, mouth: 'smile', mouthColor: 0x6a4b3a,
        brow: -0.14, cast: 'all', sleeves: 'shirt',
      });
      // маска-каптур із прорізом для очей
      const maskM = toonMat(0x232733);
      const hood = sphere(0.285, maskM, 16, 12);
      hood.position.y = 0.14;
      hood.scale.set(1.02, 1.05, 1.02);
      rig.parts.head.add(hood);
      const slit = box(0.3, 0.085, 0.06, toonMat(0xffe2c2));
      slit.position.set(0, 0.2, -0.255);
      rig.parts.head.add(slit);
      for (const side of [-1, 1]) {
        const eye = sphere(0.035, toonMat(0x222222), 8, 6);
        eye.position.set(0.085 * side, 0.2, -0.295);
        rig.parts.head.add(eye);
      }
      // червоний пояс зі стрічками
      const beltM = toonMat(0xd84f4f);
      const belt = cylinder(0.27, 0.27, 0.08, beltM, 14);
      belt.position.y = 0.05;
      rig.parts.torso.add(belt);
      const ribbon = box(0.07, 0.3, 0.03, beltM);
      ribbon.position.set(0.16, -0.1, 0.22);
      ribbon.rotation.x = 0.25;
      rig.parts.torso.add(ribbon);
      return rig;
    },
    // 🌙 Нічний мисливець: темний плащ із каптуром, місячні очі
    hunter() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xd9c2a8, shirt: 0x1d2433, pants: 0x161c28, shoes: 0x10141d,
        eyeL: 0.07, eyeR: 0.07, eyeWhite: 0xaee8ff, pupilColor: 0x2255aa,
        mouth: 'smile', mouthColor: 0x6a4b3a, brow: -0.1, cast: 'all', sleeves: 'shirt',
      });
      const hoodM = toonMat(0x222b3d);
      const hood = sphere(0.3, hoodM, 16, 12);
      hood.position.set(0, 0.16, 0.05);
      hood.scale.set(1.02, 1.0, 1.08);
      rig.parts.head.add(hood);
      const peak = cone(0.1, 0.22, hoodM, 8);
      peak.position.set(0, 0.34, 0.12);
      peak.rotation.x = 0.7;
      rig.parts.head.add(peak);
      // місячний кулон
      const moon = sphere(0.06, toonMat(0xcfe2ff, 0x88aaff, 0.6), 8, 6);
      moon.position.set(0, 0.42, -0.24);
      rig.parts.torso.add(moon);
      // плащ за спиною
      const cape = box(0.5, 0.78, 0.05, toonMat(0x1a2233));
      cape.position.set(0, 0.05, 0.27);
      cape.rotation.x = -0.08;
      rig.parts.torso.add(cape);
      return rig;
    },
    // ⚡ Громовідвід: синьо-золотий, блискавка на грудях
    thunder() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0x2b4a8c, pants: 0x21304f, shoes: 0xffd23f,
        eyeL: 0.062, eyeR: 0.062, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.06, cast: 'all', sleeves: 'shirt',
      });
      const boltM = toonMat(0xffd23f, 0xffaa00, 0.7);
      // зигзаг-блискавка на грудях із трьох сегментів
      for (const [bx, by, rz] of [[0.05, 0.36, -0.5], [-0.03, 0.22, 0.55], [0.05, 0.08, -0.5]]) {
        const seg = box(0.07, 0.17, 0.04, boltM);
        seg.position.set(bx, by, -0.25);
        seg.rotation.z = rz;
        rig.parts.torso.add(seg);
      }
      // золоті браслети
      for (const side of ['armL', 'armR']) {
        const band = cylinder(0.085, 0.085, 0.07, boltM, 10);
        band.position.y = -0.42;
        rig.parts[side].add(band);
      }
      // шпичка-громовідвід на голові
      const rod = cylinder(0.02, 0.02, 0.22, toonMat(0xc9d4e2), 6);
      rod.position.y = 0.4;
      const tip = sphere(0.04, boltM, 6, 5);
      tip.position.y = 0.52;
      rig.parts.head.add(rod, tip);
      return rig;
    },
    // 🏆 Легенда: золотий герой із лавровим вінком
    legend() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd9a8, shirt: 0xc9a227, pants: 0x8a6f1d, shoes: 0x6e5a18,
        eyeL: 0.06, eyeR: 0.06, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.08, cast: 'all', sleeves: 'shirt',
      });
      const goldM = toonMat(0xffd23f, 0xcc8800, 0.45);
      // лавровий вінок
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        if (Math.abs(a - Math.PI) < 0.5) continue; // потилицю лишаємо
        const leaf = box(0.1, 0.04, 0.03, goldM);
        leaf.position.set(Math.cos(a) * 0.27, 0.18, Math.sin(a) * 0.27);
        leaf.rotation.y = -a;
        rig.parts.head.add(leaf);
      }
      // сяюча зірка на грудях
      const star = sphere(0.08, goldM, 8, 6);
      star.position.set(0, 0.3, -0.26);
      rig.parts.torso.add(star);
      // плащ переможця
      const cape = box(0.52, 0.8, 0.05, toonMat(0xb4262f));
      cape.position.set(0, 0.04, 0.27);
      cape.rotation.x = -0.08;
      rig.parts.torso.add(cape);
      return rig;
    },
    astro() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0xe8ecf2, pants: 0xcdd5e0, shoes: 0x8a94a8,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.05, cast: 'all',
      });
      // скляний купол-шолом
      const helmM = toonMat(0xbfe2ff);
      const dome = sphere(0.34, helmM, 16, 12);
      dome.position.y = 0.14;
      dome.scale.set(1, 0.55, 1);
      dome.position.y = 0.38;
      rig.parts.head.add(dome);
      const collar = cylinder(0.3, 0.32, 0.08, toonMat(0x9aa6b8), 14);
      collar.position.y = -0.08;
      rig.parts.head.add(collar);
      // ранець життєзабезпечення
      const pack = box(0.36, 0.42, 0.18, toonMat(0xb8c2d4));
      pack.position.set(0, 0.36, 0.3);
      rig.parts.torso.add(pack);
      for (const side of [-1, 1]) {
        const tank = cylinder(0.07, 0.07, 0.3, toonMat(0x6fc3ff), 10);
        tank.position.set(0.1 * side, 0.4, 0.42);
        rig.parts.torso.add(tank);
      }
      // емблема-зірка
      const star = cylinder(0.06, 0.06, 0.02, toonMat(0xffd23f), 5);
      star.rotation.x = Math.PI / 2;
      star.position.set(0.12, 0.45, -0.27);
      rig.parts.torso.add(star);
      return rig;
    },
    pirate() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xf2b48c, shirt: 0xd84f4f, pants: 0x3a3f4a, shoes: 0x2a2118,
        eyeL: 0.06, eyeR: 0.028, mouth: 'crooked', mouthColor: 0x7a2c2c,
        brow: -0.2, cast: 'all',
      });
      // бандана з хвостиком
      const banM = toonMat(0x2a2f3a);
      const ban = sphere(0.272, banM, 16, 10);
      ban.position.y = 0.362;
      ban.scale.set(1, 0.49, 1);
      rig.parts.head.add(ban);
      const knot = box(0.1, 0.16, 0.05, banM);
      knot.position.set(0.22, 0.273, 0.155);
      knot.rotation.z = -0.5;
      rig.parts.head.add(knot);
      // пов'язка на око
      const patch = sphere(0.078, banM, 8, 6);
      patch.scale.z = 0.5;
      patch.position.set(-0.105, 0.2, -0.268);
      rig.parts.head.add(patch);
      // череп на грудях і пояс
      const skull = sphere(0.06, toonMat(0xf5f0e0), 8, 6);
      skull.position.set(0, 0.42, -0.26);
      rig.parts.torso.add(skull);
      const belt = cylinder(0.27, 0.27, 0.08, toonMat(0x6b4f3a), 14);
      belt.position.y = 0.05;
      rig.parts.torso.add(belt);
      const buckle = box(0.1, 0.08, 0.03, toonMat(0xffd23f));
      buckle.position.set(0, 0.05, -0.26);
      rig.parts.torso.add(buckle);
      return rig;
    },
    robot() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0x9aa6b8, shirt: 0x7d8aa0, pants: 0x5d6a80, shoes: 0x3d4658,
        eyeWhite: 0x4fd8ff, eyeL: 0.07, eyeR: 0.07, pupilColor: 0x1a6a8a,
        mouth: 'smile', mouthColor: 0x394556, nose: false, cast: 'all',
      });
      // антена з кулькою
      const antM = toonMat(0x4fd8ff, 0x2288cc, 0.6);
      const rod = cylinder(0.02, 0.02, 0.2, toonMat(0x5d6a80), 6);
      rod.position.y = 0.48;
      rig.parts.head.add(rod);
      const tip = sphere(0.05, antM, 8, 6);
      tip.position.y = 0.6;
      rig.parts.head.add(tip);
      // панель з кнопками на грудях
      const panel = box(0.26, 0.2, 0.04, toonMat(0x394556));
      panel.position.set(0, 0.38, -0.26);
      rig.parts.torso.add(panel);
      const cols = [0xff5d5d, 0xffd23f, 0x58c14c];
      cols.forEach((c, i) => {
        const btn = sphere(0.03, toonMat(c, c, 0.5), 6, 5);
        btn.position.set(-0.07 + i * 0.07, 0.38, -0.285);
        rig.parts.torso.add(btn);
      });
      // плечові «болти»
      for (const side of [-1, 1]) {
        const bolt = sphere(0.07, toonMat(0xb8c2d4), 8, 6);
        bolt.position.set(0, -0.02, 0);
        rig.parts[side < 0 ? 'armL' : 'armR'].add(bolt);
      }
      return rig;
    },
    frog() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0x58c14c, pants: 0x3e8a36, shoes: 0x2e6a28,
        eyeL: 0.058, eyeR: 0.058, mouth: 'open', mouthColor: 0x7a3a3a,
        brow: -0.05, cast: 'all',
      });
      // каптур-жабка з очима зверху
      const hoodM = toonMat(0x4cb242);
      const hood = sphere(0.3, hoodM, 16, 12);
      hood.position.y = 0.18;
      hood.scale.set(1.04, 0.92, 1.04);
      hood.position.z = 0.03;
      rig.parts.head.add(hood);
      for (const side of [-1, 1]) {
        const eyeBase = sphere(0.09, hoodM, 10, 8);
        eyeBase.position.set(0.13 * side, 0.43, -0.05);
        rig.parts.head.add(eyeBase);
        const eyeW = sphere(0.055, toonMat(0xffffff), 8, 6);
        eyeW.position.set(0.13 * side, 0.46, -0.1);
        rig.parts.head.add(eyeW);
        const pup = sphere(0.025, toonMat(0x222222), 6, 5);
        pup.position.set(0.13 * side, 0.46, -0.145);
        rig.parts.head.add(pup);
      }
      // черевце
      const belly = sphere(0.2, toonMat(0xd8f0c2), 12, 9);
      belly.position.set(0, 0.3, -0.16);
      belly.scale.set(1, 1.2, 0.5);
      rig.parts.torso.add(belly);
      return rig;
    },
    super() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0x2f6fd8, pants: 0xd84f4f, shoes: 0xd84f4f,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.12, cast: 'all',
      });
      // маска-доміно
      const mask = box(0.32, 0.09, 0.05, toonMat(0x16314e));
      mask.position.set(0, 0.2, -0.245);
      rig.parts.head.add(mask);
      // емблема-блискавка (жовтий ромбик)
      const emb = cylinder(0.09, 0.09, 0.02, toonMat(0xffd23f, 0xcc9900, 0.4), 4);
      emb.rotation.x = Math.PI / 2;
      emb.position.set(0, 0.42, -0.27);
      rig.parts.torso.add(emb);
      // плащ за спиною
      const capeM = toonMat(0xd84f4f);
      const cape = box(0.5, 0.78, 0.04, capeM);
      cape.position.set(0, 0.18, 0.27);
      cape.rotation.x = 0.16;
      rig.parts.torso.add(cape);
      const capeKnot = box(0.46, 0.06, 0.06, toonMat(0xb03a3a));
      capeKnot.position.set(0, 0.58, 0.05);
      rig.parts.torso.add(capeKnot);
      return rig;
    },
    military() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffc9a3, shirt: 0x4f6b3a, pants: 0x2f3d24, shoes: 0x24281d,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.08, cast: 'all', sleeves: 'shirt',
      });
      buildHeroHat(rig.parts.head, 'cap', 0x3f512c);
      const vest = box(0.42, 0.34, 0.05, toonMat(0x2f3d24));
      vest.position.set(0, 0.3, -0.27);
      rig.parts.torso.add(vest);
      return rig;
    },
    wizard() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd9b8, shirt: 0x5a2a8a, pants: 0x3b1f5f, shoes: 0x24143a,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x7a3a5a,
        brow: -0.08, cast: 'all', sleeves: 'shirt',
      });
      const robeM = toonMat(0x5a2a8a);
      const goldM = toonMat(0xffd23f, 0xd19918, 0.45);
      const hat = cone(0.274, 0.446, robeM, 12);
      hat.position.y = 0.558;
      hat.rotation.x = -0.12;
      const brim = cylinder(0.3, 0.32, 0.05, robeM, 14);
      brim.position.y = 0.348;
      brim.userData.outlineScale = 0.28;
      rig.parts.head.add(hat, brim);
      const star = cylinder(0.06, 0.06, 0.025, goldM, 5);
      star.rotation.x = Math.PI / 2;
      star.position.set(0, 0.4, -0.27);
      rig.parts.torso.add(star);
      const cape = box(0.5, 0.78, 0.045, toonMat(0x3b1f5f));
      cape.position.set(0, 0.08, 0.28);
      cape.rotation.x = -0.1;
      rig.parts.torso.add(cape);
      const wand = cylinder(0.018, 0.018, 0.42, toonMat(0x6d4a2f), 8);
      wand.position.set(0.05, -0.34, -0.02);
      wand.rotation.z = -0.25;
      const wandStar = sphere(0.045, goldM, 6, 5);
      wandStar.position.set(0.0, -0.56, -0.02);
      rig.parts.armR.add(wand, wandStar);
      return rig;
    },
    muscle() {
      const rig = makeHumanoid({
        scale: 1.04, skin: 0xffc08f, shirt: 0xe9f2ff, pants: 0x2356a3, shoes: 0x20242e,
        armR: 0.095, armL: 0.095, legR: 0.095, legL: 0.095, belly: 1.08,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.1, cast: 'all',
      });
      const blueM = toonMat(0x2356a3);
      const goldM = toonMat(0xffd23f, 0xd19918, 0.45);
      const chest = box(0.32, 0.18, 0.04, blueM);
      chest.position.set(0, 0.38, -0.27);
      rig.parts.torso.add(chest);
      const medal = sphere(0.07, goldM, 8, 6);
      medal.position.set(0, 0.34, -0.3);
      rig.parts.torso.add(medal);
      for (const side of [-1, 1]) {
        const band = cylinder(0.1, 0.1, 0.055, blueM, 10);
        band.position.y = -0.32;
        rig.parts[side < 0 ? 'armL' : 'armR'].add(band);
      }
      return rig;
    },
    // 🛡️ Лицар: сталеві лати, шолом із плюмажем, золотий хрест — за зірковий шлях 30
    knight() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xe8c4a0, shirt: 0xc4ccd6, pants: 0x8a929c, shoes: 0x5a626c,
        eyeL: 0.056, eyeR: 0.056, mouth: 'smile', mouthColor: 0x8a4b3a, brow: -0.1, cast: 'all', sleeves: 'shirt',
      });
      const steel = toonMat(0xc4ccd6), dark = toonMat(0x6b7280), gold = toonMat(0xf4c430, 0xf4c430, 0.25);
      // шолом із прорізом-візором
      const helm = sphere(0.285, steel, 16, 12); helm.position.y = 0.13; helm.scale.set(1.02, 1.06, 1.02); rig.parts.head.add(helm);
      const visor = box(0.3, 0.07, 0.06, dark); visor.position.set(0, 0.18, -0.255); rig.parts.head.add(visor);
      const plume = cone(0.05, 0.24, gold, 8); plume.position.set(0, 0.42, 0.04); rig.parts.head.add(plume);
      // золотий хрест на нагруднику (перед = -Z)
      const cv = box(0.07, 0.22, 0.04, gold); cv.position.set(0, 0.14, -0.26); rig.parts.torso.add(cv);
      const ch = box(0.18, 0.07, 0.04, gold); ch.position.set(0, 0.18, -0.26); rig.parts.torso.add(ch);
      // наплічники
      for (const side of [-1, 1]) { const p = sphere(0.12, steel, 10, 8); p.position.set(0.27 * side, 0.34, 0); p.scale.set(1, 0.7, 1); rig.parts.torso.add(p); }
      return rig;
    },
    gold() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd9a8, shirt: 0xffd23f, pants: 0xb8902a, shoes: 0xffe066,
        eyeL: 0.06, eyeR: 0.06, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.08, cast: 'all', sleeves: 'shirt',
      });
      const shine = toonMat(0xfff2a6, 0xffd23f, 0.55);
      const medal = sphere(0.08, shine, 8, 6);
      medal.position.set(0, 0.36, -0.26);
      rig.parts.torso.add(medal);
      return rig;
    },
    silver() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd9a8, shirt: 0xc9d4e2, pants: 0x7f8fa6, shoes: 0xe5edf7,
        eyeL: 0.06, eyeR: 0.06, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.08, cast: 'all', sleeves: 'shirt',
      });
      const shine = toonMat(0xf2f7ff, 0xaab7c8, 0.45);
      const medal = sphere(0.08, shine, 8, 6);
      medal.position.set(0, 0.36, -0.26);
      rig.parts.torso.add(medal);
      return rig;
    },
    medic() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd9b8, shirt: 0xf5f5f5, pants: 0xd84f4f, shoes: 0xffffff,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.05, cast: 'all', sleeves: 'shirt',
      });
      const redM = toonMat(0xd32f2f);
      const c1 = box(0.06, 0.18, 0.02, redM); c1.position.set(0, 0.4, -0.255);
      const c2 = box(0.18, 0.06, 0.02, redM); c2.position.set(0, 0.4, -0.255);
      const cap = cylinder(0.2, 0.24, 0.1, toonMat(0xffffff), 12); cap.position.y = 0.38;
      const cr = box(0.04, 0.1, 0.02, redM); cr.position.set(0, 0.38, -0.225);
      rig.parts.torso.add(c1, c2);
      rig.parts.head.add(cap, cr);
      return rig;
    },
    ghost() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xd8f4ff, shirt: 0xdfefff, pants: 0xb8d8f0, shoes: 0xe8f8ff,
        eyeL: 0.065, eyeR: 0.065, eyeWhite: 0xaee8ff, pupilColor: 0x2d6f9f,
        mouth: 'smile', mouthColor: 0x5f7f9f, brow: -0.04, cast: 'all',
      });
      const sheet = box(0.56, 0.82, 0.05, toonMat(0xe8f8ff, 0xaee8ff, 0.25));
      sheet.position.set(0, 0.08, 0.27);
      sheet.rotation.x = -0.08;
      rig.parts.torso.add(sheet);
      const glow = sphere(0.07, toonMat(0xaee8ff, 0xaee8ff, 0.7), 8, 6);
      glow.position.set(0, 0.38, -0.27);
      rig.parts.torso.add(glow);
      return rig;
    },
    samurai() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd2a4, shirt: 0x8b1e1e, pants: 0x222733, shoes: 0x171a21,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x7a3a2a,
        brow: -0.16, cast: 'all', sleeves: 'shirt',
      });
      const armor = toonMat(0x8b1e1e), gold = toonMat(0xf4c430, 0xc99018, 0.3), dark = toonMat(0x222733);
      const helm = sphere(0.28, dark, 16, 10);
      helm.position.y = 0.367;
      helm.scale.set(1.03, 0.54, 1.03);
      const crest = cone(0.08, 0.28, gold, 8);
      crest.position.y = 0.525;
      rig.parts.head.add(helm, crest);
      const chest = box(0.46, 0.36, 0.06, armor);
      chest.position.set(0, 0.28, -0.26);
      const sash = box(0.56, 0.08, 0.07, gold);
      sash.position.set(0, 0.05, -0.27);
      rig.parts.torso.add(chest, sash);
      return rig;
    },
    cactus() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0x79c66a, shirt: 0x2f9a55, pants: 0x236f3e, shoes: 0x1f4d2f,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x356b3d,
        brow: -0.05, cast: 'all', sleeves: 'shirt',
      });
      const spikeM = toonMat(0xe7ffd2);
      for (const [x, y, z] of [[0, 0.42, -0.02], [-0.22, 0.18, 0.02], [0.22, 0.18, 0.02]]) {
        const spike = cone(0.035, 0.12, spikeM, 6);
        spike.position.set(x, y, z);
        rig.parts.head.add(spike);
      }
      for (const side of [-1, 1]) {
        const thorn = cone(0.025, 0.09, spikeM, 6);
        thorn.rotation.z = side * 0.7;
        thorn.position.set(0.08 * side, -0.18, -0.02);
        rig.parts[side < 0 ? 'armL' : 'armR'].add(thorn);
      }
      return rig;
    },
    traveler() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xf0bd8d, shirt: 0xd89a4a, pants: 0x315b82, shoes: 0x4a3322,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x7a3a2a,
        brow: -0.08, cast: 'all', sleeves: 'shirt',
      });
      const hatM = toonMat(0xb77d35);
      const hat = cylinder(0.214, 0.254, 0.15, hatM, 14);
      hat.position.y = 0.421;
      const brim = cylinder(0.34, 0.34, 0.035, hatM, 14);
      brim.position.y = 0.347;
      brim.userData.outlineScale = 0.28;
      const band = cylinder(0.25, 0.257, 0.045, toonMat(0x6f482e), 14);
      band.position.y = 0.381;
      rig.parts.head.add(hat, brim, band);
      buildHeroBack(rig, 'pack', 0x6f8f4f);
      return rig;
    },
    rainbow() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd0a6, shirt: 0xff5d5d, pants: 0x3a7bd5, shoes: 0x222733,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x8a4b3a,
        brow: -0.05, cast: 'all',
      });
      [0xffd23f, 0x58c14c, 0x4fd8ff, 0xb15cff].forEach((c, i) => {
        const stripe = box(0.46, 0.055, 0.035, toonMat(c));
        stripe.position.set(0, 0.48 - i * 0.11, -0.27);
        rig.parts.torso.add(stripe);
      });
      const halo = cylinder(0.23, 0.23, 0.025, toonMat(0xffd23f), 18);
      halo.position.y = 0.35;
      halo.rotation.x = Math.PI / 2;
      rig.parts.head.add(halo);
      return rig;
    },
    gardener() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xf2c39a, shirt: 0x7fcf6a, pants: 0x3d7d4a, shoes: 0x5b3b24,
        eyeL: 0.058, eyeR: 0.058, mouth: 'smile', mouthColor: 0x7a3a2a,
        brow: -0.05, cast: 'all', sleeves: 'shirt',
      });
      const straw = toonMat(0xd8b45a);
      const hat = cylinder(0.225, 0.262, 0.13, straw, 14);
      hat.position.y = 0.415;
      const brim = cylinder(0.36, 0.36, 0.035, straw, 14);
      brim.position.y = 0.347;
      brim.userData.outlineScale = 0.28;
      const bib = box(0.3, 0.32, 0.04, toonMat(0x2f6f45));
      bib.position.set(0, 0.32, -0.27);
      const leaf = cone(0.06, 0.18, toonMat(0x58c14c), 8);
      leaf.position.set(0.14, 0.46, -0.27);
      leaf.rotation.z = -0.7;
      rig.parts.head.add(hat, brim);
      rig.parts.torso.add(bib, leaf);
      return rig;
    },
    zombie() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0x8fbf8f, shirt: 0x6b6f7a, pants: 0x3e4a5a, shoes: 0x2a2f36,
        eyeL: 0.055, eyeR: 0.04, eyeWhite: 0xd8ffd8, pupilColor: 0x334433,
        mouth: 'crooked', mouthColor: 0x394a39, brow: 0.12, cast: 'all',
      });
      const tearM = toonMat(0x48505c);
      const tear = box(0.22, 0.12, 0.035, tearM);
      tear.position.set(-0.1, 0.28, -0.27);
      tear.rotation.z = -0.25;
      const patch = box(0.12, 0.16, 0.035, toonMat(0x7f4f4f));
      patch.position.set(0.13, 0.1, -0.27);
      patch.rotation.z = 0.2;
      rig.parts.torso.add(tear, patch);
      return rig;
    },
    angel() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xffd9b8, shirt: 0xf8fbff, pants: 0xdfe8ff, shoes: 0xffd23f,
        eyeL: 0.06, eyeR: 0.06, eyeWhite: 0xf7fbff, pupilColor: 0x5d88c9,
        mouth: 'smile', mouthColor: 0x8a4b3a, brow: -0.05, cast: 'all', sleeves: 'shirt',
      });
      const goldM = toonMat(0xffd23f, 0xd19918, 0.45);
      const whiteM = toonMat(0xffffff, 0xdcecff, 0.35);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 6, 18), goldM);
      halo.position.y = 0.48;
      halo.rotation.x = Math.PI / 2;
      rig.parts.head.add(halo);
      const gem = sphere(0.065, goldM, 8, 6);
      gem.position.set(0, 0.38, -0.27);
      rig.parts.torso.add(gem);
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        wing.position.set(0.18 * side, 0.36, 0.29);
        wing.rotation.y = side * 0.45;
        wing.rotation.z = side * 0.16;
        for (let i = 0; i < 3; i++) {
          const feather = box(0.11, 0.34 - i * 0.055, 0.045, whiteM);
          feather.position.set(side * (0.05 + i * 0.055), -i * 0.06, 0.03);
          feather.rotation.z = side * (0.35 + i * 0.18);
          wing.add(feather);
        }
        rig.parts.torso.add(wing);
      }
      return rig;
    },
    demon() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0xd07a5a, shirt: 0x2a1518, pants: 0x4a1118, shoes: 0x151015,
        eyeL: 0.065, eyeR: 0.065, eyeWhite: 0xffe0d8, pupilColor: 0xff2b2b,
        mouth: 'crooked', mouthColor: 0x5a1010, brow: -0.16, cast: 'all', sleeves: 'shirt',
      });
      const redM = toonMat(0xff2b2b, 0x991111, 0.5);
      const darkM = toonMat(0x1a1118, 0x090608, 0.25);
      for (const side of [-1, 1]) {
        const horn = cone(0.07, 0.24, redM, 8);
        horn.position.set(0.13 * side, 0.43, 0.02);
        horn.rotation.z = -side * 0.28;
        rig.parts.head.add(horn);
      }
      const chest = sphere(0.07, redM, 8, 6);
      chest.position.set(0, 0.38, -0.27);
      rig.parts.torso.add(chest);
      const cape = box(0.5, 0.78, 0.045, darkM);
      cape.position.set(0, 0.08, 0.28);
      cape.rotation.x = -0.1;
      rig.parts.torso.add(cape);
      return rig;
    },
    radiation() {
      const rig = makeHumanoid({
        scale: 1.0, skin: 0x9bcf7a, shirt: 0x203421, pants: 0x16251a, shoes: 0x101812,
        eyeL: 0.058, eyeR: 0.058, eyeWhite: 0xd7ffd0, pupilColor: 0x77ff55,
        mouth: 'crooked', mouthColor: 0x163018, brow: -0.1, cast: 'all', sleeves: 'shirt',
      });
      const suitM = toonMat(0x203421);
      const glowM = toonMat(0x77ff55, 0x44aa33, 0.65);
      const darkM = toonMat(0x101812);
      const hood = sphere(0.295, suitM, 16, 12);
      hood.position.set(0, 0.15, 0.04);
      hood.scale.set(1.03, 1.05, 1.03);
      rig.parts.head.add(hood);
      const mask = box(0.26, 0.16, 0.075, darkM);
      mask.position.set(0, 0.08, -0.255);
      rig.parts.head.add(mask);
      for (const side of [-1, 1]) {
        const lens = sphere(0.055, glowM, 8, 6);
        lens.position.set(0.08 * side, 0.17, -0.29);
        rig.parts.head.add(lens);
        const filter = cylinder(0.04, 0.05, 0.12, darkM, 8);
        filter.position.set(0.08 * side, -0.02, -0.29);
        filter.rotation.x = Math.PI / 2;
        rig.parts.head.add(filter);
      }
      const chest = sphere(0.07, glowM, 8, 6);
      chest.position.set(0, 0.38, -0.27);
      rig.parts.torso.add(chest);
      for (let i = 0; i < 3; i++) {
        const ray = box(0.045, 0.18, 0.035, glowM);
        ray.position.set(0, 0.38, -0.29);
        ray.rotation.z = i * (Math.PI * 2 / 3);
        rig.parts.torso.add(ray);
      }
      const tank = cylinder(0.11, 0.11, 0.45, toonMat(0x324a33), 10);
      tank.position.set(0, 0.36, 0.35);
      rig.parts.torso.add(tank);
      return rig;
    },
    custom() {
      const hc = heroColors || {};
      const f = faceSpec(hc.face || 'smile');
      const b = bodySpec(hc.body || 'regular');
      const rig = makeHumanoid({
        scale: 1.0,
        skin: hc.skin ?? 0xffc9a3, shirt: hc.shirt ?? 0x2f80c3, pants: hc.pants ?? 0x474f63,
        shoes: hc.shoes != null ? hc.shoes : 0x303642,
        eyeL: 0.058, eyeR: 0.058, mouth: f.mouth, teeth: f.teeth, mouthColor: 0x8a4b3a, brow: -0.08, cast: 'all',
        ...b,
      });
      rig.spec.body = hc.body || 'regular';
      // 🎩 обрана шапка (колір hatColor); за замовчуванням кепка кольору сорочки
      const hatId = hc.hat || 'cap';
      const hatCol = hc.hatColor ?? hc.shirt ?? 0x2f80c3;
      buildHeroHat(rig.parts.head, hatId, hatCol);
      buildHeroHair(rig.parts.head, hc.hair || 'none', hatCol);
      buildHeroAccessory(rig, hc.accessory || 'none', hatCol);
      buildHeroBack(rig, hc.back || 'pack', hc.shirt);
      // 😎 окуляри для «крутого» обличчя
      if (f.glasses) {
        const frame = toonMat(0x11213b);
        const bridge = box(0.095, 0.032, 0.034, frame);
        bridge.position.set(0, 0.21, -rig.spec.headR - 0.013);
        rig.parts.head.add(bridge);
        for (const side of [-1, 1]) {
          const lens = sphere(0.086, frame, 10, 6);
          lens.userData.outlineScale = 0.3;
          lens.scale.set(1.1, 0.85, 0.4);
          lens.position.set(side * 0.105, 0.2, -rig.spec.headR - 0.012);
          const glint = box(0.026, 0.06, 0.012, toonMat(0x78d5ee));
          glint.rotation.z = -0.55;
          glint.userData.outlineScale = 0.1;
          glint.position.set(lens.position.x + 0.026, 0.215, lens.position.z - 0.032);
          const temple = box(0.03, 0.032, 0.205, frame);
          temple.position.set(side * 0.2, 0.212, lens.position.z + 0.095);
          temple.rotation.y = side * 0.425;
          rig.parts.head.add(lens, glint, temple);
        }
      }
      return rig;
    },
  };
  const safeSkinId = Object.hasOwn(builders, skinId) ? skinId : 'classic';
  const rig = builders[safeSkinId]();
  rig.heroSkin = safeSkinId;
  // Плечові шви й пояс перекривають стики жорстких частин під час руху.
  for (const side of [-1, 1]) {
    const shoulder = sphere(0.12, toonMat(rig.spec.shirt), 8, 6);
    shoulder.position.set(side * (0.25 * rig.spec.belly + 0.042), 0.546, 0);
    shoulder.scale.set(1.29, 0.97, 1.05);
    rig.parts.torso.add(shoulder);
  }
  const waist = cylinder(0.247, 0.262, 0.183, toonMat(rig.spec.pants), 12);
  waist.position.y = -0.025;
  waist.scale.set(rig.spec.belly, 1, 0.76 * rig.spec.belly);
  rig.parts.torso.add(waist);
  if (safeSkinId === 'classic' || safeSkinId === 'custom') {
    const belt = cylinder(0.252, 0.264, 0.085, toonMat(0x1b3452), 12);
    belt.scale.set(rig.spec.belly, 1, 0.85 * rig.spec.belly);
    belt.position.y = 0.031;
    const buckle = box(0.105, 0.088, 0.036, toonMat(0xffb546));
    buckle.position.set(0, 0.035, -0.228 * rig.spec.belly);
    rig.parts.torso.add(belt, buckle);
  }
  // спільне для всіх скінів: рюкзачок (крім скінів зі своїм предметом на спині)
  if (!['astro', 'custom', 'angel', 'demon', 'radiation', 'hunter', 'legend', 'super', 'wizard', 'traveler'].includes(safeSkinId)) {
    buildHeroBack(rig, 'pack', safeSkinId === 'ninja' ? 0x394150 : 0x55a04b);
  }
  bakeRig(rig, true);
  return rig;
}

const CIV_SHIRTS = [0xe2725b, 0x6fa8dc, 0xc99fd1, 0xf2c14e];
const CIV_SKINS = [0xffc9a3, 0xf2b48c, 0xffd9b8];

// Мешканці Сонячного потрапляють у крупний план біля хліва. Одяг
// приєднується до основної сітки, додаткового проходу за кожен аксесуар немає.
function dressVillager(rig) {
  const {head, torso, armL, armR, legL, legR} = rig.parts;
  const medic = rig.civKind === 'medic', child = rig.civKind === 'kid';
  const cloth = toonMat(rig.spec.shirt), trousers = toonMat(rig.spec.pants);
  const dark = toonMat(0x243653), white = toonMat(0xfff8e7);
  const trim = toonMat(medic ? 0x00898e : child ? 0xfbb54a : 0xeec14a);
  const hair = toonMat(medic ? 0x793c37 : child ? 0x643a27 : 0xd7d8d1);
  function put(parent, mesh, x, y, z) {
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function oval(parent, mat, x, y, z, w, h, d) {
    const m = put(parent, sphere(1, mat, 10, 7), x, y, z);
    m.scale.set(w,h,d);
    return m;
  }
  oval(torso, trousers, 0, -.025, 0, .262, .163, .195);
  put(torso, cylinder(.256, .274, .19, cloth, 12), 0, .091, 0).scale.z = .85;
  put(torso, cylinder(.275, .272, .042, trim, 12), 0, .006, 0).scale.z = .86;
  for (const dir of [-1,1]) {
    const leg = dir < 0 ? legL : legR, arm = dir < 0 ? armL : armR;
    arm.position.x = dir * .313;
    oval(arm, cloth, 0, -.043, 0, .136, .16, .135);
    put(arm, cylinder(.103,.098,.067,trim,10),0,-.498,0);
    oval(arm, toonMat(rig.spec.skin), -dir*.067, -.599, -.071, .044,.063,.042);
    put(leg, cylinder(.112, .11, .143, trousers, 10),0,-.735,0);
    put(leg, cylinder(.116, .115, .052, trim, 10),0,-.714,0);
    oval(leg, dark, 0,-.82,-.053, .119,.10,.176);
    put(leg, box(.207,.048,.347,white),0,-.898,-.048);
    for (let i=0;i<2;i++) put(leg, box(.115,.012,.024,white),0,-.753-.018*i,-.133-.026*i);
    oval(head, toonMat(rig.spec.skin), dir*(rig.spec.headR-.01), .134,0, .055,.066,.048);
    oval(head, hair, dir*.211,.238,-.078,.06,.099,.067);
  }
  if (medic) {
    oval(head,hair,0,.177,.084,.269,.213,.212);
    oval(head,hair,0,.18,.324,.125,.118,.123);
    put(head,cylinder(.239,.25,.036,trim,16),0,.341,0);
    put(head,box(.105,.031,.023,toonMat(0xd32f2f)),0,.387,-.23);
    for (let i=0;i<3;i++) put(torso,box(.046,.027,.02,trim),0,.087+i*.073,-.23);
    // Сумка з клапаном і світлою окантовкою.
    oval(torso,trim,0,.308,.272,.241,.27,.112);
    put(torso,box(.34,.21,.057,dark),0,.268,.341);
    put(torso,box(.357,.064,.062,white),0,.358,.354);
  } else if (child) {
    oval(head,hair,0,.273,.072,.336,.222,.298);
    for(let i=-1;i<=1;i++) oval(head,hair,.148*i,.174,.205,.152,.168,.132);
    for (let i=-2; i<=2; i++) oval(head,hair,.106*i,.323,-.195+.012*i*i,.095,.086,.092);
    oval(torso,trim,0,.601,.128,.291,.132,.215);
    put(torso,box(.26,.13,.057,dark),0,.177,-.206);
    put(torso,box(.224,.03,.025,trim),0,.217,-.241);
  } else {
    for (const dir of [-1,1]) {
      const rim = new THREE.Mesh(cachedGeo('reading-frame', () => new THREE.TorusGeometry(.079,.012,5,16)),dark);
      put(head,rim,dir*.102,.194,-.294);
      oval(head,hair,dir*.122,.318,-.18,.128,.062,.095);
      oval(torso,trim,dir*.118,.577,-.178,.127,.067,.059).rotation.z = dir*.36;
    }
    put(head,box(.053,.018,.02,dark),0,.195,-.293);
    for (let i=0;i<4;i++) oval(torso,white,0,.16+i*.092,-.234,.022,.023,.019);
  }
  rig.spec.outfit = 'village';
  bakeRigSkinned(rig);
  return rig;
}

export function makeCivilian(kind, rng, district = null) {
  const village = district === true || district === 'UKR';
  if (kind.startsWith('astronaut-')) {
    const role = kind.slice('astronaut-'.length);
    const accents = { commander: 0xd84b43, engineer: 0x3c78c5, medic: 0x45a66b };
    const accentM = toonMat(accents[role] || 0x3c78c5);
    const suitM = toonMat(0xf1f3f6);
    const darkM = toonMat(0x303846);
    const rig = makeHumanoid({
      skin: rng.pick(CIV_SKINS), shirt: 0xf1f3f6, pants: 0xe1e5ea, shoes: 0x596273,
      mouth: 'smile', brow: -0.05,
    });

    // Великий герметичний шолом: темна оболонка, синій візор і білий обід.
    const helmet = sphere(0.36, darkM, 16, 12);
    helmet.position.y = 0.04;
    const visor = sphere(0.29, toonMat(0x63b8e8, 0x246f9f, 0.55), 14, 10);
    visor.scale.set(1, 0.72, 0.22);
    visor.position.set(0, 0.06, -0.29);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.035, 7, 16), suitM);
    rim.scale.y = 0.72;
    rim.position.set(0, 0.06, -0.34);
    rig.parts.head.add(helmet, visor, rim);

    // Система життєзабезпечення і кольорова смуга спеціальності.
    const pack = box(0.42, 0.58, 0.22, darkM);
    pack.position.set(0, 0.35, 0.34);
    const tankL = cylinder(0.08, 0.08, 0.48, suitM, 10);
    tankL.position.set(-0.14, 0.35, 0.48);
    const tankR = tankL.clone(); tankR.position.x = 0.14;
    const stripe = box(0.34, 0.08, 0.03, accentM);
    stripe.position.set(0, 0.45, -0.27);
    const badge = box(0.08, 0.1, 0.025, accentM);
    badge.position.set(0.12, 0.31, -0.275);
    rig.parts.torso.add(pack, tankL, tankR, stripe, badge);
    rig.civKind = kind;
    rig.astronaut = true;
    rig.astronautRole = role;
    bakeRig(rig, true);
    return rig;
  }
  if (kind.startsWith('musician-')) {
    const instrument = kind.slice('musician-'.length);
    const shirts = { trumpet: 0xd84735, guitar: 0xf0b52f, drum: 0x3c78b5 };
    const rig = makeHumanoid({
      skin: rng.pick(CIV_SKINS), shirt: shirts[instrument] || 0xd84735, pants: 0x282b35, shoes: 0x17191f,
      mouth: 'smile', brow: -0.05,
    });
    rig.civKind = kind;
    rig.instrument = instrument;
    workwear(rig, 'ESP');
    rig.spec.outfit = 'village';
    rig.spec.wardrobe = 'ESP';
    bakeRigSkinned(rig);
    return rig;
  }
  const outfit = workColors(district, kind);
  if (outfit) {
    // Зберігаємо кількість виборів RNG, щоб одяг не змінив решту карти.
    const skin = kind === 'granny' ? 0xf2b48c : rng.pick(CIV_SKINS);
    if (kind === 'kid') rng.pick(CIV_SHIRTS);
    const rig = makeHumanoid({
      ...outfit, skin, scale: kind === 'kid' ? .72 : kind === 'granny' ? .94 : 1,
      headR: kind === 'kid' ? .31 : .27, mouth:'smile', brow:-.05,
    });
    rig.civKind = kind;
    workwear(rig, district);
    rig.spec.outfit = 'village';
    return bakeRigSkinned(rig);
  }
  if (kind === 'medic') {
    const rig = makeHumanoid({
      skin: rng.pick(CIV_SKINS), shirt: 0xf5f5f5, pants: 0xd84f4f, shoes: 0xffffff,
      mouth: 'smile', brow: -0.05,
    });
    // червоний хрест на грудях
    const redM = toonMat(0xd32f2f);
    const c1 = box(0.06, 0.18, 0.02, redM);
    c1.position.set(0, 0.4, -0.255);
    const c2 = box(0.18, 0.06, 0.02, redM);
    c2.position.set(0, 0.4, -0.255);
    rig.parts.torso.add(c1, c2);
    // біла шапочка
    const capM = toonMat(0xffffff);
    const cap = cylinder(0.2, 0.24, 0.1, capM, 12);
    cap.position.y = 0.38;
    const cr1 = box(0.04, 0.1, 0.02, redM);
    cr1.position.set(0, 0.38, -0.225);
    rig.parts.head.add(cap, cr1);
    rig.civKind = 'medic';
    if (village) return dressVillager(rig);
    bakeRig(rig);
    return rig;
  }
  if (kind === 'granny') {
    const rig = makeHumanoid({
      skin: 0xf2b48c, shirt: 0x8d6bb8, pants: 0x5d4a66, shoes: 0x46342a,
      mouth: 'smile', scale: 0.94,
    });
    // хустинка
    const scarfM = toonMat(0xe2c044);
    const scarf = sphere(0.3, scarfM, 14, 10);
    scarf.position.y = 0.18;
    scarf.scale.set(1.02, 0.9, 1.02);
    scarf.position.z = 0.03;
    rig.parts.head.add(scarf);
    const knot = box(0.08, 0.12, 0.06, scarfM);
    knot.position.set(0, -0.05, -0.24);
    rig.parts.head.add(knot);
    rig.civKind = 'granny';
    if (village) return dressVillager(rig);
    bakeRig(rig);
    return rig;
  }
  // дитина
  const rig = makeHumanoid({
    skin: rng.pick(CIV_SKINS), shirt: rng.pick(CIV_SHIRTS), pants: 0x4a6da7, shoes: 0xd9d9d9,
    scale: 0.68, headR: 0.32, mouth: 'smile',
  });
  const hairM = toonMat(0x6b4f3a);
  const hair = sphere(0.33, hairM, 14, 10);
  hair.position.y = 0.22;
  hair.scale.set(1, 0.55, 1);
  rig.parts.head.add(hair);
  rig.civKind = 'kid';
  if (village) return dressVillager(rig);
  bakeRig(rig);
  return rig;
}

// ============================================================
// Зброя. Ствол уздовж -Z, muzzle — точка вильоту.
// ============================================================
export function makeGunMesh(kind) {
  const g = new THREE.Group();
  const darkM = toonMat(0x3a4252);
  const midM = toonMat(0x71819c);
  const lightM = toonMat(0x99a8c2);
  const accentM = toonMat(0xff8c42, 0xcc5500, 0.15);
  const muzzle = new THREE.Object3D();
  if (kind === 'fists') {
    muzzle.position.set(0, -0.08, -0.18);
  } else if (kind === 'rifle') {
    const body = box(0.07, 0.1, 0.55, midM);
    body.position.z = -0.15;
    const topRail = box(0.05, 0.025, 0.45, lightM);
    topRail.position.set(0, 0.06, -0.15);
    const barrel = cylinder(0.022, 0.022, 0.3, darkM, 10);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, -0.55);
    const tip = cylinder(0.036, 0.036, 0.08, accentM, 10);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0.015, -0.69);
    const stock = box(0.055, 0.12, 0.2, darkM);
    stock.position.set(0, -0.025, 0.2);
    const stockPad = box(0.06, 0.13, 0.04, accentM);
    stockPad.position.set(0, -0.025, 0.3);
    const mag = box(0.05, 0.16, 0.09, accentM);
    mag.position.set(0, -0.12, -0.12);
    mag.rotation.x = 0.18;
    const grip = box(0.05, 0.12, 0.06, darkM);
    grip.position.set(0, -0.1, 0.05);
    grip.rotation.x = -0.3;
    const sightF = box(0.02, 0.045, 0.03, darkM);
    sightF.position.set(0, 0.095, -0.36);
    const sightR = box(0.045, 0.04, 0.03, darkM);
    sightR.position.set(0, 0.095, 0.04);
    g.add(body, topRail, barrel, tip, stock, stockPad, mag, grip, sightF, sightR);
    muzzle.position.set(0, 0.015, -0.74);
  } else if (kind === 'shotgun') {
    const woodM = toonMat(0x8a5a32);
    // два стволи поруч
    for (const side of [-1, 1]) {
      const barrel = cylinder(0.032, 0.032, 0.52, darkM, 10);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * 0.034, 0.02, -0.3);
      const tip = cylinder(0.038, 0.038, 0.05, accentM, 10);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(side * 0.034, 0.02, -0.55);
      g.add(barrel, tip);
    }
    const receiver = box(0.1, 0.1, 0.18, midM);
    receiver.position.set(0, 0, -0.02);
    const stock = box(0.07, 0.11, 0.26, woodM);
    stock.position.set(0, -0.04, 0.18);
    stock.rotation.x = -0.12;
    const pump = box(0.09, 0.07, 0.16, woodM);
    pump.position.set(0, -0.03, -0.32);
    const sightF = box(0.018, 0.035, 0.025, accentM);
    sightF.position.set(0, 0.065, -0.5);
    g.add(receiver, stock, pump, sightF);
    muzzle.position.set(0, 0.02, -0.58);
  } else if (kind === 'smg') {
    const tealM = toonMat(0x3fae9c, 0x1a6e60, 0.12);
    const body = box(0.065, 0.1, 0.34, midM);
    body.position.z = -0.08;
    const shroud = cylinder(0.034, 0.034, 0.22, tealM, 10);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.02, -0.33);
    const barrel = cylinder(0.018, 0.018, 0.1, darkM, 8);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.48);
    const mag = box(0.045, 0.24, 0.07, darkM);
    mag.position.set(0, -0.16, -0.1);
    mag.rotation.x = 0.12;
    const grip = box(0.05, 0.12, 0.06, darkM);
    grip.position.set(0, -0.1, 0.06);
    grip.rotation.x = -0.25;
    const stockBar = box(0.03, 0.03, 0.18, lightM);
    stockBar.position.set(0, 0.02, 0.18);
    const stockPad = box(0.05, 0.1, 0.04, tealM);
    stockPad.position.set(0, 0, 0.28);
    const sightF = box(0.016, 0.035, 0.02, tealM);
    sightF.position.set(0, 0.08, -0.3);
    g.add(body, shroud, barrel, mag, grip, stockBar, stockPad, sightF);
    muzzle.position.set(0, 0.02, -0.54);
  } else if (kind === 'magnum') {
    const steelM = toonMat(0xb8c4d4);
    const woodM = toonMat(0x7a4a28);
    const barrel = box(0.05, 0.07, 0.34, steelM);
    barrel.position.set(0, 0.03, -0.22);
    const under = cylinder(0.02, 0.02, 0.3, steelM, 8);
    under.rotation.x = Math.PI / 2;
    under.position.set(0, -0.012, -0.2);
    const drum = cylinder(0.052, 0.052, 0.09, darkM, 8);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, 0.005, -0.02);
    const frame = box(0.04, 0.1, 0.14, steelM);
    frame.position.set(0, 0.0, 0.02);
    const grip = box(0.05, 0.14, 0.07, woodM);
    grip.position.set(0, -0.1, 0.07);
    grip.rotation.x = -0.32;
    const hammer = box(0.02, 0.05, 0.03, darkM);
    hammer.position.set(0, 0.075, 0.07);
    const sightF = box(0.014, 0.035, 0.02, accentM);
    sightF.position.set(0, 0.085, -0.36);
    g.add(barrel, under, drum, frame, grip, hammer, sightF);
    muzzle.position.set(0, 0.03, -0.42);
  } else if (kind === 'sniper') {
    const camoM = toonMat(0x5e7050);
    const body = box(0.06, 0.09, 0.5, camoM);
    body.position.z = -0.1;
    const barrel = cylinder(0.02, 0.02, 0.55, darkM, 10);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.62);
    const brake = cylinder(0.034, 0.034, 0.09, accentM, 8);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.02, -0.88);
    // оптичний приціл
    const scope = cylinder(0.035, 0.035, 0.22, darkM, 10);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.1, -0.1);
    const lens = cylinder(0.04, 0.04, 0.02, toonMat(0x9fd8ff, 0x4fb8ff, 0.6), 10);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.1, -0.22);
    const mount1 = box(0.02, 0.05, 0.03, midM);
    mount1.position.set(0, 0.06, -0.16);
    const mount2 = box(0.02, 0.05, 0.03, midM);
    mount2.position.set(0, 0.06, -0.04);
    const mag = box(0.05, 0.12, 0.1, darkM);
    mag.position.set(0, -0.1, -0.14);
    const stock = box(0.055, 0.12, 0.24, camoM);
    stock.position.set(0, -0.03, 0.22);
    stock.rotation.x = -0.1;
    const cheek = box(0.05, 0.04, 0.14, accentM);
    cheek.position.set(0, 0.045, 0.22);
    const grip = box(0.05, 0.11, 0.06, darkM);
    grip.position.set(0, -0.1, 0.07);
    grip.rotation.x = -0.3;
    // сошки
    for (const side of [-1, 1]) {
      const leg = cylinder(0.012, 0.012, 0.16, lightM, 6);
      leg.position.set(side * 0.05, -0.1, -0.42);
      leg.rotation.z = side * 0.4;
      g.add(leg);
    }
    g.add(body, barrel, brake, scope, lens, mount1, mount2, mag, stock, cheek, grip);
    muzzle.position.set(0, 0.02, -0.94);
  } else if (kind === 'laser') {
    // 🔫 Лазер: футуристична зброя з ціановою «лінзою» на дулі
    const cyanM = toonMat(0x2bd6e0, 0x0f8a92, 0.5);
    const glowM = toonMat(0x9ffcff, 0x4fe0ff, 0.85);
    const body = box(0.08, 0.12, 0.42, midM);
    body.position.z = -0.1;
    const topFin = box(0.04, 0.05, 0.34, cyanM);
    topFin.position.set(0, 0.09, -0.12);
    const emitter = cylinder(0.05, 0.07, 0.22, darkM, 10);
    emitter.rotation.x = Math.PI / 2;
    emitter.position.set(0, 0.02, -0.4);
    const lens = cylinder(0.055, 0.055, 0.04, glowM, 12);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.02, -0.52);
    const coil1 = cylinder(0.062, 0.062, 0.03, cyanM, 10);
    coil1.rotation.x = Math.PI / 2;
    coil1.position.set(0, 0.02, -0.32);
    const coil2 = cylinder(0.062, 0.062, 0.03, cyanM, 10);
    coil2.rotation.x = Math.PI / 2;
    coil2.position.set(0, 0.02, -0.22);
    const grip = box(0.05, 0.13, 0.07, darkM);
    grip.position.set(0, -0.1, 0.06);
    grip.rotation.x = -0.28;
    const cell = box(0.06, 0.1, 0.12, glowM); // енергоблок-«балон»
    cell.position.set(0, -0.05, 0.16);
    const stock = box(0.05, 0.1, 0.16, midM);
    stock.position.set(0, -0.02, 0.24);
    g.add(body, topFin, emitter, lens, coil1, coil2, grip, cell, stock);
    muzzle.position.set(0, 0.02, -0.56);
  } else if (kind === 'flamethrower') {
    // 🔥 Вогнемет: широке сопло + балон-резервуар
    const redM = toonMat(0xc0392b, 0x7a2018, 0.3);
    const tank = cylinder(0.08, 0.08, 0.3, redM, 12); // балон
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0, -0.04, 0.18);
    const tankCap = cylinder(0.085, 0.085, 0.05, accentM, 12);
    tankCap.rotation.z = Math.PI / 2;
    tankCap.position.set(0.16, -0.04, 0.18);
    const body = box(0.07, 0.1, 0.34, midM);
    body.position.z = -0.06;
    const pipe = cylinder(0.022, 0.022, 0.4, darkM, 8);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(0, 0.02, -0.26);
    const nozzle = cylinder(0.06, 0.035, 0.14, darkM, 12); // розтруб сопла
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(0, 0.02, -0.5);
    const pilot = cone(0.025, 0.07, accentM, 8); // вогник-запальник
    pilot.rotation.x = -Math.PI / 2;
    pilot.position.set(0.05, 0.06, -0.5);
    const grip = box(0.05, 0.13, 0.07, darkM);
    grip.position.set(0, -0.1, 0.04);
    grip.rotation.x = -0.25;
    const grip2 = box(0.05, 0.1, 0.06, darkM);
    grip2.position.set(0, -0.07, -0.2);
    g.add(tank, tankCap, body, pipe, nozzle, pilot, grip, grip2);
    muzzle.position.set(0, 0.02, -0.58);
  } else if (kind === 'staff') {
    const woodM = toonMat(0x6d4a2f);
    const goldM = toonMat(0xffd23f, 0xd19918, 0.35);
    const crystalM = toonMat(0x8fd7ff, 0x4fb8ff, 0.75);
    const shaft = cylinder(0.025, 0.025, 0.75, woodM, 10);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.02, -0.2);
    const ring1 = cylinder(0.035, 0.035, 0.035, goldM, 10);
    ring1.rotation.x = Math.PI / 2;
    ring1.position.set(0, 0.02, -0.5);
    const ring2 = cylinder(0.035, 0.035, 0.035, goldM, 10);
    ring2.rotation.x = Math.PI / 2;
    ring2.position.set(0, 0.02, 0.12);
    const gem = sphere(0.075, crystalM, 12, 8);
    gem.position.set(0, 0.02, -0.62);
    const grip = box(0.05, 0.12, 0.06, woodM);
    grip.position.set(0, -0.1, 0.06);
    grip.rotation.x = -0.25;
    g.add(shaft, ring1, ring2, gem, grip);
    muzzle.position.set(0, 0.02, -0.72);
  } else if (kind === 'axe') {
    const woodM = toonMat(0x704523);
    const steelM = toonMat(0xb8c4cf, 0xffffff, 0.25);
    const shaft = cylinder(0.035, 0.045, 0.78, woodM, 10);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.12;
    const head = box(0.09, 0.13, 0.3, steelM);
    head.position.set(0, 0.02, -0.49);
    head.rotation.y = -0.18;
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.055, 3), steelM);
    blade.rotation.z = Math.PI / 2;
    blade.position.set(0.12, 0.02, -0.54);
    blade.scale.set(1, 1, 0.65);
    g.add(shaft, head, blade);
    muzzle.position.set(0, 0.02, -0.68);
  } else if (kind === 'pickaxe') {
    const woodM = toonMat(0x704523);
    const steelM = toonMat(0x9daab7, 0xffffff, 0.22);
    const shaft = cylinder(0.035, 0.045, 0.82, woodM, 10);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.12;
    const bar = cylinder(0.045, 0.055, 0.48, steelM, 10);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.02, -0.53);
    for (const side of [-1, 1]) {
      const tip = cone(0.075, 0.28, steelM, 8);
      tip.rotation.z = side * Math.PI / 2;
      tip.position.set(side * 0.36, 0.02, -0.53);
      g.add(tip);
    }
    g.add(shaft, bar);
    muzzle.position.set(0, 0.02, -0.68);
  } else if (kind === 'sword') {
    const bladeM = toonMat(0xc9d0d8, 0xffffff, 0.25);
    const edgeM = toonMat(0xe8eef6, 0xffffff, 0.35);
    const goldM = toonMat(0xffd23f, 0xd19918, 0.35);
    const gripM = toonMat(0x3a2422);
    const blade = box(0.075, 0.018, 0.68, bladeM);
    blade.position.set(0, 0.035, -0.34);
    const ridge = box(0.018, 0.024, 0.52, edgeM);
    ridge.position.set(0, 0.043, -0.34);
    const tip = cone(0.045, 0.12, bladeM, 4);
    tip.rotation.x = -Math.PI / 2;
    tip.rotation.z = Math.PI / 4;
    tip.position.set(0, 0.035, -0.74);
    const guard = box(0.32, 0.05, 0.045, goldM);
    guard.position.set(0, 0.02, 0.04);
    const grip = box(0.055, 0.12, 0.18, gripM);
    grip.position.set(0, -0.06, 0.18);
    grip.rotation.x = -0.18;
    const pommel = sphere(0.045, goldM, 8, 6);
    pommel.position.set(0, -0.08, 0.3);
    const marker = new THREE.Object3D();
    marker.name = 'sword-blade';
    marker.position.copy(blade.position);
    g.add(blade, ridge, tip, guard, grip, pommel, marker);
    muzzle.position.set(0, 0.035, -0.78);
  } else if (kind === 'hammer') {
    // 🔨 бойовий молот: важка голова на держаку (режим «Оборона турелі»)
    const headM = toonMat(0x8a94a0, 0xffffff, 0.2);
    const bandM = toonMat(0xffd23f, 0xd19918, 0.35);
    const shaftM = toonMat(0x5a3a26);
    // компактний, щоб від 1-ї особи не затуляв пів-екрана (зловлено скріншотом)
    const shaft = cylinder(0.03, 0.035, 0.55, shaftM, 8);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0.02, -0.14);
    const head = box(0.16, 0.14, 0.22, headM);
    head.position.set(0, 0.03, -0.4);
    const band1 = box(0.18, 0.04, 0.05, bandM);
    band1.position.set(0, 0.03, -0.33);
    const band2 = box(0.18, 0.04, 0.05, bandM);
    band2.position.set(0, 0.03, -0.47);
    const grip = box(0.05, 0.1, 0.12, toonMat(0x3a2422));
    grip.position.set(0, -0.05, 0.12);
    grip.rotation.x = -0.18;
    g.add(shaft, head, band1, band2, grip);
    muzzle.position.set(0, 0.03, -0.44);
  } else if (kind === 'bazooka') {
    const oliveM = toonMat(0x6b7a4a);
    const tube = cylinder(0.075, 0.075, 0.85, oliveM, 12);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.05, -0.1);
    const mouth = cylinder(0.105, 0.085, 0.14, darkM, 12);
    mouth.rotation.x = Math.PI / 2;
    mouth.position.set(0, 0.05, -0.58);
    const back = cylinder(0.085, 0.1, 0.12, darkM, 12);
    back.rotation.x = Math.PI / 2;
    back.position.set(0, 0.05, 0.38);
    // бойова частина ракети визирає
    const warhead = cone(0.06, 0.16, accentM, 10);
    warhead.rotation.x = -Math.PI / 2;
    warhead.position.set(0, 0.05, -0.62);
    const grip = box(0.05, 0.14, 0.07, darkM);
    grip.position.set(0, -0.08, 0.02);
    grip.rotation.x = -0.2;
    const grip2 = box(0.05, 0.1, 0.06, darkM);
    grip2.position.set(0, -0.06, -0.22);
    const sight = box(0.02, 0.09, 0.03, lightM);
    sight.position.set(0, 0.16, -0.2);
    const band1 = cylinder(0.08, 0.08, 0.05, toonMat(0xffd23f), 12);
    band1.rotation.x = Math.PI / 2;
    band1.position.set(0, 0.05, -0.35);
    g.add(tube, mouth, back, warhead, grip, grip2, sight, band1);
    muzzle.position.set(0, 0.05, -0.68);
  } else {
    const slide = box(0.06, 0.09, 0.28, midM);
    slide.position.z = -0.06;
    const slideTop = box(0.05, 0.028, 0.26, lightM);
    slideTop.position.set(0, 0.052, -0.06);
    const tip = box(0.064, 0.06, 0.05, accentM);
    tip.position.set(0, 0.005, -0.21);
    const grip = box(0.055, 0.16, 0.09, darkM);
    grip.position.set(0, -0.1, 0.04);
    grip.rotation.x = -0.22;
    const gripPanel = box(0.062, 0.1, 0.06, accentM);
    gripPanel.position.set(0, -0.09, 0.045);
    gripPanel.rotation.x = -0.22;
    const guard = box(0.03, 0.02, 0.08, darkM);
    guard.position.set(0, -0.055, -0.02);
    const sightF = box(0.016, 0.03, 0.02, darkM);
    sightF.position.set(0, 0.075, -0.18);
    const sightR = box(0.04, 0.026, 0.02, darkM);
    sightR.position.set(0, 0.073, 0.06);
    g.add(slide, slideTop, tip, grip, gripPanel, guard, sightF, sightR);
    muzzle.position.set(0, 0.02, -0.24);
  }
  g.add(muzzle);
  return { group: g, muzzle };
}

// Руки від першої особи (кріпляться до камери)
export function makeFPArms(gunKind) {
  const g = new THREE.Group();
  const skinM = toonMat(0xffc9a3);
  const sleeveM = toonMat(0x2f80c3);
  const sword = ['sword', 'hammer', 'axe', 'pickaxe'].includes(gunKind); // інструменти тримаємо як меч
  const gun = makeGunMesh(gunKind);
  if (sword) {
    gun.group.position.set(0.06, -0.04, 0.08);
    gun.group.rotation.set(Math.PI / 2 - 0.22, 0.16, -0.52);
    if (gunKind === 'hammer') {
      // молот масивніший за меч — зменшуємо і опускаємо, щоб не затуляв пів-екрана
      gun.group.scale.setScalar(0.62);
      gun.group.position.set(0.1, -0.12, 0.1);
    }
  } else {
    gun.group.position.set(0, 0, 0);
  }
  g.add(gun.group);
  // права рука тримає руків'я
  const armR = capsule(0.055, 0.3, sleeveM);
  armR.rotation.x = Math.PI / 2 - (sword ? 0.18 : 0.45);
  armR.rotation.z = sword ? -0.68 : -0.35;
  armR.position.set(sword ? 0.08 : 0.1, sword ? -0.22 : -0.18, 0.22);
  const handR = sphere(0.06, skinM, 10, 8);
  handR.position.set(sword ? 0.03 : 0.005, -0.09, sword ? 0.1 : 0.05);
  // ліва рука підтримує цівку
  const longGun = ['rifle', 'shotgun', 'smg', 'sniper', 'bazooka', 'staff'].includes(gunKind);
  const armL = capsule(0.055, 0.28, sleeveM);
  armL.rotation.x = Math.PI / 2 - (sword ? 0.05 : 0.25);
  armL.rotation.z = sword ? 0.25 : 0.5;
  armL.position.set(sword ? -0.18 : -0.12, sword ? -0.25 : -0.2, longGun ? -0.1 : 0.1);
  const handL = sphere(0.07, skinM, 10, 8);
  handL.position.set(sword ? -0.06 : -0.025, -0.085, longGun ? -0.24 : 0.0);
  g.add(armR, handR, armL, handL);
  bakeGroupMeshes(g, { outline: 0.01 });
  return { group: g, muzzle: gun.muzzle };
}

// ============================================================
// 🐶 Песик Дружок — компаньйон героя
// ============================================================
function makeDog() {
  const root = new THREE.Group();
  const furM = toonMat(0xc98f4e);
  const darkM = toonMat(0xa06a32);

  // тулуб (горизонтальна капсула)
  const body = capsule(0.16, 0.34, furM);
  body.rotation.x = Math.PI / 2;
  body.position.y = 0.34;
  body.castShadow = true;
  root.add(body);

  // голова (дивиться у -Z, як усі)
  const headG = new THREE.Group();
  headG.position.set(0, 0.52, -0.28);
  const head = sphere(0.16, furM, 14, 10);
  head.castShadow = true;
  headG.add(head);
  const snout = box(0.12, 0.09, 0.12, toonMat(0xe2b27a));
  snout.position.set(0, -0.03, -0.16);
  headG.add(snout);
  const nose = sphere(0.035, toonMat(0x3a2a1a), 8, 6);
  nose.position.set(0, 0, -0.22);
  headG.add(nose);
  for (const side of [-1, 1]) {
    const eye = sphere(0.03, toonMat(0x222222), 8, 6);
    eye.position.set(0.07 * side, 0.06, -0.13);
    headG.add(eye);
    const ear = box(0.07, 0.14, 0.04, darkM);
    ear.position.set(0.11 * side, 0.16, 0.02);
    ear.rotation.z = -0.3 * side;
    headG.add(ear);
  }
  root.add(headG);

  // лапи
  const legs = [];
  for (const [lx, lz] of [[-0.1, -0.16], [0.1, -0.16], [-0.1, 0.16], [0.1, 0.16]]) {
    const leg = new THREE.Group();
    leg.position.set(lx, 0.26, lz);
    const lm = capsule(0.045, 0.18, darkM, 3, 8);
    lm.position.y = -0.12;
    leg.add(lm);
    root.add(leg);
    legs.push(leg);
  }

  // хвостик
  const tail = new THREE.Group();
  tail.position.set(0, 0.42, 0.26);
  const tm = capsule(0.04, 0.16, furM, 3, 8);
  tm.position.y = 0.08;
  tm.rotation.x = -0.7;
  tail.add(tm);
  root.add(tail);

  // нашийник
  const collar = cylinder(0.13, 0.13, 0.045, toonMat(0xd84f4f), 12);
  collar.position.set(0, 0.47, -0.2);
  collar.rotation.x = 0.5;
  root.add(collar);

  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// ============================================================
// 🐾 УЛЮБЛЕНЦІ (процедурні моделі в стилі makeDog)
// Кожен білдер повертає { group, head, legs|wings, tail, phase } —
// Pet.update анімує наявні частини за типом руху (quad/bird/hop).
// ============================================================

// спільні милі очі з відблиском
function petEyes(headG, dx, dy, dz, r = 0.028, color = 0x141414) {
  for (const side of [-1, 1]) {
    const eye = sphere(r, toonMat(color), 8, 6);
    eye.position.set(dx * side, dy, dz);
    headG.add(eye);
    const glint = sphere(r * 0.42, toonMat(0xffffff), 6, 5);
    glint.position.set(dx * side - 0.008, dy + 0.012, dz - 0.012);
    headG.add(glint);
  }
}

// 🐱 кошеня: струнке, трикутні вушка, вуса, довгий хвіст
function makeCat() {
  const root = new THREE.Group();
  const furM = toonMat(0x9aa0a6), darkM = toonMat(0x6f757b), pinkM = toonMat(0xe79aa6);
  const body = capsule(0.12, 0.28, furM); body.rotation.x = Math.PI / 2; body.position.y = 0.3; body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.46, -0.22);
  const head = sphere(0.13, furM, 14, 10); head.castShadow = true; headG.add(head);
  const muzzle = sphere(0.07, toonMat(0xc7ccd1), 10, 8); muzzle.position.set(0, -0.03, -0.1); muzzle.scale.set(1, 0.7, 0.8); headG.add(muzzle);
  const nose = sphere(0.02, pinkM, 8, 6); nose.position.set(0, -0.01, -0.15); headG.add(nose);
  petEyes(headG, 0.06, 0.04, -0.11, 0.026, 0x6bbf59);
  for (const side of [-1, 1]) {
    const ear = cone(0.055, 0.12, furM, 4); ear.position.set(0.075 * side, 0.13, 0.01); ear.rotation.z = -0.18 * side; headG.add(ear);
    const earIn = cone(0.028, 0.07, pinkM, 4); earIn.position.set(0.075 * side, 0.135, -0.005); earIn.rotation.z = -0.18 * side; headG.add(earIn);
    for (const wy of [-0.025, 0.005]) { const wh = cylinder(0.003, 0.003, 0.14, darkM, 4); wh.rotation.z = Math.PI / 2; wh.position.set(0.11 * side, wy, -0.12); headG.add(wh); }
  }
  root.add(headG);
  const legs = [];
  for (const [lx, lz] of [[-0.07, -0.13], [0.07, -0.13], [-0.07, 0.13], [0.07, 0.13]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.22, lz);
    const lm = capsule(0.032, 0.14, furM, 3, 8); lm.position.y = -0.09; leg.add(lm);
    const paw = sphere(0.038, darkM, 8, 6); paw.position.y = -0.18; leg.add(paw);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.38, 0.2);
  const t1 = capsule(0.032, 0.2, furM, 3, 8); t1.position.y = 0.11; t1.rotation.x = -0.5; tail.add(t1);
  const t2 = sphere(0.042, darkM, 8, 6); t2.position.set(0, 0.24, -0.06); tail.add(t2);
  root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🦊 лисеня: руде, біла грудка, великі вуха, пухнастий хвіст із білим кінчиком
function makeFox() {
  const root = new THREE.Group();
  const furM = toonMat(0xe08234), whiteM = toonMat(0xf4ece0), darkM = toonMat(0x2b2622);
  const body = capsule(0.12, 0.28, furM); body.rotation.x = Math.PI / 2; body.position.y = 0.3; body.castShadow = true; root.add(body);
  const chest = sphere(0.11, whiteM, 10, 8); chest.position.set(0, 0.28, -0.16); chest.scale.set(0.9, 0.9, 0.7); root.add(chest);
  const headG = new THREE.Group(); headG.position.set(0, 0.46, -0.24);
  const head = sphere(0.13, furM, 14, 10); head.castShadow = true; headG.add(head);
  const snout = cone(0.07, 0.16, furM, 8); snout.rotation.x = -Math.PI / 2; snout.position.set(0, -0.02, -0.15); headG.add(snout);
  const snoutW = cone(0.05, 0.1, whiteM, 8); snoutW.rotation.x = -Math.PI / 2; snoutW.position.set(0, -0.04, -0.17); headG.add(snoutW);
  const nose = sphere(0.025, darkM, 8, 6); nose.position.set(0, -0.02, -0.24); headG.add(nose);
  petEyes(headG, 0.06, 0.05, -0.1, 0.026, 0x241c14);
  for (const side of [-1, 1]) {
    const ear = cone(0.06, 0.16, furM, 4); ear.position.set(0.08 * side, 0.16, 0.02); ear.rotation.z = -0.12 * side; headG.add(ear);
    const earT = cone(0.03, 0.07, darkM, 4); earT.position.set(0.08 * side, 0.22, 0.02); earT.rotation.z = -0.12 * side; headG.add(earT);
  }
  root.add(headG);
  const legs = [];
  for (const [lx, lz] of [[-0.07, -0.13], [0.07, -0.13], [-0.07, 0.13], [0.07, 0.13]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.22, lz);
    const lm = capsule(0.034, 0.15, darkM, 3, 8); lm.position.y = -0.09; leg.add(lm);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.36, 0.22);
  const t1 = capsule(0.07, 0.22, furM, 4, 10); t1.position.y = 0.12; t1.rotation.x = -0.6; tail.add(t1);
  const t2 = sphere(0.07, whiteM, 10, 8); t2.position.set(0, 0.26, -0.08); tail.add(t2);
  root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🐼 панда: округла, чорні лапи/вуха/плями навколо очей
function makePanda() {
  const root = new THREE.Group();
  const whiteM = toonMat(0xf2f2ee), blackM = toonMat(0x2a2a2e);
  const body = capsule(0.18, 0.2, whiteM); body.rotation.x = Math.PI / 2; body.position.y = 0.34; body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.56, -0.18);
  const head = sphere(0.17, whiteM, 16, 12); head.castShadow = true; headG.add(head);
  const snout = sphere(0.06, whiteM, 8, 6); snout.position.set(0, -0.04, -0.14); headG.add(snout);
  const nose = sphere(0.025, blackM, 8, 6); nose.position.set(0, -0.02, -0.18); headG.add(nose);
  for (const side of [-1, 1]) {
    const patch = sphere(0.05, blackM, 8, 6); patch.position.set(0.07 * side, 0.03, -0.12); patch.scale.set(1, 1.3, 0.6); patch.rotation.z = 0.4 * side; headG.add(patch);
    const ear = sphere(0.055, blackM, 8, 6); ear.position.set(0.12 * side, 0.15, 0.02); headG.add(ear);
  }
  petEyes(headG, 0.07, 0.04, -0.14, 0.022, 0x111111);
  root.add(headG);
  const legs = [];
  for (const [lx, lz] of [[-0.1, -0.12], [0.1, -0.12], [-0.1, 0.12], [0.1, 0.12]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.24, lz);
    const lm = capsule(0.055, 0.12, blackM, 3, 8); lm.position.y = -0.09; leg.add(lm);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.34, 0.2);
  const tm = sphere(0.05, whiteM, 8, 6); tm.position.y = 0.04; tail.add(tm); root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🐰 зайчик: довгі вуха, пухнастий хвостик, великі задні лапи (рух hop)
function makeBunny() {
  const root = new THREE.Group();
  const furM = toonMat(0xe9e2d6), pinkM = toonMat(0xeaa6b0), darkM = toonMat(0x4a4038);
  const body = capsule(0.12, 0.16, furM); body.position.y = 0.26; body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.46, -0.06);
  const head = sphere(0.12, furM, 14, 10); head.castShadow = true; headG.add(head);
  const nose = sphere(0.02, pinkM, 8, 6); nose.position.set(0, -0.01, -0.12); headG.add(nose);
  petEyes(headG, 0.06, 0.02, -0.1, 0.028, 0x3a2a2a);
  for (const side of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(0.05 * side, 0.12, 0.0); ear.rotation.z = -0.12 * side;
    const eo = capsule(0.035, 0.22, furM, 3, 8); eo.position.y = 0.13; ear.add(eo);
    const ei = capsule(0.02, 0.18, pinkM, 3, 6); ei.position.set(0, 0.13, -0.025); ear.add(ei);
    headG.add(ear);
  }
  root.add(headG);
  const legs = [];
  // передні маленькі
  for (const lx of [-0.07, 0.07]) { const leg = new THREE.Group(); leg.position.set(lx, 0.16, -0.08); const lm = capsule(0.03, 0.08, furM, 3, 6); lm.position.y = -0.06; leg.add(lm); root.add(leg); legs.push(leg); }
  // задні великі
  for (const lx of [-0.09, 0.09]) { const leg = new THREE.Group(); leg.position.set(lx, 0.14, 0.1); const foot = capsule(0.045, 0.1, furM, 3, 8); foot.rotation.x = Math.PI / 2; foot.position.set(0, -0.05, 0.02); leg.add(foot); root.add(leg); legs.push(leg); }
  const tail = new THREE.Group(); tail.position.set(0, 0.3, 0.16);
  const tm = sphere(0.05, toonMat(0xffffff), 8, 6); tail.add(tm); root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🐸 жабка: широкий рот, опуклі очі зверху, перетинчасті лапи (рух hop)
function makeFrog() {
  const root = new THREE.Group();
  const skinM = toonMat(0x6fbf4a), bellyM = toonMat(0xd6e8a8), darkM = toonMat(0x2c2c2c);
  const body = sphere(0.18, skinM, 16, 12); body.position.y = 0.18; body.scale.set(1, 0.8, 1.05); body.castShadow = true; root.add(body);
  const belly = sphere(0.13, bellyM, 12, 8); belly.position.set(0, 0.12, -0.08); belly.scale.set(1, 0.7, 0.7); root.add(belly);
  const headG = new THREE.Group(); headG.position.set(0, 0.2, -0.12);
  // широкий рот-усмішка
  const mouth = box(0.18, 0.02, 0.02, darkM); mouth.position.set(0, 0.0, -0.06); headG.add(mouth);
  for (const side of [-1, 1]) {
    const bulge = sphere(0.06, skinM, 10, 8); bulge.position.set(0.08 * side, 0.12, -0.02); headG.add(bulge);
    const eye = sphere(0.04, toonMat(0xf4d03f), 8, 6); eye.position.set(0.08 * side, 0.15, -0.04); headG.add(eye);
    const pupil = sphere(0.018, darkM, 6, 5); pupil.position.set(0.08 * side, 0.15, -0.075); headG.add(pupil);
  }
  root.add(headG);
  const legs = [];
  for (const lx of [-0.12, 0.12]) { const leg = new THREE.Group(); leg.position.set(lx, 0.1, -0.08); const lm = capsule(0.025, 0.06, skinM, 3, 6); lm.position.y = -0.04; leg.add(lm); const foot = sphere(0.05, skinM, 8, 6); foot.scale.set(1.4, 0.4, 1); foot.position.set(0, -0.08, -0.04); leg.add(foot); root.add(leg); legs.push(leg); }
  for (const lx of [-0.14, 0.14]) { const leg = new THREE.Group(); leg.position.set(lx, 0.1, 0.1); const lm = capsule(0.03, 0.1, skinM, 3, 6); lm.rotation.x = -0.6; lm.position.y = -0.04; leg.add(lm); const foot = sphere(0.06, skinM, 8, 6); foot.scale.set(1.5, 0.4, 1.1); foot.position.set(0, -0.1, 0.06); leg.add(foot); root.add(leg); legs.push(leg); }
  return { group: root, head: headG, legs, tail: null, phase: Math.random() * 6 };
}

// 🐧 пінгвін: чорна спинка, біле черевце, дзьоб і ластами (waddle = quad)
function makePenguin() {
  const root = new THREE.Group();
  const blackM = toonMat(0x2b3138), whiteM = toonMat(0xf4f4f0), orangeM = toonMat(0xf2912e);
  const body = capsule(0.15, 0.18, blackM); body.position.y = 0.32; body.castShadow = true; root.add(body);
  const belly = capsule(0.12, 0.16, whiteM); belly.position.set(0, 0.3, -0.06); belly.scale.set(0.9, 1, 0.6); root.add(belly);
  const headG = new THREE.Group(); headG.position.set(0, 0.58, -0.02);
  const head = sphere(0.13, blackM, 14, 10); head.castShadow = true; headG.add(head);
  const face = sphere(0.1, whiteM, 12, 8); face.position.set(0, -0.01, -0.07); face.scale.set(0.9, 1, 0.5); headG.add(face);
  const beak = cone(0.05, 0.1, orangeM, 8); beak.rotation.x = -Math.PI / 2; beak.position.set(0, -0.02, -0.14); headG.add(beak);
  petEyes(headG, 0.05, 0.03, -0.1, 0.024, 0x111111);
  root.add(headG);
  // ласти як «лапи» для анімації махів
  const legs = [];
  for (const side of [-1, 1]) { const w = new THREE.Group(); w.position.set(0.15 * side, 0.34, 0); const wm = capsule(0.03, 0.16, blackM, 3, 8); wm.position.y = -0.06; wm.rotation.z = 0.3 * side; w.add(wm); root.add(w); legs.push(w); }
  // ноги
  for (const lx of [-0.06, 0.06]) { const f = box(0.08, 0.03, 0.12, orangeM); f.position.set(lx, 0.16, -0.04); root.add(f); }
  const tail = new THREE.Group(); tail.position.set(0, 0.2, 0.14); const tm = cone(0.06, 0.1, blackM, 6); tm.rotation.x = Math.PI / 2 + 0.4; tail.add(tm); root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🐢 черепашка: купол-панцир із візерунком, коротенькі лапки
function makeTurtle() {
  const root = new THREE.Group();
  const shellM = toonMat(0x4f7c3a), shellD = toonMat(0x3a5e2a), skinM = toonMat(0xb6c46a);
  const shell = sphere(0.22, shellM, 14, 8); shell.position.y = 0.26; shell.scale.set(1, 0.6, 1.2); shell.castShadow = true; root.add(shell);
  const rim = cylinder(0.24, 0.24, 0.06, shellD, 16); rim.position.y = 0.18; root.add(rim);
  // шестикутні плитки на панцирі
  for (const [hx, hz] of [[0, 0], [0.1, -0.12], [-0.1, -0.12], [0.1, 0.12], [-0.1, 0.12], [0, 0.18], [0, -0.2]]) {
    const tile = cylinder(0.05, 0.05, 0.03, shellD, 6); tile.position.set(hx, 0.34, hz); root.add(tile);
  }
  const headG = new THREE.Group(); headG.position.set(0, 0.22, -0.26);
  const head = sphere(0.09, skinM, 12, 8); head.castShadow = true; headG.add(head);
  petEyes(headG, 0.04, 0.02, -0.06, 0.02, 0x111111);
  root.add(headG);
  const legs = [];
  for (const [lx, lz] of [[-0.16, -0.14], [0.16, -0.14], [-0.16, 0.14], [0.16, 0.14]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.14, lz);
    const lm = capsule(0.05, 0.04, skinM, 3, 8); lm.rotation.z = Math.PI / 2; lm.position.y = -0.04; leg.add(lm);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.18, 0.24); const tm = cone(0.04, 0.1, skinM, 6); tm.rotation.x = Math.PI / 2; tail.add(tm); root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🦜 папуга: яскравий, гнутий дзьоб, чубчик, кольорові крила (рух bird)
function makeParrot() {
  const root = new THREE.Group();
  const redM = toonMat(0xe8403a), blueM = toonMat(0x2f7fe0), yellowM = toonMat(0xf4c430), darkM = toonMat(0x222222);
  const body = capsule(0.1, 0.2, redM); body.position.y = 0.34; body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.52, -0.04);
  const head = sphere(0.1, redM, 12, 10); head.castShadow = true; headG.add(head);
  // гнутий дзьоб
  const beakU = cone(0.05, 0.1, darkM, 8); beakU.rotation.x = -Math.PI / 2 - 0.4; beakU.position.set(0, -0.01, -0.1); headG.add(beakU);
  const beakL = cone(0.035, 0.05, toonMat(0x444444), 8); beakL.rotation.x = -Math.PI / 2 - 0.1; beakL.position.set(0, -0.05, -0.08); headG.add(beakL);
  // чубчик
  for (const cy of [-0.03, 0, 0.03]) { const cf = cone(0.02, 0.08, yellowM, 5); cf.position.set(cy, 0.11, 0.02); cf.rotation.x = 0.3; headG.add(cf); }
  petEyes(headG, 0.06, 0.02, -0.05, 0.022, 0x111111);
  root.add(headG);
  // крила (для махів)
  const wings = [];
  for (const side of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(0.08 * side, 0.4, 0.02);
    const wm = box(0.04, 0.04, 0.22, blueM); wm.position.set(0.06 * side, 0, 0); w.add(wm);
    const tip = box(0.03, 0.03, 0.1, yellowM); tip.position.set(0.12 * side, 0, 0.02); w.add(tip);
    root.add(w); wings.push(w);
  }
  // хвостове пір'я
  const tail = new THREE.Group(); tail.position.set(0, 0.32, 0.16);
  for (const [tx, tc] of [[-0.03, blueM], [0, yellowM], [0.03, blueM]]) { const tf = box(0.025, 0.02, 0.2, tc); tf.position.set(tx, 0, 0.08); tf.rotation.x = 0.3; tail.add(tf); }
  root.add(tail);
  return { group: root, head: headG, wings, tail, phase: Math.random() * 6 };
}

// 🦖 динозаврик: зелений Т-рекс, велика голова з зубами, шипи, довгий хвіст
function makeDino(skin = 0x5bbf6a, belly = 0xcfe89a, dark = 0x214a2a, eyeColor = 0xf2c20a) {
  const root = new THREE.Group();
  const skinM = toonMat(skin), bellyM = toonMat(belly), darkM = toonMat(dark);
  const body = capsule(0.14, 0.22, skinM); body.rotation.x = Math.PI / 2 - 0.3; body.position.y = 0.34; body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.56, -0.2);
  const head = sphere(0.14, skinM, 14, 10); head.scale.set(1, 0.95, 1.2); head.castShadow = true; headG.add(head);
  const jaw = box(0.16, 0.06, 0.16, skinM); jaw.position.set(0, -0.08, -0.06); headG.add(jaw);
  // зуби
  for (const tx of [-0.05, 0, 0.05]) { const tooth = cone(0.015, 0.05, toonMat(0xffffff), 4); tooth.rotation.x = Math.PI; tooth.position.set(tx, -0.04, -0.14); headG.add(tooth); }
  petEyes(headG, 0.07, 0.06, -0.1, 0.026, eyeColor);
  root.add(headG);
  // спинні шипи
  for (let i = 0; i < 5; i++) { const sp = cone(0.03, 0.09, darkM, 4); sp.position.set(0, 0.5 - i * 0.02, -0.1 + i * 0.09); root.add(sp); }
  // великі задні ноги
  const legs = [];
  for (const lx of [-0.1, 0.1]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.26, 0.04);
    const thigh = capsule(0.06, 0.12, skinM, 3, 8); thigh.position.y = -0.08; leg.add(thigh);
    const foot = box(0.08, 0.04, 0.14, darkM); foot.position.set(0, -0.18, -0.04); leg.add(foot);
    root.add(leg); legs.push(leg);
  }
  // крихітні ручки
  for (const side of [-1, 1]) { const arm = capsule(0.02, 0.06, skinM, 3, 6); arm.position.set(0.1 * side, 0.42, -0.12); arm.rotation.x = -0.6; root.add(arm); }
  const tail = new THREE.Group(); tail.position.set(0, 0.36, 0.2);
  const t1 = capsule(0.07, 0.18, skinM, 4, 8); t1.rotation.x = Math.PI / 2 - 0.2; t1.position.set(0, -0.02, 0.12); tail.add(t1);
  const t2 = cone(0.05, 0.14, skinM, 8); t2.rotation.x = Math.PI / 2 - 0.2; t2.position.set(0, -0.05, 0.28); tail.add(t2);
  root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

function makeRadiationLizard() {
  const rig = makeDino(0x77ff55, 0xd6ff48, 0x1e3528, 0x77ff55);
  rig.group.scale.set(0.82, 0.82, 0.82);
  const glow = sphere(0.045, toonMat(0xd6ff48, 0x77ff55, 0.8), 8, 6);
  glow.position.set(0, 0.58, 0.08);
  rig.group.add(glow);
  return rig;
}

// 🐉 дракончик: роги, крильця (легкий мах), шипи, лусочка
function makeDragon() {
  const root = new THREE.Group();
  const skinM = toonMat(0x8e44d6), bellyM = toonMat(0xe4c0ff), hornM = toonMat(0xf4e3b0), darkM = toonMat(0x5a2a8a);
  const body = capsule(0.13, 0.22, skinM); body.rotation.x = Math.PI / 2; body.position.y = 0.34; body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.54, -0.22);
  const head = sphere(0.13, skinM, 14, 10); head.castShadow = true; headG.add(head);
  const snout = box(0.1, 0.07, 0.1, skinM); snout.position.set(0, -0.03, -0.14); headG.add(snout);
  for (const nx of [-0.025, 0.025]) { const nostril = sphere(0.012, darkM, 6, 5); nostril.position.set(nx, -0.02, -0.19); headG.add(nostril); }
  petEyes(headG, 0.06, 0.05, -0.1, 0.026, 0xf2c20a);
  for (const side of [-1, 1]) { const horn = cone(0.025, 0.12, hornM, 6); horn.position.set(0.06 * side, 0.14, 0.04); horn.rotation.z = 0.3 * side; horn.rotation.x = -0.3; headG.add(horn); }
  root.add(headG);
  // крильця кажана: пласкі віяла, що махають (тонкі по Y, широкі по X/Z)
  const wings = [];
  for (const side of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(0.09 * side, 0.46, 0.02);
    const memb = box(0.22, 0.02, 0.18, bellyM); memb.position.set(0.14 * side, 0, -0.01); w.add(memb);
    // кісткові «пальці» по передньому краю
    const bone = capsule(0.012, 0.2, darkM, 3, 6); bone.rotation.z = Math.PI / 2; bone.position.set(0.14 * side, 0.012, -0.08); w.add(bone);
    for (let f = 0; f < 3; f++) { const fr = capsule(0.008, 0.12, darkM, 3, 5); fr.position.set((0.04 + f * 0.08) * side, 0.012, 0.0); w.add(fr); }
    root.add(w); wings.push(w);
  }
  for (let i = 0; i < 5; i++) { const sp = cone(0.025, 0.07, hornM, 4); sp.position.set(0, 0.48 - i * 0.02, -0.08 + i * 0.08); root.add(sp); }
  const legs = [];
  for (const [lx, lz] of [[-0.08, -0.12], [0.08, -0.12], [-0.08, 0.12], [0.08, 0.12]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.24, lz);
    const lm = capsule(0.04, 0.12, skinM, 3, 8); lm.position.y = -0.09; leg.add(lm); root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.34, 0.22);
  const t1 = capsule(0.05, 0.2, skinM, 4, 8); t1.rotation.x = Math.PI / 2 - 0.2; t1.position.set(0, -0.02, 0.12); tail.add(t1);
  const t2 = cone(0.06, 0.1, hornM, 4); t2.rotation.x = Math.PI; t2.position.set(0, 0.0, 0.26); tail.add(t2);
  root.add(tail);
  return { group: root, head: headG, legs, wings, tail, phase: Math.random() * 6 };
}

// 🦄 єдиноріг: білий, золотий ріг, веселкова грива і хвіст
function makeUnicorn() {
  const root = new THREE.Group();
  const bodyM = toonMat(0xf6f0fb), hornM = toonMat(0xf4c430, 0xf4c430, 0.3), hoofM = toonMat(0xd9b3e0);
  const RB = [0xff5e7a, 0xffa64d, 0xf4d03f, 0x6bd47a, 0x4db3ff, 0xb06bff];
  const body = capsule(0.13, 0.3, bodyM); body.rotation.x = Math.PI / 2; body.position.y = 0.42; body.castShadow = true; root.add(body);
  const neck = capsule(0.07, 0.12, bodyM); neck.position.set(0, 0.52, -0.22); neck.rotation.x = -0.5; root.add(neck);
  const headG = new THREE.Group(); headG.position.set(0, 0.66, -0.3);
  const head = sphere(0.1, bodyM, 14, 10); head.scale.set(1, 1, 1.25); head.castShadow = true; headG.add(head);
  petEyes(headG, 0.06, 0.0, -0.08, 0.026, 0x3a2a4a);
  for (const side of [-1, 1]) { const ear = cone(0.03, 0.08, bodyM, 5); ear.position.set(0.05 * side, 0.12, 0.04); headG.add(ear); }
  // золотий спіральний ріг
  const horn = cone(0.03, 0.18, hornM, 8); horn.position.set(0, 0.16, -0.06); horn.rotation.x = -0.3; headG.add(horn);
  // веселкова грива
  for (let i = 0; i < 6; i++) { const m = sphere(0.04, toonMat(RB[i]), 8, 6); m.position.set(0, 0.1 - i * 0.04, -0.02 + i * 0.03); headG.add(m); }
  root.add(headG);
  const legs = [];
  for (const [lx, lz] of [[-0.08, -0.15], [0.08, -0.15], [-0.08, 0.15], [0.08, 0.15]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.32, lz);
    const lm = capsule(0.04, 0.2, bodyM, 3, 8); lm.position.y = -0.12; leg.add(lm);
    const hoof = cylinder(0.045, 0.045, 0.05, hoofM, 8); hoof.position.y = -0.24; leg.add(hoof);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.46, 0.24);
  for (let i = 0; i < 6; i++) { const tf = capsule(0.022, 0.12, toonMat(RB[i]), 3, 6); tf.position.set((i - 2.5) * 0.018, -0.02, 0.04); tf.rotation.x = -0.7; tail.add(tf); }
  root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// 🤖 робо-пес: металевий, світні очі, антена, боксова форма
function makeRoboPet() {
  const root = new THREE.Group();
  const metalM = toonMat(0x9aa7b4), darkM = toonMat(0x4a5560), eyeM = toonMat(0x33e0ff, 0x33e0ff, 0.9);
  const body = box(0.3, 0.2, 0.42, metalM); body.position.y = 0.36; body.castShadow = true; root.add(body);
  const panel = box(0.18, 0.1, 0.02, darkM); panel.position.set(0, 0.36, -0.22); root.add(panel);
  const headG = new THREE.Group(); headG.position.set(0, 0.52, -0.24);
  const head = box(0.2, 0.18, 0.18, metalM); head.castShadow = true; headG.add(head);
  const visor = box(0.18, 0.06, 0.02, darkM); visor.position.set(0, 0.02, -0.1); headG.add(visor);
  for (const side of [-1, 1]) { const eye = sphere(0.025, eyeM, 8, 6); eye.position.set(0.05 * side, 0.02, -0.11); headG.add(eye); const ear = box(0.03, 0.08, 0.03, darkM); ear.position.set(0.1 * side, 0.12, 0); headG.add(ear); }
  const antenna = cylinder(0.008, 0.008, 0.12, darkM, 6); antenna.position.set(0, 0.16, 0.04); headG.add(antenna);
  const bulb = sphere(0.025, eyeM, 8, 6); bulb.position.set(0, 0.23, 0.04); headG.add(bulb);
  root.add(headG);
  const legs = [];
  for (const [lx, lz] of [[-0.11, -0.16], [0.11, -0.16], [-0.11, 0.16], [0.11, 0.16]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.26, lz);
    const lm = box(0.06, 0.18, 0.06, darkM); lm.position.y = -0.09; leg.add(lm);
    const foot = box(0.08, 0.04, 0.1, metalM); foot.position.y = -0.18; leg.add(foot);
    root.add(leg); legs.push(leg);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.44, 0.22);
  const tm = cylinder(0.02, 0.02, 0.16, darkM, 6); tm.position.y = 0.06; tm.rotation.x = -0.7; tail.add(tm);
  const tb = sphere(0.03, eyeM, 8, 6); tb.position.set(0, 0.14, -0.06); tail.add(tb);
  root.add(tail);
  return { group: root, head: headG, legs, tail, phase: Math.random() * 6 };
}

// реєстр улюбленців (id → метадані + білдер + тип руху для Pet.update)
// 🧪 Доктор Слизняк: маленька весела зелена клякса в окулярах (стрибає — hop)
function makeSlimePet() {
  const root = new THREE.Group();
  const jellyM = new THREE.MeshToonMaterial({
    color: 0x5fe07a, emissive: 0x2ecf5a, emissiveIntensity: 0.5,
    transparent: true, opacity: 0.78, depthWrite: false,
  });
  const frameM = toonMat(0x2e3a30);
  // тіло-крапля
  const body = sphere(0.2, jellyM, 16, 12); body.position.y = 0.2; body.scale.set(1.05, 1.15, 1); body.castShadow = true; root.add(body);
  const headG = new THREE.Group(); headG.position.set(0, 0.24, 0);
  // очі
  for (const side of [-1, 1]) {
    const eye = sphere(0.05, toonMat(0xffffff), 8, 6); eye.position.set(0.07 * side, 0.06, -0.14); headG.add(eye);
    const pupil = sphere(0.022, toonMat(0x1a3a22), 6, 5); pupil.position.set(0.07 * side, 0.06, -0.18); headG.add(pupil);
    // окуляри вченого
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14), frameM); ring.position.set(0.07 * side, 0.06, -0.16); headG.add(ring);
  }
  const bridge = box(0.05, 0.012, 0.012, frameM); bridge.position.set(0, 0.06, -0.16); headG.add(bridge);
  // усмішка
  const mouth = box(0.1, 0.015, 0.015, toonMat(0x1a3a22)); mouth.position.set(0, -0.02, -0.15); headG.add(mouth);
  root.add(headG);
  // ніжки-краплі (для hop-анімації)
  const legs = [];
  for (const lx of [-0.1, 0.1]) { const leg = new THREE.Group(); leg.position.set(lx, 0.08, 0); const lm = sphere(0.06, jellyM, 8, 6); lm.scale.set(1, 0.7, 1.1); lm.position.y = -0.05; leg.add(lm); root.add(leg); legs.push(leg); }
  return { group: root, head: headG, legs, tail: null, phase: Math.random() * 6 };
}

export const PETS = {
  dog: { name: t('Песик Дружок'), icon: '🐶', desc: t('Збирає монети і гавкає на сюрпризи!'), make: makeDog, move: 'quad' },
  cat: { name: t('Кошеня Мурчик'), icon: '🐱', desc: t('Спритне кошеня — мчить по монетки.'), make: makeCat, move: 'quad' },
  fox: { name: t('Лисеня Руде'), icon: '🦊', desc: t('Хитре лисеня з пухнастим хвостом.'), make: makeFox, move: 'quad' },
  panda: { name: t('Панда Бамбук'), icon: '🐼', desc: t('Гладка панда — найкращий обнімашка.'), make: makePanda, move: 'quad' },
  bunny: { name: t('Зайчик Стриб'), icon: '🐰', desc: t('Скаче поряд і збирає монетки.'), make: makeBunny, move: 'hop' },
  frog: { name: t('Жабка Кваки'), icon: '🐸', desc: t('Стрибуча жабка з великими очима.'), make: makeFrog, move: 'hop' },
  penguin: { name: t('Пінгвін Льодик'), icon: '🐧', desc: t('Перевальцем тупає за тобою.'), make: makePenguin, move: 'quad' },
  turtle: { name: t('Черепашка Панцир'), icon: '🐢', desc: t('Повільна, зате з міцним панциром.'), make: makeTurtle, move: 'quad' },
  parrot: { name: t('Папуга Барвій'), icon: '🦜', desc: t('Літає поряд і махає крилами.'), make: makeParrot, move: 'bird' },
  dino: { name: t('Динозаврик Рекс'), icon: '🦖', desc: t('Маленький Т-рекс — грізний друг!'), make: makeDino, move: 'quad' },
  dragon: { name: t('Дракончик Іскра'), icon: '🐉', desc: t('Махає крильцями — справжній дракон!'), make: makeDragon, move: 'quad' },
  unicorn: { name: t('Єдиноріг Зоря'), icon: '🦄', desc: t('Чарівний ріг і веселкова грива.'), make: makeUnicorn, move: 'quad' },
  robo: { name: t('Робо-пес Болт'), icon: '🤖', desc: t('Залізний друг зі світними очима.'), make: makeRoboPet, move: 'quad' },
  radiationlizard: { name: t('Радіаційна ящірка'), icon: '🦎', desc: t('Неонова ящірка з радіаційним сяйвом.'), make: makeRadiationLizard, move: 'quad' },
  slimepet: { name: t('Доктор Слизняк'), icon: '🧪', desc: t('Маленька зелена клякса в окулярах — хоче дружити!'), make: makeSlimePet, move: 'hop' },
};

// ============================================================
// 🛴 Самокат
// ============================================================
export function makeScooter(color = 0x4fd8ff) {
  const g = new THREE.Group();
  const mainM = toonMat(color);
  const darkM = toonMat(0x3a4250);

  const deck = box(0.34, 0.06, 1.05, mainM);
  deck.position.y = 0.18;
  deck.castShadow = true;
  g.add(deck);

  const stem = cylinder(0.035, 0.035, 1.0, darkM, 8);
  stem.position.set(0, 0.66, -0.52);
  stem.rotation.x = 0.18;
  g.add(stem);
  const bar = cylinder(0.035, 0.035, 0.5, darkM, 8);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.14, -0.6);
  g.add(bar);
  for (const side of [-1, 1]) {
    const grip = cylinder(0.045, 0.045, 0.14, toonMat(0xff8c42), 8);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(0.3 * side, 1.14, -0.6);
    g.add(grip);
  }

  bakeGroupMeshes(g,{castShadow:true});
  const wheels = [];
  for (const wz of [-0.56, 0.48]) {
    const wheel = cylinder(0.12, 0.12, 0.07, darkM, 14);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.12, wz);
    g.add(wheel);
    wheels.push(wheel);
    const hub = cylinder(0.05, 0.05, 0.08, toonMat(0xffd23f), 8);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(0, 0.12, wz);
    g.add(hub);
  }
  return { group: g, wheels };
}

export function makeMoonRover(color = 0xe8edf4) {
  const g = new THREE.Group();
  const bodyM = toonMat(color), darkM = toonMat(0x303844), glassM = toonMat(0x6fb5e8, 0x2b6d9f, 0.2);
  const chassis = box(1.55, 0.32, 2.15, bodyM);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  const cabin = box(1.25, 0.72, 1.05, glassM);
  cabin.position.set(0, 1.12, 0.15);
  const mast = cylinder(0.045, 0.045, 1.05, darkM, 8);
  mast.position.set(0, 1.7, 0.25);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bodyM);
  dish.scale.y = 0.35;
  dish.rotation.x = -0.55;
  dish.position.set(0, 2.2, 0.05);
  g.add(chassis, cabin, mast, dish);
  const wheels = [];
  for (const side of [-1, 1]) for (const z of [-0.78, 0.78]) {
    const wheel = cylinder(0.34, 0.34, 0.22, darkM, 14);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 0.92, 0.42, z);
    g.add(wheel);
    wheels.push(wheel);
  }
  return { group: g, wheels };
}

// ============================================================
// 🦙 Мегабокс — святкова скриня з сюрпризом
// ============================================================
export function makeMegaboxMesh() {
  const g = new THREE.Group();
  const boxM = toonMat(0xb086f2);
  const ribbonM = toonMat(0xffd23f, 0xcc9900, 0.25);

  const base = box(1.15, 0.85, 1.15, boxM);
  base.position.y = 0.42;
  base.castShadow = true;
  g.add(base);
  // стрічки навхрест
  const r1 = box(0.22, 0.88, 1.18, ribbonM);
  r1.position.y = 0.42;
  g.add(r1);
  const r2 = box(1.18, 0.88, 0.22, ribbonM);
  r2.position.y = 0.42;
  g.add(r2);

  // кришка (відлітає при відкритті)
  const lid = new THREE.Group();
  const lidTop = box(1.28, 0.22, 1.28, toonMat(0x9a6ee0));
  lidTop.castShadow = true;
  lid.add(lidTop);
  const bowM = toonMat(0xff5d8c);
  for (const side of [-1, 1]) {
    const loop = sphere(0.16, bowM, 10, 8);
    loop.position.set(0.16 * side, 0.2, 0);
    loop.scale.set(1.2, 0.7, 0.7);
    lid.add(loop);
  }
  const knot = sphere(0.1, bowM, 8, 6);
  knot.position.y = 0.18;
  lid.add(knot);
  lid.position.y = 0.96;
  g.add(lid);

  // зірочки на боках
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = cylinder(0.1, 0.1, 0.02, toonMat(0xffffff), 5);
    star.position.set(Math.sin(a) * 0.59, 0.45, Math.cos(a) * 0.59);
    star.rotation.x = Math.PI / 2;
    star.rotation.y = a;
    g.add(star);
  }
  return { group: g, lid };
}

// ============================================================
// Гаджети: 🦘 кишеньковий батут і 🧱 барикада
// ============================================================
// 🤖 сторожова турель: тринога + обертова голова з дулом
export function makeTurretMesh(style = 'default') {
  const g = new THREE.Group();
  const radiation = style === 'radiation';
  const metalM = toonMat(radiation ? 0x426b4d : 0x5a6470);
  const darkM = toonMat(radiation ? 0x1e3528 : 0x37404f);
  const accentM = toonMat(radiation ? 0x77ff55 : 0x4fd8ff, radiation ? 0x42d935 : 0x2288cc, 0.4);
  // тринога
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = cylinder(0.05, 0.07, 0.85, darkM, 6);
    leg.position.set(Math.cos(a) * 0.34, 0.38, Math.sin(a) * 0.34);
    leg.rotation.z = Math.cos(a) * 0.45;
    leg.rotation.x = -Math.sin(a) * 0.45;
    g.add(leg);
  }
  // стійка і корпус
  const post = cylinder(0.09, 0.11, 0.5, metalM, 8);
  post.position.y = 0.85;
  g.add(post);
  // обертова голова
  const head = new THREE.Group();
  head.position.y = 1.18;
  const body = box(0.42, 0.3, 0.5, metalM);
  const eye = sphere(0.075, accentM, 8, 6);
  eye.position.set(0, 0.05, -0.27);
  const barrel = cylinder(0.045, 0.045, 0.5, darkM, 7);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.12, -0.04, -0.4);
  const barrelTip = cylinder(0.06, 0.06, 0.08, accentM, 7);
  barrelTip.rotation.x = Math.PI / 2;
  barrelTip.position.set(0.12, -0.04, -0.66);
  const antenna = cylinder(0.015, 0.015, 0.3, darkM, 5);
  antenna.position.set(-0.14, 0.28, 0.1);
  const antTip = sphere(0.035, toonMat(radiation ? 0xd6ff48 : 0xff5d5d, radiation ? 0x77ff55 : 0xff2222, 0.6), 6, 5);
  antTip.position.set(-0.14, 0.44, 0.1);
  head.add(body, eye, barrel, barrelTip, antenna, antTip);
  g.add(head);
  // дуло (для трасерів)
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0.12, -0.04, -0.7);
  head.add(muzzle);
  return { group: g, head, muzzle };
}

export function makeTrampolineMesh() {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(
    cachedGeo('tramp-rim', () => new THREE.TorusGeometry(0.85, 0.12, 8, 20)),
    toonMat(0xff8c42)
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.42;
  rim.castShadow = true;
  g.add(rim);
  const mat = cylinder(0.82, 0.82, 0.05, toonMat(0x4fa8e8, 0x2266aa, 0.35), 20);
  mat.position.y = 0.4;
  g.add(mat);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    const leg = cylinder(0.05, 0.05, 0.4, toonMat(0x3a4250), 8);
    leg.position.set(Math.sin(a) * 0.7, 0.2, Math.cos(a) * 0.7);
    g.add(leg);
  }
  return g;
}

export function makeBarricadeMesh() {
  const g = new THREE.Group();
  const woods = [0xb08a5a, 0xa07a4a, 0xc09a6a];
  // 5 вертикальних дощок уздовж X
  for (let i = 0; i < 5; i++) {
    const plank = box(0.44, 1.7 + (i % 2) * 0.12, 0.09, toonMat(woods[i % 3]));
    plank.position.set(-0.96 + i * 0.48, 0.86, 0);
    plank.rotation.z = (i % 2 ? 0.02 : -0.02);
    plank.castShadow = true;
    g.add(plank);
  }
  // 2 поперечні рейки
  for (const ry of [0.5, 1.25]) {
    const rail = box(2.5, 0.16, 0.07, toonMat(0x8a6a42));
    rail.position.set(0, ry, -0.07);
    g.add(rail);
  }
  return g;
}
