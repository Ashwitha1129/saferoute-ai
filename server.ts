import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { predictSafetyRouter } from './server/routes/predictSafety.ts';
import { weatherRouter } from './server/routes/weather.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '64kb' }));

  // Handle malformed JSON request bodies cleanly
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err && (err.type === 'entity.parse.failed' || err.status === 400)) {
      res.status(400).json({
        status: 'invalid_request',
        code: 'INVALID_JSON',
        error: 'Request body must be valid JSON.',
        timestamp: new Date().toISOString(),
      });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'saferoute-ai-backend' });
  });

  app.use('/api/predict-safety', predictSafetyRouter);
  app.use('/api/weather', weatherRouter);

  // Return structured 404 JSON for unknown /api/* routes before SPA middleware
  app.use('/api', (_req, res) => {
    res.status(404).json({
      status: 'not_found',
      error: 'API endpoint not found.',
      timestamp: new Date().toISOString(),
    });
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.resolve(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Production build not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    console.error(`Unhandled server error on ${req.method} ${req.path}:`, err.message);
    if (res.headersSent) return;
    res.status(500).json({
      status: 'server_error',
      code: 'INTERNAL_SERVER_ERROR',
      error: 'An unexpected server error occurred.',
      timestamp: new Date().toISOString(),
    });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafeRoute AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SafeRoute AI server:', err);
  process.exit(1);
});
