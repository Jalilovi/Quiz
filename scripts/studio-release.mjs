import {fileURLToPath} from 'node:url';
import {resolve,join,relative,extname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pagesConfig} from './pages-release.mjs';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const prodBackend='https://eagpicxvkedplvypkpli.supabase.co';

export function studioBuildConfig(env){
 const target=env.QUIZOO_STUDIO_BUILD_TARGET||'local';
 const url=env.QUIZOO_URL||env.VITE_SUPABASE_URL;
 const authReady=env.VITE_STUDIO_AUTH_READY||'false';
 const reports=env.VITE_STUDIO_REPORTS||'false';
 if(!['true','false'].includes(reports))throw Error('Studio report gate requires an explicit boolean');
 if(target==='production'&&reports==='true'&&(authReady!=='true'||env.QUIZOO_STUDIO_REPORTS_REVIEWED!=='true'))throw Error('Studio reports require verified auth and report RPC review');
 if(!['true','false'].includes(authReady))throw Error('Studio auth-ready gate requires an explicit boolean');
 const key=env.QUIZOO_PUBLISHABLE_KEY||env.VITE_SUPABASE_PUBLISHABLE_KEY;
 if(!['local','staging','production'].includes(target)||!url||!/^sb_publishable_[\w-]+$/.test(key||''))throw Error('Provide a Studio build target, exact backend origin and publishable key');
 const endpoint=new URL(url);
 if(endpoint.origin!==url)throw Error('Backend must be an exact origin');
 if(target==='local'&&(endpoint.protocol!=='http:'||endpoint.hostname!=='127.0.0.1'))throw Error('Local Studio build requires isolated 127.0.0.1');
 if(target!=='local'&&endpoint.protocol!=='https:')throw Error('Remote Studio builds require HTTPS');
 if(target==='staging'&&url===prodBackend)throw Error('Staging requires an isolated backend, not production');
 if(target==='production'&&url!==prodBackend)throw Error('Production Studio backend does not match the current approved Quizoo project');
 const config=pagesConfig({...env,QUIZOO_RELEASE:'v3-p1-1',VITE_QUIZ_STUDIO_APP:'false',
  VITE_QUIZ_V3:'true',VITE_QUIZ_STUDIO:'true',VITE_VERIFIED_HOSTS:'true',VITE_TIMED_ROOMS:'true',
  VITE_STREAK:'true',VITE_RIVAL:'true',VITE_PRIVATE_ROOM_FEED:'true',VITE_EXAM:'false',VITE_DEVELOPER:'false'});
 return {target,values:{...config,VITE_QUIZ_STUDIO_APP:'true',VITE_QUIZ_STUDIO_CANONICAL_ONLY:target==='production'?'true':'false',VITE_STUDIO_AUTH_READY:target==='production'?authReady:'true',VITE_STUDIO_REPORTS:reports,VITE_SEZAC_SECURE:'true',
  QUIZOO_URL:url,QUIZOO_PUBLISHABLE_KEY:key}};
}
const mediaTypes={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml',
 '.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon',
 '.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.glb':'model/gltf-binary',
 '.json':'application/json','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg','.ogg':'audio/ogg',
 '.wav':'audio/wav','.txt':'text/plain'};
function walk(dir,base=dir){
 const rows=[];
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const full=join(dir,entry.name);
  if(entry.isSymbolicLink())throw Error('Symlink in Studio output');
  const path=relative(base,full).replaceAll('\\','/');
  if(/(^|\/)(?:\.env[^/]*|\.git|node_modules)(\/|$)|\.(?:sql|map)$/i.test(path))throw Error('Unexpected private/build source in Studio output');
  if(entry.isDirectory()){rows.push(...walk(full,base));continue}
  const bytes=readFileSync(full);
  if(bytes.length>25*1024*1024)throw Error('Studio asset exceeds Workers 25 MiB file limit');
  rows.push({path,mime:mediaTypes[extname(path).toLowerCase()]||'application/octet-stream',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 return rows;
}
export function packageStudioArtifacts(out,target,backendOrigin,authReady,reportsReady=false){
 const index=join(out,'index.html');
 let html=readFileSync(index,'utf8');
 if(!html.includes('<title>Quizoo</title>')||!html.includes('Quizoo — canlı quizlər və oyun otaqları.'))throw Error('Unexpected Studio HTML base template');
 html=html.replace('<title>Quizoo</title>','<title>Quizoo Studio</title>')
  .replace('Quizoo — canlı quizlər və oyun otaqları.','Quizoo Studio — quizlər yarat və oyunları idarə et.');
 writeFileSync(index,html,'utf8');
 const socketOrigin=backendOrigin.replace(/^https:/,'wss:').replace(/^http:/,'ws:');
 const headers=readFileSync(join(root,'deploy','studio','_headers'),'utf8').replaceAll('__BACKEND_ORIGIN__',backendOrigin)
  .replaceAll('__SOCKET_ORIGIN__',socketOrigin);
 writeFileSync(join(out,'_headers'),headers,'utf8');
 const files=walk(out).sort((a,b)=>a.path.localeCompare(b.path,'en'));
 if(!files.length||files.length>20000)throw Error('Studio output exceeds Workers Free asset count');
 const manifest={target,backendOrigin,authReady,reportsReady,files:files.length,bytes:files.reduce((n,x)=>n+x.bytes,0),
  maxAssetBytes:Math.max(...files.map(f=>f.bytes)),assetSetSha256:createHash('sha256').update(JSON.stringify(files)).digest('hex'),assets:files};
 const report=join(root,'.test-output');
 mkdirSync(report,{recursive:true});
 writeFileSync(join(report,'studio-asset-manifest.json'),JSON.stringify(manifest,null,2),'utf8');
 return {target,authReady,reportsReady,files:manifest.files,bytes:manifest.bytes,maxAssetBytes:manifest.maxAssetBytes,assetSetSha256:manifest.assetSetSha256};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const {target,values}=studioBuildConfig(process.env);
 const result=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir','../dist-studio'],
  {cwd:root,env:{...process.env,...values},stdio:'inherit',windowsHide:true});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
 console.log('Studio asset-only package:',JSON.stringify(packageStudioArtifacts(join(root,'dist-studio'),target,values.QUIZOO_URL,values.VITE_STUDIO_AUTH_READY==='true',values.VITE_STUDIO_REPORTS==='true')));
}
