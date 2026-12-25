import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { SERVER_CONFIG, isSupabaseConfigured } from './config.js';
import { createApiRouter } from './routes.js';
import type { TownStore } from './store.js';
import { LocalTownStore } from './store-local.js';
import { SupabaseTownStore } from './store-supabase.js';

async function bootstrap() {
  const store: TownStore = isSupabaseConfigured()
    ? new SupabaseTownStore()
    : new LocalTownStore();

  await store.init();

  const app = express();
  app.set('trust proxy', true);
  app.use(cors({ origin: true, credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: '5mb' }));

  // Serve local uploaded media
  const uploadsDir = path.join(SERVER_CONFIG.dataDir, 'uploads');
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // API routes
  app.use('/api', createApiRouter(store));

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ ok: true, mode: store.mode });
  });

  // Production static SPA serving
  const clientDist = path.resolve(process.cwd(), 'dist/client');
  if (fs.existsSync(clientDist)) {
    const assetsDir = path.join(clientDist, 'assets');
    if (fs.existsSync(assetsDir)) {
      app.use('/assets', express.static(assetsDir, { maxAge: '30d', immutable: true }));
    }
    app.use(express.static(clientDist, { etag: true, index: false }));
    app.get(/^(?!\/api|\/uploads|\/health).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  const server = app.listen(SERVER_CONFIG.port, '0.0.0.0', () => {
    console.log(
      `[ChristmasTown] Server listening on http://localhost:${SERVER_CONFIG.port} (storage: ${store.mode})`
    );
  });

  const shutdown = (signal: string) => {
    console.log(`[ChristmasTown] Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  console.error('[ChristmasTown] Fatal bootstrap error:', err);
  process.exit(1);
});
