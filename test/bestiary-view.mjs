// Відкриті записи бестіарію показують справжніх анімованих персонажів.
import assert from 'node:assert/strict';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 900, height: 640 },
  context: { hasTouch: true, reducedMotion: 'reduce' },
});
try {
  await page.goto(BASE + '/?test&fresh&seed=723', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__game?.state === 'globe');
  await page.evaluate(async () => {
    const { makeZombie, makeShieldMesh } = await import('/src/characters.js');
    const { RNG } = await import('/src/utils.js');
    const g = window.__game;
    g.save.bestiary = { walker: 17, runner: 0, shield: 4, boss: 3, golden: 1 };
    const rig = makeZombie('walker', new RNG(723));
    const shield = makeShieldMesh().group.getObjectByProperty('isMesh', true);
    window.releasedTemplates = [];
    for (const resource of [rig.skinned.geometry, rig.skinned.material, shield.geometry, shield.material, shield.material.gradientMap]) {
      resource.addEventListener('dispose', () => window.releasedTemplates.push(resource.type));
    }
    rig.skeleton.dispose();
    // Читаємо пікселі одразу після дії, поки браузер не очистив WebGL-буфер.
    const dest = document.createElement('canvas');
    dest.width = dest.height = 96;
    const ctx = dest.getContext('2d', { willReadFrequently: true });
    window.beastPixels = () => {
      ctx.clearRect(0, 0, 96, 96);
      ctx.drawImage(document.querySelector('.beast-canvas'), 0, 0, 96, 96);
      const data = ctx.getImageData(0, 0, 96, 96).data;
      let solid = 0, gold = 0, hash = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 230) continue;
        solid++;
        if (data[i] > 170 && data[i + 1] > 100 && data[i] > data[i + 2] * 1.4) gold++;
        hash = (Math.imul(hash, 31) + i + data[i]) | 0;
      }
      return { solid, gold, hash };
    };
  });
  await page.click('#btn-menu');
  await page.click('#btn-hq');
  await page.click('.hq-index-link');
  assert.match(await page.locator('#hq-index').textContent(), /3\/27/);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'hq-index');
  const unlocked = page.locator('button.hq-beast');
  assert.deepEqual(await unlocked.evaluateAll((els) => els.map((el) => el.dataset.beast)), ['walker', 'shield', 'boss', 'golden']);
  const before = await page.evaluate(() => JSON.stringify(window.__game.save));
  await unlocked.first().click();
  const dialog = page.locator('dialog.beast-view[open]');
  assert.equal(await dialog.count(), 1);
  assert.match(await dialog.locator('.beast-count').textContent(), /17/);
  assert.equal(await dialog.locator('.beast-desc').textContent(), await unlocked.first().locator('.hq-beast-desc').textContent());

  const models = await page.evaluate(() => {
    const d = window.__game.hq.viewer;
    const cv = d.querySelector('canvas');
    window.previewGL = cv.getContext('webgl2') || cv.getContext('webgl');
    const models = [];
    for (let i = 0; i < 4; i++) {
      d.querySelector('.beast-next').click();
      models.push({ id: d.dataset.beast, sameCanvas: d.querySelector('canvas') === cv, ...window.beastPixels() });
    }
    return models;
  });
  assert.deepEqual(models.map((m) => m.id), ['shield', 'boss', 'golden', 'walker']);
  assert.ok(models.every((m) => m.sameCanvas && m.solid > 100), JSON.stringify(models));
  assert.equal(new Set(models.map((m) => m.hash)).size, 4);
  assert.ok(models[2].gold > models[3].gold, JSON.stringify(models));
  console.log('✅ Чотири різні моделі, тільки відкриті записи, один canvas', models);

  const cv = dialog.locator('canvas');
  await cv.evaluate((el) => {
    el.addEventListener('pointermove', (e) => {
      if (e.buttons === 1) window.afterDrag = window.beastPixels();
    });
  });
  const box = await cv.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + box.width / 4, y);
  await page.mouse.up();
  const after = await page.evaluate(() => window.afterDrag);
  assert.ok(after.solid > 100 && after.hash !== models[3].hash, 'перетягування справді обертає модель');
  await cv.focus();
  await page.keyboard.press('Space');
  assert.equal(await dialog.locator('.beast-motion').getAttribute('aria-pressed'), 'true');
  const animation = await page.evaluate(async () => {
    const frames = new Set();
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame);
      const image = window.beastPixels();
      if (image.solid > 100) frames.add(image.hash);
    }
    return frames.size;
  });
  assert.ok(animation >= 2, 'у режимі бігу змінюється поза');
  await dialog.locator('.beast-motion').tap();
  assert.equal(await dialog.locator('.beast-motion').getAttribute('aria-pressed'), 'false');
  await dialog.locator('.beast-next').tap();
  assert.equal(await dialog.getAttribute('data-beast'), 'shield');
  await dialog.locator('.beast-next').focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await dialog.getAttribute('data-beast'), 'walker');
  await page.keyboard.press('Escape');
  await page.waitForSelector('dialog.beast-view', { state: 'detached' });
  assert.ok(await page.locator('#overlay-hq.show').isVisible(), 'Escape закрив лише картку');
  assert.ok(await page.evaluate(() => !window.__game.hq.viewer && window.previewGL.isContextLost()));
  assert.deepEqual(await page.evaluate(() => window.releasedTemplates), []);
  assert.equal(await page.evaluate(() => JSON.stringify(window.__game.save)), before, 'сейв не змінився');
  console.log('✅ Обертання, біг, клавіатура, дотик, вихід і звільнення контексту');

  await page.setViewportSize({ width: 375, height: 812 });
  await page.evaluate(() => {
    window.__game.save.bestiary = { boss: 1 };
    window.__game.hq.render();
  });
  await unlocked.first().tap();
  assert.ok(await dialog.locator('.beast-prev').isDisabled());
  assert.ok(await dialog.locator('.beast-next').isDisabled());
  await dialog.locator('.beast-close').tap();
  await page.waitForSelector('dialog.beast-view', { state: 'detached' });
  assert.deepEqual(errors, []);
  console.log('✅ Повторне відкриття на телефоні, один запис без гортання');
} finally {
  await closeTest();
}
