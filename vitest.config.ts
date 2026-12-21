import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    // Tests run inside Electron (ELECTRON_RUN_AS_NODE) so the better-sqlite3
    // native module matches the ABI used by the packaged application.
    pool: 'forks',
  },
});
