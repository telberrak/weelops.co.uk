import type { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';

const startedAt = Date.now();

export async function healthCheck(_req: Request, res: Response) {
  let db: 'ok' | 'error' = 'ok';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    db = 'error';
    logger.error('Health check database failed', {
      error: err instanceof Error ? err.message : String(err),
    });
  }

  const status = db === 'ok' ? 'ok' : 'degraded';
  res.status(db === 'ok' ? 200 : 503).json({
    status,
    version: process.env.npm_package_version ?? '1.0.0',
    uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    db,
    timestamp: new Date().toISOString(),
  });
}
