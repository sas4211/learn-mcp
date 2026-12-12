import type { CloudflareConfig } from "cf/config";

export default {
  worker: {
    "name": "learn-mcp-step-03",
    "compatibilityDate": "2026-12-12",
    "observability": {
      "enabled": true
    },
    "assets": {
      "notFoundHandling": "single-page-application"
    }
  }
} satisfies CloudflareConfig;