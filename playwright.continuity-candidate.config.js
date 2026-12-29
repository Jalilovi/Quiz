import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests',testMatch:'continuity-candidate.spec.js',workers:1,timeout:60000,
 expect:{timeout:10000},
 use:{baseURL:'http://127.0.0.1:43983',launchOptions:{executablePath:process.env.QUIZ_CHROMIUM||undefined,args:['--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=<-loopback>;127.0.0.1:43983']}},
 webServer:{command:'node node_modules/vite/bin/vite.js build --outDir ../dist-continuity-e2e && node tests/serve-continuity-candidate.js',url:'http://127.0.0.1:43983/Quiz/',timeout:60000,reuseExistingServer:false}
});
