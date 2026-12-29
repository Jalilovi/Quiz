import {test,expect} from '@playwright/test';
import {mockSession} from './p1-mock.mjs';
import {id} from './host-fixture.mjs';
test.skip(process.env.VITE_LOBBY_SCENE!=='true','isolated integrated Quizoo profile');
const room=id(90);
const longQuestion='Bir okulda 48 kitap, altı sınıfa eşit olarak dağıtılıyor. Her sınıfta öğrencilerin birlikte çalışması için kitaplar önce üç gruba bölünüyor. Aşağıdaki açıklamalardan hangisi toplam kitap sayısı ile her gruba düşen kitap adedini eksiksiz ve doğru biçimde ifade eder?';
const options=[
 'Her sınıfa sekiz kitap verilir ve üç grubun toplamı sekiz kitaptır. Her bir grupta aynı kitap adedi olmak zorunda değildir.',
 'Her sınıfa altı kitap ve üç grubun her birine dört kitap dağıtılır. Dağıtım sonunda on iki kitap artar.',
 'Toplam kırk sekiz kitap altı sınıf ve üç gruba ayrılınca her sınıfa sekiz kitap düşer; gruplar eşit olacaksa kalan kitap ayrıca değerlendirilir.',
 'Sınıfların her birindeki bütün gruplara kırk sekiz kitabın tamamı tekrar dağıtılır.'
];
const q={text:longQuestion,options,seconds:120};
const actor=(i)=>({id:id(100+i),name:i===0?'UzunKatılımcıAdıÖrnekAylin':'Katılımcı - '+i+' - Uzun bir kullanıcı adı',avatar:['globe','lamp','calculator','eraser','book','pen'][i%6],self:i===0,guest:true});
async function noOverflow(page,width){expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);}
async function touch(page,selector){let small=await page.locator(selector).evaluateAll(els=>els.flatMap(el=>{const target=el.type==='checkbox'?el.closest('label')||el:el;const r=target.getBoundingClientRect(),style=getComputedStyle(target);return r.width&&r.height&&style.visibility!=='hidden'&&!(el.type==='hidden')&&(!el.disabled)&&(r.width<43.9||r.height<43.9)?[{label:el.getAttribute('aria-label')||el.textContent.trim().slice(0,30)||el.name,width:r.width,height:r.height}]:[]}));expect(small).toEqual([]);}
for(const width of [320,360,390,430,1366])test('integrated ergonomic entrypoints and long question '+width,async({page},testInfo)=>{
 await page.setViewportSize({width,height:width===1366?850:width===320?568:Math.max(640,width*2)});
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:width===360||width===430?'light':'dark'});
 let phase='lobby',choice=null,answers=0;const start=Date.now()-1000,ends=start+120000;
 const peers=Array.from({length:4},(_,i)=>actor(i));
 const errors=await mockSession(page,6,(name,body)=>{
  if(name==='me')return {role:'teacher',profile:{name:'Owner',avatar:'globe'},canHost:true};
  if(name==='teacher')return {rooms:[],quizzes:[{id:id(123),title:'Örnek sınıf testi'}]};
  if(name==='student_room'){const base={phase,name:peers[0].name,avatar:'globe',position:phase==='lobby'?0:1,total:3,scoreVersion:3,serverTime:new Date().toISOString(),starts:new Date(start).toISOString(),ends:new Date(ends).toISOString(),choice,lobbyScene:{total:4,actors:peers}};return phase==='question'&&choice===null?{...base,question:q}:base;}
  if(name==='answer'){answers++;choice=2;return 2;}
  if(name==='host_room')return {title:'Çok uzun başlıklı sınıf oyunu',pin:'012345',phase:'question',position:1,total:3,scoreVersion:3,starts:new Date(start).toISOString(),ends:new Date(ends).toISOString(),serverTime:new Date().toISOString(),question:q,report:[],roster:peers,answeredCount:2,scoreboard:peers.map((a,i)=>({...a,answered:i<2,totalPoints:0}))};
  if(name==='save')return id(123);
 },'tr');
 await page.goto('/Quiz/#/room/'+room);
 await expect(page.locator('.living-lobby')).toBeVisible();await expect(page.locator('.lobby-gl-view')).toHaveAttribute('data-rendered-actors','4',{timeout:25000});await noOverflow(page,width);
 await touch(page,'.lobby-tools button,.lobby-tools summary');
 await page.screenshot({path:testInfo.outputPath('ergonomic-lobby.png')});
 phase='question';await expect(page.locator('.scene-question')).toBeVisible({timeout:10000});
 await expect(page.locator('.choice')).toHaveCount(4);await noOverflow(page,width);await touch(page,'.choice');
 const clipped=await page.locator('.choice span').evaluateAll(els=>els.some(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1));expect(clipped).toBe(false);
 await page.locator('.choice').last().scrollIntoViewIfNeeded();await expect(page.locator('.choice').last()).toBeInViewport();if(width<=430&&await page.locator('.scene-question').getAttribute('data-scroll-assist')!==null){await expect(page.locator('.question-timer')).toBeInViewport();}await page.screenshot({path:testInfo.outputPath('ergonomic-answer.png'),fullPage:true});
 await page.locator('.choice').nth(2).focus();await page.keyboard.press('Enter');await expect(page.locator('.scene-waiting')).toBeVisible();await expect(page.locator('.choice')).toHaveCount(0);await expect(page.locator('.earned,.standings,.live-streak')).toHaveCount(0);expect(answers).toBe(1);await noOverflow(page,width);await page.screenshot({path:testInfo.outputPath('ergonomic-accepted.png')});
 await page.goto('/Quiz/#/host/'+room);await expect(page.locator('.host-lobby-tv')).toBeVisible();await expect(page.locator('.lobby-tv-board li')).toHaveCount(4);await noOverflow(page,width);await touch(page,'.host-controls button,.host-controls summary');
 await page.locator('.lobby-tv-board').evaluate(el=>el.scrollTop=el.scrollHeight);await expect(page.locator('.lobby-tv-board li').last()).toBeInViewport();await page.screenshot({path:testInfo.outputPath('ergonomic-host.png'),fullPage:true});
 await page.goto('/Quiz/#/create-room');await expect(page.locator('.launch-room')).toBeVisible();await noOverflow(page,width);await touch(page,'.launch-room form :is(button,select,input,summary),.launch-room .actions :is(button,a)');await page.screenshot({path:testInfo.outputPath('ergonomic-room-create.png'),fullPage:true});
 await page.goto('/Quiz/#/create-quiz');await expect(page.locator('.workbench')).toBeVisible();await noOverflow(page,width);
 await page.locator('[name=title]').fill('Çok uzun başlıklı sınav örneği');await page.locator('[name=text]').fill(longQuestion);for(let i=0;i<4;i++)await page.locator('[name=option-'+i+']').fill(options[i]);
 await page.locator('[name=correct]').nth(2).check();const bonus=page.locator('[name=bonus]');if(await bonus.count()){await page.locator('.wb-more summary').click();const before=await bonus.isChecked();await bonus.locator('..').click();await expect(bonus).toBeChecked({checked:!before});}await expect(page.locator('[name=seconds]')).toHaveValue('20');await touch(page,'.workbench button,.workbench a,.workbench summary,.workbench textarea,.workbench input:not([type=radio])');
 await noOverflow(page,width);await page.screenshot({path:testInfo.outputPath('ergonomic-editor.png'),fullPage:true});
 expect(errors).toEqual([]);
});
