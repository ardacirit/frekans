// Spectral features at the STFT hop. All curves are derived from this recording.
const sat=x=>Math.max(0,Math.min(1,x));
function smooth(a,weights){
 const den=weights.reduce((s,v)=>s+v,0),r=weights.length>>1;
 return a.map((_,i)=>weights.reduce((s,w,j)=>s+w*a[Math.max(0,Math.min(a.length-1,i+j-r))],0)/den);
}
function limits(a,lo,hi){
 const sorted=Array.from(a).sort((x,y)=>x-y);
 return [lo,hi].map(q=>sorted[Math.floor(q*(sorted.length-1))]||0);
}
function dynamics(a){
 // A few loud peaks should not flatten the rest of the recording.
 const [quiet,top]=limits(a,.09,.96);
 if(top<1e-7)return a.map(()=>0);
 const floor=Math.min(quiet*.88,top*.67);
 return a.map(v=>sat((v-floor)/(top-floor)));
}
// Estimate the most salient harmonic series in the mid signal. Penalize
// candidates whose 'harmonics' also have strong peaks halfway between them.
export function periodicity(mid,binHz){
 let best=0,hz=0,covered=0;
 for(let f=88;f<=560;f*=1.022){
  const step=f/binHz;
  let score=0,hits=0;
  for(let h=1;h<=10&&h*f<3650;h++){
   const j=Math.round(h*step),l=Math.round((h-.5)*step),r=Math.round((h+.5)*step);
   const peak=mid[j]+.45*(mid[j-1]+mid[j+1]);
   const between=(mid[l]+mid[r])*.6;
   if(peak>between*2)hits++;
   score+=(peak-between)*(h*f<185?.15:1)/Math.sqrt(h);
  }
  score*=Math.min(1,hits/3);
  if(score>best){best=score;hz=f;covered=hits}
 }
 return covered>=3?hz:0;
}
function correlation(a,b){
 let x=0,y=0,xx=0,yy=0,xy=0;
 for(let i=0;i<a.length;i++){
  x+=a[i];y+=b[i];xx+=a[i]**2;yy+=b[i]**2;xy+=a[i]*b[i];
 }
 const n=a.length;
 return (n*xy-x*y)/Math.sqrt(Math.max(1e-12,(n*xx-x*x)*(n*yy-y*y)));
}
function rms(a){
 return Math.sqrt(a.reduce((s,v)=>s+v*v,0)/Math.max(1,a.length));
}
export function contours(meters,features){
 const {voice,frequency,wide,body,pitchBass,lowMid,deep}=features;
 const vocal=dynamics(smooth(voice,[1,2,1]));
 const active=frequency.filter((v,i)=>v&&vocal[i]>.27);
 const [lo,hi]=limits(active,.12,.88);
 const pitch=frequency.map((_,i)=>{
  const notes=frequency.slice(Math.max(0,i-3),i+4).filter(Boolean).sort((a,b)=>a-b);
  if(notes.length<4||!lo)return .48;
  const middle=notes[notes.length>>1];
  return sat(.5+Math.log2(middle/Math.sqrt(lo*hi))/Math.max(.65,Math.log2(hi/lo)));
 });
 const contour=smooth(pitch,[1,2,3,2,1]);
 meters[3]=vocal.map((e,i)=>sat(e*(.59+.45*contour[i])+.06*Math.max(0,e-(vocal[i-2]||0))));
 // Side energy favors the accompaniment. Keep a residual for mono audio.
 const side=dynamics(smooth(wide,[1,2,3,2,1]));
 const residual=dynamics(smooth(meters[0],[1,2,1]));
 // Wide backing vocals and reverb can make both curves follow the singer.
 const center=dynamics(smooth(lowMid,[1,2,3,2,1]));
 const width=sat((rms(wide)/(rms(voice)+1e-8)-.015)/.06);
 const leakage=sat((correlation(side,vocal)-.38)/.32);
 const share=.75*width*(1-leakage);
 const core=rms(voice)+rms(lowMid)+rms(deep)+1e-8;
 const bassPresence=sat(7*rms(deep)/core);
 const accompaniment=residual.map((v,i)=>{
  const focus=leakage*(1-bassPresence)*.85;
  return (1-share)*((1-focus)*v+focus*center[i])+share*side[i];
 });
 meters[0]=dynamics(accompaniment);
 // A pitched bass note has a sustained body after the kick transient.
 const bass=dynamics(smooth(body,[1,2,3,4,3,2,1]));
 const note=smooth(pitchBass,[1,2,3,4,3,2,1]);
 meters[4]=bass.map((v,i)=>bassPresence*sat(v*(.79+.27*note[i])));
}
