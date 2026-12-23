import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Anfragen an /api werden im Entwicklungsmodus an das FastAPI-Backend weitergeleitet.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
