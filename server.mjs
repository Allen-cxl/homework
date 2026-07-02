import { createServer } from 'node:http';
import { readFile, rename, writeFile, mkdir } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDefaultDayRecord, normalizeDate } from './app.mjs';

const STATIC_DIR = dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = join(STATIC_DIR, 'data');
const MAX_BODY_BYTES = 12 * 1024 * 1024;
const PROCESS_ENV = typeof process === 'undefined' ? {} : process.env;
const PROCESS_ARGV = typeof process === 'undefined' ? [] : process.argv;
const PROCESS_ID = typeof process === 'undefined' ? Date.now() : process.pid;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml; charset=utf-8',
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(body));
}

function sendText(response, status, body) {
  response.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(body);
}

function hasPasscode(request, passcode) {
  if (!passcode) {
    return true;
  }

  return request.headers['x-family-code'] === passcode;
}

function recordPath(dataDir, date) {
  return join(dataDir, `${normalizeDate(date)}.json`);
}

function mergeSavedRecord(date, saved) {
  const base = createDefaultDayRecord(date);
  const savedItems = new Map();

  for (const assignment of Array.isArray(saved?.assignments) ? saved.assignments : []) {
    for (const item of Array.isArray(assignment.items) ? assignment.items : []) {
      savedItems.set(item.id, item);
    }
  }

  return {
    ...base,
    scores: {
      self: Number.isFinite(Number(saved?.scores?.self)) ? Math.max(0, Math.min(100, Math.round(Number(saved.scores.self)))) : null,
      parent: Number.isFinite(Number(saved?.scores?.parent)) ? Math.max(0, Math.min(100, Math.round(Number(saved.scores.parent)))) : null,
    },
    assignments: base.assignments.map((assignment) => ({
      ...assignment,
      items: assignment.items.map((item) => {
        const savedItem = savedItems.get(item.id);
        const image = savedItem?.image && typeof savedItem.image === 'object'
          ? {
              name: String(savedItem.image.name || '作业图片'),
              dataUrl: String(savedItem.image.dataUrl || ''),
            }
          : null;

        return savedItem
          ? {
              ...item,
              status: savedItem.status === 'complete' ? 'complete' : 'incomplete',
              image,
            }
          : item;
      }),
    })),
  };
}

async function readRecord(dataDir, date) {
  const normalizedDate = normalizeDate(date);

  try {
    const raw = await readFile(recordPath(dataDir, normalizedDate), 'utf8');
    return mergeSavedRecord(normalizedDate, JSON.parse(raw));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return createDefaultDayRecord(normalizedDate);
    }
    throw error;
  }
}

async function writeRecord(dataDir, date, record) {
  const normalizedDate = normalizeDate(date);
  const cleanRecord = mergeSavedRecord(normalizedDate, { ...record, date: normalizedDate });
  await mkdir(dataDir, { recursive: true });

  const target = recordPath(dataDir, normalizedDate);
  const temp = `${target}.${PROCESS_ID}.${Date.now()}.tmp`;
  await writeFile(temp, JSON.stringify(cleanRecord, null, 2), 'utf8');
  await rename(temp, target);
  return cleanRecord;
}

async function readJsonBody(request) {
  let size = 0;
  const chunks = [];

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new Error('请求内容太大');
    }
    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function safeStaticPath(pathname) {
  const requested = pathname === '/' ? '/index.html' : pathname;
  const decoded = decodeURIComponent(requested);
  const fullPath = normalize(join(STATIC_DIR, decoded));
  const root = resolve(STATIC_DIR);
  const resolved = resolve(fullPath);

  return resolved.startsWith(root) ? resolved : null;
}

async function serveStatic(request, response, pathname) {
  const filePath = safeStaticPath(pathname);
  if (!filePath) {
    sendText(response, 403, 'Forbidden');
    return;
  }

  try {
    const type = MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream';
    const content = await readFile(filePath);
    response.writeHead(200, {
      'content-type': type,
      'cache-control': /^(text\/html|text\/css|text\/javascript)/.test(type) ? 'no-store' : 'public, max-age=3600',
    });
    response.end(content);
  } catch {
    sendText(response, 404, 'Not found');
  }
}

async function handleApi(request, response, url, options) {
  if (!hasPasscode(request, options.passcode)) {
    sendJson(response, 401, { error: 'family-code-required' });
    return;
  }

  const match = url.pathname.match(/^\/api\/day\/(\d{4}-\d{2}-\d{2})$/);
  if (!match) {
    sendJson(response, 404, { error: 'api-not-found' });
    return;
  }

  const date = normalizeDate(match[1]);

  try {
    if (request.method === 'GET') {
      sendJson(response, 200, await readRecord(options.dataDir, date));
      return;
    }

    if (request.method === 'PUT') {
      const body = await readJsonBody(request);
      sendJson(response, 200, await writeRecord(options.dataDir, date, body));
      return;
    }

    sendJson(response, 405, { error: 'method-not-allowed' });
  } catch (error) {
    sendJson(response, 500, { error: error.message || 'server-error' });
  }
}

export function createHomeworkServer(options = {}) {
  const serverOptions = {
    dataDir: options.dataDir || PROCESS_ENV.HOMEWORK_DATA_DIR || DEFAULT_DATA_DIR,
    passcode: options.passcode ?? PROCESS_ENV.HOMEWORK_PASSCODE ?? '',
  };

  return createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');

    if (url.pathname.startsWith('/api/')) {
      await handleApi(request, response, url, serverOptions);
      return;
    }

    await serveStatic(request, response, url.pathname);
  });
}

if (PROCESS_ARGV[1] === fileURLToPath(import.meta.url)) {
  const port = Number(PROCESS_ENV.PORT || 4173);
  const host = PROCESS_ENV.HOST || '0.0.0.0';
  const server = createHomeworkServer();

  server.listen(port, host, () => {
    console.log(`Homework check-in site running at http://${host}:${port}`);
  });
}
