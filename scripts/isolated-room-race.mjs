// Deterministic transaction race check. Only allowed in the disposable local CI backend.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
const {QUIZOO_LOAD_URL:url,QUIZOO_LOAD_PUBLIC_KEY:key,QUIZOO_LOAD_TEACHER_EMAIL:email,QUIZOO_LOAD_TEACHER_PASSWORD:password}=process.env;
assert.equal(url,'http://127.0.0.1:54321');
const containers=execFileSync('docker',['ps','--filter','name=^/supabase_db_','--format','{{.Names}}'],{encoding:'utf8'}).trim().split('\n');
assert.equal(containers.length,1);
assert.match(containers[0],/^supabase_db_[a-zA-Z0-9_-]+$/);
const container=containers[0], base=['exec', '-i',container,'psql','-X','-q','-A','-t','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'];
function sql(q) {return execFileSync('docker',[...base,'-c',q],{encoding:'utf8',timeout:5000}).trim();}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate,label,ms=5000) {const end=Date.now()+ms; while(Date.now()<end){if(predicate())return;await sleep(80);}throw Error('Barrier timeout: '+label);}
function spawnSql(name,q,interactive=false){
  assert.match(name,/^quizoo_race_[a-z_]+$/);
  const child=spawn('docker',['exec','-i','-e','PGAPPNAME='+name,container,'psql','-X','-q','-A','-t','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1',...(interactive?[]:['-c',q])],{stdio:['pipe','pipe','pipe']});
  let output='',error='',done=false,code;
  child.stdout.on('data',d=>output+=d);
  child.stderr.on('data',d=>error+=d);
  const ended=new Promise(resolve=>child.on('close',c=>{done=true;code=c;resolve();}));
  child.on('error',e=>{error+=String(e);});
  if(interactive)child.stdin.write(q+'\n'); else child.stdin.end();
  return {child,ended,get output(){return output;},get error(){return error;},get done(){return done;},get code(){return code;}};
}
const blocking = (waiter, blocker)=>sql("select exists(select 1 from pg_stat_activity w cross join pg_stat_activity b where w.application_name='"+waiter+"' and b.application_name='"+blocker+"' and b.pid=any(pg_blocking_pids(w.pid)))")==='t';
const client=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const unwrap=({data,error})=>{if(error)throw error;return data;};
const rpc=async(api,n,args)=>unwrap(await api.rpc('quiz_'+n,args));
const teacher=client(), student=client(), otherStudent=client();
const teacherId=unwrap(await teacher.auth.signInWithPassword({email,password})).user.id;
const studentId=unwrap(await student.auth.signInAnonymously()).user.id;
unwrap(await otherStudent.auth.signInAnonymously());
for(const id of [teacherId,studentId])assert.match(id,/^[0-9a-f-]{36}$/i);
const role=(id,q)=>"begin; set local statement_timeout='15000ms'; set local role authenticated; select set_config('request.jwt.claims', '"+JSON.stringify({sub:id,role:'authenticated'})+"', true); "+q+"; commit;";
async function scenario(mode) {
  const quiz=await rpc(teacher,'save',{quiz_id:null,quiz_title:'Isolated transaction '+mode,items:[{text:'Synthetic',options:['A','B','C','D'],correct:2,seconds:8,explanation:'Synthetic'}]});
  const room=await rpc(teacher,'open',{quiz_id:quiz});
  assert.match(room,/^[0-9a-f-]{36}$/i);
  const pin=(await rpc(teacher,'host_room',{room})).pin;
  await rpc(student,'join',{room_pin:pin,display_name:'Race student',icon:'book'});
  await rpc(otherStudent,'join',{room_pin:pin,display_name:'Other student',icon:'book'});
  await rpc(teacher,'advance',{room,expected:0});
  const s=await rpc(teacher,'host_room',{room});
  await sleep(Math.max(0,Date.parse(s.starts)-Date.parse(s.serverTime)+250));
  let a,b,c,early;
  try{
    a=spawnSql('quizoo_race_a',"begin; lock table quiz_private.answers in share mode; select 'locked';",true);
    await until(()=>a.output.includes('locked'),'A lock established');
    b=spawnSql('quizoo_race_b',role(studentId,"select public.quiz_answer('"+room+"',1,2)"));
    await until(()=>blocking('quizoo_race_b','quizoo_race_a'),'B passed deadline and blocked on insert');
    if(mode==='advance'){
      early=spawnSql('quizoo_race_early',role(teacherId,"select public.quiz_advance('"+room+"',1)"));
      await until(()=>early.done,'early advance rejected without waiting',2500);
      assert.notEqual(early.code,0);assert.match(early.error,/room_changed/);
      await until(()=>sql("select (clock_timestamp()>=ends_at)::text from quiz_private.rooms where id='"+room+"'")==='true','question ended',12000);
    }
    c=spawnSql('quizoo_race_c',role(teacherId,mode==='advance'?"select public.quiz_advance('"+room+"',1)":"select public.quiz_close('"+room+"')"));
    await until(()=>c.done||blocking('quizoo_race_c','quizoo_race_b'),'C reached room transition');
    assert(!c.done,'Unsafe room transition completed before accepted answer committed: '+mode);
    assert(blocking('quizoo_race_c','quizoo_race_b'),'Transition must wait for accepted answer');
    a.child.stdin.end('commit;\n\\q\n');
    await Promise.all([a.ended,b.ended,c.ended]);
    assert.equal(b.code,0,b.error);assert.equal(c.code,0,c.error);
    assert.equal(b.output.trim().split('\n').at(-1),'2');
    const host=await rpc(teacher,'host_room',{room});
    assert.equal(host.phase,mode==='advance'?'finished':'closed');
    if(mode==='advance'){
      const st=await rpc(student,'student_room',{room});
      assert.equal(st.score,1);
      assert.equal(Number(host.roster.find(row=>row.name==='Race student').score),1);
    }
    assert.equal(await rpc(student,'answer',{room,question_position:1,selected:0}),2,'retry must return persisted choice');
    await assert.rejects(()=>rpc(otherStudent,'answer',{room,question_position:1,selected:2}),error=>error?.code==='P0001' && error?.message==='answer_closed');
    console.log(JSON.stringify({mode,pass:true,phase:host.phase,stableAnswer:2}));
  } finally{
    if(a&&!a.done){a.child.stdin.end('rollback;\n\\q\n'); await a.ended;}
    await Promise.all([b?.ended,c?.ended,early?.ended].filter(Boolean));
  }
}
try {await scenario('advance');await scenario('close');} finally {await Promise.all([teacher.removeAllChannels(),student.removeAllChannels(),otherStudent.removeAllChannels()]);}
