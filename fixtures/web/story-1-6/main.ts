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

  const courseParam = params.get('course') as Kitchen34CoursePresetId | null;
  if (isKitchen34Mode) {
    setBootStatus('주방 코스 화면을 연결하는 중...', 0.85);
    await app.setKitchen34InteractiveMode(true, courseParam ?? undefined);
    if (disposed) return;
    window.__KITCHEN34_INTERACTIVE__ = app.getKitchen34Controller() ?? undefined;
    app.setFubukiPanelExpanded(true);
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
  setBootStatus('준비 완료', 1);
  setBootStatus(null);
  stageEl.focus({ preventScroll: true });
  window.focus();
}

void bootstrapStory16().catch((error) => {
  console.error('[Story16] Bootstrap failed:', error);
  showBootError(error);
});
