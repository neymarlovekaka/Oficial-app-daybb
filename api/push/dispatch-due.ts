import type { IncomingMessage, ServerResponse } from 'http';
import { handlePushRequest } from '../../server/pushCore.js';

interface VercelLikeRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

/**
 * Direct Vercel Serverless Function endpoint for POST /api/push/dispatch-due.
 * Exposes the cron dispatcher as a first-class filesystem route without relying
 * on vercel.json rewrites.
 */
export default async function handler(req: VercelLikeRequest, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.statusCode = 405;
    res.end(
      JSON.stringify({
        error: 'Método não permitido. Use POST para chamar /api/push/dispatch-due.',
      })
    );
    return;
  }

  const result = await handlePushRequest({
    method: 'POST',
    route: 'dispatch-due',
    headers: req.headers,
    body: {},
  });

  res.statusCode = result.status;
  res.end(JSON.stringify(result.json));
}
