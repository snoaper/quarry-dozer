import * as T from 'three';
import {Soil,Blade} from './soil';
import {Motor} from './sound';
import {Driver,PI,clamp,sin,cos,ease,abs,min,max,smooth,waterY,lake,normalizeTilt,rng,sand,stone} from './simulation';
import {makeDozer} from './dozer';
import {quarry} from './world';
declare const __QA__:boolean;
const win=window as any,host=win.QuarryHost;
const el=(s:string)=>document.getElementById(s)!;
const canvas=el('view') as HTMLCanvasElement;
const driver=new Driver(),audio=new Motor(),soil=new Soil(),blade=new Blade();
const groundHeight=(x:number,z:number)=>soil.surface(x,z);
let resetView=()=>{},holdView=0;
function bladeDisplay(){
 const b=el('blade');
 b.setAttribute('aria-pressed',String(blade.down));
 b.setAttribute('aria-label',blade.down?'Lift blade':'Lower blade');
 el('bladeLabel').textContent=blade.down?'LIFT':'LOWER';
}
function toggleBlade(){
 if(!playing)return;
 if(!active)resume();
 blade.toggle();bladeDisplay();audio.hydraulics(blade.down);
 holdView=blade.down?0:time+1.15;
 el('hint').style.opacity='0';
}
const bladeButton=el('blade');
// A second thumb must work even when the first is holding the accelerator.
bladeButton.onpointerdown=e=>{if(e.button===0){e.preventDefault();toggleBlade()}};
bladeButton.onclick=e=>{if(e.detail===0)toggleBlade()};
let playing=false,active=true,ready=false,age=0,time=0;
let tilt=0,lastSensor=0,base=0,angle=0;
let pointers=new Map<number,number>(),keys=new Set<string>(),drag=new Map<number,number>(),pull=0;
let volTimer:number;
const speaker=el('sound'),gain=el('gain') as HTMLInputElement;
function volume(){
 audio.level=Number(gain.value)/100;
 el('waves').setAttribute('d',audio.level===0?'M27 15L37 25M27 25L37 15':audio.level<.3?'M27 13Q34 20 27 27':'M27 13Q34 20 27 27M32 7Q44 20 32 33');
 try{localStorage.setItem('dozer-vol',gain.value)}catch{}
}
try{gain.value=localStorage.getItem('dozer-vol')??'34'}catch{}
volume();
function showVolume(open:boolean){
 clearTimeout(volTimer);el('volume').hidden=!open;speaker.setAttribute('aria-expanded',String(open));
 if(open)volTimer=window.setTimeout(()=>showVolume(false),3600);
}
gain.oninput=()=>{volume();showVolume(true)};speaker.onclick=()=>showVolume(el('volume').hidden);
window.addEventListener('pointerdown',e=>{if(!(e.target as Element).closest('#sound,#volume'))showVolume(false)});
function release(){
 pointers.clear();drag.clear();keys.clear();pull=0;driver.speed=0;
 el('go').classList.remove('down');el('back').classList.remove('down');
}
function exit(){
 release();playing=false;audio.pause();showVolume(false);
 if(host){host.exitGame();return}
 el('menu').hidden=false;el('hud').hidden=true;
 Object.assign(driver,new Driver());base=0;blade.reset();bladeDisplay();holdView=0;resetView();
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 if(win.opener)window.close();
}
el('exit').onclick=exit;
function orientation(e:DeviceOrientationEvent){
 if(host||e.gamma==null||e.beta==null)return;
 const rot=window.screen.orientation?.angle??win.orientation??0;
 const x=sin(e.gamma*PI/180)*cos(e.beta*PI/180),y=sin(e.beta*PI/180);
 tilt=rot===90?y:rot===270||rot===-90?-y:rot===180?-x:x;
 lastSensor=performance.now();
}
if(!host)window.addEventListener('deviceorientation',orientation);
function start(){
 if(playing||!ready)return;resume();release();audio.start();
 if(!host&&win.DeviceOrientationEvent?.requestPermission)win.DeviceOrientationEvent.requestPermission().catch(()=>{});
 if(!host&&navigator.maxTouchPoints&&document.documentElement.requestFullscreen)
   document.documentElement.requestFullscreen().then(()=>win.screen.orientation?.lock?.('landscape')).catch(()=>{});
 el('menu').hidden=true;el('hud').hidden=false;playing=true;age=0;
 base=clamp(host?host.tilt():tilt,-.035,.035);
 el('hint').style.opacity='1';angle=driver.heading;
 el('hintText').textContent=host||navigator.maxTouchPoints?'TILT TO STEER':'←  STEER  →';
}
el('start').onclick=start;
for(const [id,sign] of [['go',1],['back',-1]] as const){
 const pedal=el(id);
 pedal.onpointerdown=(e)=>{if(!playing)return;if(!active)resume();e.preventDefault();pedal.setPointerCapture(e.pointerId);pointers.set(e.pointerId,sign);drag.set(e.pointerId,e.clientX);audio.resume()};
 pedal.oncontextmenu=e=>e.preventDefault();
 pedal.onlostpointercapture=e=>endPointer(e);
}
canvas.onpointerdown=e=>{if(playing){canvas.setPointerCapture(e.pointerId);drag.set(e.pointerId,e.clientX)}};
function endPointer(e:PointerEvent){pointers.delete(e.pointerId);drag.delete(e.pointerId);pull=0}
window.addEventListener('pointerup',endPointer);window.addEventListener('pointercancel',endPointer);
window.addEventListener('pointermove',e=>{if(!drag.has(e.pointerId))return;let d=(e.clientX-drag.get(e.pointerId)!)/Math.min(innerWidth*.14,125);
 pull=Math.sign(d)*clamp((abs(d)-.18)/.82,0,1)});
