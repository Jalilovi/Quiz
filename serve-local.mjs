import { execSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./', import.meta.url));
const directory = join(root, 'dist');
const offline = process.argv.includes('--static');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};
const demoUrl = 'http://127.0.0.1:54321';
const demoKey = 'sb_publishable_quizoo_local_preview';
const location = process.env.QUIZOO_LOCAL_API_URL;
let config;

try {
  config = offline ? { API_URL:demoUrl, PUBLISHABLE_KEY:demoKey } : location
    ? { API_URL: location, ANON_KEY: process.env.QUIZOO_LOCAL_PUBLISHABLE_KEY }
    : JSON.parse(execSync('npx --offline --yes supabase status -o json', {
        cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      }));
} catch {
  console.error('Yerel Supabase bulunamadi. Docker Desktop acikken Baslat.cmd dosyasini calistirin.');
  process.exit(1);
}

const api = new URL(config.API_URL);
const key = config.PUBLISHABLE_KEY || config.ANON_KEY || '';
function legacyAnon(value) {
  try {
    return /^[\w-]+\.[\w-]+\.[\w-]+$/.test(value)
      && JSON.parse(Buffer.from(value.split('.')[1], 'base64url')).role === 'anon';
  } catch {
    return false;
  }
}

if (api.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(api.hostname)
    || api.username || api.password || api.pathname !== '/' || api.search || api.hash
    || (!/^sb_publishable_[\w-]+$/.test(key) && !legacyAnon(key))) {
  console.error('Bu paket yalnizca yerel Supabase ve yayinlanabilir/anon anahtariyla calisir.');
  process.exit(1);
}
if (!offline) await fetch(new URL('/auth/v1/health', api)).then(response => {
  if (!response.ok) throw new Error('Yerel Supabase Auth servisi hazir degil.');
});

const files = new Map();
let configured = false;
async function load(folder, prefix = '/') {
  for (const file of await readdir(folder, { withFileTypes: true })) {
    const path = join(folder, file.name);
    const route = prefix + file.name;
    if (file.isDirectory()) {
      await load(path, route + '/');
    } else if (file.isFile()) {
      const type = extname(file.name);
      let content = await readFile(path);
      if (!offline && type === '.js' && content.includes(demoKey)) {
        content = Buffer.from(content.toString().replaceAll(demoUrl, api.origin).replaceAll(demoKey, key));
        configured = true;
      }
      files.set(route, { type: mime[type] ?? 'application/octet-stream', content });
    }
  }
}
await load(directory);
if (!offline && !configured) throw new Error('Quizoo derlemesi yerel ayarlari almak icin bulunamadi.');

const port = Number(process.env.QUIZOO_LOCAL_PORT || (offline ? 4190 : 3000));
const server = createServer((request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const { pathname } = new URL(request.url, 'http://127.0.0.1');
  const file = files.get(pathname === '/' ? '/index.html' : pathname);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    'Content-Type': file.type,
    'Content-Length': file.content.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    ...(offline ? { 'Content-Security-Policy': "connect-src 'self'" } : {}),
  });
  response.end(request.method === 'HEAD' ? undefined : file.content);
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? '3000 numarali port kullanimda.' : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log('Quizoo: http://127.0.0.1:' + port + '/'));
