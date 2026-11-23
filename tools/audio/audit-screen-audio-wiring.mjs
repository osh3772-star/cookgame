#!/usr/bin/env node
/**
 * screen-audio-wiring-audit.mjs
 * Static + runtime audio wiring audit:
 *  - Loads the 4 manifests (audio, extended, bgm, bgm_themes) to build the complete known cue set.
 *  - Scans key screen/controller files for audio bus helpers + string-literal cue IDs.
 *  - Flags unknown cue IDs, SILENT screens, and writes a markdown report.
 *  - Exit 0 iff zero unknown cues.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dir, '..', '..');
const META_DIR = resolve(ROOT, 'public', 'assets', 'audio', 'metadata');
const REPORT_PATH = resolve(ROOT, 'public', 'assets', 'audio', 'reports', 'screen_audio_wiring_audit.md');
const REPORT_DIR = dirname(REPORT_PATH);

// ── 1. Load manifests & build known cue set ────────────────────────────────
const MANIFESTS = [
  'audio_manifest.json',
  'extended_audio_manifest.json',
  'bgm_manifest.json',
  'bgm_themes_manifest.json',
];

const KNOWN_CUE_IDS = new Set();
const manifestMeta = {};

for (const f of MANIFESTS) {
  const p = resolve(META_DIR, f);
  const raw = readFileSync(p, 'utf8');
  const data = JSON.parse(raw);
  manifestMeta[f] = {
    schemaVersion: data.schemaVersion,
    generatedAt: data.generatedAt,
    cueCount: Object.keys(data.cues).length,
  };
  for (const cueId of Object.keys(data.cues)) {
    KNOWN_CUE_IDS.add(cueId);
  }
}

// Aliases (stable names mapped to actual manifest cues)
const ALIASES = {
  'music.kitchen.normal': 'bgm.kitchen_base',
  'music.kitchen.hurry': 'bgm.kitchen_hurry',
  'music.menu': 'bgm.menu',
  'music.worldmap': 'bgm.worldmap',
};
for (const alias of Object.keys(ALIASES)) {
  KNOWN_CUE_IDS.add(alias);
}

const knownCount = KNOWN_CUE_IDS.size;
const sfxCount = manifestMeta['audio_manifest.json'].cueCount + manifestMeta['extended_audio_manifest.json'].cueCount;
const bgmCount = manifestMeta['bgm_manifest.json'].cueCount + manifestMeta['bgm_themes_manifest.json'].cueCount;

// ── 2. Files to scan ───────────────────────────────────────────────────────
const FILES_TO_SCAN = [
  'src/visual/frontend/title.ts',
  'src/visual/frontend/main-menu.ts',
  'src/visual/frontend/chef-select.ts',
  'src/visual/frontend/map-select.ts',
  'src/visual/frontend/world-map-drive.ts',
  'src/visual/frontend/frontend-audio.ts',
  'src/visual/campaign/CampaignSelectApp.ts',
  'src/online/OnlineLobbyOverlay.ts',
  'src/online/Story16OnlineClientApp.ts',
  'src/visual/story16/Story16PlayableApp.ts',
  'src/visual/story16/Story16StateEngine.ts',
  'src/visual/story16/Story16PauseOverlay.ts',
  'src/visual/story16/Story16RoundEndOverlay.ts',
  'src/visual/kitchen/Kitchen34PlayController.ts',
];

// ── 3. Audio helper function patterns (exact calls we care about) ──────────
const HOOK_PATTERNS = [
  { name: 'KitchenAudioBus',  regex: /KitchenAudioBus/ },
  { name: 'frontend-audio',   regex: /frontend-audio/ },
  { name: 'playUi',           regex: /playUi/ },
  { name: 'playEvent',        regex: /playEvent/ },
  { name: 'setMusic',         regex: /setMusic/ },
  { name: 'setScreenBgm',     regex: /setScreenBgm/ },
  { name: 'emitAudioCue',     regex: /emitAudioCue/ },
  { name: 'emitAudioLoopStart', regex: /emitAudioLoopStart/ },
  { name: 'setAudioEventListener', regex: /setAudioEventListener/ },
  { name: 'onUiCue',          regex: /onUiCue/ },
];

// ── 4. Cue ID extraction from audio helper calls ───────────────────────────
const AUDIO_CUE_INPUTS = [
  { regex: /playUi\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /playEvent\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /emitAudioCue\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /emitAudioLoopStart\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /setMusic\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /setScreenBgm\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /onUiCue\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
  { regex: /setAudioEventListener\s*\(\s*["']([a-z][a-z0-9_.]*)["']/g },
];

// ── 5. Audit each file ─────────────────────────────────────────────────────
const results = [];
const unknownCues = new Set();
const silentScreens = [];

for (const rel of FILES_TO_SCAN) {
  const abs = resolve(ROOT, rel);
  let content;
  try {
    content = readFileSync(abs, 'utf8');
  } catch {
    results.push({ file: rel, status: 'ERROR', message: 'File not found or unreadable' });
    continue;
  }

  // Detect audio bus/helper integration
  const hooks = {};
  for (const { name, regex } of HOOK_PATTERNS) {
    hooks[name] = regex.test(content);
  }
  const hasAudioHooks = Object.values(hooks).some(Boolean);

  // Extract cue IDs from audio helper calls
  const cueIds = new Set();
  for (const { regex } of AUDIO_CUE_INPUTS) {
    let m;
    while ((m = regex.exec(content)) !== null) {
      cueIds.add(m[1]);
    }
  }

  // Find unknown cues (not in manifests, not an alias, and not a common word)
  const commonWords = new Set([
    'a', 'an', 'the', 'and', 'or', 'is', 'in', 'to', 'for', 'on', 'of', 'with', 'by', 'from',
    'as', 'at', 'it', 'this', 'that', 'these', 'those', 'true', 'false', 'null', 'undefined',
    'function', 'return', 'const', 'let', 'var', 'if', 'else', 'while', 'do', 'switch',
    'case', 'break', 'continue', 'new', 'delete', 'typeof', 'void', 'throw', 'try', 'catch',
    'finally', 'class', 'extends', 'super', 'this', 'import', 'export', 'default', 'async',
    'await', 'keyof', 'infer', 'readonly', 'unique', 'namespace', 'module', 'enum',
    'interface', 'type', 'abstract', 'implements', 'public', 'private', 'protected', 'static',
    'get', 'set', 'declare', 'require', 'console', 'log', 'warn', 'error', 'info', 'debug',
    'trace', 'table', 'dir', 'time', 'timeEnd', 'assert', 'markTimeline', 'profile',
    'profileEnd', 'count', 'countReset', 'group', 'groupEnd', 'dirxml', 'clear', 'context',
    'memory', 'typeof', 'instanceof', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf',
    'propertyIsEnumerable', 'toLocaleString', 'charAt', 'charCodeAt', 'concat', 'constructor',
    'endsWith', 'includes', 'indexOf', 'lastIndexOf', 'localeCompare', 'match', 'repeat',
    'replace', 'search', 'slice', 'split', 'startsWith', 'substr', 'substring', 'toLowerCase',
    'toUpperCase', 'trim', 'trimEnd', 'trimStart', 'anchor', 'big', 'blink', 'bold', 'fixed',
    'fontcolor', 'fontsize', 'italics', 'link', 'small', 'strike', 'sub', 'sup', 'codePointAt',
    'padEnd', 'padStart', 'raw', 'at', 'handleEvent', 'section', 'button', 'div', 'span',
    'start', 'click', 'keydown', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel',
    'lostpointercapture', 'resize', 'focus', 'focusin', 'focusout', 'blur', 'change', 'submit',
    'input', 'keyup', 'keypress', 'mousedown', 'mouseup', 'mouseenter', 'mouseleave',
    'touchstart', 'touchend', 'touchmove', 'gesturestart', 'gesturechange', 'gestureend',
    'transitionend', 'animationstart', 'animationend', 'animationiteration', 'load', 'unload',
    'beforeunload', 'pageshow', 'pagehide', 'hashchange', 'popstate', 'storage', 'error',
    'abort', 'offline', 'online', 'visibilitychange', 'fullscreenchange', 'fullscreenerror',
    'deviceorientation', 'devicemotion', 'dragstart', 'drag', 'dragend', 'dragenter',
    'dragleave', 'dragover', 'drop', 'contextmenu', 'selectionchange', 'copy', 'cut', 'paste',
    'beforecopy', 'aftercopy', 'beforecut', 'aftercut', 'beforepaste', 'afterpaste',
    'keydown', 'keyup', 'keypress', 'textinput', 'compositionstart', 'compositionupdate',
    'compositionend', 'select', 'change', 'submit', 'reset', 'invalid', 'formdata',
    'progress', 'timeout', 'loadstart', 'progress', 'abort', 'error', 'load', 'timeout',
    'loadend', 'readystatechange', 'afterscriptexecute', 'beforescriptexecute', 'free',
    'pointerlockchange', 'pointerlockerror', 'locked', 'unlocked', 'unhandledrejection',
    'rejectionhandled', 'error', 'message', 'messageerror', 'open', 'close', 'error',
    'message', 'packetsent', 'packetreceived', 'upgradereq', 'securityinteraction',
    'close', 'error', 'message', 'offline', 'online',
  ]);

  for (const cue of cueIds) {
    if (!KNOWN_CUE_IDS.has(cue) && !Object.keys(ALIASES).includes(cue) && !commonWords.has(cue)) {
      unknownCues.add(cue);
    }
  }

  // Determine wiring status
  let status = 'WIRED';
  if (!hasAudioHooks) {
    status = 'SILENT';
    silentScreens.push(rel);
  }
  if (unknownCues.size > 0) {
    status = 'UNKNOWN_CUE';
  }

  results.push({
    file: rel,
    status,
    hooks: Object.entries(hooks).filter(([, v]) => v).map(([k]) => k),
    cues: [...cueIds].filter(c => /^[a-z][a-z0-9_.]*$/.test(c) && !commonWords.has(c)),
    unknown: [...unknownCues],
  });
}

// ── 6. Write report ────────────────────────────────────────────────────────
const lines = [];
lines.push('# Screen Audio Wiring Audit Report');
lines.push('');
lines.push(`Date: ${new Date().toISOString()}`);
lines.push(`Root: ${ROOT}`);
lines.push(`Known cues: ${knownCount} (SFX: ${sfxCount}, BGM: ${bgmCount} + 4 aliases)`);
lines.push('');
lines.push('## Manifest Summary');
lines.push('');
lines.push('| Manifest | Cue Count |');
lines.push('|---|---|');
for (const f of MANIFESTS) {
  lines.push(`| ${f} | ${manifestMeta[f].cueCount} |`);
}
lines.push('');
lines.push('## Audit Results');
lines.push('');
lines.push('| Screen/File | Status | Audio Hooks | Emitted Cues | Unknown Cues |');
lines.push('|---|---|---|---|---|');
for (const r of results) {
  lines.push(`| ${r.file} | ${r.status} | ${r.hooks.join(', ') || '—'} | ${r.cues.length} | ${r.unknown.length} |`);
  if (r.unknown.length > 0) {
    lines.push(`|  |  |  |  | ${r.unknown.join(', ')} |`);
  }
  lines.push('');
}
lines.push('');
lines.push('## Summary');
lines.push('');
lines.push('| Metric | Count |');
lines.push('|---|---|');
lines.push(`| Total files scanned | ${results.length} |`);
lines.push(`| Wired | ${results.filter(r => r.status === 'WIRED').length} |`);
lines.push(`| Silent (no hooks) | ${silentScreens.length} | ${silentScreens.join(', ') || '—'} |`);
lines.push(`| Unknown cues | ${unknownCues.size} | ${[...unknownCues].join(', ') || '—'} |`);
lines.push(`| Exit status | ${unknownCues.size === 0 ? '0' : '1'} |`);
lines.push('');

writeFileSync(REPORT_PATH, lines.join('\n'), 'utf8');
writeFileSync(resolve(REPORT_DIR, '.keep'), '', 'utf8');

// ── 7. Exit ────────────────────────────────────────────────────────────────
console.log(`Screen Audio Wiring Audit`);
console.log(`  Known cues: ${knownCount} (SFX: ${sfxCount}, BGM: ${bgmCount} + 4 aliases)`);
console.log(`  Files scanned: ${results.length}`);
console.log(`  Wired: ${results.filter(r => r.status === 'WIRED').length}`);
console.log(`  Silent: ${silentScreens.length} -> ${silentScreens.join(', ') || 'none'}`);
console.log(`  Unknown cues: ${unknownCues.size} -> ${[...unknownCues].join(', ') || 'none'}`);
console.log(`  Report written to: ${REPORT_PATH}`);
process.exit(unknownCues.size === 0 ? 0 : 1);
