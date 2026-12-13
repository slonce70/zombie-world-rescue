// ZR_PORT=8893 node test/_perf-baseline.mjs [--long] [--save]
// Звичайний запуск пише тільки JSON у stdout. Оновлення еталона явне.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { openBrowserTest } from './_browser.mjs';

const long = process.argv.includes('--long');
const gpu = process.argv.includes('--gpu') || process.env.ZR_GPU === '1';
const classic = process.argv.includes('--classic');
const desktop = process.argv.includes('--desktop');
const dpr = desktop ? 1 : 2;
const seed = 1377;
const viewport = desktop ? { width: 1440, height: 900 } : { width: 844, height: 390 };
const { BASE, browser, ctx, page, errors, closeTest } = await openBrowserTest({
  viewport, context: { isMobile: !desktop, hasTouch: !desktop, deviceScaleFactor: dpr, serviceWorkers: 'block' },
  launch: gpu ? { channel: 'chrome', args: ['--enable-gpu'] } : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  captureConsole: false,
});
try {
  // Не контактуємо з реальними сервісами, навіть якщо зміниться логіка ?test.
  await ctx.route('**/*', route => new URL(route.request().url()).origin === BASE
    ? route.continue() : route.abort('blockedbyclient'));
  await ctx.routeWebSocket('**/*', ws => ws.close());
  await page.addInitScript(seed => {
    // У гри власний RNG карти. Фіксуємо ще й випадкові пози, ефекти й косметику.
    let state = seed;
    Math.random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    function firstFrame() {
      const g = window.__game;
      if (g?.state === 'level' && g.level.stats.time > 0 && g.renderer.info.render.calls > 0) {
        window.__firstLevelFrameMs = performance.now();
      } else requestAnimationFrame(firstFrame);
    }
    requestAnimationFrame(firstFrame);
  }, seed);
  await page.goto(`${BASE}/?test&fresh&mute&country=UKR&${desktop ? '' : 'touch&'}${classic ? 'models=classic&' : ''}seed=${seed}&lang=uk`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__firstLevelFrameMs > 0, null, { timeout: 90000 });

  const result = await page.evaluate(async long => {
    const g = window.__game;
    const level = g.level;
    const info = g.renderer.info;
    const gl = g.renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
    const next = () => new Promise(resolve => requestAnimationFrame(resolve));
    const round = x => Math.round(x * 100) / 100;
    function stats(values) {
      values.sort((a, b) => a - b);
      const p = q => round(values[Math.ceil(q * values.length) - 1]);
      return { min: round(values[0]), p50: p(0.5), p95: p(0.95), max: p(1) };
    }
    const drawn = new Set();
    const formation = [];
    async function sample() {
      // Звичайний цикл гри оновлює сцену, AI та анімацію. Для порівняння
      // щокадру повертаємо орду на три ряди перед нерухомою камерою.
      async function frame() {
        for (const { z, x, depth } of formation) { z.x = x; z.z = depth; }
        drawn.clear();
        const previous = info.render.frame;
        const time = await next();
        if (document.hidden || g.level !== level || info.render.frame !== previous + 1) {
          throw new Error('Вимір перерваний без чергового кадру рівня');
        }
        return time;
      }
      const start = await next();
      let prev = start, warmFrames = 0;
      do { prev = await frame(); warmFrames++; }
      while (warmFrames < 4 || (long && prev - start < 10000));
      const from = prev;
      const values = { intervalMs: [], calls: [], triangles: [], textures: [], geometries: [], pixelRatio: [], hordeDrawn: [] };
      do {
        const time = await frame();
        values.intervalMs.push(time - prev);
        prev = time;
        values.calls.push(info.render.calls);
        values.triangles.push(info.render.triangles);
        values.textures.push(info.memory.textures);
        values.geometries.push(info.memory.geometries);
        values.pixelRatio.push(g.renderer.getPixelRatio());
        values.hordeDrawn.push(drawn.size);
      } while (values.intervalMs.length < 12 || (long && prev - from < 60000));
      return {
        warmFrames, warmMs: round(from - start), intervals: values.intervalMs.length, durationMs: round(prev - from),
        ...Object.fromEntries(Object.entries(values).map(([name, series]) => [name, stats(series)])),
      };
    }
    g.test.god();
    const spawn = await sample();
    const { x, z } = level.player.pos;
    for (let i = 0; i < 36; i++) {
      const type = i % 5 === 0 ? 'runner' : i % 7 === 0 ? 'tank' : 'walker';
      const sx = x + (i % 12 - 5.5) * 1.65;
      const sz = z - 11 - Math.floor(i / 12) * 3;
      const enemy = level.zombies.spawn(type, sx, sz, { horde: true });
      enemy.aggroed = true;
      enemy.rig.skinned.onAfterRender = () => drawn.add(i);
      formation.push({ z: enemy, x: sx, depth: sz });
    }
    const horde = await sample();
    return {
      renderer, version: window.__APP_VERSION, country: level.countryId, seed: level.country.seed,
      cast: formation.reduce((counts, {z}) => {
        const name = z.rig.cast ? z.rig.cast + '-LOD' + z.rig.lod : 'classic';
        counts[name] = (counts[name] || 0) + 1;
        return counts;
      }, {}),
      firstLevelFrameMs: round(window.__firstLevelFrameMs), spawn, horde,
    };
  }, long);
  assert.deepEqual(errors, []);
  assert.equal(result.country, 'UKR');
  assert.equal(result.seed, seed);
  assert.equal(result.horde.hordeDrawn.min, 36, 'Кожен кадр має містити 36 моделей орди');
  if (result.version >= 800 && !classic) {
    assert.equal(result.cast.classic, undefined, 'Фактично завантажено резервну модель');
  }
  if (!desktop && result.version >= 800) {
    assert.ok(result.horde.calls.p50 <= 290 && result.horde.triangles.p50 <= 720000, 'Перевищено бюджет орди');
  }
  if (gpu) assert.ok(result.renderer && !/swiftshader|llvmpipe/i.test(result.renderer), result.renderer);
  const report = {
    mode: long ? 'long' : 'short', browser: (gpu ? 'Chrome ' : 'Chromium ') + browser.version(),
    viewport, deviceScaleFactor: dpr, quality: 'auto', ...result,
    notes: [
      gpu ? 'Headless Chrome on desktop. No physical phone.' : 'Software rendering in headless Chromium. This is not a hardware or phone FPS result.',
      'Cold navigation to first observed level render, then consecutive rAF intervals with nearest-rank percentiles. GPU completion is not measured.',
      'Stationary UKR spawn. Second sample adds 36 animated enemies held in formation. Drawn means submitted in the main pass, regardless of occlusion.',
      'Three.js memory values count resources, not bytes. No external network or service worker.',
    ],
  };
  const json = JSON.stringify(report, null, 2) + '\n';
  if (process.argv.includes('--save')) {
    const folder = new URL('../docs/benchmarks/', import.meta.url);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL(`v${result.version}-browser${gpu ? '-gpu' : ''}${desktop ? '-desktop' : ''}${classic ? '-classic' : ''}${long ? '-long' : ''}.json`, folder), json);
  }
  process.stdout.write(json);
} finally {
  await closeTest();
}
