import * as T from 'three';
import {Batch} from './dozer';
import {pushPiece,loosePiece,Soil,type StonePiece} from './soil';
import {type Driver,abs,sin,cos,min,PI,rng} from './simulation';

type Item={body:StonePiece,x:number,z:number,ax:number,ay:number,az:number,w:number,h:number,l:number,tint:number};
export function debris(scene:T.Scene,soil:Soil){
 const random=rng(4764),rocks:Item[]=[],cones:Item[]=[];
 function rock(x:number,y:number,z:number,w:number,h:number,l:number,tint:number,ax=0,ay=0,az=0){
   const body=loosePiece(x,z,Math.max(.09,w*.84),random()*2-1);
   rocks.push({body,x,z,w,h,l,tint,ax,ay,az});
 }
 function cone(x:number,z:number){
   const body=loosePiece(x,z,.43,random()*2-1,true);
   cones.push({body,x,z,w:1,h:1,l:1,tint:0xffffff,ax:0,ay:.2,az:0});
 }
 const template=new Batch();
 template.box(0,.063,0,.82,.133,.82,0x303743);
 // Adjacent bands use flush seams, rather than wrapping two cones around each other.
 const radius=(y:number)=>.337-(y-.09)*.272;
 for(const [a,b,tint] of [[.125,.61,0xff5d18],[.61,.80,0xfff8dd],[.80,1.07,0xff5d18]]){
   template.cyl(0,(a+b)*.5,0,radius(a),b-a,tint,0,0,10,radius(b)/radius(a));
 }
 function build(){
   const mesh=template.mesh();mesh.material.side=T.FrontSide;
   const stoneMat=new T.MeshLambertMaterial({flatShading:true});
   const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),stoneMat,rocks.length);
   const bollards=new T.InstancedMesh(mesh.geometry,mesh.material,cones.length);
   stones.name='loose gravel';bollards.name='movable cones';
   stones.frustumCulled=bollards.frustumCulled=false;
   scene.add(stones,bollards);
   // Subpixel gravel vanishes smoothly in the distance instead of sparkling.
   stoneMat.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
       vec3 cameraSpace=(modelViewMatrix*instanceMatrix[3]).xyz;
       float size=length(instanceMatrix[0].xyz);
       float range=max(0.1,-cameraSpace.z);
       transformed*=smoothstep(0.0007,0.0025,size/range);`);
   };
   const color=new T.Color(),dummy=new T.Object3D();
   const groups=[[rocks,stones],[cones,bollards]] as const;
   function write(item:Item,idx:number,batch:T.InstancedMesh){
     const p=item.body;
     const h=soil.surface(p.x,p.z);
     dummy.position.set(p.x,h+(p.cone?.015:item.h*.18),p.z);
     dummy.rotation.set(item.ax+(p.cone?0:-p.roll),item.ay+p.spin,item.az);
     dummy.scale.set(item.w,item.h,item.l);
     dummy.updateMatrix();batch.setMatrixAt(idx,dummy.matrix);
   }
   function reset(){
    for(const [list,batch] of groups){
     for(let i=0;i<list.length;i++){
       const item=list[i],p=item.body;
       p.x=item.x;p.z=item.z;p.vx=p.vz=p.spin=p.roll=0;
       write(item,i,batch);
       if(batch===stones)batch.setColorAt(i,color.set(item.tint));
     }
     batch.instanceMatrix.needsUpdate=true;
    }
   }
   reset();
   function step(d:Driver,yawRate:number,depth:number,dt:number){
    for(const [list,batch] of groups){
     let changed=false;
     for(let i=0;i<list.length;i++){
       const item=list[i],p=item.body;
       if(abs(p.x-d.x)>10||abs(p.z-d.z)>10)continue;
       if(pushPiece(p,d.x,d.z,d.heading,d.speed,yawRate,depth,dt)||soil.dirty.size){
         write(item,i,batch);changed=true;
       }
     }
     if(changed)batch.instanceMatrix.needsUpdate=true;
    }
   }
   return {reset,step,rocks,cones};
 }
 return {rock,cone,build};
}
