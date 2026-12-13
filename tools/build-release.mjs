// Тільки файли клієнта. Джерела Blender, тести, сервер, нотатки та профілі
// не повинні потрапити на статичний сайт. Запуск із кореня через npm run build.
import { readFile, mkdir, writeFile, rename, rm, mkdtemp } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const dest = join(root, 'dist');
const staging = await mkdtemp(join(root, '.build-'));
try {
  const sw = await readFile(join(root, 'sw.js'), 'utf8');
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\n\];/)[1];
  const files = [...shell.matchAll(/^\s*'(.+?)',/gm)].map(m => m[1]);
  assert.equal(new Set(files).size, files.length, 'Повтор в оболонці');
  assert.ok(files.includes('./') && files.includes('./index.html') && files.includes('./version.json'));
  const integrity = {};
  let bytes = 0;
  async function emit(file, data) {
    const path = join(staging, file);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
    bytes += data.length;
  }
  for (const file of [...files, './assets/og-image.png', './LICENSE', './vendor/three/LICENSE']) {
    assert.match(file, /^\.\/[a-zA-Z0-9_./-]*$/);
    assert.ok(!file.includes('..'));
    if (file === './') continue;
    const data = await readFile(join(root, file));
    if (files.includes(file)) integrity[file] = 'sha256-' + createHash('sha256').update(data).digest('base64');
    await emit(file, data);
  }
  integrity['./'] = integrity['./index.html'];
  assert.match(sw, /const INTEGRITY = \{\};/);
  const serviceWorker = sw.replace('const INTEGRITY = {};', 'const INTEGRITY = ' + JSON.stringify(integrity) + ';');
  await emit('./sw.js', Buffer.from(serviceWorker));
  const version = JSON.parse(await readFile(join(staging, 'version.json'), 'utf8')).v;
  // Замінюємо лише власну попередню збірку. Сторонній каталог не видаляємо.
  const prior = await readFile(join(dest, 'sw.js'), 'utf8').catch(err => {
    if (err.code !== 'ENOENT') throw err;
  });
  if (prior?.includes("const CACHE = 'zr-cache-v") && prior.includes('const INTEGRITY = ')) {
    await rm(dest, { recursive: true });
  }
  await rename(staging, dest);
  console.log(`v${version} · ${files.length} офлайн-ресурсів · ${bytes} байтів · ${dest}`);
} finally {
  await rm(staging, { recursive: true, force: true });
}
