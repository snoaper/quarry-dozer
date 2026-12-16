import * as T from 'three';
import {abs,min,max,cos,sin,stone,sand,route,lake,smooth,waterY} from './simulation';
import {Soil,HALF,STEP,N,gridX,gridZ} from './soil';

// A coarse tile is 28 cells wide. Only the cells touched by the cutting edge
// need the full grid. Adjacent triangles share all border vertices.
const TILES=6, COARSE=28, FINE=COARSE*3, STRIDE=FINE+1;
const swatch=new T.Color();
function colorAt(x:number,z:number,c:T.Color){
 const r=route(x,z),s=sand(x,z),k=stone(x,z),d=lake(x,z);
 const hash=sin(x*42.118+z*13.172)*3253.741,noise=hash-Math.floor(hash);
 c.set(0xd8a16b).lerp(swatch.set(0xb67850),.45*(.5+.5*sin(.14*x)*cos(.083*z)));
 c.lerp(swatch.set(0xf0c78a),1-smooth(5,8.5,r));
 c.lerp(swatch.set(0xe4ad73),.53*(1-smooth(.5,1.7,abs(r-2.6))));
 c.lerp(swatch.set(0xffd35e),1-smooth(.78,1.13,s));
 c.lerp(swatch.set(0x899097),1-smooth(.79,1.19,k));
 c.lerp(swatch.set(0xeecf8c),1-smooth(1.05,1.23,d));
 c.lerp(swatch.set(0x73c6ac),1-smooth(.88,1.01,d));
 return c.multiplyScalar(.925+.135*noise+.04*sin(x*.45+z*.3));
}

