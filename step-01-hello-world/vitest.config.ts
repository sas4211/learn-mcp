import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  plugins: [cloudflare()],
  test: {
    plugins: ['@cloudflare/vitest-plugin'],
    globals: true,
    environment: 'worker'
  }
})