import {
  Story16OnlineBrowserApp,
  type IStory16BrowserTransport
} from '../../../src/online/story16/browser';

declare global {
  interface Window {
    __STORY_1_6_ONLINE__?: Story16OnlineBrowserApp;
    __STORY16_ONLINE_TRANSPORT_FACTORY__?: (endpointUrl?: string) => IStory16BrowserTransport;
  }
}

async function bootstrapStory16Online(): Promise<void> {
  const stageEl = document.getElementById('canvas-stage');
  if (!stageEl) {
    throw new Error('Missing #canvas-stage container element');
  }

  const params = new URLSearchParams(window.location.search);
  const wsParam = params.get('ws') ?? undefined;
  const activeSetParam = params.get('activeSet') ?? undefined;
  const initialRoomCode = params.get('room') ?? undefined;
  const skipStagePack = params.get('pack') === '0';

  const customTransport =
    typeof window.__STORY16_ONLINE_TRANSPORT_FACTORY__ === 'function'
      ? window.__STORY16_ONLINE_TRANSPORT_FACTORY__(wsParam)
      : undefined;

  const app = new Story16OnlineBrowserApp({
    stageContainer: stageEl,
    overlayContainer: document.body,
    transport: customTransport,
    endpointUrl: wsParam,
    activeSetUrl: activeSetParam,
    skipStagePack,
    initialRoomCode
  });

  window.__STORY_1_6_ONLINE__ = app;

  const qualityParam = params.get('quality');
  if (qualityParam === 'low' || qualityParam === 'high') {
    app.setQualityTier(qualityParam);
  }
  if (params.get('touch') === '1') {
    app.setTouchPadForceVisible(true);
  }

  await app.init();

  window.addEventListener('pagehide', (ev) => {
    if (!ev.persisted) {
      app.dispose();
    }
  });
}

void bootstrapStory16Online();
