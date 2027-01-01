import type { IncomingMessage, ServerResponse } from 'http';
import { handlePushRequest } from '../server/pushCore.js';

const MAX_BODY_BYTES = 64 * 1024;

interface VercelLikeRequest extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

function readJsonBody(req: VercelLikeRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body as Record<string, unknown>);
  }
  if (typeof req.body === 'string') {
    try {
      const parsed = JSON.parse(req.body);
      return Promise.resolve(parsed && typeof parsed === 'object' ? parsed : {});
    } catch {
      return Promise.resolve({});
    }
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;

    req.on('data', (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(raw);
        resolve(parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });

    req.on('error', reject);
  });
}

function extractRoute(req: VercelLikeRequest): string {
  const qRoute = req.query?.route;
  if (typeof qRoute === 'string') return qRoute.replace(/^\/+|\/+$/g, '');
  if (Array.isArray(qRoute)) return qRoute.join('/').replace(/^\/+|\/+$/g, '');

  const rawUrl = req.url || '';
  const parsed = new URL(rawUrl, 'http://localhost');
  const fromQuery = parsed.searchParams.get('route');
  if (fromQuery !== null) return fromQuery.replace(/^\/+|\/+$/g, '');

  return parsed.pathname.replace(/^\/api\/push\/?/, '').replace(/^\/+|\/+$/g, '');
}

export default async function handler(req: VercelLikeRequest, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const method = (req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  let body: Record<string, unknown> = {};
  if (method !== 'GET' && method !== 'HEAD') {
    try {
      body = await readJsonBody(req);
    } catch (err) {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        res.statusCode = 413;
        res.end(JSON.stringify({ error: 'Corpo da requisição excede o limite de 64KB.' }));
        return;
      }
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'JSON inválido.' }));
      return;
    }
  }

  const route = extractRoute(req);
  const result = await handlePushRequest({
    method,
    route,
    headers: req.headers,
    body,
  });

  res.statusCode = result.status;
  res.end(JSON.stringify(result.json));
}
