import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({ context: { serviceWorkers: 'block' } });
try {
  // Потрібна лише import map гри. Кожен GLB перевіряємо в ізольованій сцені.
  const assets = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== BASE) return route.abort();
    if (url.pathname === '/src/main.js') return route.fulfill({ contentType: 'application/javascript', body: '' });
    if (url.pathname.endsWith('.glb')) assets.push(url.pathname);
    return route.continue();
  });
  await page.goto(`${BASE}/?test&fresh`);
  const result = await page.evaluate(async () => {
    const THREE = await import('three');
    const { loadWalker } = await import('/tools/character-lab/walker.js');
    const { cloneRig, setAnim, updateRig } = await import('/src/characters.js');
    const renderer = new THREE.WebGLRenderer({ alpha: true });
    renderer.setSize(96, 96, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff));
    const camera = new THREE.OrthographicCamera(-1.3, 1.3, 2.3, -0.3, 0.1, 20);
    camera.position.z = -5;
    camera.lookAt(0, 0, 0);

    const levels = [];
    for (const lod of [0, 1, 2]) {
      function check(ok, message) { if (!ok) throw new Error(`LOD${lod} · ${message}`); }
      const [rig, cached] = await Promise.all([loadWalker(lod), loadWalker(lod)]);
      const twin = cloneRig(rig);
      const { group, skinned: mesh, skeleton } = rig;
      const geo = mesh.geometry;
      const objects = [];
      group.traverse((o) => { if (o.geometry) objects.push(o); });
      check(objects.length === 1 && objects[0] === mesh && mesh.isSkinnedMesh, 'потрібна одна сітка зі скелетом');
      check(mesh.material.vertexColors && !Object.values(mesh.material).some((v) => v?.isTexture),
        'очікуємо фарбування вершинами без текстур матеріалу');
      check(geo.userData.shared && geo === cached.skinned.geometry && geo === twin.skinned.geometry,
        'повторне завантаження та клон мусять ділити геометрію');
      const bones = skeleton.bones;
      check(mesh.skeleton === skeleton && bones.length === 7 && bones.includes(rig.body), 'очікуємо сім кісток');
      for (const name of ['legL', 'legR', 'armL', 'armR', 'torso', 'head']) {
        check(rig.parts[name]?.isBone && bones.includes(rig.parts[name]) && rig.parts[name].parent === rig.body,
          'хибна прив’язка ' + name);
      }
      for (const copy of [cached, twin]) {
        check(copy.anim !== rig.anim && copy.skeleton !== skeleton && copy.skinned.skeleton === copy.skeleton
          && copy.skeleton.bones.every((b, i) => b !== bones[i] && b === copy.group.getObjectByName(bones[i].name)),
          'клон має отримати незалежні кістки та фазу анімації');
      }

      const { position, normal, color, skinWeight, skinIndex } = geo.attributes;
      const n = position.count;
      check(skinWeight.array instanceof Uint8Array && skinWeight.normalized
        && normal.array instanceof Int16Array && normal.normalized, 'компактні буфери ваг і нормалей');
      check([normal, color, skinWeight, skinIndex].every((attr) => attr.count === n)
        && skinWeight.itemSize === 4 && skinIndex.itemSize === 4, 'неповні атрибути вершин');
      check(geo.index.count % 3 === 0 && geo.index.array.every((i) => i < n)
        && new Set(geo.index.array).size === n, 'є хибні індекси або невикористані вершини');
      const bytes = Object.values(geo.attributes).reduce((sum, attr) => sum + attr.array.byteLength, geo.index.array.byteLength);

      // Межі визначаємо за деформованими вершинами, а не за позою з файлу.
      const v = new THREE.Vector3(), ids = new THREE.Vector4(), weights = new THREE.Vector4();
      const bounds = new THREE.Box3();
      const parts = bones.map(() => new THREE.Box3());
      let foot = -1;
      rig.anim.phase = 0;
      updateRig(rig, 0);
      group.updateMatrixWorld(true);
      for (let i = 0; i < n; i++) {
        check(Math.abs(v.fromBufferAttribute(normal, i).length() - 1) < .0001, 'ненормована нормаль');
        ids.fromBufferAttribute(skinIndex, i);
        weights.fromBufferAttribute(skinWeight, i);
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        bounds.expandByPoint(v);
        let sum = 0;
        for (let j = 0; j < 4; j++) {
          const id = ids.getComponent(j), w = weights.getComponent(j);
          check(Number.isInteger(id) && bones[id]?.isBone && w >= 0 && w <= 1, 'некоректний індекс кістки чи вага');
          if (w > 0) parts[id].expandByPoint(v);
          if (w > 0.5 && bones[id] === rig.parts.legL && v.y < 0.1) foot = i;
          sum += w;
        }
        check(Math.abs(sum - 1) < 1e-5, 'сума ваг має дорівнювати одиниці');
      }
      const size = bounds.getSize(new THREE.Vector3()).toArray();
      const ground = [], reach = [];
      for (const side of ['L', 'R']) {
        const leg = parts[bones.indexOf(rig.parts['leg' + side])];
        const arm = rig.parts['arm' + side];
        const hand = parts[bones.indexOf(arm)];
        ground.push(leg.min.y);
        reach.push(hand.min.z - arm.getWorldPosition(v).z);
      }

      scene.add(group);
      renderer.render(scene, camera);
      const { calls, triangles } = renderer.info.render;
      check(triangles === geo.index.count / 3, 'відмальовано не всю сітку');
      // Three.js кладе матриці кісток у власну службову текстуру.
      check(renderer.info.memory.geometries === 1 && renderer.info.memory.textures === (skeleton.boneTexture ? 1 : 0),
        'рендер створив зайву геометрію або текстуру');
      const gl = renderer.getContext(), pixels = new Uint8Array(96 * 96 * 4);
      gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      check(pixels.some((p, i) => i % 4 === 3 && p > 0), 'рендер дав порожній кадр');
      levels.push({ lod, calls, triangles, vertices: n, bytes, size, ground, reach });

      // Протилежні фази мають по-різному деформувати ту саму вершину підошви.
      check(foot >= 0, 'бракує лівої підошви');
      for (const actor of [rig, twin]) {
        setAnim(actor, 'walk');
        actor.anim.phase = actor === rig ? Math.PI / 2 : -Math.PI / 2;
        updateRig(actor, 0);
        actor.group.updateMatrixWorld(true);
      }
      mesh.getVertexPosition(foot, v);
      check(v.distanceTo(twin.skinned.getVertexPosition(foot, new THREE.Vector3())) > 0.3,
        'ноги клонів рухаються синхронно');
      rig.dieSpin = 0.1;
      for (const mode of ['walk', 'run', 'die']) {
        setAnim(rig, mode);
        rig.anim.speed = mode === 'run' ? 5 : 2;
        for (let step = 0; step < 20; step++) {
          updateRig(rig, 0.05);
          group.updateMatrixWorld(true);
          for (let i = 0; i < n; i++) {
            mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
            if (!Number.isFinite(v.lengthSq())) throw new Error(`LOD${lod} · ${mode} · вершина ${i} має нечислові координати`);
          }
        }
      }
      check(rig.parts.head.getWorldPosition(v).y < 0.25, 'після падіння голова залишилась угорі');
      scene.remove(group);
      for (const actor of [rig, cached, twin]) actor.skeleton.dispose();
      geo.dispose();
      mesh.material.dispose();
    }
    renderer.dispose();
    return levels;
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(assets, [0, 1, 2].map((lod) => `/tools/character-lab/walker-${lod}.glb`));
  console.log('Волоцюга з Blender · розміри XYZ у метрах', result);
  assert.ok(result.reduce((sum, level) => sum + level.bytes, 0) <= 314952,
    'Три сітки разом мають вкладатися у буфери одного волоцюги v790 з seed 723');
  for (const { lod, calls, triangles, bytes, size, ground, reach } of result) {
    assert.equal(calls, 1, `LOD${lod} має відмальовуватись за один виклик`);
    assert.ok(triangles > 0 && triangles <= [8000, 4000, 1800][lod], `LOD${lod} · ${triangles} трикутників`);
    assert.ok(bytes <= [450000, 225000, 105000][lod], `LOD${lod} · ${bytes} байтів`);
    assert.ok(size[1] > 1.9 && size[1] < 2.2, `LOD${lod} · нетиповий зріст`);
    assert.ok(size.every((x, i) => Math.abs(x / result[0].size[i] - 1) < 0.03), `LOD${lod} змінює габарити понад 3%`);
    assert.ok(ground.every((y) => Math.abs(y) < 0.01), `LOD${lod} · підошви мають торкатись землі з точністю до 1 см`);
    assert.ok(reach.every((z) => z < -0.5), `LOD${lod} · руки мають простягатися вперед уздовж −Z`);
  }
} finally {
  await closeTest();
}
