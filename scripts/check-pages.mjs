import {spawnSync} from 'node:child_process'
import {flags,pagesConfig} from './pages-release.mjs'

const legacy=pagesConfig({})
const all=Object.fromEntries(flags.map(k=>[k,'true']))
const full=pagesConfig({...all,QUIZOO_RELEASE:'v3-p1-1'})
const p0=pagesConfig({...all,QUIZOO_RELEASE:'v3-p0-1',VITE_EXAM:'false',VITE_DEVELOPER:'false',VITE_QUIZ_STUDIO:'false',VITE_LOBBY_SCENE:'false',VITE_STUDIO_REPORT_HANDOFF:'false'})
const local={QUIZOO_URL:'http://127.0.0.1:43898',QUIZOO_PUBLISHABLE_KEY:'sb_publishable_synthetic'}
const suites={
 legacy:[legacy],
 off:[{...legacy,...local},'p1-off'],
 secure:[{...legacy,VITE_SEZAC_SECURE:'true'},'sezac-secure'],
 cdc:[{...p0,...local,VITE_PRIVATE_ROOM_FEED:'false'},'cdc-ready'],
 v3:[p0,'arena','competition','drafts','editor-flow','editor-polish','finished','private-room-feed','timed','workspace','hero-copy'],
 full:[{...full,...local,VITE_SEZAC_SECURE:'true'},'editor-kit','exam','management'],
 studio:[{...full,...local,VITE_SEZAC_SECURE:'true'},'quiz-studio'],
 lobby:[{...full,...local,VITE_EXAM:'false',VITE_STUDIO_REPORT_HANDOFF:'false'},'lobby-room','lobby-personality','lobby-look-sync','lobby-lite'],
 'studio-origin':[{...full,...local,VITE_SEZAC_SECURE:'true',VITE_QUIZ_STUDIO_APP:'true',QUIZ_E2E_STUDIO_ALT:'true'},'studio-origin'],
 'studio-canonical':[{...full,...local,VITE_QUIZ_STUDIO_APP:'true',VITE_QUIZ_STUDIO_CANONICAL_ONLY:'true',VITE_STUDIO_AUTH_READY:'true'},'studio-canonical'],
 'studio-pending':[{...full,...local,VITE_QUIZ_STUDIO_APP:'true',VITE_QUIZ_STUDIO_CANONICAL_ONLY:'true',VITE_STUDIO_AUTH_READY:'false'},'studio-canonical']
}
const selected=process.argv.slice(2)
for(const name of selected.length?selected:Object.keys(suites)){
 if(!Object.hasOwn(suites,name))throw Error('Unknown suite')
 const [config,...specs]=suites[name]
 const env={...process.env}
 for(const key of Object.keys(env))if(/^(VITE_|QUIZOO_|QUIZ_E2E_|QUIZ_ARENA_|SEZAC_)/i.test(key))delete env[key]
 Object.assign(env,{QUIZ_MOCK_ONLY:'true',VITE_SEZAC_SECURE:'false'},config)
 console.log('Synthetic Pages checks:',name)
 const result=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js','test','--reporter=line',
   ...specs.map(s=>'tests/'+s+'.spec.js')],{stdio:'inherit',env,windowsHide:true})
 if(result.error)throw result.error
 if(result.status!==0)process.exit(result.status??1)
}
