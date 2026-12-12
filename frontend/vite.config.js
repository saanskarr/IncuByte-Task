import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_')
  return {
    plugins: [tailwindcss()],
    server: { proxy: { '/api': env.API_ORIGIN || 'http://127.0.0.1:8000' } }
  }
})
