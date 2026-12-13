import { bindings, defineConfig, exports, triggers } from 'cf/config'
export default defineConfig({
  worker: {
    name: 'battleship-game',
    entrypoint: './worker/index.js',
    compatibilityDate: '2026-12-13',
    triggers: [
      triggers.fetch({
        pattern: 'battleship.yahaha.net/*',
        zone: 'yahaha.net',
      }),
    ],
    exports: { BattleRoom: exports.durableObject({ storage: 'sqlite' }) },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/auth/*', '/healthz', '/socket.io/*'],
    },
    observability: {
      enabled: true,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
    env: {
      ASSETS: bindings.assets(),
      ACCOUNTS: bindings.worker({ worker: 'yahaha-accounts', exportName: 'ChessProfiles' }),
      DB: bindings.d1({
        id: process.env.BATTLESHIP_D1_ID,
        name: 'battleship-game',
      }),
      CREATE_LIMIT: bindings.rateLimit({
        namespace: '7106532',
        simple: { limit: 30, period: 60 },
      }),
    },
  },
})
