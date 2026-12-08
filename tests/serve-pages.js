import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

const dist = resolve('dist');
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2' };

createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  const file = resolve(dist, pathname.slice('/Quiz/'.length) || 'index.html');
  if (!pathname.startsWith('/Quiz/') || !file.startsWith(dist + '/')) { res.writeHead(404).end(); return; }
  try {
    const payload = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(payload);
  } catch {
    res.writeHead(404).end();
  }
}).listen(4173, '127.0.0.1');
