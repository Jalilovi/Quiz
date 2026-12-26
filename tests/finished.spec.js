import {test,expect} from '@playwright/test'
import {playFinal} from './results-fixture.mjs'
import {id} from './host-fixture.mjs'

test.skip(process.env.VITE_QUIZ_V3!=='true'||process.env.VITE_VERIFIED_HOSTS!=='true'||
  process.env.VITE_QUIZ_SCHEMA!=='v1'||!!(process.env.VITE_SUPABASE_URL||process.env.QUIZOO_URL),'Only isolated V3 v1 build')
const streak=process.env.VITE_STREAK==='true', rival=process.env.VITE_RIVAL==='true'
let game
test.beforeAll(async()=>{game=await playFinal()})
for(const width of [390,1366])test('finished only and reconnect '+width,async({page})=>{
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.setViewportSize({width,height:850})
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'})
  await page.addInitScript(({userId})=>localStorage.setItem('sb-127-auth-token',JSON.stringify({
    user:{id:userId,is_anonymous:false},access_token:'fixture',refresh_token:'fixture',expires_at:Math.ceil(Date.now()/1000)+3600
  })),{userId:id(1)})
  let current=game.active, stage=game.lobby
  await page.route('http://127.0.0.1:54321/**',async route=>{
    const path=new URL(route.request().url()).pathname
    const respond=json=>route.fulfill({json})
    if(path.endsWith('/quiz_me'))return respond({profile:{name:'Aylin',avatar:'lamp'},canHost:true,role:null})
    if(path.endsWith('/quiz_teacher'))return respond({rooms:[],quizzes:[]})
    if(path.endsWith('/quiz_host_room'))return respond(stage)
    if(path.endsWith('/quiz_student_room'))return respond(current)
    if(path.endsWith('/quiz_answer')){
      expect(route.request().postDataJSON()).toEqual({room:game.room,question_position:1,selected:0})
      current=game.submitted
      return respond(current.choice)
    }
    return route.abort()
  })
  const capture=async name=>{
    await page.evaluate(()=>window.scrollTo(0,0))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({path:'.test-output/'+name+'-'+width+'-'+(streak?'on':'off')+'.png'})
  }
  const noExtras=()=>expect(page.locator('.final-stats')).toHaveCount(0)
  await page.goto('/Quiz/#/panel')
  await expect(page.locator('.host-desk')).toBeVisible()
  if(!streak) await page.locator('.theme-button').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme',streak?'light':'dark')
  await capture('panel')
  await page.locator('.host-desk a[href="#/create-room"]').click()
  await expect(page.locator('[data-action=new-quiz]')).toBeVisible()
  await capture('create')
  await page.goto('/Quiz/#/host/'+game.room)
  await expect(page.locator('[data-player]')).toHaveCount(4)
  await capture('lobby-live')
  stage=game.host
  await page.reload()
  await expect(page.locator('.host-progress')).toContainText('3 / 6')
  await expect(page.locator('.host-controls .prompt')).toBeVisible()
  await noExtras()
  await capture('host-live')
  stage=game.podium
  await page.reload()
  await expect(page.locator('.podium')).toBeVisible()
  const leaders=page.locator('.podium [data-place="1"] .step')
  await expect(leaders).toHaveCount(2)
  expect(await leaders.evaluateAll(nodes=>new Set(nodes.map(n=>n.offsetHeight+getComputedStyle(n).backgroundColor)).size)).toBe(1)
  await capture('podium')
  await page.goto('/Quiz/#/room/'+game.room)
  await expect(page.locator('[data-action=answer]')).toHaveCount(4)
  await noExtras()
  await capture('player-live')
  await page.locator('[data-action=answer][data-id="0"]').click()
  await expect(page.locator('.answer-receipt')).toBeVisible()
  await noExtras()
  await expect(page.locator('.result-review')).toHaveCount(0)
  for(const [i,result] of game.results.entries()){
    current=result
    await page.reload()
    await expect(page.locator('.result-review')).toHaveCount(6)
    const best=page.locator('[data-stat=streakLabel] dd')
    const gap=page.locator('[data-stat=gapLabel] dd')
    if(streak)await expect(best).toHaveText(String([6,6,2,0][i]))
    else await expect(best).toHaveCount(0)
    if(rival && i>1)await expect(gap).toHaveText(String([0,0,2,4][i]))
    else await expect(gap).toHaveCount(0)
    if(i===2){
      await expect(page.locator('[data-result-count=blank] dd')).toHaveText('1')
      await expect(page.locator('[data-result-count=wrong] dd')).toHaveText('1')
      await capture('finished')
    }
  }
  current=game.resumed
  await page.reload()
  await expect(page.locator('[data-result-count=correct] dd')).toHaveText('4')
  if(rival)await expect(page.locator('[data-stat=gapLabel] dd')).toHaveText('2')
  for(const review of [undefined,[]]){
    current={...game.disabled,review}
    await page.reload()
    await expect(page.locator('.result-summary .score')).toBeVisible()
    await noExtras()
    await expect(page.locator('.result-counts')).toHaveCount(0)
  }
  expect(errors).toEqual([])
})
