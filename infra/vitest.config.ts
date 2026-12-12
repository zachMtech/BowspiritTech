import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // CDK NodejsFunction esbuild bundling can take 5-15s on cold start
    testTimeout: 30_000,
  },
});
