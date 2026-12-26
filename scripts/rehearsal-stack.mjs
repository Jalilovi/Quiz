// Only for a disposable Docker Desktop rehearsal. No .env, linked projects or pulls.
import {spawnSync} from 'node:child_process'
import {randomBytes} from 'node:crypto'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import {createServer} from 'node:net'
import assert from 'node:assert/strict'
import {setTimeout as sleep} from 'node:timers/promises'
import {base,pilot,timed} from './host-pilot.mjs'

export const project='quizoo-v3-rehearsal-20261226'
const state='.test-output/v3-disposable.json'
const image='public.ecr.aws/supabase/'
const versions={db:'postgres:17.12.0.006',auth:'gotrue:v2.199.0',rest:'postgrest:v16.7',rt:'realtime:v2.190.3'}
const ports={db:[56322,5432],auth:[56324,9999],rest:[56321,3000],rt:[56325,4000]}
const rand=n=>randomBytes(n).toString('hex')
const docker=(args,input,env={})=>{
 const p=spawnSync('docker',['--context','desktop-linux',...args],{input,encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,...env}})
 if(p.status!==0)throw Error((p.stderr||'docker failed').slice(0,280).replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]'))
 return p.stdout.trim()
}
const record=()=>JSON.parse(readFileSync(state,'utf8'))
const save=r=>writeFileSync(state,JSON.stringify(r))
const label=r=>'quizoo.disposable='+r.run
function check(r,k,portCheck=true){
 assert.equal(r.project,project)
 assert.match(r.run,/^[0-9a-f]{32}$/)
 assert.match(r[k],/^[0-9a-f]{64}$/)
 const name=k==='network'?project:'/'+project+'-'+k
 const fmt=k==='network'?'{{.Name}} {{index .Labels "quizoo.disposable"}}':'{{.Name}} {{index .Config.Labels "quizoo.disposable"}}'
 assert.equal(docker([k==='network'?'network':'container','inspect','--format',fmt,r[k]]),name+' '+r.run)
 if(portCheck && k!=='network')assert.equal(docker(['port',r[k],String(ports[k][1])]),'127.0.0.1:'+ports[k][0])
}
export function verify(){
 const r=record()
 for(const k of ['network',...Object.keys(ports)])check(r,k)
 assert.equal(r.ready,true)
}
export function sql(query){
 const r=record()
 check(r,'db')
 return docker(['exec','-i',r.db,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres'],query)
}
function stop(){
 const r=record()
 for(const k of ['rt','rest','auth','db','network']){
  if(!r[k])continue
  check(r,k,false)
  docker(k==='network'?['network','rm',r[k]]:['rm','-f','-v',r[k]])
  delete r[k];save(r)
 }
 save({project,clean:true})
 console.log('Removed only rehearsal containers and network')
}
async function start(){
 assert.ok(!existsSync(state)||record().clean)
 assert.ok(!docker(['ps','-a','--filter','name='+project,'--format','{{.Names}}']))
 assert.ok(!docker(['network','ls','--filter','name='+project,'--format','{{.Name}}']))
 for(const [k,[port]] of Object.entries(ports)){
  docker(['image','inspect',image+versions[k],'--format','{{.Id}}'])
  await new Promise((ok,bad)=>{const srv=createServer().once('error',bad);srv.listen(port,'127.0.0.1',()=>srv.close(ok))})
 }
 const r={project,run:rand(16)}
 r.network=docker(['network','create','--label',label(r),project]);save(r)
 const launch=(k,env,tail=[])=>{
  const [port,internal]=ports[k]
  r[k]=docker(['run','--pull=never','--detach','--name',project+'-'+k,'--network',project,'--network-alias',k,'--label',label(r),
   '--publish','127.0.0.1:'+port+':'+internal,...Object.keys(env).flatMap(key=>['-e',key]),image+versions[k],...tail],undefined,env)
  save(r)
 }
 const pwd=rand(20),jwt=rand(40)
 launch('db',{POSTGRES_PASSWORD:pwd,JWT_SECRET:jwt,JWT_EXP:'3600'},['postgres','-D','/etc/postgresql','-c','wal_level=logical','-c','max_connections=140'])
 let ready=false
 for(let i=0;i<32;i++){
  await sleep(1200)
  try{if(sql("select to_regprocedure('auth.uid()') is not null and to_regclass('quiz_private.rooms') is null and inet_server_addr() is null;")==='t'){ready=true;break}}catch{}
 }
 assert.ok(ready,'empty Supabase database not ready')
 await sleep(2000)
 // Rehearsal roles only. No grants or password updates outside this fresh cluster.
 sql(`alter role authenticator password '${pwd}';
 alter role supabase_auth_admin password '${pwd}';
 alter role supabase_admin password '${pwd}';
 alter role authenticator set quiz.timed='on';
 alter role authenticator set quiz.rival='on';
 create schema if not exists _realtime authorization supabase_admin;`)
 const dburl=user=>'postgres://'+user+':'+pwd+'@db:5432/postgres?sslmode=disable'
 launch('auth',{GOTRUE_API_HOST:'0.0.0.0',GOTRUE_API_PORT:'9999',API_EXTERNAL_URL:'http://127.0.0.1:56324',
  GOTRUE_SITE_URL:'http://127.0.0.1:43895/Quiz/',GOTRUE_DB_DRIVER:'postgres',GOTRUE_DB_DATABASE_URL:dburl('supabase_auth_admin'),
  GOTRUE_JWT_SECRET:jwt,GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',GOTRUE_JWT_EXP:'3600',
  GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED:'true',GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_MAILER_AUTOCONFIRM:'true',
  GOTRUE_RATE_LIMIT_ANONYMOUS_USERS:'100',GOTRUE_RATE_LIMIT_EMAIL_SENT:'5',GOTRUE_DISABLE_SIGNUP:'false'})
 launch('rt',{PORT:'4000',DB_HOST:'db',DB_PORT:'5432',DB_NAME:'postgres',DB_USER:'supabase_admin',DB_PASSWORD:pwd,DB_SSL:'false',
  DB_AFTER_CONNECT_QUERY:'SET search_path TO _realtime',DB_ENC_KEY:rand(8),API_JWT_SECRET:jwt,METRICS_JWT_SECRET:rand(32),SECRET_KEY_BASE:rand(48),
  ERL_AFLAGS:'-proto_dist inet_tcp +S 2:2',DNS_NODES:"''",RLIMIT_NOFILE:'10000',APP_NAME:'realtime',SEED_SELF_HOST:'true',
  RUN_JANITOR:'false',SELF_HOST_TENANT_NAME:'realtime-dev',JWT_SECRET:jwt,DISABLE_METRICS:'true'})
 for(let i=0;i<25;i++){
  await sleep(1000)
  if(await fetch('http://127.0.0.1:56324/health',{signal:AbortSignal.timeout(1200)}).then(x=>x.ok).catch(()=>false))break
 }
 assert.equal(sql("select to_regclass('auth.users') is not null and to_regclass('quiz_private.rooms') is null;"),'t')
 sql(process.argv.includes('--base-only') ? base : base+'\n'+pilot+'\n'+timed)
 launch('rest',{PGRST_DB_URI:dburl('authenticator'),PGRST_DB_SCHEMAS:'public',PGRST_DB_ANON_ROLE:'anon',PGRST_JWT_SECRET:jwt,
  PGRST_DB_POOL:'20',PGRST_SERVER_PORT:'3000',PGRST_DB_EXTRA_SEARCH_PATH:'public,extensions'})
 await sleep(3000)
 r.ready=true;save(r);verify()
 if(process.argv.includes('--base-only'))return console.log('Disposable baseline ready',project)
 console.log('Disposable stack started',project,'gate',sql('select enabled from quiz_private.host_pilot;'))
}
if(process.argv[1]?.endsWith('rehearsal-stack.mjs')){
 if(process.argv[2]==='start')await start()
 else if(process.argv[2]==='stop')stop()
 else verify()
}
