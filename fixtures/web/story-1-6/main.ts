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
import { Story16PlayableApp } from '../../../src/visual/story16/Story16PlayableApp';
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

async function bootstrapStory16(): Promise<void> {
  const stageEl = document.getElementById('canvas-stage');
  if (!stageEl) {
    throw new Error('Missing #canvas-stage container element');
  }

  const app = new Story16PlayableApp(stageEl);
  window.__STORY_1_6__ = app;

  const params = new URLSearchParams(window.location.search);
  const activeSet = params.get('activeSet') ?? '/assets/active-set.json';
  await app.init(activeSet);

  let stagePack: Story16StagePack | null = null;
  const skipPack = params.get('pack') === '0';
  if (!skipPack) {
    stagePack = await loadStory16StagePack();
    stagePack.mount(app);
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
  }

  const measurementsUrl = params.get('measurements');
  if (measurementsUrl) {
    window.__MEASUREMENT_READINESS__ = await app.loadMeasurementPackUrl(measurementsUrl);
  }

  if (params.get('sandbox') === 'base34') {
    const { mount, suite } = await app.runBase34SandboxWithLibrary();
    window.__BASE34_SANDBOX_REPORT__ = { ...suite, mount };
  }

  const propsGlbUrl = params.get('propsGlb');
  if (propsGlbUrl) {
    await app.loadExternalPropsGlbUrl(propsGlbUrl);
  }

  const balloonGlbUrl = params.get('balloonGlb');
  if (balloonGlbUrl) {
    await app.loadExternalStageGlbUrl('balloon', balloonGlbUrl);
  }

  const restaurantGlbUrl = params.get('restaurantGlb');
  if (restaurantGlbUrl) {
    await app.loadExternalStageGlbUrl('restaurant', restaurantGlbUrl);
  }

  const qualityParam = params.get('quality');
  if (qualityParam === 'low' || qualityParam === 'high') {
    app.setQualityTier(qualityParam);
  }

  if (params.get('touch') === '1') {
    app.setTouchPadForceVisible(true);
  }

  if (params.get('autostart') === '1') {
    app.startCountdown('url_autostart');
  }

  const courseParam = params.get('course') as Kitchen34CoursePresetId | null;
  if (params.get('mode') === 'kitchen34') {
    await app.setKitchen34InteractiveMode(true, courseParam ?? undefined);
    window.__KITCHEN34_INTERACTIVE__ = app.getKitchen34Controller() ?? undefined;
    app.setFubukiPanelExpanded(true);
  } else if (params.get('fubuki') === '1') {
    app.setFubukiPanelExpanded(true);
  }

  window.addEventListener('pagehide', (ev) => {
    if (!ev.persisted) {
      app.dispose();
      stagePack?.dispose();
    }
  });
}

void bootstrapStory16();
