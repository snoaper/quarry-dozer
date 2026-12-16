import {chromium} from 'playwright-core';
import path from 'node:path';import {pathToFileURL} from 'node:url';
import {writeFileSync as write, mkdirSync} from 'node:fs';
const dir=process.argv[2]||'qa/depth',width=1280,height=800;
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.GAME_CHROME||chromium.executablePath(),headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
try {
 const p=await browser.newPage({viewport:{width,height}});
 p.on('pageerror',console.error);p.on('console',m=>{if(['warning','error'].includes(m.type()))console.log(m.text().slice(0,320))});
 await p.addInitScript(()=>{window.requestAnimationFrame=fn=>{window.nextFrame=fn;return 1}});
 await p.goto(pathToFileURL(path.resolve('qa/test.html')).href);
 console.log('GPU',await p.evaluate(()=>{
  const {scene,renderer,driver}=qa,gl=renderer.getContext();
  let time=performance.now()+150;
  window.step=(dt=16.667)=>{time+=dt;window.nextFrame(time)};
  scene.onBeforeRender=(renderer,scene,cam)=>{window.cam=cam};
  window.step(45);window.launch=(x=0,z=26,heading=0)=>{
    if(qa.playing)document.querySelector('#exit').click();
    Object.assign(driver,{x,z,heading});
    document.querySelector('#start').click();window.step(80);
  }
  window.draw=()=>renderer.render(scene,window.cam);
  const info=gl.getExtension('WEBGL_debug_renderer_info');
  return [info&&gl.getParameter(info.UNMASKED_RENDERER_WEBGL),gl.getParameter(gl.DEPTH_BITS),gl.getParameter(gl.SAMPLES),cam.near,cam.far,renderer.info.render]
 }));
 const cases=['menu','forward','lake','rocks','cut','side','rear','nearSilos'];
 const test=async(key,low)=>p.evaluate(({key,low})=>{
  const {scene,renderer,driver}=qa,gl=renderer.getContext();
  if(low&&!window.low){
    window.low=true;
    scene.traverse(obj=>{
     if(!obj.material)return;
     const m=obj.material,prev=m.onBeforeCompile;
     m.onBeforeCompile=function(s,r){prev.call(this,s,r);
       const end=s.fragmentShader.lastIndexOf('}');
       s.fragmentShader=s.fragmentShader.slice(0,end)+'\n gl_FragDepth = floor(gl_FragCoord.z * 65535.0 + .5)/65535.0;\n'+s.fragmentShader.slice(end);
     };
     m.needsUpdate=true;
    });
  }
  if(key==='forward')launch();
  if(key==='lake')launch(30,0,-.17);
  if(key==='rocks')launch(82,-62,.52);
  if(key==='cut')launch(-49,-117,.12);
  if(key==='nearSilos')launch(90,125,Math.PI);
  if(key==='side'||key==='rear'){
   launch();cam.position.set(key==='side'?-9:1.75,3.8,key==='side'?25:34);cam.lookAt(0,2,26);
  }
  if(key==='menu'&&qa.playing){document.querySelector('#exit').click();step(85)}
  const orig=cam.near;
  const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
  const grab=f=>{
   cam.near=orig*f;cam.updateProjectionMatrix();draw();
   const pix=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pix);
   return pix
  };
  const b=grab(1),map=document.createElement('canvas');map.width=W;map.height=H;
  const ctx=map.getContext('2d'),im=ctx.createImageData(W,H),delta=new Uint8Array(W*H);
  const screenshot=gl.canvas.toDataURL('image/png').split(',')[1];
  for(let f of [1.0001,1.001,1.018,1.085]){
   const a=grab(f);
   for(let i=0;i<delta.length;i++){
    const u=i*4;
    delta[i]=Math.max(delta[i],Math.abs(b[u]-a[u]),Math.abs(b[u+1]-a[u+1]),Math.abs(b[u+2]-a[u+2]));
   }
  }
  cam.near=orig;cam.updateProjectionMatrix();
  let some=0,large=0,minor=0;
  for(let i=0;i<delta.length;i++){
   const k=4*((H-1-Math.floor(i/W))*W+i%W),d=delta[i],u=4*i;
   if(d>20)some++;
   if(d>80)large++;
   if(d>5)minor++;
   im.data[k]=d>5?255:b[u]*.3;im.data[k+1]=d>5?Math.min(d*3,245):b[u+1]*.3;im.data[k+2]=d>5?0:b[u+2]*.3;im.data[k+3]=255;
  }
  ctx.putImageData(im,0,0);
  return {some,large,minor,screenshot,heat:map.toDataURL().split(',')[1]};
 },{key,low});
 const stats={};
 for(let low of [false,true])for(const key of cases){
  const name=key+(low?'-16':'');
  const {screenshot,heat,...counts}=await test(key,low);stats[name]=counts;
  console.log(name,counts);
  write(dir+'/'+name+'.png',Buffer.from(screenshot,'base64'));
  write(dir+'/'+name+'-variance.png',Buffer.from(heat,'base64'));
 }
 write(dir+'/variance.json',JSON.stringify(stats,null,2));
}finally{await browser.close()}