window.addEventListener('keydown',e=>{
 if(playing&&e.code==='Space'){e.preventDefault();if(!e.repeat)toggleBlade();return}
 if(e.target===gain&&!(el('volume').hidden))return;
 if(e.code==='Escape'){exit();return}
 if(!playing&&!e.repeat&&['Space','Enter'].includes(e.code)){e.preventDefault();start();return}
 if(playing&&/^(Arrow|Key[WASD]|Space)/.test(e.code)){e.preventDefault();keys.add(e.code)}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function pause(){active=false;release();audio.pause()}
function resume(){active=true;previous=performance.now();if(playing)audio.resume()}
win.quarryPause=pause;win.quarryResume=resume;
window.addEventListener('blur',pause);window.addEventListener('focus',resume);
document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
window.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});
canvas.addEventListener('webglcontextrestored',()=>location.reload());
function controls(dt:number,onStep:(dt:number,yawRate:number)=>void){
 const held=(s:number)=>[...pointers.values()].includes(s);
 const f=held(1)||keys.has('KeyW')||keys.has('ArrowUp'),b=held(-1)||keys.has('KeyS')||keys.has('ArrowDown');
 el('go').classList.toggle('down',f);el('back').classList.toggle('down',b);
 const key=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 if(host)tilt=host.tilt();
 const raw=host||performance.now()-lastSensor<2000?tilt-base:0;
 const steer=key||pull||normalizeTilt(raw);
 const gas=Number(f)-Number(b);
 const n=Math.ceil(dt*60);
 for(let i=0;i<n;i++){
   const h=dt/n,old=driver.heading;
   driver.step(h,gas,steer,blade.position);
   blade.step(h,driver.x,driver.z,driver.heading,driver.speed,soil);
   onStep(h,(driver.heading-old)/h);
 }
 if(age>4.5||age>1.2&&abs(steer)>.3)el('hint').style.opacity='0';
}
let previous=performance.now();
function setup(){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,alpha:false,powerPreference:'high-performance'});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 let ratio=1,w=0,h=0;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,2.8,620);
 const sun=new T.DirectionalLight(0xffefd4,2.1);sun.castShadow=true;
 sun.shadow.mapSize.set(512,512);Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:1,far:60});
 sun.shadow.bias=-.00024;sun.shadow.normalBias=.022;sun.shadow.camera.updateProjectionMatrix();
 scene.add(sun,sun.target,new T.HemisphereLight(0xfffaff,0xffdcc4,1.77));
 const world=quarry(scene,soil),truck=makeDozer();scene.add(truck.group);
 const dr=driver,dummy=new T.Object3D(),random=rng(797);
 const pts=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),66);
 pts.frustumCulled=false;scene.add(pts);
 const bits=Array.from({length:66},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,r:0,wet:false}));
 const dust=new T.Color(),count=bits.length;
 let bit=0,spawn=0;
 let prevDistance=0,viewDig=0,bladeAngle=0;
 resetView=()=>{world.reset();viewDig=0;bladeAngle=0;prevDistance=0;truck.roll(0,0)};
 function stepObjects(dt:number,rate:number){
   world.objects.step(dr,rate,blade.position,dt);
 }
 function effects(dt:number,wet:boolean,s:number,c:number){
   const speed=abs(dr.speed),dir=Math.sign(dr.speed);
   spawn+=speed*dt*(wet?6:2.6+blade.load*4.85);
   while(spawn>1){
    spawn--;const k=bit++%count,p=bits[k],side=random()>.5?1:-1,offset=side*(1.34+.42*random());
    p.x=dr.x+c*offset-s*dir*(wet?-1.5:1.75);p.z=dr.z+s*offset+c*dir*(wet?-1.5:1.75);
    p.y=wet?waterY+.12:groundHeight(p.x,p.z)+.31;p.r=.09+random()*(wet?.16:.23);p.life=1;p.wet=wet;
    p.vx=c*side*(wet?3.5:1.2)*random()-s*dir;p.vz=s*side*(wet?3.5:1.2)*random()+c*dir;p.vy=wet?2+random()*3:.46+random();
    dust.set(wet?(random()>.5?0x9feafa:0xecffff):stone(dr.x,dr.z)<1?0xaaa39b:sand(dr.x,dr.z)<1?0xffdb70:0xedbe8a);
    if(!wet&&blade.load>.18&&random()<.63){
      const offset=(random()-.5)*4.56,ahead=3.92+random()*1.04;
      p.x=dr.x+c*offset+s*ahead;p.z=dr.z+s*offset-c*ahead;
      p.y=groundHeight(p.x,p.z)+.12;
      p.r=.065+random()*.17;p.wet=true;
      p.vx=s*speed*.94+c*offset*.8;p.vz=-c*speed*.94+s*offset*.8;p.vy=1.5+random()*2;
      dust.set(stone(dr.x,dr.z)<1?0x747781:sand(dr.x,dr.z)<1?0xffc859:random()<.5?0x9f542d:0xdd9952);
    }
    pts.setColorAt(k,dust);
   }
   for(let i=0;i<count;i++){
    const p=bits[i];p.life=max(0,p.life-dt*(p.wet?1.32:1.08));
    if(p.life){
     p.x+=dt*p.vx;p.z+=dt*p.vz;p.y+=p.vy*dt;if(p.wet)p.vy-=11*dt;
     dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(p.r*p.life*(p.wet?1.1:2.3-p.life));
    }else dummy.scale.setScalar(0);
    dummy.updateMatrix();pts.setMatrixAt(i,dummy.matrix);
   }
   pts.instanceMatrix.needsUpdate=true;if(pts.instanceColor)pts.instanceColor.needsUpdate=true;
   if(abs(dr.distance-prevDistance)>.53){
    prevDistance=dr.distance;
    if(!wet)world.marks.stamp(dr.x-dir*s*1.5,dr.z+dir*c*1.5,dr.heading);
   }
 }
 let camHeight=7.6,slow=0;
 function resize(){
  w=max(1,innerWidth);h=max(1,innerHeight);camera.aspect=w/h;
  renderer.setPixelRatio(min(devicePixelRatio,1.6,Math.sqrt(1500000/(w*h)))*ratio);renderer.setSize(w,h,false);camera.updateProjectionMatrix();
 }
 resize();window.addEventListener('resize',resize);
 function frame(now:number){
   requestAnimationFrame(frame);
   if(!active && (playing||document.hidden))return; if(innerWidth!==w||innerHeight!==h)resize();
   let dt=min(.09,max(0,(now-previous)/1000));
   if(!playing&&now-previous<40)return;
   previous=now;time+=dt;
   if(playing){
    age+=dt;controls(dt,stepObjects);
    if(age>1&&age<14&&ratio>.65){
     slow=clamp(slow+(dt>.041?dt:-dt*.74),0,3);
     if(slow>1.45){ratio*=.82;slow=0;resize()}
    }
   }else{if(age>0)truck.roll(0,0);age=0;prevDistance=0;bits.forEach(p=>p.life=0)}
   const {x,z,heading:hd}=dr,s=sin(hd),c=cos(hd);
   const at=(a:number,b:number)=>groundHeight(x+s*a+c*b,z-c*a+s*b);
   const front=at(1.7,0),rear=at(-1.7,0),left=at(0,-1.45),right=at(0,1.45);
   const y=max(groundHeight(x,z),(front+rear+left+right)*.25)+.089;
   const body=truck.group;
   body.position.set(x,y,z);
   body.rotation.set(Math.atan((front-rear)/3.4),-hd,Math.atan((right-left)/2.9),'YXZ');
   if(playing||!ready)truck.roll(dr.distance,hd);
   // Follow the grade under the cutting edge without riding up the pile in front.
   const grade=(front-rear)/3.4;
   const lip=(at(3.21,-1.27)+at(3.21,0)*2+at(3.21,1.27))*.25;
   const adjust=clamp((lip-y-.035-3.21*grade)/3.46,-.22,.19);
   const target=playing?.288*(1-smooth(0,1,blade.position))+adjust*blade.position:0;
   bladeAngle=age<.04?target:ease(bladeAngle,target,17,dt);
   truck.lift(bladeAngle);
   truck.beacon.material.color.set(sin(time*6)>.33?0xffeb68:0xff8a0a);
   sun.position.set(x-12,y+18,z-9);sun.target.position.set(x,y,z);
   const wet=lake(x,z)<1.02&&y<waterY+.1;
   effects(dt,wet,s,c);world.update(time,x,z);
   if(playing){
    audio.tick(dr.speed,wet,time,blade.load);
    angle=ease(angle,hd,9,dt);
    viewDig=ease(viewDig,blade.down||time<holdView?1:0,4.2,dt);
    const dig=smooth(.008,.994,viewDig);
    const sx=sin(angle),cz=cos(angle),dist=(w<h?16:11.9)-(w<h?8:4.8)*dig;
    const shift=(w<h?1.8:4.95)*dig;
    const tx=x-dist*sx-shift*cz,tz=z+dist*cz-shift*sx;
    const under=groundHeight(tx,tz);
    const want=max(y+6.36+(w<h?9.5:6.42)*dig,under+4.1,groundHeight(x+(tx-x)*.6,z+(tz-z)*.6)+4.55);
    camHeight=age<.13?want:max(under+3.86,ease(camHeight,want,8.5,dt));
    camera.clearViewOffset();camera.fov=(w<h?64:57)-dig;
    camera.position.set(tx,camHeight,tz);
    const ahead=5.7-2.65*dig;
    camera.lookAt(x+sx*ahead,y+1.76-.95*dig,z-cz*ahead);
   }else{
    const portrait=w<=h;
    let a=.912+.042*sin(time*.27),d=portrait?min(18,9.3*h/w):max(11.94,17.55*h/w);
    camera.position.set(x-sin(a)*d,y+3.89+.093*sin(time*.41),z-cos(a)*d);
    camera.fov=portrait?55:44;
    camera.lookAt(x,y+2.28,z-.36);
    camera.setViewOffset(w,h,portrait?0:-w*.189,portrait?-h*.207:-h*.042,w,h);
   }
   camera.updateProjectionMatrix();renderer.render(scene,camera);
   if(!ready){ready=true;el('loading').hidden=true}
   if(__QA__)win.qa={driver,renderer,scene,playing,age,ratio,wet,tilt,base,soil,blade,truck,world,camera,viewDig,bladeAngle};
 }
 previous=performance.now()-50;
 frame(performance.now());
}
function boot(){
 try{setup()}catch(err){
  console.error(err);el('loading').hidden=true;
  el('status').textContent='Please enable WebGL or update Android System WebView to play.';
  el('status').hidden=false;
 }
}
// Let Android attach its accelerated surface and display a first frame before
// creating a WebGL context, including on an app's very first cold launch.
if(host&&!__QA__)requestAnimationFrame(()=>requestAnimationFrame(boot));
else boot();

