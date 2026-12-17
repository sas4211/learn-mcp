import { defineConfig } from 'vitest/config'
import { cloudflareTest } from '@cloudflare/vitest-plugin'

export default defineConfig({
  plugins: [
    cloudflareTest({
      config: true,
      miniflare: {
        hyperdrives: {
          HYPERDRIVE: 'postgresql://neondb_owner:npg_HndmgjRt9e4T@ep-polished-forest-be08dudn-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require',
        },
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
})