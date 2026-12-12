// Tiny static server for local playtesting: `node serve.ts` then open
// the printed address. Serves only files inside game/, nothing else.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameDir = join(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number(process.env.PORT || 8080);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};

const server = createServer(async (req, res) => {
  try {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    const relative = normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
    if (relative.startsWith('..')) {
      res.writeHead(403).end('forbidden');
      return;
    }
    const body = await readFile(join(gameDir, relative));
    res.writeHead(200, { 'content-type': MIME[extname(relative)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('lentera dev server: http://127.0.0.1:' + port + '/');
});
