import { defineConfig } from 'vite'
import { cloudflare } from '@cloudflare/vite-plugin'

export default defineConfig({
  plugins: [cloudflare()],
  // @cloudflare/vitest-plugin v1 uses globals + environment: 'worker' via setup file
})