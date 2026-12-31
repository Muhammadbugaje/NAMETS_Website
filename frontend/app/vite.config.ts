import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Write /static/spa/precache.json, read by Django and the service worker:
 *  - entry / css: the hashed start files the page shell loads
 *  - pages: the files behind each address, so the shell can preload them
 *  - files: every chunk of this build
 */
function buildManifest(): Plugin {
  let outDir = ''
  let root = ''
  return {
    name: 'namets-build-manifest',
    apply: 'build',
    configResolved(config) {
      root = config.root
      outDir = resolve(config.root, config.build.outDir)
    },
    writeBundle(_options, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
      const byName = new Map(chunks.map((c) => [c.fileName, c]))
      const entry = chunks.find((c) => c.isEntry)!
      const collect = (fileName: string, seen = new Set<string>()): Set<string> => {
        const chunk = byName.get(fileName)
        if (!chunk || seen.has(fileName)) return seen
        seen.add(fileName)
        chunk.viteMetadata?.importedCss.forEach((css) => seen.add(css))
        chunk.imports.forEach((name) => collect(name, seen))
        return seen
      }
      const shell = collect(entry.fileName)
      const app = readFileSync(resolve(root, 'src/App.tsx'), 'utf8')
      const pages: [string, string[]][] = []
      for (const m of app.matchAll(/page\(\(\) => import\('\.\/([^']+)'\), '\w+', (.+)\)$/gm)) {
        const file = resolve(root, 'src', `${m[1]}.tsx`)
        const chunk = chunks.find((c) => c.moduleIds.includes(file))
        if (!chunk) this.error(`No chunk for ${m[1]}`)
        const files = [...collect(chunk!.fileName)].filter((f) => !shell.has(f))
        for (const path of m[2].matchAll(/'([^']+)'/g)) pages.push([path[1], files])
      }
      // A page inside a frame ("/islam/*") needs the frame's files as well.
      for (const [frame, files] of pages.filter(([path]) => path.endsWith('/*'))) {
        const prefix = frame.slice(0, -2)
        for (const entry of pages) {
          if (entry[0] === prefix || (entry[0] !== frame && entry[0].startsWith(`${prefix}/`))) {
            entry[1] = [...new Set([...files, ...entry[1]])]
          }
        }
      }
      writeFileSync(resolve(outDir, 'precache.json'), JSON.stringify({
        entry: entry.fileName,
        css: [...shell].filter((f) => f.endsWith('.css')),
        shared: [...shell].filter((f) => f.endsWith('.js') && f !== entry.fileName),
        pages,
        files: Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).sort(),
      }, null, 1))
    },
  }
}

// Built assets are served by Django from static/spa/ (same origin as the API,
// so no CORS). Every filename carries a content hash, so browsers and the edge
// may keep files forever and an entry can never meet an older deploy's chunk.
export default defineConfig({
  plugins: [react(), buildManifest()],
  base: '/static/spa/',
  build: {
    outDir: '../../static/spa',
    emptyOutDir: true,
    // Split route-level CSS: Islam Center's styles stay in its lazy chunks
    // instead of bloating the initial app.css on every page.
    cssCodeSplit: true,
    // The shell preloads per page (above); drop Vite's inlined polyfill.
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        entryFileNames: 'chunk-app-[hash].js',
        chunkFileNames: 'chunk-[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        // React and sign-in rarely change: their own chunks stay cached
        // across deploys. Everything else is split by page automatically.
        manualChunks(id: string) {
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|@remix-run|scheduler)\//.test(id)) return 'react'
          if (/node_modules\/@supabase\//.test(id)) return 'supabase'
          return undefined
        },
      },
    },
  },
})
