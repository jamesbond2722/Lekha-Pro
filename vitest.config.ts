import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    exclude: ['**/node_modules/**', '**/dist/**', '**/dist-electron/**', '**/e2e/**', '**/_incoming_batches/**'],
    poolOptions: {
      forks: { minForks: 1, maxForks: 5 },
      threads: { minThreads: 1, maxThreads: 6 }
    }
  }
});
