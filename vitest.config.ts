import { defineConfig } from 'vitest/config'
export default defineConfig({
  test: { include: ['**/src/**/*.test.tsx', 'backend/tests/*.test.ts'], testTimeout: 15000 },
})
