import { KitchenFxSystem } from './visual/fx/KitchenFxSystem';
import { KitchenDemoApp } from './visual/integration/KitchenDemoApp';

declare global {
  interface Window {
    __KITCHEN_DEMO__?: KitchenDemoApp;
  }
}

async function bootstrap(): Promise<void> {
  const stage = document.getElementById('canvas-stage');
  if (!stage) {
    throw new Error('Missing #canvas-stage container element');
  }

  let app!: KitchenDemoApp;
  app = new KitchenDemoApp(stage, undefined, (sceneParent) =>
    new KitchenFxSystem(
      sceneParent,
      app.getEnvironmentSteamOrigin(),
      (propId, target) => app.locatePropWorldPosition(propId, target)
    )
  );
  window.__KITCHEN_DEMO__ = app;

  const params = new URLSearchParams(window.location.search);
  const roundtripUrl = params.get('roundtrip');
  if (roundtripUrl) {
    const sha256 = params.get('sha256') ?? undefined;
    await app.initRoundtripFixture(roundtripUrl, sha256);
    return;
  }

  const activeSetPointer = params.get('activeSet') ?? '/assets/active-set.json';
  await app.init(activeSetPointer);

  const setOverride = params.get('set');
  if (setOverride && /^[\w.-]+$/.test(setOverride)) {
    await app.switchAssetSet(`/assets/sets/${setOverride}/asset-set.json`);
  }

  const greyboxParam = params.get('greybox');
  if (greyboxParam === '1' || greyboxParam === 'true') {
    app.setGreyboxKitchenMode(true);
  }

  const gateParam = params.get('gate')?.toUpperCase();
  if (gateParam === 'G2') {
    app.runG2VerificationSuite();
  } else if (gateParam === 'G3') {
    app.runG3VerificationSuite();
  }
}

void bootstrap();
