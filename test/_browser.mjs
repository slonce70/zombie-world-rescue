import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { ensureWebServer } from './_server.mjs';
import { spawnRelay } from './_relay.mjs';

// Для локального виміру на GPU окремо від CI зі SwiftShader.
export function browserLaunch(launch) {
  if (process.env.ZR_GPU !== '1' || launch.channel) return chromium.launch(launch);
  const args = (launch.args || []).filter(arg => !arg.includes('swiftshader'));
  return chromium.launch({ ...launch, channel: 'chrome', args: [...args, '--enable-gpu'] });
}

export async function openBrowserTest({
  viewport = { width: 1280, height: 800 },
  launch = { args: ['--use-angle=swiftshader'] },
  context = {},
  server = {},
  captureErrors = true,
  captureConsole = true,
  pageErrorPrefix = 'PAGEERROR: ',
} = {}) {
  const { base: BASE, close: closeServer } = await ensureWebServer(server);
  const browser = await browserLaunch(launch);
  const ctx = await browser.newContext({ viewport, ...context });
  const page = await ctx.newPage();
  const errors = [];
  if (captureErrors && captureConsole) page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (captureErrors) page.on('pageerror', (e) => errors.push(`${pageErrorPrefix}${e.message}`));
  const closeTest = async () => {
    try {
      // На Chrome/Metal закриваємо сторінки перед завершенням браузера.
      await ctx.close();
    } finally {
      closeServer();
      await browser.close();
    }
  };
  return { BASE, browser, ctx, page, errors, closeTest };
}

export async function openCoopTest({
  relayPort,
  launch = { args: ['--use-angle=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] },
  context = { viewport: { width: 1280, height: 800 } },
  server = {},
  captureErrors = true,
} = {}) {
  const { base: BASE, close: closeServer } = await ensureWebServer(server);
  const relay = await spawnRelay(relayPort);
  const [browserA, browserB] = await Promise.all([browserLaunch(launch), browserLaunch(launch)]);
  const [ctxA, ctxB] = await Promise.all([browserA.newContext(context), browserB.newContext(context)]);
  const [A, B] = await Promise.all([ctxA.newPage(), ctxB.newPage()]);
  const errors = [];
  if (captureErrors) for (const page of [A, B]) {
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
  }
  const closeTest = async () => {
    await Promise.allSettled([ctxA.close(), ctxB.close()]);
    relay.kill();
    closeServer();
    await Promise.allSettled([browserA.close(), browserB.close()]);
  };
  return { BASE, RELAY: `ws://localhost:${relayPort}`, A, B, errors, closeTest };
}

export function makeCheck(onFailure) {
  return (ok, msg, extra = '') => {
    console.log(`${ok ? '  ✅' : '  ❌'} ${msg}${extra ? ` ${extra}` : ''}`);
    if (!ok) onFailure();
  };
}

export async function waitFor(fn, timeoutMs, label, intervalMs = 200) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (await fn()) return true;
    await delay(intervalMs);
  }
  console.log(`  ⚠️ Таймаут: ${label}`);
  return false;
}

export async function waitForPage(page, fn, timeoutMs, label) {
  try {
    await page.waitForFunction(fn, null, { timeout: timeoutMs, polling: 200 });
    return true;
  } catch {
    console.log(`  ⚠️ Таймаут: ${label}`);
    return false;
  }
}
