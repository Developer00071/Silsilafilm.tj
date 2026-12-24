import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Порт 5173 разрешён в CORS backend, поэтому другой порт не берём.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  build: { chunkSizeWarningLimit: 700 },
})
