import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  SCHEDULER_INTERVAL_MS,
  dispatchDueReminders,
  handlePushRequest,
} from './server/pushCore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Persistent in-process scheduler tick (works whenever server process is running).
// On Vercel/serverless hosts, pair POST /api/push/dispatch-due with an external 1-minute cron.
setInterval(() => {
  void dispatchDueReminders('interval');
}, SCHEDULER_INTERVAL_MS);

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Delegate all /api/push/* endpoints to the shared framework-agnostic core
  // so local Express behaves identically to Vercel Serverless (/api/push.ts).
  app.all('/api/push', async (req, res) => {
    const result = await handlePushRequest({
      method: req.method,
      route: '',
      headers: req.headers,
      body: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
    });
    res.status(result.status).json(result.json);
  });

  app.all('/api/push/*', async (req, res) => {
    const route = req.originalUrl.split('?')[0].replace(/^\/api\/push\/?/, '');
    const result = await handlePushRequest({
      method: req.method,
      route,
      headers: req.headers,
      body: (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>,
    });
    res.status(result.status).json(result.json);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[DAYBB] Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
