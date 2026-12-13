import * as THREE from 'three';

function patchToonGradientRampShader() {
  const chunk = THREE.ShaderChunk.gradientmap_pars_fragment;
  const grayscaleSample = 'return vec3( texture2D( gradientMap, coord ).r );';
  const colorSample = 'return texture2D( gradientMap, coord ).rgb;';
  if (typeof chunk === 'string' && chunk.includes(grayscaleSample) && !chunk.includes(colorSample)) {
    THREE.ShaderChunk.gradientmap_pars_fragment = chunk.replace(grayscaleSample, colorSample);
  }
}

patchToonGradientRampShader();

let gradMap = null;
function getGradMap() {
  if (!gradMap) {
    const data = new Uint8Array([
      130, 150, 190, 255,
      168, 184, 220, 255,
      214, 224, 246, 255,
      255, 236, 204, 255,
    ]);
    gradMap = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    gradMap.minFilter = THREE.NearestFilter;
    gradMap.magFilter = THREE.NearestFilter;
    gradMap.needsUpdate = true;
    gradMap.userData.shared = true;
  }
  return gradMap;
}

const matCache = new Map();
export function toonMat(color, emissive = 0x000000, emissiveIntensity = 0) {
  const key = `${color}|${emissive}|${emissiveIntensity}`;
  if (!matCache.has(key)) {
    const m = new THREE.MeshToonMaterial({
      color, gradientMap: getGradMap(), emissive, emissiveIntensity, dithering: true,
    });
    m.userData.shared = true;
    matCache.set(key, m);
  }
  return matCache.get(key);
}

const geoCache = new Map();
export function cachedGeo(key, make) {
  if (!geoCache.has(key)) {
    const g = make();
    g.userData.shared = true;
    geoCache.set(key, g);
  }
  return geoCache.get(key);
}

export function capsule(r, len, mat, capSeg = 5, radSeg = 12) {
  return new THREE.Mesh(cachedGeo(`cap|${r}|${len}|${capSeg}|${radSeg}`, () => new THREE.CapsuleGeometry(r, len, capSeg, radSeg)), mat);
}

export function sphere(r, mat, w = 16, h = 12) {
  return new THREE.Mesh(cachedGeo(`sph|${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h)), mat);
}

export function box(w, h, d, mat) {
  return new THREE.Mesh(cachedGeo(`box|${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), mat);
}

export function cone(r, h, mat, seg = 10) {
  return new THREE.Mesh(cachedGeo(`con|${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg)), mat);
}

export function cylinder(rT, rB, h, mat, seg = 12) {
  return new THREE.Mesh(cachedGeo(`cyl|${rT}|${rB}|${h}|${seg}`, () => new THREE.CylinderGeometry(rT, rB, h, seg)), mat);
}

let bakedMat = null;
export function getBakedMat() {
  if (!bakedMat) {
    bakedMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: getGradMap(), dithering: true });
    bakedMat.userData.shared = true;
  }
  return bakedMat;
}

// Вершина зберігається один раз, навіть якщо її ділять шість трикутників.
// Контур отримує власні вершини з оберненими нормалями та зворотний порядок індексів.
export function bakeGroupGeometry(group, { outline = 0, geometryFor = null } = {}) {
  const meshes = [];
  let total = 0, corners = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    const geo = geometryFor ? geometryFor(o) : o.geometry;
    if (!geo) return;
    meshes.push({ mesh: o, geo });
    const n = geo.attributes.position.count;
    total += n;
    corners += geo.index?.count ?? n;
  });
  if (!total) return null;
  const copies = outline > 0 ? 2 : 1;
  const count = total * copies;
  const Index = count >= 65535 ? Uint32Array : Uint16Array;
  const index = new Index(corners * copies);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const mat = new THREE.Matrix4(), normalMat = new THREE.Matrix3();
  const pos = new THREE.Vector3(), nor = new THREE.Vector3();
  let off = 0, cursor = 0;
  for (const { mesh, geo } of meshes) {
    mat.identity();
    for (let p = mesh; p && p !== group; p = p.parent) {
      p.updateMatrix();
      mat.premultiply(p.matrix);
    }
    normalMat.getNormalMatrix(mat);
    const attr = geo.attributes;
    const tint = mesh.material.vertexColors && attr.color;
    const n = attr.position.count;
    const edge = outline * (mesh.userData.outlineScale ?? 1);
    for (let i = 0; i < n; i++) {
      const dst = (off + i) * 3;
      pos.fromBufferAttribute(attr.position, i).applyMatrix4(mat).toArray(position, dst);
      nor.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normalMat).toArray(normal, dst);
      mesh.material.color.toArray(color, dst);
      if (tint) {
        color[dst] *= tint.getX(i);
        color[dst+1] *= tint.getY(i);
        color[dst+2] *= tint.getZ(i);
      }
      if (outline > 0) {
        const outer = dst + total * 3;
        pos.addScaledVector(nor, edge).toArray(position, outer);
        nor.negate().toArray(normal, outer);
        color[outer] = 0.045; color[outer + 1] = 0.045; color[outer + 2] = 0.06;
      }
    }
    const end = geo.index?.count ?? n;
    for (let j = 0; j < end; j++) index[cursor++] = off + (geo.index ? geo.index.getX(j) : j);
    off += n;
  }
  if (outline > 0) {
    for (let i = 0; i < corners; i += 3) {
      index[corners + i] = total + index[i];
      index[corners + i + 1] = total + index[i + 2];
      index[corners + i + 2] = total + index[i + 1];
    }
  }
  return { position, normal, color, index, count };
}

export function bakeGroupMeshes(group, { castShadow = false, receiveShadow = false, outline = 0 } = {}) {
  const meshes = [];
  group.traverse((o) => { if (o.isMesh) meshes.push(o); });
  if (!meshes.length) return null;
  const bakedData = bakeGroupGeometry(group, { outline });
  const mg = new THREE.BufferGeometry();
  mg.setIndex(new THREE.BufferAttribute(bakedData.index, 1));
  mg.setAttribute('position', new THREE.BufferAttribute(bakedData.position, 3));
  mg.setAttribute('normal', new THREE.BufferAttribute(bakedData.normal, 3));
  mg.setAttribute('color', new THREE.BufferAttribute(bakedData.color, 3));
  for (const mesh of meshes) mesh.parent.remove(mesh);
  const baked = new THREE.Mesh(mg, getBakedMat());
  baked.castShadow = castShadow;
  baked.receiveShadow = receiveShadow;
  group.add(baked);
  return baked;
}
