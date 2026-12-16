import {chromium} from 'playwright-core';
import {strict as assert} from 'node:assert';
import path from 'node:path';import {pathToFileURL} from 'node:url';
import {mkdirSync} from 'node:fs';
const dir=process.argv[2]||'qa/game';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.GAME_CHROME||chromium.executablePath(),headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
try {
 const p=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
 const errors=[];
 p.on('pageerror',e=>{errors.push(e);console.error(e)});p.on('console',m=>{if(['warning','error'].includes(m.type())){console.log(m.text().slice(0,320));if(m.type()==='error')errors.push(m.text())}});
 await p.addInitScript(()=>{window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1};window.QuarryHost={tilt:()=>window.testTilt||0,exitGame:()=>{window.closedHost=true}}});
 await p.goto(pathToFileURL(path.resolve('qa/test.html')).href);
 await p.evaluate(async()=>{
  window.trace=[];for(const t of ['pointerdown','pointerup','pointercancel','lostpointercapture'])document.addEventListener(t,e=>trace.push([e.type,e.target.id,e.pointerId,e.isPrimary]),true);await document.fonts.ready;let time=performance.now()+150;
  window.step=(n,dt=1000/30)=>{for(let i=0;i<n;i++){time+=dt;window.nextFrame(time)}};
  step(2,65);
 });
 const step=async n=>p.evaluate(n=>window.step(n),n);
 const shot=async n=>p.screenshot({path:dir+'/'+n+'.png'});
 const info=async()=>p.evaluate(()=>({x:qa.driver.x,z:qa.driver.z,heading:qa.driver.heading,speed:qa.driver.speed,down:qa.blade.down,angle:qa.bladeAngle,pushed:qa.blade.worked,vol:qa.soil.change.reduce((a,b)=>a+b,0),highest:qa.soil.change.reduce((a,b)=>Math.max(a,b),0),lowest:qa.soil.change.reduce((a,b)=>Math.min(a,b),0),moved:qa.world.objects.rocks.filter(r=>Math.hypot(r.body.x-r.x,r.body.z-r.z)>.1).length,impact:qa.blade.load,drawCalls:qa.renderer.info.render.calls,tris:qa.renderer.info.render.triangles}));
 const cdp=await p.context().newCDPSession(p);
 const center=async sel=>{const b=await p.locator('#'+sel).boundingBox();return {x:Math.round(b.x+b.width*.5),y:Math.round(b.y+b.height*.5)}};
 const touch=async (type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const tap=async sel=>{const pt=await center(sel);await touch('touchStart',[{...pt,id:1}]);await touch('touchEnd')};
 await shot('menu');await tap('start');await step(6);await shot('start');
 const left={...await center('go'),id:11},blade={...await center('blade'),id:12},reverse={...await center('back'),id:13};
 console.log({left,blade,reverse});
 await touch('touchStart',[left]);await step(5);assert((await info()).speed>0);
 await touch('touchStart',[left,blade]);await touch('touchEnd',[blade]);await step(24);
 console.log('lowered',await info(),await p.evaluate(()=>trace));await shot('lower');assert((await info()).down);
 await step(18);await shot('pushing');console.log('pushing',await info());
 const pushed=await info();assert(pushed.pushed>1&&pushed.highest>.3&&pushed.lowest<-.1);assert(pushed.moved>0);
 await touch('touchStart',[left,blade]);await touch('touchEnd',[blade]);await touch('touchEnd');
 await step(15);await shot('lift');const raised=await info(); console.log('lift',raised);assert(!raised.down);
 await touch('touchStart',[reverse]);await step(37);await touch('touchEnd');await step(14);await shot('reverse');
 const backed=await info();assert(backed.z>raised.z&&backed.pushed===raised.pushed);assert(Math.abs(backed.vol)<1e-3);
 console.log('reverse',backed);
 await p.keyboard.press('Space');await step(24);await shot('rest');assert((await info()).down);
 await p.keyboard.down('ArrowUp');await step(28);await p.keyboard.down('ArrowLeft');await step(23);
 await p.keyboard.up('ArrowLeft');await step(5);await shot('turn');
 await p.keyboard.up('ArrowUp');await step(22);assert((await info()).heading<0);
 await p.keyboard.press('Space');await step(70);
 for(const [name,x,z,hd] of [['sand',-57,-44,-.4],['rocks',83,-34,.1],['water',36,-15,0],['flat',40,45,.4]]){
  await p.evaluate(([x,z,heading])=>Object.assign(qa.driver,{x,z,heading,speed:0}),[x,z,hd]);await step(45);
  await tap('blade');await step(21);await p.keyboard.down('ArrowUp');await step(42);
  await shot(name);console.log(name,await info());await p.keyboard.up('ArrowUp');await tap('blade');await step(32);
 }
 for(const [width,height] of [[1024,600],[860,540],[568,320],[412,810]]){
  await p.setViewportSize({width,height});await step(12);await shot(width+'wide');
  const controls=await p.evaluate(()=>['blade','exit','back','go'].map(id=>document.getElementById(id).getBoundingClientRect().toJSON()));
  const [toggle,exit,back,go]=controls;assert(toggle.top>exit.bottom&&toggle.bottom<back.top&&go.right<back.left);
 }
 await tap('exit');assert(await p.evaluate(()=>window.closedHost));assert.equal(errors.length,0);
 console.log('PASS');
}finally{await browser.close()}
