'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const MIME = {
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.gz': 'application/gzip',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const MENTOR_GET = new Set(['/api/check', '/api/ask', '/api/explain', '/api/explain-video']);
const CLASSROOM = new Set(['/api/class', '/api/sync', '/api/teacher', '/api/page', '/api/video']);
const CLASSROOM_OFFLINE = 'классный режим не подключён: у этого адреса нет базы D1';

function json(res, data, status = 200) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': body.length,
  });
  res.end(body);
}

function safeJoin(root, urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const relative = decoded.replace(/^\/+/, '');
  const resolved = path.resolve(root, relative);
  const rootResolved = path.resolve(root);
  if (resolved !== rootResolved && !resolved.startsWith(rootResolved + path.sep)) return null;
  return resolved;
}

function sendFile(res, filePath, extraHeaders = {}) {
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'content-type': type,
    'content-length': stat.size,
    'cache-control': extraHeaders['cache-control'] || 'no-cache',
    ...extraHeaders,
  });
  fs.createReadStream(filePath).pipe(res);
}

function resolveDistDir(explicit) {
  if (explicit) return explicit;
  if (process.env.LABORANT_DIST) return process.env.LABORANT_DIST;
  const candidates = [
    path.join(__dirname, '..', 'dist'),
    path.join(process.resourcesPath || '', 'app.asar.unpacked', 'dist'),
    path.join(process.resourcesPath || '', 'app', 'dist'),
    path.join(process.resourcesPath || '', 'dist'),
  ];
  for (const dir of candidates) {
    if (dir && fs.existsSync(path.join(dir, 'index.html'))) return dir;
  }
  throw new Error('Laborant dist/ not found. Run npm run build first.');
}

function handleApi(req, res, pathname) {
  if (MENTOR_GET.has(pathname)) {
    if (req.method === 'GET' || req.method === 'HEAD') return json(res, { available: false });
    return json(res, { error: 'not_configured' }, 503);
  }
  if (CLASSROOM.has(pathname)) return json(res, { error: CLASSROOM_OFFLINE }, 503);
  if (pathname.startsWith('/api/')) return json(res, { error: 'not_found' }, 404);
  return false;
}

function createHandler(distDir) {
  const indexHtml = path.join(distDir, 'index.html');
  return (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = url.pathname;
      if (handleApi(req, res, pathname) !== false) return;

      if (pathname === '/sw.js') {
        const sw = path.join(distDir, 'sw.js');
        if (fs.existsSync(sw)) {
          return sendFile(res, sw, {
            'cache-control': 'no-cache',
            'service-worker-allowed': '/',
          });
        }
      }

      const mapped = pathname === '/' ? indexHtml : safeJoin(distDir, pathname);
      if (mapped && fs.existsSync(mapped) && fs.statSync(mapped).isFile()) {
        return sendFile(res, mapped);
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        return sendFile(res, indexHtml);
      }
      res.writeHead(405);
      res.end();
    } catch (error) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(String(error && error.message ? error.message : error));
    }
  };
}

function startLabServer(options = {}) {
  const distDir = resolveDistDir(options.distDir);
  const host = options.host || '127.0.0.1';
  const port = options.port ?? 0;
  const server = http.createServer(createHandler(distDir));
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      const boundPort = typeof address === 'object' && address ? address.port : port;
      resolve({
        distDir,
        host,
        port: boundPort,
        url: `http://${host}:${boundPort}/`,
        close: () =>
          new Promise((done, fail) => {
            server.close((err) => (err ? fail(err) : done()));
          }),
      });
    });
  });
}

module.exports = { startLabServer, resolveDistDir, createHandler, pathToFileURL };
