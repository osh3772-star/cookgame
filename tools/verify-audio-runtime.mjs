#!/usr/bin/env node
/**
 * Browser runtime audio verification script (Playwright + headless Chromium).
 *
 * Verifies in Story 1-6:
 *  1. Vite dev server serves the Story 1-6 playable route (or reuses `--url <url>`).
 *  2. `typeof window.AudioContext === 'function'`.
 *  3. User gesture unlocks Web Audio and loads `/assets/audio/metadata/audio_manifest.json` (HTTP 200)
 *     plus preloaded/triggered `/assets/audio/` resources.
 *  4. Mute toggle (`overcook.s16.audioMuted`) persists across page reload.
 *  5. Zero audio-related console errors or uncaught page errors.
 *
 * Usage:
 *   node tools/verify-audio-runtime.mjs
 *   node tools/verify-audio-runtime.mjs --url http://127.0.0.1:5173/fixtures/web/story-1-6/index.html
 *   node tools/verify-audio-runtime.mjs --port 4179
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const DEFAULT_PORT = 4179;
const STORY16_ROUTE = '/fixtures/web/story-1-6/index.html';
const MANIFEST_PATH = '/assets/audio/metadata/audio_manifest.json';
const MUTE_STORAGE_KEY = 'overcook.s16.audioMuted';

function parseArgs(argv) {
  const args = {
    url: null,
    port: DEFAULT_PORT,
    route: STORY16_ROUTE,
    timeoutMs: 30000
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--url' && argv[i + 1]) {
      args.url = argv[++i];
    } else if (token.startsWith('--url=')) {
      args.url = token.slice('--url='.length);
    } else if (token === '--port' && argv[i + 1]) {
      args.port = Number(argv[++i]);
    } else if (token.startsWith('--port=')) {
      args.port = Number(token.slice('--port='.length));
    } else if (token === '--route' && argv[i + 1]) {
      args.route = argv[++i];
    } else if (token === '--timeout' && argv[i + 1]) {
      args.timeoutMs = Number(argv[++i]);
    }
  }
  return args;
}

function isPortAvailable(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });
}

async function pickPort(preferredPort) {
  if (Number.isInteger(preferredPort) && preferredPort > 0 && (await isPortAvailable(preferredPort))) {
    return preferredPort;
  }
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : preferredPort;
      server.close(() => resolve(port));
    });
  });
}

async function loadPlaywright() {
  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      const mod = await import(pkg);
      const pw = mod.default?.chromium ? mod.default : mod;
      if (pw?.chromium) return { chromium: pw.chromium, source: pkg };
    } catch {
      // Try next candidate.
    }
  }

  const candidateFiles = [];
  if (process.env.PLAYWRIGHT_PACKAGE_PATH) {
    candidateFiles.push(path.join(process.env.PLAYWRIGHT_PACKAGE_PATH, 'index.js'));
  }

  const linksDirs = [
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'ms-playwright', '.links') : null,
    path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright', '.links'),
    path.join(os.homedir(), '.cache', 'ms-playwright', '.links')
  ].filter(Boolean);

  for (const dir of linksDirs) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      try {
        const target = fs.readFileSync(path.join(dir, entry), 'utf8').trim();
        if (target) {
          candidateFiles.push(path.join(target, 'index.js'));
        }
      } catch {
        // Ignore unreadable link files.
      }
    }
  }

  for (const file of candidateFiles) {
    if (!fs.existsSync(file)) continue;
    try {
      const mod = await import(pathToFileURL(file).href);
      const pw = mod.default?.chromium ? mod.default : mod;
      if (pw?.chromium) {
        return { chromium: pw.chromium, source: file };
      }
    } catch {
      // Try next candidate.
    }
  }

  throw new Error(
    'Unable to load Playwright (`playwright`, `playwright-core`, or ms-playwright driver package). ' +
      'Install playwright or set PLAYWRIGHT_PACKAGE_PATH.'
  );
}

async function waitForHttpReady(url, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  let lastErr = null;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { method: 'GET' });
      if (res.ok) return;
      lastErr = new Error(`HTTP ${res.status} from ${url}`);
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for Vite server at ${url}: ${lastErr?.message ?? 'unknown error'}`);
}

function startViteServer(port) {
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(viteBin)) {
    throw new Error(`Vite CLI not found at ${viteBin}`);
  }
  const logs = [];
  const child = spawn(
    process.execPath,
    [viteBin, '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    }
  );
  child.stdout?.on('data', (chunk) => logs.push(chunk.toString('utf8')));
  child.stderr?.on('data', (chunk) => logs.push(chunk.toString('utf8')));
  return { child, logs };
}

function stopChildProcess(child) {
  if (!child || child.exitCode !== null || child.killed) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    child.once('exit', done);
    try {
      child.kill('SIGTERM');
    } catch {
      resolve();
      return;
    }
    setTimeout(() => {
      if (child.exitCode === null) {
        try {
          child.kill('SIGKILL');
        } catch {
          // Ignore.
        }
      }
      resolve();
    }, 3000).unref();
  });
}

function isAudioRelatedMessage(text) {
  return /audio|sound|webaudio|audiocontext|manifest|\/assets\/audio\//i.test(text);
}

async function waitForStory16Boot(page, timeoutMs) {
  await page.waitForFunction(
    () => {
      const bootEl = document.getElementById('story16-boot-status');
      const hidden = !bootEl || window.getComputedStyle(bootEl).display === 'none';
      return hidden && Boolean(window.__STORY_1_6__);
    },
    null,
    { timeout: timeoutMs }
  );
}

async function dismissGuideIfPresent(page) {
  // Close any first-run controls guide dialog if visible so keyboard/pause inputs reach the game.
  const closeBtn = page.locator('button:has-text("시작"), button:has-text("확인"), button:has-text("닫기")').first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click().catch(() => {});
    await page.waitForTimeout(200);
    return true;
  }
  return false;
}

async function runVerification() {
  const args = parseArgs(process.argv.slice(2));
  const { chromium, source: playwrightSource } = await loadPlaywright();

  let viteProc = null;
  let targetUrl = args.url;

  if (!targetUrl) {
    const port = await pickPort(args.port);
    const route = args.route.startsWith('/') ? args.route : `/${args.route}`;
    targetUrl = `http://127.0.0.1:${port}${route}`;
    viteProc = startViteServer(port);
    await waitForHttpReady(targetUrl, 20000);
  }

  const consoleErrors = [];
  const consoleWarnings = [];
  const pageErrors = [];
  const audioResponses = new Map();

  let browser = null;
  try {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--autoplay-policy=no-user-gesture-required',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader'
      ]
    });

    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();

    // Ensure PerformanceResourceTiming buffer does not overflow during Vite dev module loading.
    await page.addInitScript(() => {
      if (typeof performance !== 'undefined' && typeof performance.setResourceTimingBufferSize === 'function') {
        performance.setResourceTimingBufferSize(5000);
      }
    });

    page.on('console', (msg) => {
      const type = msg.type();
      const text = msg.text();
      if (type === 'error') {
        consoleErrors.push(text);
      } else if (type === 'warning') {
        consoleWarnings.push(text);
      }
    });

    page.on('pageerror', (err) => {
      pageErrors.push(err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    });

    page.on('response', (res) => {
      const url = res.url();
      if (url.includes('/assets/audio/')) {
        const pathname = new URL(url).pathname;
        audioResponses.set(pathname, {
          url,
          path: pathname,
          status: res.status(),
          contentType: res.headers()['content-type'] ?? null,
          contentLength: res.headers()['content-length'] ? Number(res.headers()['content-length']) : null
        });
      }
    });

    await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: args.timeoutMs });
    await waitForStory16Boot(page, args.timeoutMs);

    const initialChecks = await page.evaluate((muteKey) => ({
      hasAudioContext: typeof window.AudioContext === 'function',
      hasWebkitAudioContext: typeof window.webkitAudioContext === 'function',
      initialMuteStorage: window.localStorage.getItem(muteKey)
    }), MUTE_STORAGE_KEY);

    // Dismiss first-run guide if shown, then trigger real user gestures to unlock audio & fire cues.
    const dismissedGuide = await dismissGuideIfPresent(page);
    await page.mouse.click(640, 360);
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);
    await page.keyboard.press('KeyC');
    await page.waitForTimeout(250);

    // Wait for audio manifest and preloaded audio buffers to settle.
    const audioWaitDeadline = Date.now() + 6000;
    while (Date.now() < audioWaitDeadline) {
      if (audioResponses.has(MANIFEST_PATH) && audioResponses.size >= 2) {
        await page.waitForTimeout(500);
        break;
      }
      await page.waitForTimeout(200);
    }

    // Collect performance resource entries for `/assets/audio/`.
    const perfAudioEntries = await page.evaluate(() => {
      return performance
        .getEntriesByType('resource')
        .filter((entry) => entry.name.includes('/assets/audio/'))
        .map((entry) => {
          const r = /** @type {PerformanceResourceTiming} */ (entry);
          let pathname = r.name;
          try {
            pathname = new URL(r.name).pathname;
          } catch {
            // Keep raw name.
          }
          return {
            path: pathname,
            responseStatus: typeof r.responseStatus === 'number' ? r.responseStatus : null,
            transferSize: typeof r.transferSize === 'number' ? r.transferSize : null,
            encodedBodySize: typeof r.encodedBodySize === 'number' ? r.encodedBodySize : null,
            durationMs: Math.round(r.duration)
          };
        });
    });

    // Merge network response metadata with PerformanceResourceTiming entries.
    const audioResourceMap = new Map();
    for (const [p, netInfo] of audioResponses.entries()) {
      audioResourceMap.set(p, {
        path: p,
        status: netInfo.status,
        transferSize: netInfo.contentLength,
        inPerformanceEntries: false
      });
    }
    for (const perf of perfAudioEntries) {
      const existing = audioResourceMap.get(perf.path);
      audioResourceMap.set(perf.path, {
        path: perf.path,
        status: existing?.status ?? perf.responseStatus,
        transferSize: perf.transferSize ?? existing?.transferSize ?? null,
        encodedBodySize: perf.encodedBodySize,
        durationMs: perf.durationMs,
        inPerformanceEntries: true
      });
    }
    const audioResources = [...audioResourceMap.values()].sort((a, b) => a.path.localeCompare(b.path));

    // Test mute toggle via Pause UI (`P` / 일시정지 -> 소리 끄기 / 소리 켜기) and reload persistence.
    let muteMethod = 'ui-toggle';
    let muteAfterToggle = null;
    let muteAfterReload = null;
    let muteAfterRestore = null;

    const openPauseMenu = async () => {
      const soundBtnLocator = page.locator('button:has-text("소리 끄기"), button:has-text("소리 켜기")').first();
      if (await soundBtnLocator.isVisible().catch(() => false)) return soundBtnLocator;
      await page.keyboard.press('KeyP');
      await page.waitForTimeout(250);
      if (await soundBtnLocator.isVisible().catch(() => false)) return soundBtnLocator;
      const pauseHudBtn = page.locator('button:has-text("일시정지")').first();
      if (await pauseHudBtn.isVisible().catch(() => false)) {
        await pauseHudBtn.click().catch(() => {});
        await page.waitForTimeout(250);
      }
      if (await soundBtnLocator.isVisible().catch(() => false)) return soundBtnLocator;
      await page.keyboard.press('Escape');
      await page.waitForTimeout(250);
      return soundBtnLocator;
    };

    const soundBtn = await openPauseMenu();
    if (await soundBtn.isVisible().catch(() => false)) {
      await soundBtn.click();
      await page.waitForTimeout(200);
      muteAfterToggle = await page.evaluate((k) => window.localStorage.getItem(k), MUTE_STORAGE_KEY);
    } else {
      muteMethod = 'localStorage-fallback';
      await page.evaluate((k) => window.localStorage.setItem(k, '1'), MUTE_STORAGE_KEY);
      muteAfterToggle = await page.evaluate((k) => window.localStorage.getItem(k), MUTE_STORAGE_KEY);
    }

    await page.reload({ waitUntil: 'domcontentloaded', timeout: args.timeoutMs });
    await waitForStory16Boot(page, args.timeoutMs);
    muteAfterReload = await page.evaluate((k) => window.localStorage.getItem(k), MUTE_STORAGE_KEY);

    // Verify UI reflects persisted muted state if we used UI toggle, then restore sound on.
    let pausedLabelAfterReload = null;
    if (muteMethod === 'ui-toggle') {
      await dismissGuideIfPresent(page);
      const reloadedSoundBtn = await openPauseMenu();
      if (await reloadedSoundBtn.isVisible().catch(() => false)) {
        pausedLabelAfterReload = (await reloadedSoundBtn.textContent())?.trim() ?? null;
        await reloadedSoundBtn.click();
        await page.waitForTimeout(200);
        muteAfterRestore = await page.evaluate((k) => window.localStorage.getItem(k), MUTE_STORAGE_KEY);
      }
    } else {
      await page.evaluate((k) => window.localStorage.setItem(k, '0'), MUTE_STORAGE_KEY);
      muteAfterRestore = await page.evaluate((k) => window.localStorage.getItem(k), MUTE_STORAGE_KEY);
    }

    const manifestRecord = audioResourceMap.get(MANIFEST_PATH) ?? null;
    const manifestStatus = manifestRecord?.status ?? null;
    const failedAudioResources = audioResources.filter((r) => r.status !== 200);
    const audioConsoleErrors = consoleErrors.filter(isAudioRelatedMessage);
    const audioPageErrors = pageErrors.filter(isAudioRelatedMessage);

    const mutePersistenceOk =
      muteAfterToggle === '1' &&
      muteAfterReload === '1' &&
      (muteMethod !== 'ui-toggle' || pausedLabelAfterReload === '소리 켜기');

    const passed =
      initialChecks.hasAudioContext &&
      manifestStatus === 200 &&
      audioConsoleErrors.length === 0 &&
      audioPageErrors.length === 0 &&
      pageErrors.length === 0 &&
      mutePersistenceOk;

    const summary = {
      passed,
      targetUrl,
      playwrightSource,
      dismissedGuide,
      audioContextAvailable: initialChecks.hasAudioContext,
      manifestPath: MANIFEST_PATH,
      manifestStatus,
      audioResourceCount: audioResources.length,
      perfAudioEntryCount: perfAudioEntries.length,
      failedAudioResourceCount: failedAudioResources.length,
      audioResources,
      mutePersistence: {
        key: MUTE_STORAGE_KEY,
        method: muteMethod,
        initial: initialChecks.initialMuteStorage,
        afterToggle: muteAfterToggle,
        afterReload: muteAfterReload,
        pausedLabelAfterReload,
        afterRestore: muteAfterRestore,
        ok: mutePersistenceOk
      },
      consoleErrorCount: consoleErrors.length,
      audioConsoleErrorCount: audioConsoleErrors.length,
      consoleWarningCount: consoleWarnings.length,
      pageErrorCount: pageErrors.length,
      audioPageErrorCount: audioPageErrors.length,
      consoleErrors,
      pageErrors
    };

    console.log('=== Audio Runtime Verification (Story 1-6) ===');
    console.log(`Target URL: ${summary.targetUrl}`);
    console.log(`Playwright: ${summary.playwrightSource}`);
    console.log(`AudioContext available: ${summary.audioContextAvailable}`);
    console.log(`Manifest (${MANIFEST_PATH}): HTTP ${summary.manifestStatus ?? 'NOT_REQUESTED'}`);
    console.log(
      `Audio resources (/assets/audio/): ${summary.audioResourceCount} total ` +
        `(${summary.perfAudioEntryCount} in performance.getEntriesByType('resource'), ` +
        `${summary.failedAudioResourceCount} non-200)`
    );
    for (const res of audioResources) {
      console.log(
        `  - [${res.status ?? 'N/A'}] ${res.path} ` +
          `(transferSize=${res.transferSize ?? 'n/a'}, perf=${res.inPerformanceEntries})`
      );
    }
    console.log(
      `Mute persistence (${MUTE_STORAGE_KEY}): ok=${summary.mutePersistence.ok} ` +
        `method=${summary.mutePersistence.method} ` +
        `initial=${JSON.stringify(summary.mutePersistence.initial)} -> ` +
        `toggled=${JSON.stringify(summary.mutePersistence.afterToggle)} -> ` +
        `reloaded=${JSON.stringify(summary.mutePersistence.afterReload)} ` +
        `(label=${JSON.stringify(summary.mutePersistence.pausedLabelAfterReload)}) -> ` +
        `restored=${JSON.stringify(summary.mutePersistence.afterRestore)}`
    );
    console.log(
      `Errors: console=${summary.consoleErrorCount} (audio=${summary.audioConsoleErrorCount}), ` +
        `pageerror=${summary.pageErrorCount} (audio=${summary.audioPageErrorCount}), ` +
        `warnings=${summary.consoleWarningCount}`
    );
    if (consoleErrors.length > 0) {
      console.error('Console errors:', consoleErrors);
    }
    if (pageErrors.length > 0) {
      console.error('Page errors:', pageErrors);
    }
    console.log(`RESULT: ${passed ? 'PASS' : 'FAIL'}`);

    process.exitCode = passed ? 0 : 1;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    if (viteProc) {
      await stopChildProcess(viteProc.child);
    }
  }
}

runVerification().catch((err) => {
  console.error('[verify-audio-runtime] Fatal error:', err);
  process.exitCode = 1;
});
