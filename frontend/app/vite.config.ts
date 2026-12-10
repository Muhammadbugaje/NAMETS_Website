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
    // One stylesheet keeps the fixed `app.css` filename the Django shell loads.
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        entryFileNames: 'app.js',
        // Content-hashed chunk names: the Worker/CDN may cache JS for a long
        // time, and a fixed chunk-vendor.js filename once served the previous
        // deploy's chunk next to the new app.js (blank page). A hash in the
        // name makes every deploy's chunks fresh URLs.
        chunkFileNames: 'chunk-[name]-[hash].js',
        assetFileNames(info) {
          const name = String(info.name || 'asset')
          const dot = name.lastIndexOf('.')
          const ext = (dot >= 0 ? name.slice(dot + 1) : '').toLowerCase()
          if (ext === 'css') return 'app.css'
          return 'assets/[name].[ext]'
        },
        // Keep React and the router in one stable vendor chunk. Without this,
        // lazy chunks import shared code from the entry file, and the entry is
        // loaded as `app.js?v=…` by Django — a different URL, so the browser
        // would evaluate a second copy of React and break hooks.
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            // Only the shared UI libraries go in the stable vendor chunk.
            // three.js is dynamically imported with the 3D world, so it must
            // land in its own lazy chunk instead of bloating the vendor bundle.
            if (/(^|\/)(react|react-dom|react-router|react-router-dom|scheduler|framer-motion|gsap)(\/|$)/.test(id)) return 'vendor'
            return undefined
          }
          // Shared client helpers (api, cache, islam, auth, prefs) also live in
          // the stable chunk, so lazy chunks never import from the versioned
          // entry file.
          if (id.includes('/src/lib/')) return 'vendor'
          return undefined
        },
      },
    },
  },
})
