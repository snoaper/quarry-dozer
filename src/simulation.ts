export const {sin,cos,hypot,abs,max,min,PI,exp,atan2}=Math;
export const clamp=(v:number,a=-1,b=1)=>max(a,min(b,v));
export const smooth=(a:number,b:number,x:number)=>{let r=clamp((x-a)/(b-a),0,1);return r*r*(3-2*r)};
export const ease=(v:number,target:number,k:number,dt:number)=>v+(target-v)*(1-exp(-k*dt));
export function rng(seed:number){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
export const lake=(x:number,z:number)=>hypot((x-32)/36,(z+26)/46)+.054*sin(.17*x+.11*z)+.07*sin(.18*z-.06*x);
export const sand=(x:number,z:number)=>hypot((x+87)/68,(z+77)/63)+.085*sin(.15*x+.05*z);
export const stone=(x:number,z:number)=>hypot((x-93)/65,(z+91)/53)+.07*cos(.12*z);
export const dunes=[[-83,-99,29,17],[-54,-66,23,12],[-103,-50,28,14],[-81,-36,18,8],[-117,-87,23,10],[-44,-98,21,10]];
export const piles=[[95,-99,27,15],[68,-86,18,10],[112,-63,28,13],[89,-56,18,7],[57,-115,18,7],[128,-103,21,9]];
export const ramps=[[-44,58,25,11],[86,69,32,14],[-75,100,34,14],[-92,14,22,8],[6,-113,23,10],[45,101,17,7]];
export const route=(x:number,z:number)=>min(abs(x-9*sin((z-26)*.053)),abs(hypot(x*.94,z)-77-6*sin(x*.05)),abs(z-26+10*sin(x*.045)));
export function height(x:number,z:number){
  const d=lake(x,z);
  if(d<.76)return -1.02+.055*sin(x*.22)*cos(z*.26);
  const road=smooth(4,12,route(x,z));
  const dist=max(abs(x),abs(z));
  let base=(.42*sin(x*.09+z*.035)+.48*cos(z*.105)+.16*sin(x*.21)*sin(z*.19))*(.2+.8*road)*smooth(8,22,hypot(x,z-26));
  let top=0;
  for(let list of [dunes,piles,ramps])for(let i=0;i<list.length;i++){
    const [a,b,r,h]=list[i];let dx=x-a,dz=z-b;
    if(abs(dx)>r*1.25||abs(dz)>r*1.25)continue;
    let u=hypot(dx,dz)/r;
    let v=list===ramps?smooth(1,.12,u):max(0,1.05-u-.018*cos(.35*x+.22*z)-.03*sin(z*.23));
    if(list===piles)v+=smooth(1,0,u)*.1*sin(x*.56)*cos(z*.52);
    top=max(top,v*h);
  }
  let bank=4*smooth(117,134,dist)+5*smooth(137,151,dist);
  return -1.02+smooth(.76,1.19,d)*(1.02+max(base,-.142)+top+bank);
}
export const waterY=-.32;
export class Driver {
 x=0;z=26;heading=0;speed=0;steer=0;distance=0;assist=0;turn=1;
 step(dt:number,gas:number,input:number,bladeDepth=0){
   this.steer=ease(this.steer,input,8,dt);
   let target=gas>0?13-bladeDepth*5.2:gas<0?-8:0;
   let rate=gas===0?19+bladeDepth*8:this.speed*gas<0?24:8.6;
   this.speed+=clamp(target-this.speed,-rate*dt,rate*dt);
   const dir=Math.sign(this.speed)||gas||1;
   let dx=dir*sin(this.heading),dz=-dir*cos(this.heading);
   const ahead=max(abs(this.x+dx*10),abs(this.z+dz*10));
   if(!this.assist && ahead>148 && abs(this.speed)>.1){
     let inward=atan2(-this.x*dir,this.z*dir),err=inward-this.heading;
     this.turn=abs(sin(err))<.08?1:Math.sign(sin(err));this.assist=1;
   }
   if(this.assist){
     const inward=atan2(-this.x*dir,this.z*dir);
     const err=atan2(sin(inward-this.heading),cos(inward-this.heading));
     if(abs(err)<.28||max(abs(this.x),abs(this.z))<130||!gas)this.assist=0;
     else this.heading+=this.turn*min(abs(err),2.15*dt);
   }
   if(!this.assist)this.heading+=this.steer*(1.56-.42*abs(this.speed)/13)*dt;
   let travel=this.speed*dt;
   this.x=clamp(this.x+sin(this.heading)*travel,-149.9,149.9);
   this.z=clamp(this.z-cos(this.heading)*travel,-149.9,149.9);
   this.distance+=travel;
 }
}
export function normalizeTilt(g:number){
  return Math.sign(g)*smooth(.047,.395,abs(g));
}

