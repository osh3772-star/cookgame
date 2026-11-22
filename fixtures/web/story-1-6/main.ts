import {
  getAllCampaignLevels,
  type CampaignLevelEntry
} from '../../../src/visual/campaign/CampaignLevelCatalog';
import { CampaignProgressStore } from '../../../src/visual/campaign/CampaignProgressStore';
import type { CampaignStorage } from '../../../src/visual/campaign/campaign-progress-types';
import { loadStory16StagePack, type Story16StagePack } from '../../../src/visual/fx/Story16StagePack';
import type {
  Kitchen34CoursePresetId,
  Kitchen34PlayController
} from '../../../src/visual/kitchen/Kitchen34PlayController';
import type {
  Base34ExternalMountReport,
  Base34SandboxSuiteReport
} from '../../../src/visual/kitchen/KitchenFullCatalogSandbox';
import type { ProfileReadinessReport } from '../../../src/visual/kitchen/KitchenMeasurementLoader';
import {
  parseStory16ChefSelection,
  Story16PlayableApp
} from '../../../src/visual/story16/Story16PlayableApp';
import type { Story16StageId } from '../../../src/visual/story16/story-1-6-types';

declare global {
  interface Window {
    __STORY_1_6__?: Story16PlayableApp;
    __BASE34_SANDBOX_REPORT__?: Base34SandboxSuiteReport & {
      readonly mount: Base34ExternalMountReport;
    };
    __MEASUREMENT_READINESS__?: ProfileReadinessReport;
    __KITCHEN34_INTERACTIVE__?: Kitchen34PlayController;
  }
}

const PREFS_STORAGE_KEY = 'overcook.frontend.prefs.v1';

function resolveBrowserStorage(): CampaignStorage | null {
  try {
    if (typeof window === 'undefined' || !('localStorage' in window)) return null;
    const local = window.localStorage;
    if (!local || typeof local.getItem !== 'function' || typeof local.setItem !== 'function') {
      return null;
    }
    return {
      getItem: (key: string) => local.getItem(key),
      setItem: (key: string, value: string) => local.setItem(key, value)
    };
  } catch {
    return null;
  }
}

function resolveSlotStorageKey(params: URLSearchParams, storage: CampaignStorage | null): string {
  const slotParam = params.get('slot');
  let slot: number | null =
    slotParam === '1' || slotParam === '2' || slotParam === '3' ? Number(slotParam) : null;

  if (slot === null && storage) {
    try {
      const rawPrefs = storage.getItem(PREFS_STORAGE_KEY);
      if (rawPrefs) {
        const parsed = JSON.parse(rawPrefs) as { activeSlot?: unknown };
        if (parsed.activeSlot === 1 || parsed.activeSlot === 2 || parsed.activeSlot === 3) {
          slot = parsed.activeSlot;
        }
      }
    } catch {
      // Fall back to default slot 1 when prefs JSON is absent or malformed.
    }
  }

  if (slot === 2) return 'oc2.campaign.progress.v1.slot2';
  if (slot === 3) return 'oc2.campaign.progress.v1.slot3';
  return 'oc2.campaign.progress.v1';
}

function resolveStageMeta(params: URLSearchParams): {
  readonly entry: CampaignLevelEntry | null;
  readonly code: string;
  readonly name: string;
  readonly ribbonTitle: string;
} {
  const levels = getAllCampaignLevels();
  const isKitchen34Mode = params.get('mode') === 'kitchen34';
  const courseParam = params.get('course')?.trim() ?? '';

  let entry: CampaignLevelEntry | null = null;
  if (isKitchen34Mode && courseParam) {
    entry =
      levels.find((item) => {
        if (!item.launchPath) return false;
        try {
          return (
            new URL(item.launchPath, 'https://local.invalid').searchParams.get('course') ===
            courseParam
          );
        } catch {
          return false;
        }
      }) ?? null;
  } else if (!isKitchen34Mode) {
    entry = levels.find((item) => item.id === 'story-1-6') ?? null;
  }

  if (entry) {
    const code =
      entry.kind === 'tutorial'
        ? '튜토리얼'
        : entry.kind === 'kevin'
          ? `Kevin ${entry.number}`
          : `${entry.world}-${entry.number}`;
    const [, parsedName] = entry.title.split(' · ');
    const name = parsedName ?? (entry.id === 'story-1-6' ? '열기구 주방' : entry.title);
    const ribbonTitle =
      parsedName !== undefined
        ? entry.title
        : entry.id === 'story-1-6'
          ? '스토리 1-6 · 열기구 주방'
          : entry.title;
    return { entry, code, name, ribbonTitle };
  }

  const fallbackName = courseParam || '열기구 주방';
  return {
    entry: null,
    code: isKitchen34Mode ? '코스' : '1-6',
    name: fallbackName,
    ribbonTitle: fallbackName
  };
}

