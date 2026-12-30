import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The default pattern would also run specs in nested worktrees.
    include: ['test/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['lcov', 'text-summary', 'html'],
      thresholds: {
        statements: 90,
        branches: 90,
        functions: 90,
        lines: 90,
      },
    },
  },
});
