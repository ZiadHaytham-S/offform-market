import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';
import { configureLocalMongo } from './scripts/local-mongo.mjs';

configureLocalMongo();

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    hookTimeout: 180000,
    testTimeout: 30000,
  },
});
