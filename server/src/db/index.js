import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { env } from '../config/env.js';

const schemaPath = fileURLToPath(new URL('./schema.sql', import.meta.url));

const { Pool } = pg;

let poolInstance = null;
let pgliteInstance = null;
let initPromise = null;
let activeMode = null;

function shouldUsePostgres() {
  const url = (process.env.DATABASE_URL || env.databaseUrl || '').trim();
  return Boolean(url && !url.toLowerCase().startsWith('pglite://'));
}

async function initBackend() {
  const nodeEnv = process.env.NODE_ENV || env.nodeEnv;
  const dbUrl = (process.env.DATABASE_URL || env.databaseUrl || '').trim();

  if (shouldUsePostgres()) {
    poolInstance = new Pool({
      connectionString: dbUrl,
      max: process.env.VERCEL ? 3 : 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
      ssl:
        nodeEnv === 'production' &&
        !dbUrl.includes('localhost') &&
        !dbUrl.includes('127.0.0.1')
          ? { rejectUnauthorized: false }
          : false,
    });
    activeMode = 'postgres';
    return;
  }

  const dataDir =
    nodeEnv === 'test'
      ? process.env.PGLITE_TEST_DIR || 'memory://'
      : env.pgliteDataDir;

  if (dataDir !== 'memory://') {
    await fs.mkdir(dataDir, { recursive: true });
    pgliteInstance = new PGlite(dataDir);
  } else {
    pgliteInstance = new PGlite();
  }

  await pgliteInstance.waitReady;
  activeMode = 'pglite';
}

export async function getDb() {
  if (!initPromise) {
    initPromise = initBackend();
  }
  await initPromise;
  return { mode: activeMode, pool: poolInstance, pglite: pgliteInstance };
}

export async function ensureSchema() {
  const { mode, pool, pglite } = await getDb();
  const schemaSql = await fs.readFile(schemaPath, 'utf8');
  if (mode === 'postgres') {
    await pool.query(schemaSql);
  } else {
    await pglite.exec(schemaSql);
  }
}

export async function query(text, params = []) {
  const { mode, pool, pglite } = await getDb();
  if (mode === 'postgres') {
    return pool.query(text, params);
  }
  return pglite.query(text, params);
}

export async function exec(sqlText) {
  const { mode, pool, pglite } = await getDb();
  if (mode === 'postgres') {
    return pool.query(sqlText);
  }
  return pglite.exec(sqlText);
}

export function getDbMode() {
  return activeMode || (shouldUsePostgres() ? 'postgres' : 'pglite');
}

export async function closeDb() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
  if (pgliteInstance) {
    await pgliteInstance.close();
    pgliteInstance = null;
  }
  initPromise = null;
  activeMode = null;
}
