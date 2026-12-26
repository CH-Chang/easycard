import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { handle } from './relay/node.ts'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'easycard-relay',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/api/')) void handle(req, res)
          else next()
        })
      },
    },
  ],
  server: { port: 5173, strictPort: true },
  test: { environment: 'jsdom' },
})
