import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

const dist = resolve('dist-e2e');
const types = { '.html':'text/html', '.webp':'image/webp', '.svg':'image/svg+xml', '.glb':'model/gltf-binary', '.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2' };

const standaloneHeaders=(await readFile('deploy/studio/_headers','utf8')).split(String.fromCharCode(10)).slice(1).filter(x=>x.trim()).reduce((out,line)=>{
 const split=line.trim().indexOf(':');
 if(split<0)return out;
 const name=line.trim().slice(0,split),value=line.trim().slice(split+1).trim()
  .replaceAll('__BACKEND_ORIGIN__','http://127.0.0.1:43898').replaceAll('__SOCKET_ORIGIN__','ws://127.0.0.1:43898');
 out[name]=value;return out;
},{});
const handler=async (req,res)=>{
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  const standalone=req.socket.localPort===43884;
  const prefix=standalone?'/':'/Quiz/';
  const file = resolve(dist, pathname.slice(prefix.length) || 'index.html');
  if (!pathname.startsWith(prefix) || !file.startsWith(dist + sep)) { res.writeHead(404).end(); return; }
  try {
    const payload = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...(standalone?standaloneHeaders:{}) }).end(payload);
  } catch {
    res.writeHead(404).end();
  }
};
createServer(handler).listen(43883,'127.0.0.1');
if(process.env.QUIZ_E2E_STUDIO_ALT==='true')createServer(handler).listen(43884,'127.0.0.1');
