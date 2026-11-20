import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  assetsInclude: ['**/*.glb', '**/*.gltf'],
  // `handoff/` holds vendored copies of older revisions; their tests are not this project's.
  test: {
    exclude: [...configDefaults.exclude, 'handoff/**']
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        main: resolve(ROOT_DIR, 'index.html'),
        story16: resolve(ROOT_DIR, 'fixtures/web/story-1-6/index.html'),
        campaign: resolve(ROOT_DIR, 'fixtures/web/campaign/index.html')
      }
    }
  }
});
