const pi=Math.PI,base=[.26,2.08,-2.13,-4.82,3.46],rings=[3.9,2.97,2,1.06,4.88];
const range=[1.52,1,1,2.31,1.38];
export function layout(polar){
 return {offsets:polar?rings:base,scale:polar?.7:1,factors:polar?[1,1,1,1,1]:range};
}
const names=['Melodi','Tiz davul','Pes davul','Vokal','Bas'];
const light=['#d0452c','#078673','#305bc0','#973f94','#bd7009'],night=['#ffa488','#68debd','#95baff','#e6a5ff','#ffce6b'];
const num=(x,n=2)=>x.toFixed(n).replace('.',',').replace('-','−');
const pad=n=>String(Math.floor(n)).padStart(2,'0');
export const stamp=t=>pad(t/60)+':'+pad(t%60);
const text=(c,s,x,y,font,color,align='left',max=1000)=>{c.fillStyle=color;c.textAlign=align;c.font=font;c.textBaseline='middle';c.fillText(s,x,y,max)};
function dot(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,pi*2);c.fill()}
function line(c,x,y,x2,y2,color,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function series(arr,dt,left,T,i){
 const n=Math.max(4,Math.ceil(T*[34,0,0,47,28][i])),s=[],coef=[];
 const sample=k=>arr[Math.max(0,Math.min(arr.length-1,k))];
 for(let j=0;j<=n;j++){
  const f=(left+T*j/n)/dt;
  const k=Math.floor(f);
  s.push(sample(k)+(sample(k+1)-sample(k))*(f-k))
 }
 for(let k=0;k<=n;k++){
  let sum=0;
  for(let j=0;j<=n;j++)sum+=s[j]*Math.cos(pi*j*k/n)*(j&&j<n?1:.5);
  coef.push(sum*(k&&k<n?2:1)/n*Math.exp(-1.25*(k/n)**2))
 }
 const count=Math.ceil(T*210),v=new Float32Array(count+1);
 for(let i=0;i<=count;i++){
  let z=2*Math.cos(i*pi/count),b=0,a=0;
  for(let k=n;k>0;k--){let p=z*b-a+coef[k];a=b;b=p}
  v[i]=coef[0]+z*b*.5-a
 }
 // Bound the trigonometric interpolant by rescaling its coefficients,
 // not by clipping the path, so the displayed equation stays valid.
 const low=Math.min(0,...v),high=Math.max(1,...v);
 if(low<0||high>1){
  coef[0]-=low;
  for(let j=0;j<coef.length;j++)coef[j]/=high-low;
  for(let j=0;j<v.length;j++)v[j]=(v[j]-low)/(high-low);
 }
 return {coef,v,rate:count/T}
}
function peaks(a,dt,i){
 let arr=[],last=-1;
 for(let j=1;j<a.length-1;j++){
  let z=a[j],t=j*dt;
  if(z<(i===1?.17:.24)||z<a[j-1]||z<=a[j+1])continue;
  if(t-last<(i===1?.122:.175)){
   if(z<=arr.at(-1)[1])continue;arr.pop()
  }
  const trip=[t,z,Math.min(68,Math.max(10,-Math.log(Math.max(.01,(a[j+4]||0)/z))/(dt*4)))];
  if(i===2)trip.push(Array.from({length:7},(_,k)=>a[j+Math.round((k-2)*.02/dt)]||0));
  arr.push(trip);last=t
 }
 return arr;
}
export function prepare(r){
 const {len,onset,meters,dt}=r,bar=240/r.bpm;
 const allHits=[null,peaks(meters[1],dt,1),peaks(meters[2],dt,2)];
 const sections=[];
 for(let j=0,start=0;start<len-.0001;j++){
  const active=onset?Math.min(j+1,5):5;
  let end=Math.min(len,start+(active<5?onset:(onset?onset*2:4*bar)));
  if(end>len-.15)end=len;
  const left=Math.max(0,start-2),T=end-left;
  const tracks=meters.map((a,i)=>{
   if(i>=active)return null;
   if(!allHits[i])return series(a,dt,left,T,i);
   let h=allHits[i].filter(row=>row[0]>=Math.max(onset*i,left-.1)&&row[0]<end+.05);
   if(i===2)return {dots:h.flatMap(([p,z,k,levels])=>levels.map((v,m)=>[p+(m-2)*.02,v])).filter(([s,v])=>v>.045&&s>=Math.max(onset*i,left)&&s<=end)};
   return {h:h.filter(row=>row[0]<end)};
  })
  sections.push({start,left,end,T,active,tracks});start=end;
 }
 r.sections=sections;
}
export function demo(){
 const len=30,dt=.01;
 let meters=Array.from({length:5},(_,i)=>Array.from({length:3000},(_,n)=>{
 const t=n*dt;
 if(i===1)return .8*Math.exp(-32*(t%.31));
 if(i===2)return .98*Math.exp(-Math.abs(t%.62-.21)*26);
 return .41+.22*Math.sin(t*6+i*.7)+.17*Math.cos(11*t+i)+.11*Math.sin(24*t+3*i)
 }));
 let result={len,meters,dt,onset:2.5,bpm:96,chosen:0};prepare(result);return result
}
export function makeDraw(canvas,r,settings){
 const nightMode=settings.style==='orbit',dark=nightMode||settings.style==='ink',cols=dark?night:light;
 const bg=dark?'#10141a':'#fcfaf5',fg=dark?'#faf7ec':'#1c1c21',gray=dark?'#b6bbbe':'#716e66',rule=dark?'#43454c':'#d9d4ca';
 const c=canvas.getContext('2d',{alpha:false}),x0=540,y0=775;
 const serif='Baskerville,Georgia,"Times New Roman",serif',sans='"Avenir Next",Arial,sans-serif';
 const page=document.createElement('canvas');page.width=1080;page.height=1920;
 let previous=null;
 function background(sec){
  const q=page.getContext('2d');q.fillStyle=bg;q.fillRect(0,0,1080,1920);
  text(q,[...(settings.artist||'FREKANS').toLocaleUpperCase('tr')].join(' '),86,158,'bold 30px '+sans,fg,'left',655);
  const heading=settings.title||'İsimsiz';
  const face=size=>'italic bold '+size+'px '+serif;
  q.font=face(126);
  const w=q.measureText(heading).width;
  if(w<=1190){
   text(q,heading,78,260,face(Math.min(126,Math.floor(682*126/w))),fg,'left',682);
  }else{
   const chars=Array.from(heading);
   let mid=Math.floor(chars.length/2),best=Infinity;
   for(let i=1;i<chars.length;i++){
    const cw=Math.max(q.measureText(chars.slice(0,i).join('')).width,q.measureText(chars.slice(i).join('')).width);
    const cost=cw+(/\s/.test(chars[i])?0:w*.18);
    if(cost<best){mid=i;best=cost}
   }
   const lines=[chars.slice(0,mid).join('').trim(),chars.slice(mid).join('').trim()];
   const size=Math.min(69,Math.max(40,Math.floor(682*126/Math.max(...lines.map(s=>q.measureText(s).width)))));
   lines.forEach((s,i)=>text(q,s,81,253+(i-.5)*size,face(size),fg,'left',682));
  }
  text(q,settings.note||'Sesin matematiği',86,350,'italic 31px '+serif,gray,'left',635);
  if(r.onset){
   text(q,'KATMAN',970,160,'bold 25px '+sans,gray,'right');
   text(q,sec.active,880,258,'italic bold 102px '+serif,cols[sec.active-1],'right');
   text(q,'/ 5',895,262,'italic 70px '+serif,fg);
   cols.forEach((v,i)=>line(q,770+42*i,337,803+42*i,337,i<sec.active?v:rule,9))
  }else{
   text(q,r.bpm+' BPM',969,164,'bold 27px '+sans,gray,'right');
   text(q,stamp(r.len),969,345,'26px '+sans,gray,'right');
  }
  line(q,84,393,987,393,fg,2);
  if(!nightMode){
   line(q,84,y0,996,y0,gray,2);line(q,x0,447,x0,1107,gray,2);
   for(const d of [-1,1]){line(q,996,y0,983,y0+6*d,gray,2);line(q,x0,444,x0+6*d,457,gray,2)}
   for(let j=-4;j<=4;j++){line(q,x0+105*j,y0-5,x0+105*j,y0+5,gray,1.5);line(q,x0-4,y0+65*j,x0+4,y0+65*j,gray,1.5)}
   text(q,'y',556,420,'italic 34px '+serif,fg);text(q,'x',984,y0+34,'italic 40px '+serif,fg);
   for(const [x,s] of [[116,'−1 s'],[518,'0'],[941,'1 s']])text(q,s,x,y0+28,'26px '+serif,gray,'center');
  }else{
   for(let j=1;j<=11;j++){q.beginPath();q.arc(x0,y0,j*30,0,2*pi);q.strokeStyle=j%2?'#242931':'#353b43';q.lineWidth=1.5;q.stroke()}
   for(let j=0;j<12;j++)line(q,x0,y0,x0+335*Math.cos(pi*j/6),y0+335*Math.sin(pi*j/6),'#30353d',1.3)
   line(q,x0,y0,x0+354,y0,gray,1.5)
  }
  line(q,84,1155,987,1155,fg,2);
  text(q,'Eğri denklemleri',82,1212,'italic bold 49px '+serif,fg);
  text(q,nightMode?'θ = −πt     ω = π / T':'ω = π / T',976,1212,'italic 40px '+serif,gray,'right');
  const sub='₁₂₃₄₅';
  for(let i=0;i<sec.active;i++){
   const tr=sec.tracks[i],y=1310+98*i,rad=nightMode;
   const b=(rad?rings:base)[i],scale=rad?.7:range[i],dc=b+(tr.coef?tr.coef[0]*scale:0);
   dot(q,95,y,8,cols[i]);text(q,i===3&&settings.instrumental?'Merkez':names[i],120,y,'600 31px '+sans,cols[i]);
   let order=tr.coef?tr.coef.length-1:(tr.h||tr.dots).length;
   text(q,(rad?'r':'y')+sub[i]+'(t) = '+num(dc)+(order?' +':''),287,y,'italic 41px '+serif,fg,'left',223);
   if(order){
    text(q,'Σ',561,y,'48px '+serif,fg,'center');
    text(q,order,561,y-33,'23px '+serif,fg,'center');
    text(q,tr.coef?'k = 1':'j = 1',561,y+33,'italic 22px '+serif,fg,'center');
    if(tr.coef)text(q,['a','','','v','b'][i]+'ₖ cos(kωt)',617,y,'italic 41px '+serif,fg);
    if(i===1){
     text(q,'A',605,y+3,'italic 39px '+serif,fg);text(q,'j',634,y+16,'italic 23px '+serif,fg);text(q,'e',655,y+3,'italic 39px '+serif,fg);
     text(q,'−λⱼ(t−sⱼ)',679,y-15,'italic 26px '+serif,fg);
     text(q,'W(t−sⱼ)',804,y+3,'italic 37px '+serif,fg)
    }
    if(i===2){text(q,'dⱼ δ',615,y,'italic 43px '+serif,fg);text(q,'t, rⱼ',692,y+14,'italic 26px '+serif,fg)}
   }
   if(i<sec.active-1)line(q,86,y+49,980,y+49,rule,1.5)
  }
  const bot=1261+98*sec.active;
  line(q,85,bot,980,bot,fg,2);text(q,'t = yerel zaman',85,bot+40,'24px '+sans,gray);
  text(q,'T = '+num(sec.T,3)+' s',535,bot+40,'24px '+sans,gray,'center');
  if(sec.active>1)text(q,'W = 100 ms pencere',980,bot+40,'24px '+sans,gray,'right')
 }
 return function draw(t){
  let s=r.sections.find(z=>z.end>t)||r.sections.at(-1);
  if(s!==previous){background(s);previous=s}
  c.drawImage(page,0,0);c.lineJoin='round';c.lineCap='round';
  if(!r.onset)text(c,stamp(t),976,253,'italic bold 75px '+serif,fg,'right');
  const left=Math.max(0,t-2),right=t;
  for(let i=0;i<s.active;i++){
   const tr=s.tracks[i],color=cols[i],lo=Math.max(i*r.onset,left),gain=nightMode?.7:1;
   function xy(at,level){
    if(nightMode){
     let phase=-pi*at,rad=60*(rings[i]+gain*level);
     return [x0+rad*Math.cos(phase),y0+rad*Math.sin(phase)]
    }
    return [120+(at-left)*420,y0-65*(base[i]+range[i]*level)]
   }
   function halo(p){dot(c,...p,18,color+'29');dot(c,...p,8,color)}
   c.strokeStyle=color;c.lineWidth=i===3?5.2:tr.coef?4.1:3.35;
   if(tr.coef){
    c.beginPath();let last=null;
    for(let j=Math.max(0,Math.ceil((lo-s.left)*tr.rate));j<=Math.floor((right-s.left)*tr.rate)&&j<tr.v.length;j++){
     last=xy(j/tr.rate+s.left,tr.v[j]);c.lineTo(...last)
    }c.stroke();if(last)halo(last)
   }else if(tr.h){
    for(const [at,amp,k] of tr.h){
     if(at>right||at+.1<lo)continue;
     c.beginPath();
     for(let j=0;j<=42;j++){const u=j/420;if(at+u>=lo&&at+u<=right)c.lineTo(...xy(at+u,amp*Math.exp(-k*u)))}
     c.stroke();if(at>=lo){let p=xy(at,amp);if(right-at<.1)halo(p);else dot(c,...p,4,color)}
    }
   }else{
    for(let [at,v] of tr.dots){
     if(at<lo||at>right)continue;
     let p=xy(at,v);line(c,...xy(at,0),...p,color,1.8);dot(c,...p,3.3,color);if(right-at<.02&&v>.55)halo(p)
    }
   }
  }
 }
}
