import { defineConfig } from 'vitest/config'
import { cloudflare } from '@cloudflare/vitest-plugin'

export default defineConfig({
  plugins: [cloudflare()],
  test: {
    include: ['src/**/*.test.ts'],
  },
})