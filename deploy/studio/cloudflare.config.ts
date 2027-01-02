import {defineConfig} from "cf/config";
import {readFileSync,readdirSync} from "node:fs";
import {join,relative} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";

// Staging never attaches a custom hostname. Verify the build target first.
const target=process.env.QUIZOO_STUDIO_TARGET||"staging";
if(!["staging","production"].includes(target))throw Error("Unknown Studio deployment target");
const production=target==="production";
if(production&&process.env.QUIZOO_STUDIO_APPROVED!=="true")throw Error("Production Studio needs reviewed approval");
const manifest=JSON.parse(readFileSync(new URL("../../.test-output/studio-asset-manifest.json",import.meta.url),"utf8"));
if(manifest.target!==target)throw Error("Studio asset manifest target mismatch");
if(production&&manifest.reportsReady===true&&(!manifest.authReady||process.env.QUIZOO_STUDIO_REPORTS_REVIEWED!=="true"))throw Error("Studio report publication requires reviewed auth and report RPC");
// Validate exact packaged asset hashes, preventing stale or modified dist-studio.
const assetRoot=fileURLToPath(new URL("../../dist-studio/",import.meta.url));
const expected=new Map<string,{bytes:number,sha256:string}>(manifest.assets.map((x:{path:string,bytes:number,sha256:string})=>[x.path,x]));
let checked=0;
function verify(dir:string){
 for(const entry of readdirSync(dir,{withFileTypes:true})){
  const full=join(dir,entry.name);
  if(entry.isSymbolicLink())throw Error("Studio output contains a symlink");
  if(entry.isDirectory()){verify(full);continue}
  const path=relative(assetRoot,full).split(String.fromCharCode(92)).join("/");
  const record=expected.get(path),bytes=readFileSync(full);
  if(!record||record.bytes!==bytes.length||record.sha256!==createHash("sha256").update(bytes).digest("hex"))
   throw Error("Studio artifact integrity mismatch: "+path);
  checked++;
 }
}
verify(assetRoot);
if(checked!==manifest.files||checked!==expected.size||manifest.assetSetSha256!==createHash("sha256").update(JSON.stringify(manifest.assets)).digest("hex"))
 throw Error("Studio asset-set integrity mismatch");
const prodBackend="https://eagpicxvkedplvypkpli.supabase.co";
if(production!== (manifest.backendOrigin===prodBackend))throw Error("Studio asset backend mismatch");
if(new URL(manifest.backendOrigin).hostname.endsWith(".invalid")&&!process.argv.includes("--dry-run"))
 throw Error("Fixture build is for dry-run only");
export default defineConfig({
 worker:{
  name:production?"quizoo-studio":"quizoo-studio-staging",
  compatibilityDate:"2026-12-27",
  ...(production?{domains:["studio.quizoo.sezarlabs.com"]}:{}),
  assets:{notFoundHandling:"none"}
 }
});
