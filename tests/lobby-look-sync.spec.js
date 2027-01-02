import {test,expect} from '@playwright/test';
import {PGlite} from '@electric-sql/pglite';
import {base} from '../scripts/host-pilot.mjs';
import {fixture,roles,uid,id,question} from './host-fixture.mjs';
import {infra,release,exam,read} from './release-fixture.mjs';
import {mockSession} from './p1-mock.mjs';

test.skip(process.env.VITE_LOBBY_SCENE!=='true','isolated integrated Quizoo profile');
let db,queue=Promise.resolve();
const json=x=>JSON.stringify(x);
const as=async(n,fn)=>{
  const result=queue.then(async()=>{
    await db.exec('reset role;'+uid(n,n>=10));return fn();
  });
  queue=result.catch(()=>{});
  return result;
};
const rpc=(name,...args)=>db.query('select public.quiz_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as v',args).then(r=>r.rows[0].v);
const initial={fur:'#ba7770',eye:'#167ab5',gear:'Beret'};
const guestInitial={fur:'#4c677e',eye:'#c69b31',gear:'Cap'};
const profile={name:'Private Synthetic Account',avatar:'globe',frame:'plain',look:initial};
test.beforeAll(async()=>{
  test.setTimeout(120000);
  db=new PGlite();
  await db.exec(fixture+infra+base+roles+release+exam+read('20261226000300_developer'));
  for(const m of ['20261227000100_presence','20261228000100_lobby_scene','20261228000200_lobby_timing','20261228000400_lobby_names_50','20261228000500_lobby_customize','20261228000600_lobby_reactions'])await db.exec('reset role;'+read(m));
  await db.exec('reset role; update quiz_private.rollout_v3 set timed=true,broadcast=true');
  await as(1,()=>rpc('save_avatar',profile.name,profile.avatar,profile.frame,json(initial)));
});
test.afterAll(async()=>{await queue;await db?.close()});
for(const width of [320,390,1366])test('room-visible cosmetics synchronize across two actual lobby clients '+width,async({browser},testInfo)=>{
 test.setTimeout(180000);
 const room=await as(6,async()=>rpc('open_timed',await rpc('save',null,'Cosmetic fixture '+width,json([question])),'Cosmetic room','az'));
 const pin=await as(6,async()=> (await rpc('host_room',room)).pin);
 await as(10,()=>rpc('join_lobby',pin,'Room Guest','lamp',json(guestInitial),true));
 const contexts=await Promise.all([browser.newContext({viewport:{width,height:850},reducedMotion:'reduce',colorScheme:'dark'}),browser.newContext({viewport:{width,height:850},reducedMotion:'reduce',colorScheme:'dark'})]);
 const views=await Promise.all(contexts.map(c=>c.newPage()));
 const [signed,peer]=views;
 let joinPayload;
 const shaderErrors=[];
 const errors=await Promise.all(views.map((page,i)=>{
   const n=i?10:1;
   page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|THREE/i.test(m.text()))shaderErrors.push(m.text())});
   return mockSession(page,n,async(name,args)=>{
     if(name==='me')return {profile,role:'student'};
     if(name==='pin')return true;
     if(name==='join_lobby'){joinPayload=args;return as(n,()=>rpc('join_lobby',args.room_pin,args.display_name,args.icon,args.customization==null?null:json(args.customization),args.disclose_nickname))}
     if(name==='student_room')return as(n,()=>rpc('student_room',args.room));
     if(name==='lobby_customize')return as(n,()=>rpc('lobby_customize',args.room,args.nickname,args.icon,json(args.customization)));
   },'tr');
 }));
 async function renderCheck(page,{names,models,looks,palette=2,gear=2}){
   const stage=page.locator('.lobby-gl-view');
   await expect(stage).toHaveAttribute('data-rendered','true',{timeout:35000});
   await expect(stage).toHaveAttribute('data-rendered-actors','2',{timeout:35000});
   for(let i=0;i<names.length;i++){
     const el=page.locator('[data-lobby-actor][data-nickname="'+names[i]+'"]');
     await expect(el).toHaveAttribute('data-model',models[i]);
     await expect.poll(()=>el.getAttribute('data-look').then(s=>JSON.parse(s)),{timeout:30000}).toEqual(looks[i]);
     await expect(page.locator('.lobby-world-name[data-full-name="'+names[i]+'"]')).toHaveCount(1);
   }
   await expect(stage).toHaveAttribute('data-palette-count',String(palette),{timeout:30000});
   await expect(stage).toHaveAttribute('data-gear-count',String(gear),{timeout:30000});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   await expect(page.getByText(profile.name,{exact:true})).toHaveCount(0);
 }
 try{
   await peer.goto('/Quiz/#/room/'+room);
   await expect(peer.locator('.living-lobby')).toBeVisible();
   await signed.goto('/Quiz/#/');
   const field=signed.locator('input[name=roomNickname]');
   await expect(field).toBeVisible();
   await expect(signed.locator('.lobby-name-consent')).toContainText('avatarın görünümünü');
   await field.fill('Room Signed');
   await signed.locator('input[name=pin]').fill(pin);
   await signed.locator('form[data-form=pin] button[type=submit]').click();
   await expect.poll(()=>joinPayload).toMatchObject({display_name:'Room Signed',icon:'globe',customization:initial,disclose_nickname:true,room_pin:pin});
   expect(JSON.stringify(joinPayload)).not.toContain(profile.name);
   for(const p of views)await renderCheck(p,{names:['Room Signed','Room Guest'],models:['zyne','velis'],looks:[initial,guestInitial]});
   await peer.screenshot({path:testInfo.outputPath('before-'+width+'.png')});
   // Change from a signed user's actual lobby form; existing real candidate RPC persists room identity.
   await signed.locator('[data-lobby-edit] summary').click();
   const form=signed.locator('[data-form=lobby-customize]');
   for(const field of [form.locator('input[name=nickname]'),form.locator('select[name=gear]')]){
     const box=await field.boundingBox();expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);
   }
   await signed.screenshot({path:testInfo.outputPath('edit-targets-'+width+'.png')});

   await form.locator('input[name=nickname]').fill('Room Violet');
   await form.locator('input[name=avatar][value=calculator]').check();
   await form.locator('input[name=fur][value="#8a6eb6"]').check();
   await form.locator('input[name=eye][value="#3f9289"]').check();
   await form.locator('select[name=gear]').selectOption('Crown');
   await form.locator('button[type=submit]').click();
   const changed={fur:'#8a6eb6',eye:'#3f9289',gear:'Crown'};
   for(const p of views)await renderCheck(p,{names:['Room Violet','Room Guest'],models:['kairo','velis'],looks:[changed,guestInitial]});
   await signed.screenshot({path:testInfo.outputPath('self-after-'+width+'.png')});
   await peer.screenshot({path:testInfo.outputPath('peer-after-'+width+'.png')});
   // Remove cosmetics and retain selected character consistently in both real canvases.
   await peer.locator('[data-lobby-edit] summary').click();
   const peerForm=peer.locator('[data-form=lobby-customize]');
   await peerForm.locator('input[name=nickname]').fill('Room Plain');
   await peerForm.locator('input[name=avatar][value=pen]').check();
   await peerForm.locator('input[name=fur][value=""]').check();
   await peerForm.locator('input[name=eye][value=""]').check();
   await peerForm.locator('select[name=gear]').selectOption('');
   await peerForm.locator('button[type=submit]').click();
   for(const p of views)await renderCheck(p,{names:['Room Violet','Room Plain'],models:['kairo','lynx'],looks:[changed,{}],palette:1,gear:1});
   expect(shaderErrors).toEqual([]);expect(errors.flat()).toEqual([]);
   console.log('verified signed join, both peer edits, actual palette/gear counts, 2 canvases',width);
 }finally{await Promise.all(contexts.map(c=>c.close()))}
});
