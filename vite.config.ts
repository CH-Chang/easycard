import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

const SITE = 'https://ezweb.easycard.com.tw'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Stands in for the app's native requests while developing in a browser.
    proxy: { '/search': { target: SITE, changeOrigin: true, headers: { origin: SITE, referer: `${SITE}/search/CardSearch.php` } } },
  },
  test: { environment: 'jsdom' },
})
