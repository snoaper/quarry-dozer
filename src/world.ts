import * as T from 'three';
import {Batch} from './dozer';
import {debris} from './debris';
import {terrain,pond} from './terrain';
import {Soil} from './soil';
import {sin,cos,hypot,PI,abs,max,min,smooth,rng,stone,sand,route,height,lake,waterY,clamp} from './simulation';

export function quarry(scene:T.Scene,soil:Soil){
 const rand=rng(126743), choose=(a:any[])=>a[Math.floor(rand()*a.length)];
 const sky=new T.Mesh(new T.SphereGeometry(554,36,22),new T.ShaderMaterial({
  uniforms:{},side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 v; void main(){v=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
  fragmentShader:`varying vec3 v;
    void main(){vec3 dir=normalize(v);float h=clamp(dir.y,0.,1.);
    vec3 col=mix(vec3(.86,.95,.97),vec3(.27,.75,.98),smoothstep(0.,.32,h));
    col=mix(col,vec3(.045,.41,.88),smoothstep(.19,.7,h));
    gl_FragColor=vec4(col,1.);}`
 }));
 sky.frustumCulled=false;sky.renderOrder=500;scene.add(sky);scene.fog=new T.Fog(0xffeed4,64,365);
 const ground=terrain(scene,soil),waves=pond(scene,soil,rand);
 const stuff=debris(scene,soil),c=new T.Color();
 const b=new Batch(),clouds=new Batch(),back=new Batch();
 // Quarried sandstone benches with broken cap rock and visible strata.
 function point(side:number,x:number,h:number,z:number){
   return [[x,h,z],[-z,h,x],[-x,h,-z],[z,h,-x]][side];
 }
 for(let side=0;side<4;side++){
   for(let level=0;level<4;level++){
    let prev:number[][]=[];
    for(let i=0;i<=36;i++){
      const x=-234+i*13,depth=162+level*13+rand()*4+3*sin(i*.88);
      const y=8+level*9.5+2*sin(.45*i+side);
      const top=y+9.7+rand()*3+(level===3?4*sin(.86*i)+rand()*6:0);
      const row=[point(side,x,y-5,depth),point(side,x+.5,y+3,depth+.9),point(side,x,y+4.4,depth+1.3),point(side,x,top-1.6,depth+2.6),point(side,x,top,depth+3.4),point(side,x,top-.5,depth+21)];
      if(i){
       const palette=[0xac6145,0xce8056,0xc57348,0xe89c61,0xf2bb79];
       const tint=.84+rand()*.25;
       for(let j=0;j<5;j++){
         c.set(palette[j]).multiplyScalar(tint*(1-level*.026));
         b.tri(prev[j],prev[j+1],row[j],c);b.tri(prev[j+1],row[j+1],row[j],c);
       }
      }
      prev=row;
      if(level===3&&rand()<.78){
        const [px,py,pz]=point(side,x,top-1,depth+6);
        for(let j=0;j<3;j++){
          let h=4+rand()*10,tx=px+rand()*7,tz=pz+rand()*7;
          b.cyl(tx,py+h*.22,tz,h*.06,h*.56,0x714834,0,0,6);
          b.cyl(tx,py+h*.54,tz,h*.32,h*.82,choose([0x47754f,0x276359,0x598457]),0,0,7,0);
          b.cyl(tx,py+h*.8,tz,h*.239,h*.72,0x4e8961,0,0,7,0);
        }
      }
    }
   }
   for(let i=0;i<15;i++){
     let [x,y,z]=point(side,-265+i*37,0,259+rand()*27);
     let h=56+rand()*33;
     back.cyl(x,.5*h,z,44+rand()*40,h,choose([0x938e99,0xa58475,0xa79991]),0,0,7,.21);
   }
   // High perimeter markers signal where the automatic turn begins.
   for(let i=-147;i<=147;i+=14){
     let [x,_,z]=point(side,i,0,152),y=height(x,z);
     b.box(x,y+.9,z,.28,2.52,.28,0x34333c);
     b.box(x,y+1.97,z,.34,.41,.34,0xffd047);
     b.box(x,y+1.47,z,.34,.2,.34,0xfff6dc);
   }
 }
 scene.add(back.mesh());
 for(let i=0;i<25;i++){
   let a=i*2.4,r=275+rand()*63,y=63+rand()*85;
   for(let j=-2;j<=2;j++){
    const u=a+j*.047;
    clouds.rock(sin(u)*r,y+(2-abs(j))*4,cos(u)*r,15+rand()*8,8+rand()*5,18+rand()*12,choose([0xffffff,0xfffefa,0xf4faff]),.1,u,.07);
   }
 }
 const cloud=clouds.mesh(false);cloud.material.fog=false;scene.add(cloud);
 // Lattice conveyors, gravel hopper, feeder and silos beyond the drivable boundary.
 function works(cx:number,z:number,sign:number){
   const X=(x:number)=>cx+x*sign;
   const dark=0x30475b,steel=0x536071,orange=0xe65521,gold=0xffac20;
   for(let j=0;j<2;j++){
     let x=X(15+j*11);
     for(const a of [-1,1])for(const f of [-1,1])b.box(x+a*3.1,17,z+f*3.1,.78,21,.78,dark);
     b.cyl(x,24,z,1.13,8,steel,0,0,12,4.35);
     b.cyl(x,31.5,z,4.96,7,0xe3dbbe,0,0,16);
     b.cyl(x,41.5,z,4.96,5,0xe3dbbe,0,0,16);
     b.cyl(x,37,z,4.96,4,orange,0,0,16);
     b.cyl(x,44.9,z,5.23,2,steel,0,0,16,.21);
     for(let k=0;k<4;k++)b.cyl(x,28+k*5,z,5.16,.33,dark,0,0,16);
     b.box(x-1.8,29,z-4.9,.26,32,.26,dark);b.box(x-.61,29,z-4.9,.26,32,.26,dark);
     for(let k=0;k<28;k++)b.box(x-1.21,16+k,z-4.9,1.21,.16,.16,steel);
   }
   const zz=z-Math.sign(z)*7;
   for(let i=0;i<=5;i++){
     let x=X(-59+i*12),y=15+i*4.5;
     for(let f of [-1,1]){
       let p=zz+f*1.98;
       b.box(x,(8+y)*.5,p,.7,y-8,.7,dark);
       if(i!==5){
        b.beam([x,10,p],[X(-47+i*12),y+4,p],.41,steel);
        b.beam([x,y,p],[X(-47+i*12),10,p],.41,steel);
        for(let j=0;j<4;j++)b.beam([X(-59+i*12+3*j),y+1.125*j+(j%2?3:0),p],[X(-56+i*12+3*j),y+1.125*(j+1)+(j%2?0:3),p],.435,orange);
       }
     }
   }
   for(let f of [-1,1])for(let dy of [0,3])b.beam([X(-60),15+dy,zz+f*2],[X(5),39.38+dy,zz+f*2],.59,gold);
   b.beam([X(-60),16,zz],[X(5),40.38,zz],.96,dark,3.8);
   for(let a of [-1,1])for(let f of [-1,1])b.box(X(4+a*4.5),24,zz+f*4,.94,34,.94,dark);
   b.box(X(4),41,zz,13,9,10,orange);b.box(X(4),45.9,zz,14,.91,11,steel);
   b.box(X(4),42.2,zz,13.36,2.1,10.4,0x28455a);
   b.cyl(X(4),34,zz,2,6,gold,0,0,8,2.67);
 }
 works(96,164,1);works(-46,-164,-1);works(-90,164,-1);
 // Loose scree, gravel and tufts. The surface height drives traversal even on steep slopes.
 const rubble=[0x636e7b,0x87919b,0x9ca1a5,0x515e72,0x707681];
 for(let i=0;i<1200;i++){
   let x=rand()*300-150,z=rand()*300-150;
   if(lake(x,z)<1||hypot(x,z-26)<6)continue;
   const y=height(x,z),r=route(x,z);
   const s=(.06+rand()**3*.49)*(r<5?.45:1);
   stuff.rock(x,y+.026,z,s,s*.48,s*.76,stone(x,z)<1?choose(rubble):choose([0xa46e49,0xc89059,0xeaba7c,0xcc965c]),rand(),rand()*6);
 }
 for(let i=0;i<315;i++){
   let x=46+rand()*92,z=-134+rand()*98;
   if(stone(x,z)>.96||lake(x,z)<1)continue;
   const s=.26+rand()**2*1.98;
   stuff.rock(x,height(x,z)-.07,z,s,s*.47,s*.78,choose(rubble),rand()*.18,rand()*6,rand()*.27);
 }
 for(let i=0;i<240;i++){
   const a=rand()*PI*2,r=1.03+rand()*.22,x=32+cos(a)*r*36,z=-26+sin(a)*r*46;
   if(lake(x,z)<.99||route(x,z)<4)continue;
   let y=height(x,z),s=.26+rand()*.85;
   if(i%4===0)stuff.rock(x,y,z,s*1.4,s*.71,s,choose(rubble),.1,a);
   else for(let j=-1;j<2;j++)b.cyl(x+j*.17,y+s*.29,z+rand()*.2,.118,.91*s,choose([0x879331,0x729344,0x94b951]),.22,j*-.23,4,.02);
 }
 // Construction cones at the track entrance.
 const cone=stuff.cone;
 for(let i=0;i<7;i++){cone(-7-i*2.24,21-i*4.4);cone(5.1+i*.36,19-i*2.35)}
 for(let i=0;i<6;i++)cone(-5+i*2.4,33+sin(i)*.45);
 for(let i=0;i<85;i++){let x=rand()*20-10,z=rand()*20+16;if(hypot(x,z-26)<3)continue;
   stuff.rock(x,height(x,z),z,.077+rand()*.137,.047+rand()*.039,.067+rand()*.124,choose([0xbf844b,0xe1b579,0xf7d49e]),.15,rand()*5);}
 // A handful of loose stones just beyond the starting line give immediate feedback.
 for(let i=0;i<22;i++){
   const x=(rand()-.5)*4.12,z=15+(rand()-.5)*3.9,r=.145+rand()*.32;
   stuff.rock(x,0,z,r,r*(.58+.32*rand()),r*.84,choose([0x986039,0xb87441,0x9d7159,0x8c8276,0xc3894b]),.35,rand()*6,.22);
 }
 const objects=stuff.build();
 const scenery=b.mesh();scenery.name='quarry walls and equipment';scene.add(scenery);
 return {
   objects,marks:ground.marks,
   update(time:number,x:number,z:number){waves(time);ground.update(x,z);cloud.rotation.y=time*.0011},
   reset(){soil.reset();objects.reset();ground.marks.clear()}
 };
}
