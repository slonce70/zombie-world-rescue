import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({ context: { serviceWorkers: 'block' } });
try {
  // Завантажуємо import map гри, а сцену для замірів будуємо без меню та рівня.
  await page.route('**/src/main.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.goto(`${BASE}/?test&fresh`);
  const result = await page.evaluate(async () => {
    const THREE = await import('three');
    const { bakeGroupMeshes, toonMat } = await import('/src/renderkit.js');
    const { makeZombie, setAnim, updateRig } = await import('/src/characters.js');
    const { RNG } = await import('/src/utils.js');

    function check(ok, msg) { if (!ok) throw new Error(msg); }

    // Еталон обчислює сам Three.js у просторі кореня. Порівнюємо кожну вершину
    // й кожен кут трикутника, зокрема коли наступний меш уже за межею Uint16.
    function checkBake(segments, outline) {
      const root = new THREE.Group(), joint = new THREE.Group();
      root.position.set(1, 5, -2);
      root.rotation.y = 0.75;
      root.scale.set(2, 1, 3);
      joint.position.set(0.7, -0.5, 0.3);
      joint.rotation.set(0.2, 0.8, -0.1);
      joint.scale.set(0.8, 1.6, 0.6);
      root.add(joint);
      const grid = new THREE.Mesh(new THREE.PlaneGeometry(2, 3, segments, segments), toonMat(0x54f0ab));
      grid.rotation.x = 0.52;
      grid.position.z = 0.6;
      joint.add(grid);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1, 7).toNonIndexed(), toonMat(0xf19e25));
      cap.position.x = -1;
      cap.rotation.z = 0.35;
      cap.userData.outlineScale = 0.35;
      joint.add(cap);
      const accent = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 3), toonMat(0xe41ba2));
      accent.userData.outlineScale = 0;
      root.add(accent);
      root.updateMatrixWorld(true);
      const inverse = root.matrixWorld.clone().invert();
      const sources = [grid, cap, accent].map((mesh) => ({
        geo: mesh.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)),
        rgb: mesh.material.color,
        edge: outline * (mesh.userData.outlineScale ?? 1),
      }));
      const vertices = sources.reduce((n, { geo }) => n + geo.attributes.position.count, 0);
      const corners = sources.reduce((n, { geo }) => n + (geo.index || geo.attributes.position).count, 0);
      const { geometry } = bakeGroupMeshes(root, { outline });
      const { position, normal, color } = geometry.attributes;
      const copies = outline ? 2 : 1;
      check(position.count === vertices * copies && normal.count === position.count && color.count === position.count,
        'Запікання повинно зберігати кількість вершин кожного атрибута');
      const index = geometry.index.array;
      check(index.length === corners * copies, 'Змінилась кількість трикутників');
      check(index instanceof (vertices * copies > 65535 ? Uint32Array : Uint16Array), 'Хибна розрядність індексу');
      const actual = new THREE.Vector3(), p = new THREE.Vector3(), n = new THREE.Vector3();
      const ink = new THREE.Vector3(0.045, 0.045, 0.06);
      function near(attr, i, expected, name) {
        if (!(actual.fromBufferAttribute(attr, i).distanceTo(expected) < 0.000002)) {
          throw new Error(`${name}, вершина ${i}: ${actual.toArray()} ≠ ${expected.toArray()}`);
        }
      }
      let offset = 0, cursor = 0;
      for (const { geo, rgb, edge } of sources) {
        const col = new THREE.Vector3(rgb.r, rgb.g, rgb.b);
        for (let i = 0; i < geo.attributes.position.count; i++) {
          const v = offset + i;
          near(position, v, p.fromBufferAttribute(geo.attributes.position, i), 'Координати');
          near(normal, v, n.fromBufferAttribute(geo.attributes.normal, i), 'Нормаль');
          near(color, v, col, 'Колір матеріалу');
          if (outline) {
            near(position, v + vertices, p.addScaledVector(n, edge), 'Зсув контуру');
            near(normal, v + vertices, n.negate(), 'Нормаль контуру');
            near(color, v + vertices, ink, 'Колір контуру');
          }
        }
        const count = (geo.index || geo.attributes.position).count;
        for (let j = 0; j < count; j++, cursor++) {
          const v = offset + (geo.index ? geo.index.getX(j) : j);
          check(index[cursor] === v, 'Порушено порядок вершин або зміщення індексів');
          if (outline) {
            const reverse = cursor + [0, 1, -1][j % 3];
            check(index[corners + reverse] === v + vertices, 'Обхід контуру має бути зворотним');
          }
        }
        offset += geo.attributes.position.count;
      }
    }
    checkBake(2, 0);
    checkBake(2, 0.028);
    checkBake(256, 0.028);

    const renderer = new THREE.WebGLRenderer();
    renderer.setSize(96, 96, false);
    const camera = new THREE.OrthographicCamera(-2, 2, 3.5, -0.5, 0.1, 30);
    camera.position.z = -5;
    camera.lookAt(0, 0, 0);
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff));
    const metrics = [];
    for (const type of ['walker', 'runner', 'tank']) {
      const variants = new Set();
      for (const seed of [0, 1, 2]) {
        const rig = makeZombie(type, new RNG(seed)), twin = makeZombie(type, new RNG(seed));
        const mesh = rig.skinned, geo = mesh.geometry;
        variants.add(geo);
        check(geo === twin.skinned.geometry && geo.userData.shared, type + ' не поділяє геометрію шаблону');
        check(mesh.skeleton !== twin.skinned.skeleton && mesh.skeleton.bones.every((b, i) =>
          b !== twin.skinned.skeleton.bones[i] && b === rig.group.getObjectByName(b.name)),
        type + ' використовує чужі кістки');
        const { position, skinWeight, skinIndex } = geo.attributes;
        check(skinWeight.array instanceof Uint8Array && skinWeight.normalized
          && skinIndex.array instanceof Uint8Array && !skinIndex.normalized,
        type + ' потребує байтових індексів і нормалізованих байтових ваг');
        check(geo.index.array.every((i) => i < position.count), type + ' має індекс поза буфером');
        const bytes = Object.values(geo.attributes).reduce((n, a) => n + a.array.byteLength, geo.index.array.byteLength);
        setAnim(rig, 'run');
        rig.anim.phase = 0.8;
        rig.anim.speed = 5;
        updateRig(rig, 1 / 60);
        twin.group.updateMatrixWorld(true);
        scene.add(rig.group);
        renderer.render(scene, camera);
        const { calls, triangles } = renderer.info.render;
        metrics.push({ type, seed, calls, triangles, bytes });
        check(triangles === geo.index.count / 3, type + ' рендерить неповну геометрію');
        const head = rig.parts.head.getWorldPosition(new THREE.Vector3());
        const torso = rig.parts.torso.getWorldPosition(new THREE.Vector3());
        check(head.z < torso.z && rig.body.rotation.x <= rig.base.bodyRotX, type + ' має нахилятися вперед уздовж −Z');
        const rest = new THREE.Vector3(), moved = new THREE.Vector3();
        let stride = 0;
        for (let i = 0; i < position.count; i++) {
          check(skinWeight.getX(i) === 1 && !skinWeight.getY(i) && !skinWeight.getZ(i) && !skinWeight.getW(i),
            type + ' має некоректну вагу кістки');
          const bone = mesh.skeleton.bones[skinIndex.getX(i)];
          check(bone, type + ' має невідому кістку');
          twin.skinned.getVertexPosition(i, rest);
          mesh.getVertexPosition(i, moved);
          check(Number.isFinite(moved.lengthSq()) && Number.isFinite(rest.lengthSq()), type + ' має нечислові координати');
          if (bone === rig.parts.legL) stride = Math.max(stride, moved.distanceTo(rest));
        }
        check(stride > 0.1 && twin.anim.mode === 'idle', type + ' повинен рухати ногою незалежно від двійника');
        scene.remove(rig.group);
        rig.skeleton.dispose();
        twin.skeleton.dispose();
      }
      check(variants.size === 3, type + ' перевірено не всі три шаблони');
    }
    renderer.dispose();
    return metrics;
  });
  assert.deepEqual(errors, []);
  for (const m of result) {
    const name = `${m.type}, seed ${m.seed}`;
    assert.equal(m.calls, 1, name + ' потребує одного виклику рендера');
    assert.ok(m.triangles > 0 && m.triangles <= 8000, `${name} має ${m.triangles} трикутників`);
    assert.ok(m.bytes <= 450000, `${name} має ${m.bytes} байтів атрибутів та індексів`);
  }
  console.log('✅ Індекси, контури, скелети та бюджет моделей орди', result);
} finally {
  await closeTest();
}
