import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'./tests',testMatch:'studio-report.spec.js',workers:1,timeout:40000,
 expect:{timeout:10000},outputDir:'.test-output/report-traces',
 use:{baseURL:'http://127.0.0.1:43983',launchOptions:{executablePath:process.env.QUIZ_CHROMIUM,chromiumSandbox:true,args:['--proxy-server=http://127.0.0.1:1','--proxy-bypass-list=<-loopback>;127.0.0.1:43983;127.0.0.1:43898']}},
 webServer:{command:'npm run build -- --outDir ../dist-report && npx vite preview --outDir ../dist-report --port 43983 --strictPort',url:'http://127.0.0.1:43983/',timeout:120000}
});
