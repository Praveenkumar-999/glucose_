import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '../../..');

// Load .env from root or server directory if present
dotenv.config({ path: path.join(projectRoot, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const defaultPgliteDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'sweety-pglite-data')
  : path.resolve(__dirname, '../../.pglite-data');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  pgliteDataDir: process.env.PGLITE_DATA_DIR || defaultPgliteDir,
  jwtSecret:
    process.env.JWT_SECRET ||
    'sweety_dev_fallback_jwt_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  aiProvider: (process.env.AI_PROVIDER || 'auto').trim().toLowerCase(),
  aiApiKey: (
    process.env.AI_API_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    ''
  ).trim(),
  aiModel: (process.env.AI_MODEL || '').trim(),
  aiBaseUrl: (process.env.AI_BASE_URL || '').trim(),
};
