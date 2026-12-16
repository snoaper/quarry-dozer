import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {PI, sin,cos} from './simulation';
// Static subassemblies share a single vertex-coloured draw call.
const cube=new T.BoxGeometry().toNonIndexed(),round=new RoundedBoxGeometry(1,1,1,1,.1);
const geomCache=new Map<string,T.BufferGeometry>();
function cached(key:string,fn:()=>T.BufferGeometry){if(!geomCache.has(key)){let g=fn();geomCache.set(key,g.index?g.toNonIndexed():g)}return geomCache.get(key)!}
const v=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),col=new T.Color(),up=new T.Vector3(0,1,0);
export class Batch {
 ps:number[]=[];cs:number[]=[];
 geo(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,l:number,c:any,rx:any=0,ry=0,rz=0){
   if(typeof rx==='number')q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));else q.copy(rx);
   m.makeRotationFromQuaternion(q).scale(v.set(w,h,l)).setPosition(x,y,z);
   col.set(c);
   let pos=g.getAttribute('position');
   for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i).applyMatrix4(m);
     this.ps.push(v.x,v.y,v.z);this.cs.push(col.r,col.g,col.b);
   }
 }
 box(x:number,y:number,z:number,w:number,h:number,l:number,c:any,rx=0,ry=0,rz=0){this.geo(cube,x,y,z,w,h,l,c,rx,ry,rz)}
 soft(x:number,y:number,z:number,w:number,h:number,l:number,c:any,rx=0,ry=0,rz=0){this.geo(round,x,y,z,w,h,l,c,rx,ry,rz)}
 cyl(x:number,y:number,z:number,r:number,h:number,c:any,rx=0,rz=0,n=12,taper=1){
   this.geo(cached('c'+n+','+taper,()=>new T.CylinderGeometry(taper,1,1,n)),x,y,z,r,h,r,c,rx,0,rz)
 }
 rock(x:number,y:number,z:number,w:number,h:number,l:number,c:any,rx=0,ry=0,rz=0,detail=0){
   this.geo(cached('r'+detail,()=>new T.DodecahedronGeometry(1,detail)),x,y,z,w,h,l,c,rx,ry,rz)
 }
 beam(a:number[],b:number[],w:number,c:any,d=w){
   const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);let h=axis.length();
   this.geo(cube,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,d,c,q.setFromUnitVectors(up,axis.normalize()))
 }
 tri(a:number[],b:number[],c:number[],tint:any){this.ps.push(...a,...b,...c);col.set(tint);for(let j=0;j<3;j++)this.cs.push(col.r,col.g,col.b)}
 mesh(lit=true){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(this.ps,3));g.setAttribute('color',new T.Float32BufferAttribute(this.cs,3));
   if(lit)g.computeVertexNormals();
   this.ps=[];this.cs=[];
   return new T.Mesh(g,lit?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 }
}
export function makeDozer(){
 const group=new T.Group(),b=new Batch(),lit=new Batch();
 const Y=0xffb400,H=0xffd034,S=0xd87b12,K=0x202935,D=0x303c49,G=0x586579,M=0x94a7b3,L=0xc8d7db,W=0xfff9d1;
 // Belly, crawler belts, sprockets, idlers and bogies.
 b.soft(0,.92,0,2.38,.95,3.8,K);
 for(const side of [-1,1]){
   const x=side*1.41;
   b.box(x,.78,0,.91,1.35,2.97,K);
   b.box(x+side*.06,.75,0,.94,.87,3.1,D);
   // The rail ends inside the idlers, behind their visible yellow faces.
   b.box(x+side*.084,.91,0,.91,.42,2.55,S);
   for(let z of [-1.46,1.46]){
     b.cyl(x,.78,z,.68,.94,K,0,PI/2,24);
     b.cyl(x+side*.435,.78,z,.55,.13,G,0,PI/2,16);
     b.cyl(x+side*.50,.78,z,.45,.12,Y,0,PI/2,16);
     b.cyl(x+side*.56,.78,z,.25,.13,S,0,PI/2,12);
     b.cyl(x+side*.63,.78,z,.14,.08,D,0,PI/2,8);
     for(let i=0;i<8;i++)b.cyl(x+side*.578,.78+.34*sin(i*PI/4),z+.34*cos(i*PI/4),.049,.039,K,0,PI/2,6);
   }
   for(let i=-1;i<=1;i++){
     b.cyl(x+side*.485,.51,i*.636,.32,.16,K,0,PI/2);
     b.cyl(x+side*.59,.51,i*.636,.215,.1,G,0,PI/2);
     b.cyl(x+side*.65,.51,i*.636,.111,.08,M,0,PI/2,8);
   }
   b.box(x,1.64,.01,1.13,.14,3.78,S);
   b.box(x,1.755,.01,1.11,.09,3.835,Y);
   b.box(x,1.815,.32,.63,.03,1.45,D);
   for(let j=0;j<8;j++)b.box(x,1.84,-.28+j*.17,.58,.02,.055,G);
 }
 b.soft(0,1.84,.06,2.42,.51,3.96,Y);
 b.soft(0,2.29,-1.15,2.08,.94,2.16,Y);
 b.soft(0,2.745,-1.21,2.12,.18,2.06,H);
 // Radiator, two work lamps and side grilles.
 b.soft(0,2.215,-2.208,1.67,.88,.12,K);
 for(let i=0;i<8;i++)b.box(0,1.91+i*.089,-2.277,1.46,.036,.035,G);
 b.box(0,2.24,-2.31,.45,.31,.06,Y);
 for(let s of [-1,1]){
  b.soft(s*.83,2.756,-2.065,.51,.366,.36,K);
  lit.soft(s*.83,2.762,-2.256,.38,.223,.035,W);
  b.box(s*1.046,2.3,-1.17,.045,.58,1.35,S);
  for(let i=0;i<9;i++)b.box(s*1.073,2.33,-1.7+i*.135,.038,.39,.066,D,-.15);
  b.box(s*1.11,2.02,-1.36,.06,.12,1.61,K);
 }
 // Cab has faceted blue glass, reflections, door posts and a two-layer roof.
 b.soft(0,2.265,.902,2.35,.86,2.18,Y);
 b.soft(0,3.217,.815,2.2,1.8,1.98,K);
 // One pane with adjoining colour bands. Nested panes shimmer at grazing angles.
 for(const [lo,hi,tint] of [[2.635,3.009,0x235274],[3.009,3.644,0x387897],[3.644,4.005,0x599bb8]]){
   b.box(0,(lo+hi)/2,.81,2.254,hi-lo,2.03,tint);
 }
 for(let s of [-1,1]){
   for(let z of [-.168,1.804]){
     b.box(s*1.079,3.29,z,.15,1.65,.16,K);
     b.box(s*1.11,3.31,z,.111,1.65,.085,Y);
   }
   b.box(s*1.145,3.30,1.12,.08,1.47,.098,K);
   b.box(s*1.175,2.51,.85,.063,.078,.35,D);
   b.box(s*1.153,2.67,.82,.09,.12,2.04,K);
   b.box(s*.645,3.39,-.218,.064,1.27,.028,0x6ab6ca,0,0,-.32);
   b.box(s*1.14,3.38,.24,.028,1.27,.11,0x72b5c9,.35);
   b.beam([s*1.16,3.87,-.09],[s*1.55,3.8,-.25],.08,K);
   b.soft(s*1.56,3.58,-.265,.24,.55,.16,K);
   b.box(s*1.56,3.58,-.165,.17,.42,.019,M);
   // rear safety rails, taillights and steps
   b.box(s*1.45,2.08,1.41,.56,.63,.71,Y);
   b.box(s*1.47,2.13,1.789,.485,.32,.1,K);
   lit.box(s*1.47,2.13,1.855,.35,.167,.055,0xff4332);
   for(let j=0;j<2;j++)b.box(s*1.68,2.31,.13+j*.81,.072,1,.072,K);
   b.box(s*1.68,2.81,.535,.075,.075,.895,K);
   b.box(s*.715,4.27,-.344,.51,.29,.26,K);lit.box(s*.715,4.27,-.484,.41,.186,.036,W);
 }
 b.box(0,3.301,1.84,.088,1.48,.06,K);
 b.soft(0,4.071,.81,2.64,.212,2.43,K);
 b.soft(0,4.205,.81,2.73,.226,2.5,Y);
 b.soft(0,4.317,.81,2.44,.09,2.25,H);
 b.cyl(0,4.41,1.32,.238,.115,K);
 b.cyl(0,4.71,1.32,.153,.045,H);
 // exhaust and air intake
 b.cyl(-.76,3.13,-.78,.185,.73,D);b.cyl(-.76,3.58,-.78,.112,.44,K);
 b.cyl(-.76,3.816,-.83,.113,.195,K,-.6);
 b.cyl(.723,2.985,-.8,.164,.379,K);b.cyl(.723,3.209,-.8,.238,.12,D,0,0,12,.76);
 b.soft(0,1.694,2.019,2.55,1.022,.475,Y);
 b.box(0,1.812,2.266,2.17,.43,.042,K);
 for(let i=-3;i<=3;i++)b.box(i*.29,1.813,2.297,.14,.443,.026,H,0,0,i===0?0:Math.sign(i)*.45);
 b.box(0,1.17,2.24,1.255,.245,.39,D);b.box(0,1.35,2.37,.35,.19,.3,G);
 const blade=new Batch(),pivot=new T.Vector3(0,.83,.08);
 const cylinders: {part:T.Mesh,top:T.Vector3,foot:T.Vector3}[]=[];
 for(const s of [-1,1]){
   blade.beam([s*2.065,.83,.08],[s*2.105,.78,-3.16],.21,Y,.275);
   b.cyl(s*2.06,.83,.08,.225,.27,D,0,PI/2);
   b.cyl(s*2.2,.83,.08,.126,.086,M,0,PI/2,8);
   b.cyl(s*1.264,2.43,-2.051,.174,.47,K,0,PI/2);
   blade.cyl(s*1.775,1.45,-3.068,.17,.34,D,0,PI/2);
   const ram=new Batch();
   ram.cyl(0,.5,0,.081,.99,L,0,0,10);
   ram.cyl(0,.276,0,.141,.56,Y,0,0,10);
   ram.cyl(0,.564,0,.153,.065,D,0,0,10);
   const part=ram.mesh();
   part.material.side=T.FrontSide;part.castShadow=true;
   group.add(part);
   cylinders.push({part,top:new T.Vector3(s*1.328,2.43,-2.051),foot:new T.Vector3(s*1.775,1.45,-3.068).sub(pivot)});
 }
 // A continuous curved steel mouldboard. Each pair of neighbouring facets shares an edge.
 const profile=(i:number,back:boolean)=>[.182+i*1.662/8,-3.38+.232*sin(i*PI/8)+(back?.106:-.106)];
 for(let i=0;i<8;i++){
   for(const back of [false,true]){
     const a=profile(i,back),z=profile(i+1,back),w=back?-2.38:2.38;
     blade.tri([-w,...a],[-w,...z],[w,...a],Y);
     blade.tri([w,...a],[-w,...z],[w,...z],Y);
   }
 }
 blade.box(0,1.865,-3.408,4.96,.135,.279,H);
 blade.box(0,.217,-3.44,4.986,.308,.162,G,.29);
 blade.box(0,.081,-3.503,5.015,.084,.202,L,.29);
 for(let i=-6;i<=6;i++)blade.cyl(i*.367,.237,-3.528,.054,.055,L,PI/2,0,6);
 for(const s of [-1,1]){
  blade.box(s*2.402,1.003,-3.313,.154,1.77,.448,S);
  blade.box(s*2.418,1.003,-3.57,.173,1.776,.125,H);
  for(let i=0;i<3;i++)blade.box(s*(.31+i*.728),1.04,-3.032,.128,1.521,.263,S);
 }
 const body=b.mesh(),tool=blade.mesh(),lamps=lit.mesh(false);
 for(const mesh of [body,tool]){
   mesh.material.side=T.FrontSide;mesh.material.shadowSide=T.BackSide;
   mesh.castShadow=true;mesh.receiveShadow=true;
 }
 lamps.material.side=T.FrontSide;
 tool.geometry.translate(0,-pivot.y,-pivot.z);tool.position.copy(pivot);
 group.add(body,lamps,tool);
 const end=new T.Vector3();
 function lift(radians:number){
   tool.rotation.x=radians;
   for(const {part,top,foot} of cylinders){
     end.copy(foot).applyQuaternion(tool.quaternion).add(pivot).sub(top);
     part.position.copy(top);part.scale.y=end.length();
     part.quaternion.setFromUnitVectors(up,end.normalize());
   }
 }
 lift(0);
 const n=34,length=5.84+2*PI*.72,pad=new T.InstancedMesh(new T.BoxGeometry(1.05,.132,length/n*.91),new T.MeshLambertMaterial({color:0x303744}),2*n);
 const ridge=new T.InstancedMesh(new T.BoxGeometry(1.069,.074,.073),new T.MeshLambertMaterial({color:0x58606a}),2*n);
 group.add(pad,ridge);
 const dummy=new T.Object3D();
 function roll(dist:number,heading:number){
 for(let side of [-1,1])for(let i=0;i<n;i++){
   let u=((i*length/n+dist-side*heading*1.41)%length+length)%length,y,z,a;
   if(u<2.92){z=1.46-u;y=1.5;a=0}
   else if(u<2.92+PI*.72){a=-(u-2.92)/.72;z=-1.46+.72*sin(a);y=.78+.72*cos(a)}
   else if(u<5.84+PI*.72){a=-PI;z=-1.46+(u-2.92-PI*.72);y=.06}
   else {a=-PI-(u-5.84-PI*.72)/.72;z=1.46+.72*sin(a);y=.78+.72*cos(a)}
   const idx=i+(side===1?n:0);
   dummy.position.set(side*1.41,y,z);dummy.rotation.x=a;dummy.updateMatrix();pad.setMatrixAt(idx,dummy.matrix);
   dummy.translateY(.078);dummy.updateMatrix();ridge.setMatrixAt(idx,dummy.matrix);
 }
 pad.instanceMatrix.needsUpdate=ridge.instanceMatrix.needsUpdate=true;
 }
 roll(0,0);
 const beacon=new T.Mesh(new T.CylinderGeometry(.151,.181,.255,10),new T.MeshBasicMaterial({color:0xffdd51}));beacon.position.set(0,4.567,1.32);group.add(beacon);
 return {group,roll,beacon,lift,tool};
}
