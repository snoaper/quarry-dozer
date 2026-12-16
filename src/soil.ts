import {abs,clamp,cos,height,max,min,sin,smooth,waterY,stone,sand,ease} from './simulation.ts';

// Three fine intervals per two-metre terrain cell. The renderer and simulation use
// exactly the same corner heights, diagonals and soil offsets.
export const HALF=168, STEP=2/3, CELLS=504, N=CELLS+1, BLADE=3.48, HALF_BLADE=2.49;
export const gridX=(i:number)=>(i%N)*STEP-HALF;
export const gridZ=(i:number)=>Math.floor(i/N)*STEP-HALF;
function interp(grid:Float32Array,i:number,u:number,v:number,s=1){
 const j=i+s*N;
 return u+v<=1?grid[i]*(1-u-v)+grid[i+s]*u+grid[j]*v:
   grid[j+s]*(u+v-1)+grid[i+s]*(1-v)+grid[j]*(1-u);
}
const base=new Float32Array(N*N);
for(let z=0;z<N;z+=3)for(let x=0;x<N;x+=3)base[z*N+x]=height(x*STEP-HALF,z*STEP-HALF);
for(let z=0;z<N;z++)for(let x=0;x<N;x++){
 if(z%3===0&&x%3===0)continue;
 const a=min(CELLS-3,x-x%3),b=min(CELLS-3,z-z%3);
 base[z*N+x]=interp(base,b*N+a,(x-a)/3,(z-b)/3,3);
}

export class Soil {
 readonly bed=base;
 readonly change=new Float32Array(N*N);
 readonly dirty=new Set<number>();
 readonly visited=new Set<number>();
 moved=0;
 surface(x:number,z:number){
  const u=clamp((x+HALF)/STEP,0,CELLS),v=clamp((z+HALF)/STEP,0,CELLS);
  const a=min(CELLS-1,Math.floor(u)),b=min(CELLS-1,Math.floor(v)),i=b*N+a;
  return interp(base,i,u-a,v-b)+interp(this.change,i,u-a,v-b);
 }
 private add(i:number,amount:number){
   this.change[i]+=amount;this.visited.add(i);this.dirty.add(i);
 }
 reset(){
   for(const i of this.visited){this.change[i]=0;this.dirty.add(i)}
   this.visited.clear();this.moved=0;
 }
 // Only the blade's leading edge transfers soil. Every cut is paired with an
 // equal deposit. Excess spills to the two shoulders instead of blocking travel.
 push(x:number,z:number,heading:number,travel:number,pressure:number){
   if(travel<=0||pressure<=0)return 0;
   const s=sin(heading),c=cos(heading);
   const cx=x+s*BLADE,cz=z-c*BLADE;
   const col=Math.round((cx+HALF)/STEP),row=Math.round((cz+HALF)/STEP);
   const cut:number[]=[],bank:number[]=[],spill:number[]=[];
   let removed=0,room=0,extra=0;
   for(let j=max(row-8,1);j<=min(row+8,CELLS-1);j++){
    for(let i=max(col-8,1);i<=min(col+8,CELLS-1);i++){
     const idx=j*N+i,dx=i*STEP-HALF-cx,dz=j*STEP-HALF-cz;
     const fwd=dx*s-dz*c,side=abs(dx*c+dz*s);
     if(side>4.5||fwd>3.9||fwd< -1.32)continue;
     const y=base[idx],delta=this.change[idx];
     // Leave the bottom of the pool intact. A push can still reach its bank.
     const dry=smooth(waterY-.1,waterY+.23,y);
     if(dry===0)continue;
     if(side<2.54 && fwd<.9){
       const bladeEdge=1-smooth(2.04,2.54,side);
       const depth=(.39+.32*(1-smooth(.8,1.1,sand(cx,cz)))+.22*(1-smooth(.76,1,stone(cx,cz))))*dry;
       const amount=max(0,delta+depth*bladeEdge)*(1-Math.exp(-5.3*travel))*pressure*
          (1-smooth(-.04,.90,fwd))*smooth(-1.32,-.64,fwd)*bladeEdge;
       if(amount>1e-6){cut.push(idx,amount);removed+=amount}
     }else if(fwd>=.9&&side<2.78){
       const cross=1-smooth(1.05,2.78,side),along=1-smooth(1.57,3.87,fwd);
       const profile=(1.76+.11*sin(.87*i+1.53*j)+.1*cos(.61*i-1.11*j))*cross*along;
       const free=max(0,profile-delta)*dry*cross*along;
       if(free>1e-6){bank.push(idx,free);room+=free}
     }else if(side>2.54&&side<4.48){
       const shape=(1-smooth(.12,1.5,abs(side-2.95)))*(1-smooth(.1,2.2,abs(fwd-.63)));
       const free=max(0,.94*shape-delta)*shape*dry;
       if(free>1e-6){spill.push(idx,free);extra+=free}
     }
    }
   }
   const actual=min(removed,room+extra);
   if(actual<1e-6)return 0;
   const mound=min(actual,room),edge=actual-mound;
   for(let n=0;n<cut.length;n+=2)this.add(cut[n],-cut[n+1]*actual/removed);
   if(mound>0)for(let n=0;n<bank.length;n+=2)this.add(bank[n],bank[n+1]*mound/room);
   if(edge>0&&extra>0)for(let n=0;n<spill.length;n+=2)this.add(spill[n],spill[n+1]*edge/extra);
   this.moved+=actual*STEP*STEP;
   return actual*STEP*STEP;
 }
}

