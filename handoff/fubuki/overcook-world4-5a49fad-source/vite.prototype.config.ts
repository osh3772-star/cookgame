import { defineConfig, mergeConfig } from 'vite';
import baseConfig from './vite.config';

// Keep game sources live without watching shared handoff files that can be locked.
export default mergeConfig(baseConfig, defineConfig({
  server: {
    strictPort: true,
    watch: {
      usePolling: true,
      interval: 1000,
      binaryInterval: 2000,
      ignored: [
        '**/handoff/**',
        '**/ops/**',
        '**/evidence/**',
        '**/design/**',
        '**/.git/**',
        '**/*.zip',
        '**/*.blend',
        '**/*.blend1',
        '**/*.bak'
      ]
    }
  }
}));
