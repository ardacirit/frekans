import {periodicity,contours} from './contours.js';
import FFT from 'fft.js';
const clip=x=>Math.min(1,Math.max(0,x)), S=44100,hop=512,N=2048;
const percentile=(a,f)=>a.slice().sort((x,y)=>x-y)[Math.floor(f*(a.length-1))]||0;
function scan(ch,tempo){
 const L=ch[0].length,raw=[],peaks=[],J=220;
 let prev=0,lp=0;
 for(let o=0;o<L;o+=J){
  let sq=0,hi=0,low=0;
  for(let j=o;j<Math.min(L,o+J);j++){
   let x=ch[0][j];lp+=.019*(x-lp);low+=lp*lp;sq+=x*x;hi+=Math.abs(x-prev);prev=x
  }
  peaks.push(Math.sqrt(sq/J));raw.push(Math.sqrt(sq)+2*Math.sqrt(low)+hi*.15);
 }
 if(percentile(peaks,.999)<.00001)throw Error('Seste yeterli sinyal bulunamadı.');
 const rate=S/J;
 let flux=raw.map((v,j)=>Math.max(0,v-(raw[j-3]??v)));
 const ceiling=percentile(flux,.98)||1;
 flux=flux.map(f=>Math.min(1.6,f/ceiling));
 function ac(lag){let v=0;for(let j=lag;j<flux.length;j++)v+=flux[j]*flux[j-lag];return v/flux.length}
 let best=0,bpm=110;
 for(let lag=Math.round(rate*60/174);lag<=rate*60/72;lag++){
  let b=60*rate/lag,s=(ac(lag)+.62*ac(2*lag)+.36*ac(3*lag)+.32*ac(4*lag))*(1-.0018*Math.abs(b-112));
  if(s>best){best=s;bpm=Math.round(b)}
 }
 bpm=tempo||bpm;
 const bar=240/bpm,D=L/S,length=Math.min(D,bar*12);
 const acc=[0];for(const p of peaks)acc.push(acc.at(-1)+p)
 let start=0,score=-1;
 for(let j=0;j<flux.length-length*rate;j+=2){
  const avg=(a,b)=>(acc[Math.min(peaks.length,j+Math.floor(b*rate))]-acc[j+Math.floor(a*rate)])/(rate*(b-a));
  let energy=avg(length/3,length),rise=energy-avg(0,length/3);
  let pulse=0;for(let i=0;i<12;i++){let k=j+Math.round(i*bar*rate);pulse+=Math.max(...flux.slice(k,k+6),0)}
  let value=(energy+.14*rise)*(.9+.018*pulse+.08*flux[j])*(1-.15*j/flux.length);
  if(value>score){score=value;start=Math.max(0,j/rate-.018)}
 }
 const bins=Array.from({length:180},(_,i)=>Math.max(0,...peaks.slice(Math.floor(i*peaks.length/180),Math.ceil((i+1)*peaks.length/180))));
 return {bpm,duration:D,start,length,wave:bins}
}
function processAudio(input,opts){
 let scanData=scan(input,opts.tempo);
 const full=opts.mode==='full',reel=opts.mode==='build';
 const D=scanData.duration,bar=240/scanData.bpm;
 let len=full?D:scanData.length;
 let start=full?0:Math.min(D-len,opts.start??scanData.start);
 const n=Math.min(input[0].length-Math.round(start*S),Math.round(len*S)),onset=reel?Math.min(bar,n/S/7):0;
 const channels=input.map(v=>v.slice(Math.round(start*S),Math.round(start*S)+n));
 const cut=Math.min(n,Math.ceil((4*onset+.1)*S));
 const mixed=channels.map(()=>new Float32Array(cut)),fft=new FFT(N),spec=channels.map(()=>new Float64Array(N*2));
 const win=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
 const data=new Float64Array(N),slow=new Float64Array(N/2+1),inv=new Float64Array(N*2);
 const mid=new Float64Array(N/2+1);
 const features={voice:[],frequency:[],wide:[],body:[],pitchBass:[],lowMid:[],deep:[]};
 const meters=[[],[],[],[],[]],mag=new Float64Array(N/2+2);
 for(let o=-N+hop;o<n;o+=hop){
  const tm=(o+N/2)/S,render=reel&&o<cut;
  if(o%(hop*100)===0)postMessage({p:.12+o/n*.64});
  for(let c=0;c<2;c++){
   for(let j=0;j<N;j++)data[j]=(channels[c][o+j]||0)*win[j];
   fft.realTransform(spec[c],data);
  }
  let amounts=[0,0,0,0,0],voice=0,wide=0,body=0,pitchBass=0,lowMid=0,deep=0;
  const [l,r]=spec;
  for(let k=0;k<=N/2;k++){
   const j=2*k;
   mag[k]=Math.sqrt(.5*(l[j]**2+l[j+1]**2+r[j]**2+r[j+1]**2));
  }
  for(let k=0;k<=N/2;k++){
   const j=2*k,hz=k*S/N,v=mag[k],bass=1/(1+(hz/148)**6),upper=1/(1+(hz/3450)**6);
   const attack=clip((v-1.06*slow[k])/(v+1e-7)*1.45);
   slow[k]+=(v-slow[k])*(v>slow[k]?.16:.047);
   const central=clip(1-((l[j]-r[j])**2+(l[j+1]-r[j+1])**2)/(3*v*v+.00001));
   const vocal=central**3*upper*clip((hz-140)/175)*.8;
   const drum=Math.max(attack*.92,.77*(1-upper)),low=1/(1+(hz/330)**4);
   const w=[(1-drum)*(1-bass)*(1-vocal),drum*(1-low),drum*low,(1-drum)*(1-bass)*vocal,(1-drum)*bass];
   if(hz<6400){
    const center=Math.sqrt((l[j]+r[j])**2+(l[j+1]+r[j+1])**2)*.5;
    const side=Math.sqrt((l[j]-r[j])**2+(l[j+1]-r[j+1])**2)*.5;
    mid[k]=Math.max(0,center-.55*side);
    if(hz>=145&&hz<350)lowMid+=mid[k]**2;
    if(hz>30&&hz<100)deep+=v*v;
    if(hz>=190&&hz<3900){
     const band=hz<370?.28:hz>2900?.68:1;
     voice+=(band*mid[k])**2;
    }
    if(hz>=145){
     const width=Math.max(0,side-.16*center);
     wide+=(width*(1-.62*attack)*(hz<380?.95:hz<1800?.56:1.18))**2;
    }
    if(hz>29&&hz<169){
     const energy=(w[4]*v)**2;
     body+=energy;pitchBass+=energy*clip(Math.log2(hz/40)/1.85);
    }
   }
   let gain=0;
   for(let i=0;i<5;i++){
    amounts[i]+=(w[i]*v)**2;
    if(render)gain+=w[i]*clip((tm-i*onset+.012)/.024)
   }
   if(render)for(const a of spec){a[j]*=gain;a[j+1]*=gain}
  }
  if(tm>=0&&tm<n/S){
   amounts.forEach((e,i)=>meters[i].push(Math.sqrt(e)));
   features.lowMid.push(Math.sqrt(lowMid));
   features.deep.push(Math.sqrt(deep));
   features.voice.push(Math.sqrt(voice));
   features.frequency.push(periodicity(mid,S/N));
   features.wide.push(Math.sqrt(wide));
   features.body.push(Math.sqrt(body));
   features.pitchBass.push(pitchBass/(body+1e-12));
  }
  if(render)for(let c=0;c<2;c++){
   fft.completeSpectrum(spec[c]);fft.inverseTransform(inv,spec[c]);
   for(let j=Math.max(0,-o);j<Math.min(N,cut-o);j++)mixed[c][o+j]+=inv[2*j]*win[j]/1.5
  }
 }
 if(reel)channels.forEach((a,i)=>a.set(mixed[i]));
 if(!full)for(let j=0;j<n;j++){
  const ramp=Math.min(1,j/(.008*S),(n-1-j)/(.14*S));
  channels[0][j]*=ramp;channels[1][j]*=ramp;
 }
 let max=1;for(const a of channels)for(let j=0;j<a.length;j++)max=Math.max(max,Math.abs(a[j]));
 if(max>1)for(const a of channels)for(let j=0;j<a.length;j++)a[j]/=max;
 contours(meters,features);
 for(let a of [meters[1],meters[2]]){
  let top=percentile(a,.998)||1;
  for(let i=0;i<a.length;i++)a[i]=clip(a[i]/top);
 }
 return {channels,meters,...scanData,len:n/S,chosen:start,onset,dt:hop/S}
}
self.onmessage=({data})=>{try{
 const result=processAudio(data.pcm,data.opts);
 postMessage({result},result.channels.map(c=>c.buffer));
}catch(e){postMessage({error:e.message})}}
