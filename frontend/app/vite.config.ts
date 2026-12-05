import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Built assets are served by Django from static/spa/ (same origin as the API,
// so no CORS). Fixed filenames keep templates/spa.html simple.
export default defineConfig({
  plugins: [react()],
  base: '/static/spa/',
  build: {
    outDir: '../../static/spa',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        chunkFileNames: 'chunk-[name].js',
        assetFileNames: 'app.[ext]',
      },
    },
  },
})
