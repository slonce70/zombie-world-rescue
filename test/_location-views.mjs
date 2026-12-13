// Відтворювані денні й нічні кадри з відстані 20 м. Записує лише локальні знімки.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowserTest } from './_browser.mjs';

const { BASE, page, errors, closeTest } = await openBrowserTest({
  viewport: { width: 1280, height: 720 }, context: { serviceWorkers: 'block' },
});
try {
  for (const id of ['POL', 'TUR']) {
    await page.goto(`${BASE}/?test&fresh&country=${id}&mute&lang=uk`);
    await page.waitForFunction(() => window.__game?.level?.stats.time > 0);
    const output = await page.evaluate(async id => {
      const THREE = await import('three');
      const { renderer, level } = window.__game, { world } = level;
      renderer.setAnimationLoop(null);
      const camera = new THREE.PerspectiveCamera(id === 'POL' ? 50 : 36, 16 / 9, 0.1, 900);
      const center = new THREE.Vector3();
      if (id === 'POL') {
        const gate = world.castleGate;
        if (!gate.group.visible) throw new Error('Ворота сховані');
        center.set(gate.x, gate.y + 7.4, gate.z);
        camera.position.set(3.2, 0.8, 20);
      } else {
        const m = level.missions.delegate.get('shiprescue');
        center.set(m.dock.x + 1.5, m.waterY + 2.4, m.dock.z);
        camera.position.set(-14, 5, -12);
      }
      camera.position.setLength(20).add(center);
      camera.lookAt(center);
      world.update(0.016, center);
      world.followSun(center.x, center.z);
      const frames = [];
      for (const k of [0, 1]) {
        world.setNight(k);
        if ((world.windowGlass.emissiveIntensity > 0) !== !!k) throw new Error('Вікна мають світитися лише вночі');
        renderer.shadowMap.needsUpdate = true;
        renderer.render(level.scene, camera);
        frames.push(renderer.domElement.toDataURL('image/png').split(',')[1]);
      }
      return { distance: center.distanceTo(camera.position), frames, version: window.__APP_VERSION };
    }, id);
    assert.ok(Math.abs(output.distance - 20) < 0.001);
    assert.notEqual(output.frames[0], output.frames[1]);
    const dir = 'docs/benchmarks';
    await mkdir(dir, { recursive: true });
    for (const [i, frame] of output.frames.entries()) {
      const file = `${dir}/v${output.version}-${id === 'POL' ? 'castle' : 'ferry'}-${i ? 'night' : 'day'}.png`;
      await writeFile(file, Buffer.from(frame, 'base64'));
      console.log(file);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await closeTest();
}