function populateBootCardMetadata(params: URLSearchParams): void {
  const storage = resolveBrowserStorage();
  const slotKey = resolveSlotStorageKey(params, storage);
  const meta = resolveStageMeta(params);

  const ribbonTitleEl = document.getElementById('story16-boot-ribbon-title');
  const stageCodeEl = document.getElementById('story16-boot-stage-code');
  const stageNameEl = document.getElementById('story16-boot-stage-name');
  const starsEl = document.getElementById('story16-boot-stars');
  const bestScoreEl = document.getElementById('story16-boot-best-score');
  const controlsHintEl = document.getElementById('story16-boot-controls-hint');

  if (ribbonTitleEl) ribbonTitleEl.textContent = meta.ribbonTitle;
  if (stageCodeEl) stageCodeEl.textContent = meta.code;
  if (stageNameEl) stageNameEl.textContent = meta.name;

  if (controlsHintEl) {
    const isTouchDevice =
      params.get('touch') === '1' ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    controlsHintEl.textContent = isTouchDevice
      ? '왼쪽 터치 패드 이동 · 오른쪽 잡기(집기/놓기) · 썰기 · 대시 버튼 조작'
      : 'WASD/방향키 이동 · Space 집기/놓기 · C 썰기 · Shift 대시 · V 셰프 교대';
  }

  const progress = new CampaignProgressStore(storage, slotKey);
  const status = progress.getLoadStatus();
  const canRead = status === 'loaded' || status === 'empty';
  const record = canRead && meta.entry ? progress.getLevel(meta.entry.id) : null;

  if (starsEl) {
    starsEl.replaceChildren();
    if (!canRead) {
      starsEl.hidden = true;
    } else {
      const earned = Math.max(0, record?.bestStars ?? 0);
      const count = Math.max(3, earned);
      starsEl.setAttribute('aria-label', `획득 별 ${earned}개 / ${count}개`);
      for (let i = 0; i < count; i += 1) {
        const star = document.createElement('span');
        star.className =
          i < earned
            ? 'story16-boot-star story16-boot-star--earned'
            : 'story16-boot-star story16-boot-star--unearned';
        star.setAttribute('aria-hidden', 'true');
        starsEl.append(star);
      }
      starsEl.hidden = false;
    }
  }

  if (bestScoreEl) {
    if (record) {
      bestScoreEl.textContent = `최고 점수 ${Math.round(record.bestScore)}점`;
      bestScoreEl.hidden = false;
    } else {
      bestScoreEl.textContent = '';
      bestScoreEl.hidden = true;
    }
  }
}

function setBootStatus(message: string | null, progressRatio = 0): void {
  const overlay = document.getElementById('story16-boot-status');
  const text = document.getElementById('story16-boot-status-text');
  const track = document.getElementById('story16-boot-progress-track');
  const fill = document.getElementById('story16-boot-progress-fill');
  if (!overlay) return;
  if (message === null) {
    overlay.style.display = 'none';
    return;
  }
  const clamped = Math.max(0, Math.min(1, progressRatio));
  if (text) text.textContent = message;
  if (track) track.setAttribute('aria-valuenow', clamped.toFixed(2));
  if (fill) {
    const rightInsetPct = ((1 - clamped) * 100).toFixed(1);
    fill.style.clipPath = `inset(0 ${rightInsetPct}% 0 0)`;
    fill.style.visibility = clamped <= 0 ? 'hidden' : 'visible';
  }
  overlay.style.display = 'flex';
}

function showBootError(error: unknown): void {
  setBootStatus(null);
  const errorBox = document.getElementById('story16-boot-error');
  const messageEl = document.getElementById('story16-boot-error-message');
  const retryBtn = document.getElementById('story16-boot-retry');
  const msg = error instanceof Error ? error.message : String(error);
  if (messageEl) {
    messageEl.textContent = msg || '알 수 없는 초기화 오류가 발생했습니다.';
  }
  if (retryBtn) {
    retryBtn.addEventListener('click', () => window.location.reload(), { once: true });
  }
  if (errorBox) {
    errorBox.style.display = 'flex';
  }
}

