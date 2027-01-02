import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const sha=data=>createHash('sha256').update(data).digest('hex');
test('all 24 lossless lobby GLBs retain original decoded buffer views and semantics',async()=>{
 const manifest=JSON.parse(await readFile(new URL('./lobby-compression-manifest.json',import.meta.url)));
 assert.equal(manifest.files.length,24);
 await MeshoptDecoder.ready;
 for(const row of manifest.files){
  const raw=await readFile(new URL('../public/lounge3d/'+row.file,import.meta.url));
  assert.equal(raw.length,row.packedBytes,row.file);assert.equal(sha(raw),row.packedSha256,row.file);
  const n=raw.readUInt32LE(12);assert.equal(raw.readUInt32LE(0),0x46546c67);
  const gltf=JSON.parse(raw.subarray(20,20+n));assert.ok(gltf.extensionsRequired.includes('EXT_meshopt_compression'));
  const bin=raw.subarray(20+n+8);
  const views=gltf.bufferViews.map(v=>{
   const e=v.extensions?.EXT_meshopt_compression;
   if(e){
    const data=new Uint8Array(v.byteLength);
    MeshoptDecoder.decodeGltfBuffer(data,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
    return sha(data);
   }
   return sha(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));
  });
  assert.deepEqual(views,row.views,row.file+' decoded attributes and animations');
  for(const key of ['buffers','bufferViews','extensionsUsed','extensionsRequired'])delete gltf[key];
  assert.equal(sha(JSON.stringify(gltf)),row.semantic,row.file+' geometry/rig/material metadata');
 }
});
