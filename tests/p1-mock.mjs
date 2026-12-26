import {id} from './host-fixture.mjs'
export async function mockSession(page,n,rpc,lang='az'){
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(({user,lang})=>{
   localStorage.setItem('quiz-language',lang)
   localStorage.setItem('sb-127-auth-token',JSON.stringify({
     user,access_token:'test',refresh_token:'test',expires_at:Math.ceil(Date.now()/1000)+3600
   }))
 },{user:{id:id(n),is_anonymous:n>=10},lang})
 await page.route('http://127.0.0.1:43898/**',async route=>{
   const req=route.request(),name=new URL(req.url()).pathname.split('/quiz_').at(-1)
   const result=await rpc(name,req.postDataJSON())
   if(result===undefined)return route.abort()
   if(result===null)return route.fulfill({status:403,json:{message:'forbidden'}})
   return route.fulfill({json:result})
 })
 return errors
}