async function bootstrapStory16(): Promise<void> {
  const stageEl = document.getElementById('canvas-stage');
  if (!stageEl) {
    throw new Error('Missing #canvas-stage container element');
  }

  const params = new URLSearchParams(window.location.search);
  const isKitchen34Mode = params.get('mode') === 'kitchen34';
  populateBootCardMetadata(params);
  setBootStatus(
    isKitchen34Mode ? '선택한 주방 코스를 불러오는 중...' : '스토리 1-6 로컬 플레이를 불러오는 중...',
    0.15
  );

  const app = new Story16PlayableApp(stageEl);
  window.__STORY_1_6__ = app;

  // Chef-select hand-off: `chef=default|glasses` (P1), `chef2..chef4` for other local seats.
  app.setChefAppearanceSelection(parseStory16ChefSelection(params));

  let stagePack: Story16StagePack | null = null;
  let disposed = false;
  const disposeAll = (): void => {
    if (disposed) return;
    disposed = true;
    app.dispose();
    stagePack?.dispose();
    stagePack = null;
  };
  window.addEventListener('pagehide', (ev) => {
    if (!ev.persisted) {
      disposeAll();
    }
  });

  const activeSet = params.get('activeSet') ?? '/assets/active-set.json';
  await app.init(activeSet);
  if (disposed) return;

  const skipPack = params.get('pack') === '0' || isKitchen34Mode;
  if (!skipPack) {
    setBootStatus('스토리 1-6 무대 에셋을 불러오는 중...', 0.55);
    let pendingPack: Story16StagePack | null = null;
    try {
      pendingPack = await loadStory16StagePack();
      if (disposed) {
        pendingPack.dispose();
        return;
      }
      pendingPack.mount(app);
      stagePack = pendingPack;
    } catch (packError) {
      pendingPack?.dispose();
      console.warn(
        '[Story16] Stage pack load/mount failed; continuing with built-in stage fallback.',
        packError
      );
    }
  } else {
    setBootStatus(
      isKitchen34Mode ? '선택한 주방 코스를 준비하는 중...' : '플레이 장면을 준비하는 중...',
      0.6
    );
  }

  if (!stagePack && !isKitchen34Mode) {
    // No stage pack (`?pack=0` or failed load): the built-in stations use the equipment GLBs
    // (sink, hob + pot, serving, return, trash) instead of boxes. Never throws.
    await app.loadStationGlbFallbackBundles();
    if (disposed) return;
  }

  const presetParam = params.get('preset');
  if (
    presetParam === 'salads_3' ||
    presetParam === 'ps4_163232' ||
    presetParam === 'ps4_163240' ||
    presetParam === 'coexistence_163254'
  ) {
    app.engine.resetToTestPreset(presetParam);
  }

  const stageParam = params.get('stage') as Story16StageId | null;
  if (
    stageParam === 'balloon' ||
    stageParam === 'balloon_storm' ||
    stageParam === 'descent' ||
    stageParam === 'sushi_restaurant_after_crash'
  ) {
    app.transitionStage(stageParam, 'url_query');
  }

  const rulesUrl = params.get('rules');
  if (rulesUrl) {
    await app.loadExternalRuleUrl(rulesUrl, { preserveActiveSession: false });
    if (disposed) return;
  }

  const measurementsUrl = params.get('measurements');
  if (measurementsUrl) {
    window.__MEASUREMENT_READINESS__ = await app.loadMeasurementPackUrl(measurementsUrl);
    if (disposed) return;
  }

  if (params.get('sandbox') === 'base34') {
    const { mount, suite } = await app.runBase34SandboxWithLibrary();
    if (disposed) return;
    window.__BASE34_SANDBOX_REPORT__ = { ...suite, mount };
  }

  const propsGlbUrl = params.get('propsGlb');
  if (propsGlbUrl) {
    await app.loadExternalPropsGlbUrl(propsGlbUrl);
    if (disposed) return;
  }

  const balloonGlbUrl = params.get('balloonGlb');
  if (balloonGlbUrl) {
    await app.loadExternalStageGlbUrl('balloon', balloonGlbUrl);
    if (disposed) return;
  }

  const restaurantGlbUrl = params.get('restaurantGlb');
  if (restaurantGlbUrl) {
    await app.loadExternalStageGlbUrl('restaurant', restaurantGlbUrl);
    if (disposed) return;
  }

  const qualityParam = params.get('quality');
  if (qualityParam === 'low' || qualityParam === 'high') {
    app.setQualityTier(qualityParam);
  }

  if (params.get('touch') === '1') {
    app.setTouchPadForceVisible(true);
  }

  setBootStatus('플레이 화면을 준비하는 중...', 0.7);
  const courseParam = params.get('course') as Kitchen34CoursePresetId | null;
  if (isKitchen34Mode) {
    setBootStatus('주방 코스 화면을 연결하는 중...', 0.85);
    await app.setKitchen34InteractiveMode(true, courseParam ?? undefined);
    if (disposed) return;
    window.__KITCHEN34_INTERACTIVE__ = app.getKitchen34Controller() ?? undefined;
    // Keep the QA panel collapsed by default: auto-expanding it covered ~25% of every
    // kitchen34 capture (reference-diff, panel overlap item). Open it with ?panel=1 or
    // ?fubuki=1, or with the panel toggle button.
    if (params.get('panel') === '1' || params.get('fubuki') === '1') {
      app.setFubukiPanelExpanded(true);
    }
  } else {
    setBootStatus('플레이 준비 마무리 중...', 0.9);
    if (params.get('autostart') === '1') {
      app.startCountdown('url_autostart');
    }
    if (params.get('fubuki') === '1') {
      app.setFubukiPanelExpanded(true);
    }
  }

  if (disposed) return;
  const timeLeftParam = params.get('timeLeft');
  if (timeLeftParam !== null) {
    const parsedTimeLeft = Number(timeLeftParam);
    if (Number.isFinite(parsedTimeLeft) && parsedTimeLeft >= 0) {
      app.setRemainingTimeForQa(parsedTimeLeft);
    }
  }
  setBootStatus('준비 완료', 1);
  setBootStatus(null);
  stageEl.focus({ preventScroll: true });
  window.focus();
}

void bootstrapStory16().catch((error) => {
  console.error('[Story16] Bootstrap failed:', error);
  showBootError(error);
});
