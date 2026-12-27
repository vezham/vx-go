import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin'
import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { readFileSync } from 'node:fs'

import { defineConfig, getPrerenderPages } from '@vezham/config/presets/app'

const cloudPreview = () => {
  const cert = process.env.GO_TLS_CERT
  const key = process.env.GO_TLS_KEY
  if (process.env.TSS_PRERENDERING === 'true' || (!cert && !key)) return {}
  if (!cert || !key)
    throw new Error(
      'Set both GO_TLS_CERT and GO_TLS_KEY for the HTTPS preview.'
    )
  return {
    preview: {
      host: 'localhost',
      port: 8080,
      strictPort: true,
      https: { cert: readFileSync(cert), key: readFileSync(key) }
    }
  }
}

export default defineConfig(({ isPreview }) => ({
  ...(isPreview ? cloudPreview() : {}),
  root: import.meta.dirname,
  plugins: [
    nitro({ rollupConfig: { external: [/^@sentry\//] } }),
    tanstackStart({
      spa: {
        enabled: true,
        prerender: {
          enabled: true,
          crawlLinks: true
        }
      },
      pages: getPrerenderPages(import.meta.dirname)
    }),
    tailwindcss(),
    react(),
    nxReadySignal()
  ]
}))
