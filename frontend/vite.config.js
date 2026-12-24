import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Порт 5173 разрешён в CORS backend, поэтому другой порт не берём.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Видео приходит как будто с нашего адреса, и эффектам погружения доступны его кадры и звук.
    proxy: { '/videos': loadEnv(mode, process.cwd()).VITE_API_URL ?? 'http://localhost:5090' },
  },
  build: { chunkSizeWarningLimit: 700 },
}))
