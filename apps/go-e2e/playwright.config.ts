import { defineConfig } from '@vezham/config/playwright'

export default defineConfig(__filename, {
  webServer: {
    command: 'pnpm exec nx run go:preview --skipNxCache',
    env: {
      HOST_NAME: 'localhost',
      V_GO_ARK_CK_TOKEN: 'fixture',
      V_GO_CK_ENV: 'development'
    },
    reuseExistingServer: false
  }
})
