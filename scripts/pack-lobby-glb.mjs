import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {MeshoptDecoder as ThreeDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
// Offline packing only. Use the original Blender assets from the recorded
// source commit in tests/lobby-compression-manifest.json, never compressed input.
// Obtain the optional MIT meshoptimizer@1.3.0 encoder separately (npm pack),
// then pass the extracted package/index.js as the third explicit argument.
const [sourceDir,outputDir,encoderFile]=process.argv.slice(2);
if(!sourceDir||!outputDir||!encoderFile)throw Error('Usage: node scripts/pack-lobby-glb.mjs <original lounge3d> <output> <meshoptimizer index.js>');
const input=path.resolve(sourceDir),out=path.resolve(outputDir);
if(input===out)throw Error('Use a separate output directory');
const {MeshoptEncoder}=await import(pathToFileURL(path.resolve(encoderFile)).href);
await Promise.all([MeshoptEncoder.ready,ThreeDecoder.ready]);
fs.mkdirSync(out,{recursive:true});
const files=fs.readdirSync(input).filter(n=>/^(kairo|velis|raven|lynx|orion|zyne)(?:-sit|-walk|-sit-idle)?\.glb$/.test(n));
const compBytes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
const components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
let totalBefore=0,totalAfter=0;
for(const file of files){
 const raw=fs.readFileSync(path.join(input,file));const len=raw.readUInt32LE(12),j=JSON.parse(raw.subarray(20,20+len));
 if(j.buffers.length!==1||j.extensionsUsed?.includes('EXT_meshopt_compression'))throw Error(file+' unexpected source');
 const originalBin=raw.subarray(20+len+8,20+len+8+raw.readUInt32LE(20+len));
 let binPos=0,fallbackPos=0,compressedViews=0,checks=0;const parts=[];
 const append=bytes=>{const offset=binPos;parts.push(Buffer.from(bytes));binPos+=bytes.length;const pad=(4-binPos%4)%4;if(pad){parts.push(Buffer.alloc(pad));binPos+=pad}return offset};
 for(const [i,v] of j.bufferViews.entries()){
  const data=originalBin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength);
  const a=j.accessors.filter(a=>a.bufferView===i);let encoded,mode,stride,count;
  if(a.length===1 && (a[0].byteOffset||0)===0 && !a[0].sparse){
   const acc=a[0];stride=v.byteStride||compBytes[acc.componentType]*components[acc.type];count=acc.count;
   mode=v.target===34963?'INDICES':'ATTRIBUTES';
   if(count*stride===v.byteLength&&((mode==='INDICES'&&[2,4].includes(stride))||(mode==='ATTRIBUTES'&&stride%4===0&&stride<=256))){
    encoded=MeshoptEncoder.encodeGltfBuffer(data,count,stride,mode,0);
    if(encoded.length+100<data.length){
     const decoded=new Uint8Array(data.length);ThreeDecoder.decodeGltfBuffer(decoded,count,stride,encoded,mode);
     if(!Buffer.from(decoded).equals(data))throw Error(file+' view '+i+' decoded mismatch');
     const ext={buffer:0,byteOffset:append(encoded),byteStride:stride,byteLength:encoded.length,count,mode};
     v.buffer=1;v.byteOffset=fallbackPos;v.extensions={...v.extensions,EXT_meshopt_compression:ext};
     fallbackPos+=(v.byteLength+3)&~3;compressedViews++;checks++;continue;
    }
   }
  }
  v.byteOffset=append(data);
 }
 j.buffers=[{byteLength:binPos},{byteLength:fallbackPos,extensions:{EXT_meshopt_compression:{fallback:true}}}];
 j.extensionsUsed=[...(j.extensionsUsed||[]),'EXT_meshopt_compression'];j.extensionsRequired=[...(j.extensionsRequired||[]),'EXT_meshopt_compression'];
 const json=Buffer.from(JSON.stringify(j)),jp=Buffer.alloc((4-json.length%4)%4,32),jsonChunk=Buffer.concat([json,jp]),bin=Buffer.concat(parts);
 const header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(20+jsonChunk.length+8+bin.length,8);header.writeUInt32LE(jsonChunk.length,12);header.writeUInt32LE(0x4e4f534a,16);
 const bh=Buffer.alloc(8);bh.writeUInt32LE(bin.length,0);bh.writeUInt32LE(0x004e4942,4);
 const result=Buffer.concat([header,jsonChunk,bh,bin]);fs.writeFileSync(path.join(out,file),result);
 totalBefore+=raw.length;totalAfter+=result.length;
 console.log(JSON.stringify({file,original:raw.length,compressed:result.length,percent:Math.round(100*(1-result.length/raw.length)),compressedViews,checks}));
}
console.log(JSON.stringify({files:files.length,totalBefore,totalAfter,percent:Math.round(100*(1-totalAfter/totalBefore))}));
