import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const dist = resolve('dist-e2e');
const types = { '.html':'text/html', '.webp':'image/webp', '.svg':'image/svg+xml', '.glb':'model/gltf-binary', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2' };

createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  const file = resolve(dist, pathname.slice('/Quiz/'.length) || 'index.html');
  if (!pathname.startsWith('/Quiz/') || !file.startsWith(dist + sep)) { res.writeHead(404).end(); return; }
  try {
    const payload = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(payload);
  } catch {
    res.writeHead(404).end();
  }
}).listen(43883, '127.0.0.1');
