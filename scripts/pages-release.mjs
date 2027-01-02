import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {spawnSync} from 'node:child_process'

export const flags=['VITE_QUIZ_V3','VITE_VERIFIED_HOSTS','VITE_TIMED_ROOMS','VITE_STREAK',
  'VITE_RIVAL','VITE_PRIVATE_ROOM_FEED','VITE_EXAM','VITE_DEVELOPER','VITE_QUIZ_STUDIO','VITE_LOBBY_SCENE','VITE_STUDIO_REPORT_HANDOFF']

// This allowlist is specific to Pages. Experimental local builds stay independent.
export function pagesConfig(env){
 if(env.VITE_QUIZ_STUDIO_APP&&env.VITE_QUIZ_STUDIO_APP!=='false')throw Error('Standalone Studio cannot be deployed to main Pages');
 const version=env.QUIZOO_RELEASE||'legacy'
 if(!['legacy','v3-p0-1','v3-p1-1'].includes(version))throw Error('Unknown QUIZOO_RELEASE')
 const values=Object.fromEntries(flags.map(key=>{
   const value=env[key]||'false'
   if(value!=='true'&&value!=='false')throw Error('Expected true or false for '+key)
   return [key,value]
 }))
 const on=key=>values[key]==='true'
 if(on('VITE_QUIZ_V3')!==(version!=='legacy'))throw Error('Version and VITE_QUIZ_V3 must agree')
 if(version==='legacy' && flags.some(on))throw Error('Legacy cannot enable V3 features')
 if(version!=='v3-p1-1' && (on('VITE_DEVELOPER')||on('VITE_EXAM')||on('VITE_QUIZ_STUDIO')||on('VITE_LOBBY_SCENE')||on('VITE_STUDIO_REPORT_HANDOFF')))throw Error('P1 migration version required')
 if(on('VITE_STUDIO_REPORT_HANDOFF')&&!on('VITE_LOBBY_SCENE'))throw Error('Lobby scene required for Studio report handoff')
 if(!on('VITE_TIMED_ROOMS') && (on('VITE_RIVAL')||on('VITE_STREAK')))throw Error('Timed rooms required for competition feedback')
 return {...values,VITE_QUIZ_SCHEMA:'v1',VITE_ARENA_C:values.VITE_QUIZ_V3,VITE_SIMPLE_ARENA:'false',VITE_PRACTICE:'false'}
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const config=pagesConfig(process.env)
 console.log('Pages profile',process.env.QUIZOO_RELEASE||'legacy',flags.filter(k=>config[k]==='true'))
 const result=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build'],{
   env:{...process.env,...config},stdio:'inherit',windowsHide:true})
 if(result.error)throw result.error
 process.exitCode=result.status??1
}
