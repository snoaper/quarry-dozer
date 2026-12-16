import {build} from 'esbuild';
import {readFileSync as read, writeFileSync as write, mkdirSync} from 'node:fs';
const result=await build({entryPoints:['src/main.ts'],format:'iife',target:'chrome80',bundle:true,minify:true,write:false,define:{__QA__:process.argv.includes('--qa')?'true':'false'}});
let code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const font=read('node_modules/@fontsource/bungee/files/bungee-latin-400-normal.woff2').toString('base64');
const licenses=[read('LICENSE','utf8'),...['three','@fontsource/bungee'].map(x=>read('node_modules/'+x+'/LICENSE','utf8'))].join('\n');
const icon=read('android/res/mipmap-xxxhdpi/ic_launcher.png').toString('base64');
const html=read('src/index.html','utf8').replace('DOZERICON',icon).replace('FONTDATA',font).replace('GAMECODE',()=>code)+'\n<!--\n'+licenses+'\n-->';
mkdirSync(process.argv.includes('--qa')?'qa':'dist',{recursive:true});write(process.argv.includes('--qa')?'qa/test.html':'dist/index.html',html);

