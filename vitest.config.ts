import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['packages/*/src/**/*.test.ts', 'apps/admin-web/src/**/*.test.ts'],
    setupFiles: ['test/setup.ts'],
  },
})
