import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({ context: { serviceWorkers: 'block' } });
try {
  // Потрібна import map застосунку, для огляду ріга сам рівень не запускаємо.
  await page.route('**/src/main.js', (r) => r.fulfill({ contentType: 'application/javascript', body: '' }));
  await page.goto(`${BASE}/?test&fresh`);
  const result = await page.evaluate(async () => {
    const THREE = await import('three');
    const { makeHero, attachHeroGear, HERO_SKINS, HERO_BODY_TYPES } = await import('/src/characters.js');

    // Колір першої видимої поверхні в локальній точці частини тіла.
    // Промінь ловить і зсув деталі, і перекриття її іншою геометрією.
    function sample(part, x, y, back = false) {
      part.updateWorldMatrix(true, true);
      const from = part.localToWorld(new THREE.Vector3(x, y, back ? 2 : -2));
      const dir = part.localToWorld(new THREE.Vector3(x, y, 0)).sub(from).normalize();
      const ray = new THREE.Raycaster(from, dir);
      const hit = ray.intersectObjects(part.children.filter((o) => o.visible))[0];
      if (!hit) return null;
      const colors = hit.object.geometry.attributes.color;
      return colors ? new THREE.Color().fromBufferAttribute(colors, hit.face.a).getHex()
        : hit.object.material.color.getHex();
    }

    const budget = {};
    for (const name of Object.keys(HERO_SKINS)) {
      let draws = 0, triangles = 0;
      makeHero(name).group.traverse((o) => {
        if (!o.isMesh) return;
        ++draws;
        triangles += (o.geometry.index || o.geometry.attributes.position).count / 3;
      });
      budget[name] = { draws, triangles };
    }

    const hero = makeHero('classic');
    const { head, torso } = hero.parts;
    const cap = [sample(head, 0.1, 0.396), sample(head, 0.1, 0.396, true)];
    const pack = [[0, 0.21], [0.07, 0.278], [0.07, 0.21]].map(([x, y]) => sample(torso, x, y, true));
    const eyes = (part) => [-0.105, 0.105].map((x) => sample(part, x, 0.2));
    const before = eyes(head);
    attachHeroGear(hero, 'helmet');
    const after = eyes(head);
    const helmet = sample(head, 0, 0.356);
    attachHeroGear(hero, 'spacesuit');
    const visor = eyes(head);
    const glasses = Object.keys(HERO_BODY_TYPES).map((body) => {
      const custom = makeHero('custom', { face: 'cool', body, shirt: 0, pants: 0, skin: 0 });
      return { body, lenses: eyes(custom.parts.head), colors: [custom.spec.shirt, custom.spec.pants, custom.spec.skin] };
    });
    const capes = ['super', 'hunter', 'legend', 'wizard', 'traveler'].map((id) =>
      sample(makeHero(id).parts.torso, 0.083, 0.22, true));
    return { budget, cap, pack, before, after, helmet, visor, glasses, capes };
  });

  assert.deepEqual(errors, []);
  for (const [skin, { draws, triangles }] of Object.entries(result.budget)) {
    assert.equal(draws, 6, `${skin} повинен мати по одному мешу на частину тіла`);
    assert.ok(triangles > 0 && triangles <= 13000, `${skin} вийшов за бюджет геометрії: ${triangles}`);
  }
  assert.deepEqual(result.cap, [0xff8c42, 0xff8c42], 'кепка прикриває верхівку спереду й ззаду');
  assert.deepEqual(result.pack, [0xfff4d1, 0xfff4d1, 0x55a04b], 'на зеленій кишені видно хрест');
  assert.deepEqual(result.capes, [0xd84f4f, 0x1a2233, 0xb4262f, 0x3b1f5f, 0x6f8f4f],
    'плащі та власний рюкзак Мандрівника не перекриті стандартним рюкзаком');
  for (const { body, lenses, colors } of result.glasses) {
    assert.deepEqual(lenses, [0x11213b, 0x11213b], `окуляри закривають обидва ока для статури ${body}`);
    assert.deepEqual(colors, [0, 0, 0], 'редактор підтримує чорний колір');
  }
  assert.ok(result.before.every((c) => c !== null));
  assert.deepEqual(result.after, result.before, 'шолом не перекриває очі');
  assert.equal(result.helmet, 0x556b3a, 'шолом закриває кепку');
  assert.deepEqual(result.visor, [0x203654, 0x203654], 'під склом скафандра не проступають очі');
  console.log('✅ Перевірено геометрію, сумісність спорядження та видимість деталей героя', result.budget.classic);
} finally {
  await closeTest();
}
