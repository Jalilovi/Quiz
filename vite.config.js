import {defineConfig} from 'vite'
export default defineConfig({
 root:'src',publicDir:'../public',base:'./',
 build:{cssMinify:false,outDir:'../dist',emptyOutDir:true,target:'es2022',chunkSizeWarningLimit:750},
 server:{host:'127.0.0.1'},preview:{host:'127.0.0.1'}
})

