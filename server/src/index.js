import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { ensureSchema, getDbMode, query } from './db/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import readingsRoutes from './routes/readings.js';
import reportsRoutes from './routes/reports.js';
import nutritionRoutes from './routes/nutrition.js';
import { ensureFoodsSeeded, seedDatabase } from './db/seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let readyPromise = null;

export async function ensureAppReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema();
      await ensureFoodsSeeded();
      const nodeEnv = process.env.NODE_ENV || env.nodeEnv;
      if (nodeEnv !== 'test') {
        const usersCount = await query('SELECT COUNT(*)::int AS total FROM users');
        if (Number(usersCount.rows[0]?.total || 0) === 0) {
          await seedDatabase();
        }
      }
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    })
  );

  const allowedOrigins = new Set([
    env.clientUrl,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
  ]);
  if (process.env.VERCEL_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', async (req, res, next) => {
    try {
      await ensureAppReady();
      return next();
    } catch (err) {
      return next(err);
    }
  });

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'sweety-api',
      dbMode: getDbMode(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/readings', readingsRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/nutrition', nutritionRoutes);

  // Serve built frontend in production if present
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  if (env.nodeEnv === 'production' && fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  app.use('/api/*', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}

export async function startServer() {
  await ensureAppReady();
  const app = createApp();

  return new Promise((resolve) => {
    const server = app.listen(env.port, () => {
      console.log(
        `[Sweety API] Listening on http://localhost:${env.port} (DB mode: ${getDbMode()})`
      );
      resolve(server);
    });
  });
}

const app = createApp();
export default app;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch((err) => {
    console.error('[Sweety API] Failed to start server:', err);
    process.exit(1);
  });
}