class Tile {
 geo=new T.BufferGeometry();
 pos=new T.BufferAttribute(new Float32Array(STRIDE*STRIDE*3),3).setUsage(T.DynamicDrawUsage);
 tint=new T.BufferAttribute(new Uint8Array(STRIDE*STRIDE*3),3,true).setUsage(T.DynamicDrawUsage);
 original:Uint8Array;
 index=new T.BufferAttribute(new Uint16Array(FINE*FINE*6),1).setUsage(T.DynamicDrawUsage);
 refined=new Uint8Array(COARSE*COARSE);
 remesh=true;lo=Infinity;hi=-1;paint=new T.Color();
 constructor(public soil:Soil,public x0:number,public z0:number,mat:T.Material,scene:T.Scene){
  const normal=new Int8Array(STRIDE*STRIDE*3);
  for(let z=0;z<STRIDE;z++)for(let x=0;x<STRIDE;x++){
    const vertex=z*STRIDE+x,idx=(z+z0)*N+x+x0,u=gridX(idx),v=gridZ(idx);
    this.pos.setXYZ(vertex,u,soil.bed[idx],v);
    normal[vertex*3+1]=127;
    if(x%3===0&&z%3===0){
      const c=colorAt(u,v,this.paint);
      this.tint.setXYZ(vertex,min(1,c.r),min(1,c.g),min(1,c.b));
    }
  }
  // Subdivision must not change the colour of the uncut shoulders. Interpolate
  // in the original coarse triangles rather than sampling new random colours.
  const bytes=this.tint.array as Uint8Array;
  for(let z=0;z<STRIDE;z++)for(let x=0;x<STRIDE;x++){
    if(x%3===0&&z%3===0)continue;
    const a=min(FINE-3,x-x%3),b=min(FINE-3,z-z%3),u=x-a,v=z-b;
    for(let k=0;k<3;k++){
      const i=(b*STRIDE+a)*3+k,j=i+9*STRIDE;
      const total=u+v<=3?bytes[i]*(3-u-v)+bytes[i+9]*u+bytes[j]*v:
        bytes[j+9]*(u+v-3)+bytes[i+9]*(3-v)+bytes[j]*(3-u);
      bytes[(z*STRIDE+x)*3+k]=Math.round(total/3);
    }
  }
  this.original=bytes.slice();
  this.geo.setAttribute('position',this.pos);this.geo.setAttribute('color',this.tint);
  this.geo.setAttribute('normal',new T.BufferAttribute(normal,3,true));
  this.geo.setIndex(this.index);this.rebuild();
  this.geo.boundingSphere=new T.Sphere(new T.Vector3((x0+FINE/2)*STEP-HALF,8,(z0+FINE/2)*STEP-HALF),42);
  const surface=new T.Mesh(this.geo,mat);surface.receiveShadow=true;surface.name='quarry floor';scene.add(surface);
 }
 set(x:number,z:number){
  const idx=(z+this.z0)*N+x+this.x0,i=z*STRIDE+x,u=gridX(idx),v=gridZ(idx),a=this.soil.change[idx];
  this.pos.setY(i,this.soil.bed[idx]+a);
  const c=this.paint.fromArray(this.original,i*3).multiplyScalar(1/255);
  if(abs(a)>.001){
   const k=stone(u,v),s=sand(u,v);
   const cut=k<1?0x667382:s<1?0xd89a37:0xad673b;
   const loose=k<1?0x95969b:s<1?0xffc549:0xcf7a37;
   swatch.set(a<0?cut:loose).multiplyScalar(.98+.07*sin(u*13.47+v*5.01));
   c.lerp(swatch,smooth(0,.32,abs(a))*.86);
  }
  this.tint.setXYZ(i,min(1,c.r),min(1,c.g),min(1,c.b));
 }
 change(x:number,z:number){
   this.set(x,z);
   this.lo=min(this.lo,z*STRIDE+x);this.hi=max(this.hi,z*STRIDE+x);
   for(let j=max(0,Math.floor((z-1)/3));j<=min(COARSE-1,Math.floor(z/3));j++)
    for(let i=max(0,Math.floor((x-1)/3));i<=min(COARSE-1,Math.floor(x/3));i++){
     const k=j*COARSE+i;if(!this.refined[k]){this.refined[k]=1;this.remesh=true}
    }
 }
 rebuild(){
  const indices=this.index.array;let k=0;
  function tri(a:number,b:number,c:number){indices[k++]=a;indices[k++]=b;indices[k++]=c}
  function quad(a:number,s:number){
   const b=a+STRIDE*s,c=b+s,d=a+s;tri(a,b,d);tri(b,c,d);
  }
  function edge(center:number,a:number,d:number,fine:boolean){
   if(fine){tri(center,a,a+d);tri(center,a+d,a+2*d);tri(center,a+2*d,a+3*d)}
   else tri(center,a,a+3*d);
  }
  for(let z=0;z<COARSE;z++)for(let x=0;x<COARSE;x++){
   const a=z*3*STRIDE+x*3,i=z*COARSE+x;
   if(this.refined[i]){
     for(let j=0;j<3;j++)for(let h=0;h<3;h++)quad(a+j*STRIDE+h,1);
   }else{
    const west=x===0||!!this.refined[i-1],east=x===COARSE-1||!!this.refined[i+1];
    const north=z===0||!!this.refined[i-COARSE],south=z===COARSE-1||!!this.refined[i+COARSE];
    if(!west&&!east&&!north&&!south){quad(a,3);continue}
    const ctr=a+2*STRIDE+1;
    edge(ctr,a,STRIDE,west);edge(ctr,a+3*STRIDE,1,south);
    edge(ctr,a+3*STRIDE+3,-STRIDE,east);edge(ctr,a+3,-1,north);
   }
  }
  this.geo.setDrawRange(0,k);this.index.needsUpdate=true;this.remesh=false;
 }
 flush(){
   if(this.remesh)this.rebuild();
   if(this.hi<0)return;
   for(const a of [this.pos,this.tint]){
     a.clearUpdateRanges();a.needsUpdate=true;
     a.addUpdateRange(this.lo*3,(this.hi-this.lo+1)*3);
   }
   this.hi=-1;this.lo=Infinity;
 }
}

