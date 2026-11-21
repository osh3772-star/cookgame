import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const VISUAL_DIR = resolve(ROOT_DIR, 'src/visual').replace(/\\/g, '/') + '/';
const ONLINE_DIR = resolve(ROOT_DIR, 'src/online').replace(/\\/g, '/') + '/';
const kitchenRuntimeModules = new Set([
  'Kitchen34InteractiveScene.ts',
  'Kitchen34PlayController.ts',
  'FubukiVerificationPanel.ts'
]);

function manualChunks(id: string): string | undefined {
  if (id.startsWith('\0')) return undefined;
  const modulePath = id.replace(/\\/g, '/');
  if (modulePath.includes('/node_modules/three/examples/')) return 'three-addons';
  if (modulePath.includes('/node_modules/three/')) return 'three-core';
  if (modulePath.startsWith(ONLINE_DIR)) return 'online-2p';
  if (!modulePath.startsWith(VISUAL_DIR)) return undefined;

  const visualPath = modulePath.slice(VISUAL_DIR.length);
  if (visualPath.startsWith('kitchen/')) {
    // The scene, controller and their panel consume levels. Some levels use the
    // engine directly, so those consumers must be outside the engine chunk.
    return kitchenRuntimeModules.has(visualPath.slice('kitchen/'.length))
      ? 'kitchen-runtime'
      : 'kitchen-engine';
  }
  if (visualPath.startsWith('levels/')) {
    const levelModule = visualPath.slice('levels/'.length);
    if (/^Story[12]\d/.test(levelModule)) return 'levels-world12';
    if (/^Story3\d/.test(levelModule)) return 'levels-world3';
    if (/^Story4\d/.test(levelModule)) return 'levels-world4';
    if (/^(Story[5-9]\d|HangryHorde|SurfStory)/.test(levelModule)) return 'levels-world5-dlc';
    return 'levels-shared';
  }
  return undefined;
}

export default defineConfig({
  assetsInclude: ['**/*.glb', '**/*.gltf'],
  // `handoff/` holds vendored copies of older revisions; their tests are not this project's.
  test: {
    exclude: [...configDefaults.exclude, 'handoff/**']
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    watch: {
      ignored: ['**/handoff/**', '**/overcook-public-dist/**']
    },
    proxy: {
      // Forward response streams and their headers directly to EventSource.
      '/api/online': {
        target: process.env.ONLINE_SERVER_URL ?? 'http://127.0.0.1:8787',
        changeOrigin: true
      }
    }
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(ROOT_DIR, 'index.html'),
        story16: resolve(ROOT_DIR, 'fixtures/web/story-1-6/index.html'),
        campaign: resolve(ROOT_DIR, 'fixtures/web/campaign/index.html'),
        online16: resolve(ROOT_DIR, 'fixtures/web/online-1-6/index.html')
      },
      output: {
        // Shared dependencies stay with Rollup's normal chunk assignment.
        onlyExplicitManualChunks: true,
        manualChunks
      }
    }
  }
});
