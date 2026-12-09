import { defineConfig } from 'vitest/config'

// Standalone config: the main vite.config.ts loads Electron renderer plugins
// that break Node built-in imports under vitest.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['electron/**/*.test.ts'],
  },
})
