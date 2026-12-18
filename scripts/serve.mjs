#!/usr/bin/env node
// Zero-dependency static file server for previewing a built site.
// Usage: node scripts/serve.mjs [--dir=_site] [--port=8080]

import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';
import { extname, join, dirname } from 'path';
import { fileURLToPath } from 'url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v === undefined ? true : v];
  })
);
const dir = join(root, args.dir || '_site');
const port = Number(args.port || process.env.PORT || 8080);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
};

if (!existsSync(dir)) {
  console.error('No build found at ' + dir + '. Run "npm run build:local" first.');
  process.exit(1);
}

http
  .createServer((req, res) => {
    const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let filePath = join(dir, reqPath);
    if (reqPath.endsWith('/') || !existsSync(filePath)) {
      filePath = join(filePath, 'index.html');
    }
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found: ' + reqPath);
      return;
    }
    res.writeHead(200, { 'Content-Type': types[extname(filePath)] || 'application/octet-stream' });
    createReadStream(filePath).pipe(res);
  })
  .listen(port, () => {
    console.log('Serving ' + dir + ' at http://localhost:' + port + '/');
  });
