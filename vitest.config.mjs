import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test.mjs'],
    coverage: {
      provider: 'v8',
      include: ['index.js', 'public/js/ride-logic.js'],
      thresholds: { lines: 70, functions: 70, branches: 70, statements: 70 },
    },
  },
});
