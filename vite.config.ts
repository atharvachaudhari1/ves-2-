import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Must match `PORT` in server/.env (Vite only reads env from repo root).
// Override: create `.env.development` with VITE_API_PROXY_TARGET=http://127.0.0.1:3002
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:3001'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
        },
      },
    },
  }
})
