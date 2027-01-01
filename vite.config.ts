import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { version } from './package.json'

const SITE = 'https://masweb.easycard.com.tw'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: {
    port: 5173,
    strictPort: true,
    // Stands in for the app's native requests while developing in a browser.
    proxy: { '/CardSearch': { target: SITE, changeOrigin: true, headers: { origin: SITE, referer: `${SITE}/CardSearch/search` } } },
  },
  test: { environment: 'jsdom' },
})
