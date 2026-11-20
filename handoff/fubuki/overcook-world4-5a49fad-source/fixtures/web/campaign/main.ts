import { CampaignSelectApp } from '../../../src/visual/campaign/CampaignSelectApp';

function bootstrapCampaignSelect(): void {
  const mountEl = document.getElementById('campaign-app');
  if (!mountEl) {
    throw new Error('Missing #campaign-app container element');
  }

  const app = new CampaignSelectApp(mountEl);
  app.mount();
}

bootstrapCampaignSelect();
