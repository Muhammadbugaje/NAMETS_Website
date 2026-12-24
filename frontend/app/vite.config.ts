import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** Write /static/spa/precache.json so the service worker can precache every
 *  content-hashed chunk emitted by this build (not only app.js/app.css). */
function precacheManifest(): Plugin {
  let outDir = ''
  return {
    name: 'namets-precache-manifest',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    writeBundle(_options, bundle) {
      // Only root-level app shell chunks. Heavy optional chunks (three.js,
      // the prophet world engine, draco decoders) stay on-demand so a slow
      // connection does not download them just to install the worker.
      const files = Object.keys(bundle)
        .filter((name) => /\.(js|css)$/.test(name) && !name.endsWith('.map'))
        .sort()
      writeFileSync(resolve(outDir, 'precache.json'), JSON.stringify({ files }, null, 2))
    },
  }
}

// Built assets are served by Django from static/spa/ (same origin as the API,
// so no CORS). Fixed filenames keep templates/spa.html simple.
export default defineConfig({
  plugins: [react(), precacheManifest()],
  base: '/static/spa/',
  build: {
    outDir: '../../static/spa',
    emptyOutDir: true,
    // Split route-level CSS: Islam Center's styles stay in its lazy chunks
    // instead of bloating the initial app.css on every page.
    cssCodeSplit: true,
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
          if (ext === 'css') {
            // Entry stylesheet keeps the fixed name + ?v= the shell loads.
            if (name === 'style.css' || name === 'app.css' || name === 'index.css') return 'app.css'
            return 'assets/[name]-[hash][extname]'
          }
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
            // framer-motion/gsap are only used by lazy Islam routes and stay
            // in those lazy chunks too, keeping them off the first paint.
            if (/(^|\/)(react|react-dom|react-router|react-router-dom|scheduler)(\/|$)/.test(id)) return 'vendor'
            return undefined
          }
          // Shared client helpers (api, cache, islam, auth, prefs) and the
          // app chrome (DashboardShell, ExcoShell, PageLoading, EmptyState)
          // also live in the stable chunk, so lazy chunks never import from
          // the versioned entry file. Importing `./app.js` from a lazy chunk
          // would load the entry a second time without its `?v=` query tag
          // and evaluate a second copy of the app (breaking context/props).
          if (id.includes('/src/lib/') || id.includes('/src/components/')) return 'vendor'
          return undefined
        },
      },
    },
  },
})
