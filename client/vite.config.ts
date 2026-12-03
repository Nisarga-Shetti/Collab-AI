import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return

          if (id.includes('@stream-io/video-react-sdk')) {
            return 'stream-video'
          }

          if (id.includes('stream-chat')) {
            return 'stream-chat'
          }

          if (id.includes('recharts')) {
            return 'charts'
          }

          if (id.includes('@clerk')) {
            return 'clerk'
          }
        },
      },
    },
  },
})
