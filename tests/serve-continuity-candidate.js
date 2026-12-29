import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
const dir=resolve('dist-continuity-e2e');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary'};
createServer(async(req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1:43983').pathname;
 const file=resolve(dir,path.slice('/Quiz/'.length)||'index.html');
 if(!path.startsWith('/Quiz/')||!file.startsWith(dir+sep)){res.writeHead(404).end();return}
 try{res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(await readFile(file))}catch{res.writeHead(404).end()}
}).listen(43983,'127.0.0.1');
