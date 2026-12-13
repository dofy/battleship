import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

export function offlineApp(version: string, publicFiles: string[]): Plugin {
  return {
    name: 'offline-app',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset') return

      const worker = readFileSync('pwa/sw.js', 'utf8')
      const files = [
        '/manifest.webmanifest',
        '/icons/apple-touch-icon.png',
        '/icons/app-192.png',
        '/icons/app-512.png',
        '/preferences.js',
        ...publicFiles,
      ]
      const hash = createHash('sha256').update(worker).update(page.source)
      for (const file of files) hash.update(readFileSync('public' + file))

      // Vite names chunks and worker scripts by content, including lazy imports.
      const assets = Object.keys(bundle).filter((path) => /^assets\/.*\.(js|css|wasm)$/.test(path))
      const paths = ['/', ...files, ...assets.sort().map((path) => '/' + path)]
      hash.update(JSON.stringify(paths))
      const release = version + '-' + hash.digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source:
          `const RELEASE = ${JSON.stringify(release)}\nconst PATHS = ${JSON.stringify(paths)}\n` +
          worker,
      })
    },
  }
}
