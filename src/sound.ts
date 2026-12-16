import {abs,ease} from './simulation';
export class Motor {
 ctx?:AudioContext;master?:GainNode;motor?:OscillatorNode;low?:OscillatorNode;noise?:GainNode;filter?:BiquadFilterNode;level=.34;
 start(){
   if(this.ctx){this.ctx.resume();return}
   try{
    const a=this.ctx=new AudioContext(),m=this.master=a.createGain();m.gain.value=0;m.connect(a.destination);
    const tone=(type:OscillatorType,f:number,v:number)=>{
      let o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=f;g.gain.value=v;
      o.connect(g);g.connect(m);o.start();return o;
    };
    this.motor=tone('triangle',47,.22);this.low=tone('sine',91,.124);
    const buf=a.createBuffer(1,a.sampleRate*2,a.sampleRate),data=buf.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const source=a.createBufferSource(),n=this.noise=a.createGain(),filter=this.filter=a.createBiquadFilter();
    source.buffer=buf;source.loop=true;filter.type='lowpass';filter.frequency.value=350;n.gain.value=.18;
    source.connect(filter);filter.connect(n);n.connect(m);source.start();
    a.resume();
   }catch{}
 }
 hydraulics(down:boolean){
  if(!this.ctx||!this.master)return;
  const a=this.ctx,t=a.currentTime,o=a.createOscillator(),v=a.createGain();
  o.type="triangle";o.frequency.setValueAtTime(down?315:125,t);
  o.frequency.exponentialRampToValueAtTime(down?95:340,t+.38);
  v.gain.setValueAtTime(.001,t);v.gain.linearRampToValueAtTime(.32,t+.04);
  v.gain.exponentialRampToValueAtTime(.001,t+.45);
  o.connect(v);v.connect(this.master);o.start(t);o.stop(t+.46);
 }
 tick(speed:number,wet:boolean,time:number,load:number){
  if(!this.ctx||!this.motor)return;
  const a=this.ctx,t=a.currentTime,k=abs(speed)/13;
  let hz=47+42*k-6*load+Math.sin(49*time)*1.6;
  this.motor.frequency.setTargetAtTime(hz,t,.04);this.low!.frequency.setTargetAtTime(2.03*hz,t,.04);
  this.master!.gain.setTargetAtTime(this.level*(.36+k*.54),t,.043);
  this.noise!.gain.setTargetAtTime(.14+k*(wet?.58:.19+.32*load),t,.055);
  this.filter!.frequency.setTargetAtTime(wet?1850:370+550*k+380*load,t,.1);
 }
 pause(){this.ctx?.suspend()}
 resume(){this.ctx?.resume()}
}