export class Blade {
 down=false;
 position=0;
 load=0;
 worked=0;
 toggle(){this.down=!this.down}
 reset(){this.down=false;this.position=this.load=this.worked=0}
 step(dt:number,x:number,z:number,heading:number,speed:number,soil:Soil){
   this.position=clamp(this.position+(this.down?1:-1)*dt*2.35,0,1);
   const travel=speed*dt;
   const pressure=this.down?smooth(.61,.96,this.position):0;
   const moved=soil.push(x,z,heading,travel,pressure);
   this.worked+=moved;
   this.load=ease(this.load,min(1,moved/max(.001,dt*4.7)),13,dt);
 }
}

// Individual pieces are independent of the drive collider. They roll forward and
// slip around the ends of the blade, including during a pivot in place.
export type StonePiece={
 x:number,z:number,r:number,side:number,vx:number,vz:number,roll:number,spin:number,cone:boolean
};
export function loosePiece(x:number,z:number,r:number,side:number,cone=false):StonePiece{
 return {x,z,r,side,vx:0,vz:0,roll:0,spin:0,cone};
}
export function pushPiece(p:StonePiece,x:number,z:number,heading:number,speed:number,yawRate:number,depth:number,dt:number){
 const s=sin(heading),c=cos(heading);
 let dx=p.x-x,dz=p.z-z,fwd=dx*s-dz*c,side=dx*c+dz*s;
 const tip=BLADE+p.r*.74+.05;
 const advancing=speed-yawRate*side;
 const moved=depth>.74&&advancing>.005&&abs(side)<HALF_BLADE+p.r*.22&&
            fwd>tip-max(.8,advancing*dt+.13)&&fwd<=tip+.045;
 const active=moved||abs(p.vx)+abs(p.vz)>.013;
 if(!active)return false;
 const oldX=p.x,oldZ=p.z;
 if(moved){
   const drift=side*.095+p.side*.148;
   const push=max(0,tip-fwd);
   p.x+=s*push+c*drift*dt*advancing;p.z+=-c*push+s*drift*dt*advancing;
   p.vx=(s*.28+c*drift*.52)*advancing;p.vz=(-c*.28+s*drift*.52)*advancing;
 }else{
   const drag=Math.exp(-6.8*dt);
   p.x+=p.vx*dt;p.z+=p.vz*dt;
   p.vx*=drag;p.vz*=drag;
 }
 p.x=clamp(p.x,-155,155);p.z=clamp(p.z,-155,155);
 const travel=Math.hypot(p.x-oldX,p.z-oldZ);
 p.roll+=travel/max(.16,p.r);p.spin+=travel*p.side;
 return true;
}
