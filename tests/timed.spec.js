import {test,expect} from '@playwright/test'
import {timedGame} from './timed-fixture.mjs'
import {id} from './host-fixture.mjs'
test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_TIMED_ROOMS!=='true'||
  !!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'Local timed build only')
let game
test.beforeAll(async()=>{game=await timedGame()})

for(const width of [360,390,1366])test('timed owner and player '+width,async({browser})=>{
 const owner=await browser.newPage({viewport:{width,height:860},reducedMotion:'reduce'})
 const player=await browser.newPage({viewport:{width,height:860},reducedMotion:width===390?'reduce':'no-preference'})
 const errors=[], advances=[]
 // Preserve each recorded server deadline while the isolated replay clock advances.
 const origins=new Map()
 function replay(state){
  if(!origins.has(state)) origins.set(state,Date.now())
  const serverTime=new Date(Date.parse(state.serverTime)+Date.now()-origins.get(state)).toISOString()
  return {...state,serverTime}
 }
 let turn=game.turns[0],student=turn.active,host=turn.host,accepted=0,mode
 for(const p of [owner,player]){
  p.on('pageerror',err=>errors.push(err.message))
  await p.addInitScript(user=>localStorage.setItem('sb-127-auth-token',JSON.stringify({
   user,access_token:'test',refresh_token:'test',expires_at:Math.ceil(Date.now()/1000)+3600
  })),{id:id(p===owner?1:10),is_anonymous:p===player})
  await p.route('http://127.0.0.1:54321/**',async r=>{
   const respond=json=>r.fulfill({json})
   const name=new URL(r.request().url()).pathname.split('/quiz_').at(-1)
   if(name==='me')return respond({profile:{name:'Owner',avatar:'book'},role:'teacher',canHost:true})
   if(name==='teacher')return respond({quizzes:[{id:game.quiz,title:'Riyaziyyat'}],rooms:[]})
   if(name==='open_timed'){
    mode=r.request().postDataJSON()
    return respond(game.room)
   }
   if(name==='student_room'&&p===player)return respond(replay(student))
   if(name==='host_room'&&p===owner)return respond(replay(host))
   if(name==='answer'&&p===player){
    accepted++
    expect(r.request().postDataJSON()).toEqual({room:game.room,question_position:1,selected:2})
    student=turn.waiting
    return respond(2)
   }
   if(name==='question_results'&&p===owner)return respond(game.turns[r.request().postDataJSON().question_position-1].closed.results)
   if(name==='advance'&&p===owner){
    advances.push(r.request().postDataJSON().expected)
    host=game.turns[1].host
    return r.fulfill({body:'null',contentType:'application/json'})
   }
   return r.abort()
  })
 }
 async function snap(p,title){
  await p.evaluate(()=>scrollTo(0,0))
  expect(await p.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  await p.waitForTimeout(400)
  await p.screenshot({path:'.test-output/timed-'+title+'-'+width+'.png'})
 }
 await owner.goto('/Quiz/#/create-room')
 const modeSelect=owner.locator('[name=mode]').first()
 await expect(modeSelect).toHaveValue('timed')
 await expect(modeSelect).toHaveCSS('appearance','none')
 await expect(modeSelect).toHaveAccessibleName(/Bal sistemi/)
 await modeSelect.focus()
 await modeSelect.press('ArrowDown')
 await expect(modeSelect).toHaveValue('legacy')
 await modeSelect.press('ArrowUp')
 await expect(modeSelect).toHaveValue('timed')
 await expect(owner.locator('.language-menu summary .language-globe,.language-menu summary .menu-chevron')).toHaveCount(2)
 await expect(owner.locator('.language-menu [aria-checked=true] .lang-tick')).toHaveCount(1)
 await owner.locator('.language-menu summary').press('ArrowDown')
 await expect(owner.locator('.language-menu')).toHaveAttribute('open','')
 await owner.keyboard.press('Escape')
 await expect(owner.locator('.language-menu summary')).toBeFocused()
 await snap(owner,'menus')
 await owner.locator('[data-form=room-saved] button[type=submit]').click()
 await expect(owner.locator('.host-progress')).toBeVisible()
 expect(mode).toEqual({quiz_id:game.quiz,lang:'az',room_title:null})
 await expect(owner.locator('.player-status,.round-report')).toHaveCount(0)
 await snap(owner,'active-host')
 await player.goto('/Quiz/#/room/'+game.room)
 await expect(player.locator('.choice')).toHaveCount(4)
 const shell=()=>player.locator('.arena-top,.arena-bottom b').evaluateAll(els=>els.map(el=>{const {x,y}=el.getBoundingClientRect();return [x,y,el.textContent]}))
 const before=await shell()
 expect(before).toHaveLength(2)
 await snap(player,'question')
 await player.locator('[data-action=answer][data-id="2"]').click()
 await expect(player.locator('.scene-waiting .answer-receipt')).toBeVisible()
 expect(await shell()).toEqual(before)
 await snap(player,'wait')
 await player.reload()
 await expect(player.locator('.answer-receipt')).toBeVisible()
 await expect(player.locator('.choice,.prompt,.live-streak,.earned,.standings,[data-personal]')).toHaveCount(0)
 expect(accepted).toBe(1)
 student=turn.personal
 host={...turn.closed,title:turn.host.title,pin:turn.host.pin,question:turn.host.question}
 await Promise.all([player.reload(),owner.reload()])
 await expect(player.locator('.earned')).toContainText('1000')
 await expect(player.locator('.live-streak')).toContainText('1')
 await expect(player.locator('.choice,.prompt,.round-report')).toHaveCount(0)
 await expect(owner.locator('.host-roster .round-report li')).toHaveCount(3)
 await expect(owner.locator('.round-history')).toHaveCount(0)
 await expect(owner.locator('.owner-totals strong')).toHaveText(['2','0','1'])
 await expect(player.locator('.owner-totals')).toHaveCount(0)
 await expect(owner.locator('[data-action=advance]')).toBeDisabled()
 if(width!==390)await expect(player.locator('.live-streak span')).toHaveCSS('animation-name','quiz-series')
 await snap(player,'result')
 await expect(owner.locator('.host-controls .pin-display')).toHaveText(String(turn.host.pin))
 await expect(owner.locator('.host-controls .prompt')).toBeVisible()
 await snap(owner,'report')
 if(width===390){
  await expect(player.locator('.live-streak span')).toHaveCSS('animation-name','none')
  await owner.locator('[data-action=auto-mode]').click()
  await expect(owner.locator('[data-action=advance]')).toBeEnabled({timeout:8000})
  expect(advances).toEqual([])
  await owner.locator('[data-action=advance]').click()
 }
 await expect.poll(()=>advances,{timeout:8000}).toEqual([1])
 await expect(owner.locator('.host-progress')).toContainText('2 / 4')
 student=game.turns[1].active
 await expect(player.locator('.choice')).toHaveCount(4,{timeout:8000})
 await expect(player.locator('.scene-question')).toBeVisible()
 await expect(player.locator('.live-streak,.earned,.standings')).toHaveCount(0)
 await snap(player,'next')
 for(const i of [1,2,3]){
  student=game.turns[i].resumed
  await player.reload()
  await expect(player.locator('.earned')).toContainText(i===1?'1000':'0')
  await expect(player.locator('.live-streak')).toHaveCount(i===1?1:0)
  if(process.env.VITE_RIVAL==='true')await expect(player.locator('.standings')).toBeVisible()
  if(i===2)await snap(player,'wrong')
  if(i===3)await snap(player,'blank')
 }
 host=game.podium
 student=game.final
 await Promise.all([owner.reload(),player.reload()])
 await expect(player.locator('.result-summary .score')).toContainText('2000 / 4000')
 await expect(owner.locator('.podium')).toContainText('3000')
 await owner.locator('[name=position]').selectOption('3')
 await owner.locator('[data-form=question-results] button').click()
 await expect(owner.locator('.round-history .round-report li')).toHaveCount(3)
 await owner.locator('.round-history').screenshot({path:'.test-output/timed-history-'+width+'.png'})
 await snap(player,'final')
 expect(errors).toEqual([])
 await Promise.all([owner.close(),player.close()])
})
