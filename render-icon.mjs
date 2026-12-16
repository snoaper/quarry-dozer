import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
// Render the game model with a dedicated camera. The two adaptive layers are
// independent, so launcher parallax never exposes the edges of a screenshot.
const js=await build({stdin:{contents:`
import * as T from 'three';
import {makeDozer} from './src/dozer.ts';
window.iconAssets=()=>{
 const create=n=>{const el=document.createElement('canvas');el.width=el.height=n;return el};
 const size=1400,canvas=create(size);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
 renderer.setSize(size,size,false);renderer.setClearColor(0,0);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene(),truck=makeDozer(),cam=new T.PerspectiveCamera(39,1,1,50);
 truck.lift(.042);truck.beacon.material.color.setHex(0xff8234);truck.roll(.15,0);
 scene.add(truck.group);
 const sun=new T.DirectionalLight(0xfff0d7,2.38);sun.position.set(-11,18,-10);sun.castShadow=true;
 sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0002;sun.shadow.normalBias=.018;
 Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:1,far:48});sun.shadow.camera.updateProjectionMatrix();
 const rim=new T.DirectionalLight(0xc2ecff,1.04);rim.position.set(6,7,5);
 scene.add(sun,sun.target,rim,new T.HemisphereLight(0xfffdfb,0xffddb4,1.65));
 cam.position.set(-10.52,5.87,-9.41);cam.lookAt(0,2.04,-.56);renderer.render(scene,cam);
 const plate=create(size),c=plate.getContext('2d');c.drawImage(canvas,0,0);
 const src=c.getImageData(0,0,size,size).data;
 let l=size,r=0,t=size,b=0;const hull=[];
 for(let y=0;y<size;y++){
  let a=size,z=-1;
  for(let x=0;x<size;x++)if(src[4*(y*size+x)+3]>100){a=Math.min(a,x);z=x}
  if(z!==-1){l=Math.min(l,a);r=Math.max(r,z);t=Math.min(t,y);b=y;hull.push([a,y],[z,y])}
 }
 if(l===0||r>=size-1||t===0||b>=size-1||r<=l)throw Error('Model clipped or missing');
 let cx=(l+r)/2,cy=(b+t)/2;
 const extent=(x,y)=>Math.sqrt(hull.reduce((m,p)=>Math.max(m,(p[0]-x)**2+(p[1]-y)**2),0));
 for(let d=40;d>.1;d*=.5)for(let k=0;k<2;k++)for(let dx of [-d,0,d])for(let dy of [-d,0,d]){
   if(extent(cx+dx,cy+dy)<extent(cx,cy)){cx+=dx;cy+=dy}
 }
 const n=1728,u=n/108,scale=31.86*u/extent(cx,cy),dx=n/2-cx*scale,dy=n/2-cy*scale;
 const fg=create(n),ctx=fg.getContext('2d');
 const ink=create(n),outline=ink.getContext('2d');
 for(let i=0;i<32;i++){
   const a=i*Math.PI/16;
   outline.drawImage(plate,dx+Math.cos(a)*u*.71,dy+Math.sin(a)*u*.71,size*scale,size*scale);
 }
 outline.globalCompositeOperation='source-in';outline.fillStyle='#13243c';outline.fillRect(0,0,n,n);
 ctx.shadowColor='#071a35aa';ctx.shadowBlur=u*1.35;ctx.shadowOffsetY=u*1.46;
 ctx.drawImage(ink,0,0);ctx.shadowColor='transparent';
 ctx.drawImage(plate,dx,dy,size*scale,size*scale);
 const bg=create(n),p=bg.getContext('2d');p.scale(u,u);
 let sky=p.createLinearGradient(0,8,0,80);sky.addColorStop(0,'#0860cc');sky.addColorStop(.51,'#20b2f3');sky.addColorStop(.86,'#8fe7ff');sky.addColorStop(1,'#c6f7ff');
 p.fillStyle=sky;p.fillRect(0,0,108,108);
 const glow=p.createRadialGradient(49,56,1,49,56,37);
 glow.addColorStop(0,'#fff9cfea');glow.addColorStop(1,'#dbfeff00');p.fillStyle=glow;p.fillRect(0,0,108,108);
 for(let i=0;i<17;i++){
   const a=i*2*Math.PI/17+.14;
   p.fillStyle='#edffff25';p.beginPath();p.moveTo(50,56);p.lineTo(50+85*Math.cos(a),56+85*Math.sin(a));p.lineTo(50+85*Math.cos(a+.147),56+85*Math.sin(a+.147));p.fill();
 }
 function shape(points,color){p.fillStyle=color;p.beginPath();points.forEach(([x,y])=>p.lineTo(x,y));p.closePath();p.fill()}
 shape([[0,51],[13,50],[21,51],[25,55],[35,54],[55,59],[82,56],[88,51],[108,51],[108,108],[0,108]],'#e28742');
 shape([[0,55],[18,57],[29,60],[52,60],[82,58],[91,54],[108,54],[108,108],[0,108]],'#ba592b');
 shape([[0,61],[19,62],[36,66],[66,67],[89,60],[108,58],[108,108],[0,108]],'#ffe197');
 shape([[0,64],[19,65],[42,72],[72,69],[96,61],[108,61],[108,108],[0,108]],'#f7ad43');
 shape([[0,65],[19,74],[44,85],[77,78],[108,63],[108,108],[0,108]],'#e77825');
 function reduce(source,to){
  let s=source;while(s.width>=to*2){
   const f=create(Math.round(s.width/2));f.getContext('2d').drawImage(s,0,0,f.width,f.height);s=f;
  }
  if(s.width===to)return s;
  const f=create(to),d=f.getContext('2d');d.imageSmoothingQuality='high';d.drawImage(s,0,0,to,to);return f;
 }
 function icon(style,width){
   const result=create(1152),g=result.getContext('2d');
   if(style!=='square'){
    g.beginPath();
    if(style==='circle')g.arc(576,576,576,0,Math.PI*2);else g.roundRect(0,0,1152,1152,254);
    g.clip();
   }
   for(const layer of [bg,fg])g.drawImage(layer,288,288,1152,1152,0,0,1152,1152);
   return reduce(result,width);
 }
 const enc=el=>el.toDataURL('image/png').split(',')[1];
 const preview=create(512),art=preview.getContext('2d');art.fillStyle='#f0f3f5';art.fillRect(0,0,512,512);
 art.drawImage(icon('circle',228),16,20);art.drawImage(icon('round',228),268,20);
 for(let i=0;i<3;i++){const scale=[110,72,48][i];art.drawImage(icon('circle',scale),[50,226,391][i],310-scale/2);art.drawImage(icon('round',scale),[50,226,391][i],436-scale/2)}
 return {
  'android/res/drawable-xxxhdpi/dozer_sky.png':enc(reduce(bg,432)),
  'android/res/drawable-xxxhdpi/dozer_foreground.png':enc(reduce(fg,432)),
  'android/res/mipmap-xxxhdpi/ic_launcher.png':enc(icon('round',192)),
  'android/res/mipmap-xxxhdpi/ic_launcher_round.png':enc(icon('circle',192)),
  'qa/launcher/icon-preview.png':enc(preview),
  'qa/launcher/Quarry-Dozer-icon.png':enc(icon('round',512))
 }
};
`,loader:'ts',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',target:'chrome103'});
const browser=await chromium.launch({executablePath:process.env.GAME_CHROME||chromium.executablePath(),headless:true,args:['--enable-unsafe-swiftshader']});
try {
 const p=await browser.newPage();p.on('pageerror',console.error);
 await p.addScriptTag({content:js.outputFiles[0].text});
 const files=await p.evaluate(()=>window.iconAssets());
 for(const [name,data] of Object.entries(files)){
  mkdirSync(dirname(name),{recursive:true});writeFileSync(name,Buffer.from(data,'base64'));
 }
}finally{await browser.close()}
