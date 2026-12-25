// Lokálny server obchodu Štender. Spustenie: node server.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(ROOT, 'web');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ico': 'image/x-icon',
};
const PAGES = new Set(['/', '/ponuky', '/zima', '/kus', '/oblubene', '/obchody']);
const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' https:; base-uri 'none'; form-action 'self'",
};

export function createShopServer({ dataFile = path.join(ROOT, 'data', 'ponuky.json'), port = 4180 } = {}) {
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);

  function resolveFile(rawUrl) {
    let p;
    try { p = decodeURIComponent(rawUrl.split(/[?#]/)[0]); } catch { return null; }
    if (PAGES.has(p)) return path.join(WEB, 'index.html');
    if (p === '/data/ponuky.json') return dataFile;
    // Iba jednoduché názvy: bez "..", spätných lomiek, dvojbodiek a skrytých súborov.
    if (!/^(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)+$/.test(p)) return null;
    const file = path.join(WEB, p);
    return file.startsWith(WEB + path.sep) && TYPES[path.extname(file).toLowerCase()] ? file : null;
  }

  return http.createServer(async (req, res) => {
    const send = (code, body, type = 'text/plain; charset=utf-8', extra = {}) => {
      res.writeHead(code, { ...HEADERS, 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...extra });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    if (!hosts.has(req.headers.host)) return send(403, 'Zakázané');
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Nepovolené', undefined, { Allow: 'GET, HEAD' });
    const file = resolveFile(req.url);
    if (!file) return send(404, 'Nenájdené');
    try {
      send(200, await readFile(file), TYPES[path.extname(file).toLowerCase()]);
    } catch (e) {
      if (e.code === 'ENOENT' || e.code === 'EISDIR') send(404, 'Nenájdené');
      else { console.error(e); send(500, 'Chyba servera'); }
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = 4180;
  createShopServer({ port })
    .on('error', (e) => {
      console.error(e.code === 'EADDRINUSE' ? `Port ${port} je obsadený. Štender už možno beží: http://127.0.0.1:${port}` : e);
      process.exit(1);
    })
    .listen(port, '127.0.0.1', () => console.log(`Štender beží na http://127.0.0.1:${port}`));
}
