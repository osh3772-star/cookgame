/**
 * Local launch entry for the Story 1-6 online transport.
 *
 *   npm run start:story16-online
 *
 * Defaults: ws://127.0.0.1:20001/ws, http://127.0.0.1:20001/health.
 * No VM, systemd, reverse proxy or deployment action is performed here.
 */
import { loadStory16TransportConfig } from './config';
import { startStory16TransportServer } from './ws-server';

const config = loadStory16TransportConfig();
const handle = await startStory16TransportServer(config);

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[story16-transport] ${signal} received, shutting down`);
  try {
    await handle.close();
  } catch (error) {
    console.error('[story16-transport] shutdown failed:', error);
  }
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
