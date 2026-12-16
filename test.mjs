import {Driver,normalizeTilt,height,PI,abs,rng} from './src/simulation.ts';
import {strict as assert} from 'node:assert';
const rand=rng(4911);
assert(normalizeTilt(-.2)<0&&normalizeTilt(.2)>0&&normalizeTilt(0)===0);
let peak=0,wet=0,lowest=50,edge=0;
for(let x=-150;x<=150;x++)for(let z=-150;z<=150;z++){
 const h=height(x,z);assert(Number.isFinite(h));peak=Math.max(peak,h);lowest=Math.min(lowest,h);if(h<-.32)wet++;
}
for(let mode of [-1,1]) for(let i=0;i<180;i++){
 const a=i/90*PI,d=new Driver();
 d.x=i%2?149.8:-149.8;d.z=(i%3-1)*149.8;d.heading=a;
 for(let j=0;j<240;j++) d.step(1/60,mode,0);
 assert(Math.max(abs(d.x),abs(d.z))<146,JSON.stringify(d));edge++;
}
for(let i=0;i<50;i++){
 const d=new Driver();d.heading=rand()*6.28;
 for(let j=0;j<12000;j++){
  const mode=i%2?1:-1;d.step(1/60,mode,.18*Math.sin(j/122));
  assert(Math.max(abs(d.x),abs(d.z))<150);assert(Number.isFinite(d.heading));
 }
}
console.log({peak,lowest,wet,edge,drivingFrames:600000});
import {Soil,Blade,loosePiece,pushPiece,gridX,gridZ} from './src/soil.ts';
const soil=new Soil(),blade=new Blade();
const cutAt=()=>Array.from(soil.visited).reduce((a,i)=>a+Math.min(0,soil.change[i]),0);
const heapAt=()=>Array.from(soil.visited).reduce((a,i)=>a+Math.max(0,soil.change[i]),0);
const eps=1e-3;
const dt=1/60;
let sim=new Driver();
function advance(n,gas,turn=0) {
  for(let i=0;i<n;i++){
    sim.step(dt,gas,turn,blade.position);
    blade.step(dt,sim.x,sim.z,sim.heading,sim.speed,soil);
  }
}
advance(100,1);
assert.equal(soil.visited.size,0,'raised blade must leave the terrain intact');
sim=new Driver();blade.toggle();advance(40,0);
assert.equal(soil.visited.size,0,'lowering while parked must not carve a hole');
advance(99,1);advance(40,0);
assert(cutAt() < -6 && heapAt()>6 && Math.abs(cutAt()+heapAt())<eps,'soil should move into a pile without creating material');
const cells=[...soil.visited];
const heapCenter=cells.reduce((a,i)=>a+gridZ(i)*Math.max(0,soil.change[i]),0)/heapAt();
assert(heapCenter < sim.z-3,'soil is ahead of the blade');
const pile=soil.change.slice();
advance(80,-1);advance(40,0);
assert.deepEqual(soil.change,pile,'reversing cannot drag the pile back');
blade.toggle();advance(30,0);advance(110,1);
assert.deepEqual(soil.change,pile,'lifting the blade leaves the pile in place');
soil.reset();blade.reset();assert(soil.change.every(x=>x===0));
for(const [x,z] of [[-54,-67],[94,-105],[6,22],[-111,22]]){
  sim=new Driver();sim.x=x;sim.z=z;blade.reset();blade.toggle();
  advance(70,1);
  assert(soil.moved>0,'must push on sand, rock or dirt');
  assert(Math.abs(cutAt()+heapAt())<eps);
  soil.reset();
}
sim=new Driver();sim.x=32;sim.z=-15;advance(65,1);
assert.equal(soil.moved,0,'bottom of the pond is not excavated');
const piece=loosePiece(0,-4,.42,.3);
assert(!pushPiece(piece,0,0,0,7,0,0,dt));
for(let i=0;i<60;i++)pushPiece(piece,0,-i*.1,0,6,0,1,dt);
assert(piece.z < -9 && piece.roll>0,'loose stones should roll with the blade');
sim=new Driver();blade.reset();blade.toggle();soil.reset();
for(let i=0;i<250;i++){
 advance(24,1,Math.sin(i*.031)*.5);
 assert(Math.max(abs(sim.x),abs(sim.z))<150);
 assert(Number.isFinite(soil.surface(sim.x,sim.z)));
 soil.dirty.clear();
}
assert(Math.abs(cutAt()+heapAt())<.005,'extended digging preserves total terrain volume');
assert(soil.change.every(h=>h>-.74&&h<2.1),'terrain stays traversable');
console.log('PASS: blade, loose stones, conservation, reverse, shore, extended digging',soil.visited.size,'vertices');