// Tread marks are painted into the ground shader, so no transparent plates
// intersect the ground, move above a trench or fight for the same depth.
class TreadPaint {
 canvas=document.createElement('canvas');
 ctx:CanvasRenderingContext2D;texture:T.CanvasTexture;
 center=new T.Vector2();
 list:{x:number,z:number,h:number}[]=[];dirty=false;
 constructor(material:T.MeshLambertMaterial){
   this.canvas.width=this.canvas.height=512;this.ctx=this.canvas.getContext('2d')!;
   this.texture=new T.CanvasTexture(this.canvas);this.texture.flipY=false;
   material.onBeforeCompile=shader=>{
     shader.uniforms.treads={value:this.texture};shader.uniforms.centerXZ={value:this.center};
     shader.vertexShader='varying vec2 worldXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nworldXZ=position.xz;');
     shader.fragmentShader='varying vec2 worldXZ; uniform sampler2D treads; uniform vec2 centerXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 markUV = (worldXZ-centerXZ)/56.0+0.5;
      float mark=texture2D(treads,markUV).a;
      vec2 rel=abs(markUV-0.5);
      mark*=1.-smoothstep(.42,.49,max(rel.x,rel.y));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.58,.50,.42),mark);`);
   };
 }
 stamp(x:number,z:number,h:number){
   this.list.push({x,z,h});if(this.list.length>88)this.list.shift();this.dirty=true;
 }
 clear(){this.list=[];this.dirty=true}
 draw(x:number,z:number){
   if(!this.dirty)return;this.dirty=false;
   this.center.set(Math.round(x/4)*4,Math.round(z/4)*4);
   const ctx=this.ctx;ctx.clearRect(0,0,512,512);ctx.fillStyle='#fff';
   for(let i=0;i<this.list.length;i++){
    const p=this.list[i];ctx.save();ctx.translate(256+(p.x-this.center.x)*512/56,256+(p.z-this.center.y)*512/56);
    ctx.rotate(p.h);ctx.globalAlpha=.83*min(1,(i+1)/9);
    for(const side of [-1,1])ctx.fillRect(side*1.41*512/56-4.4,-1.31,8.8,2.62);
    ctx.restore();
   }
   this.texture.needsUpdate=true;
 }
}
export function terrain(scene:T.Scene,soil:Soil){
 const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
 const marks=new TreadPaint(mat),tiles:Tile[]=[];
 for(let z=0;z<TILES;z++)for(let x=0;x<TILES;x++)tiles.push(new Tile(soil,x*FINE,z*FINE,mat,scene));
 function update(x:number,z:number){
   if(soil.dirty.size){
    const changed=new Set<Tile>();
    for(const i of soil.dirty){
     const u=i%N,v=Math.floor(i/N);
     for(let tz=max(0,Math.floor((v-1)/FINE));tz<=min(TILES-1,Math.floor(v/FINE));tz++)
      for(let tx=max(0,Math.floor((u-1)/FINE));tx<=min(TILES-1,Math.floor(u/FINE));tx++){
        const tile=tiles[tz*TILES+tx];
        tile.change(u-tile.x0,v-tile.z0);changed.add(tile);
      }
    }
    for(const t of changed)t.flush();
    soil.dirty.clear();
   }
   marks.draw(x,z);
 }
 return {marks,update};
}

// Glints are mipmapped into the water itself. Vertex opacity softens the
// shallow shoreline, avoiding a hard depth discontinuity as the camera moves.
export function pond(scene:T.Scene,soil:Soil,rand:()=>number){
 const tex=document.createElement('canvas');tex.width=tex.height=1024;
 const ctx=tex.getContext('2d')!;ctx.fillStyle='#24bad0';ctx.fillRect(0,0,1024,1024);
 const colors=['#a3f2f5','#71dfee','#c0fbff','#49cdda'];
 for(let i=0;i<580;i++){
   let x=32+80*(rand()-.5),z=-26+97*(rand()-.5);
   if(lake(x,z)<.942){
     const w=.45+rand()*2.74,d=.05+rand()*.16;
     ctx.fillStyle=colors[Math.floor(rand()*4)];
     ctx.save();ctx.translate(512+(x-32)*10.24,512+(z+26)*8.192);ctx.rotate(-.13*rand());
     ctx.fillRect(-w*5.12,-d*4.096,w*10.24,d*8.192);ctx.restore();
   }
 }
 const map=new T.CanvasTexture(tex);map.colorSpace=T.SRGBColorSpace;map.flipY=false;
 const geo=new T.PlaneGeometry(100,125,72,90);geo.rotateX(-Math.PI/2);
 const p=geo.attributes.position,rgba=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++){
   const h=soil.surface(p.getX(i)+32,p.getZ(i)-26);
   const fade=smooth(waterY+.025,waterY-.175,h);
   rgba.set([1,1,1,fade],i*4);
 }
 geo.setAttribute('color',new T.BufferAttribute(rgba,4));
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,opacity:.84,depthWrite:false}));
 mesh.position.set(32,waterY,-26);mesh.name='pond';scene.add(mesh);
 return (time:number)=>{map.offset.set(.005*sin(time*.61),.004*cos(time*.72))};
}

