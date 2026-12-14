import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { offlineApp } from './pwa/plugin.ts'

const packageMetadata = JSON.parse(
  readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf8'),
) as { version: string }

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.VITE_RUNTIME === 'cloudflare' ? cloudflare() : []),
    offlineApp(packageMetadata.version, [
      '/favicon.svg', '/favicon.ico', '/art/dusk.webp', '/art/dusk-portrait.webp',
      '/art/sea.webp', '/art/fleet.webp', '/art/grain.svg', '/art/wear.svg',
    ]),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  define: {
    __GAME_VERSION__: JSON.stringify(packageMetadata.version),
  },
  server: {
    port: 3000,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
    },
  },
})
