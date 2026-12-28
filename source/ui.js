import {drawStage} from './stage.js';
import {trackInfo} from './names.js';
import {CanvasSource,AudioBufferSource,Output,BufferTarget,Mp4OutputFormat,canEncodeAudio,canEncodeVideo} from 'mediabunny';
import {registerAacEncoder} from '@mediabunny/aac-encoder';
import {prepare,demo,stamp,makeDraw,layout} from './draw.js';
import workerText from './worker-code.js';
const $=id=>document.getElementById(id),shown=(id,s)=>$(id).hidden=!s,workerURL=URL.createObjectURL(new Blob([workerText],{type:'text/javascript'}));
const opts={mode:'build',style:'paper',tempo:null,start:null};
let raw,ctx,analysis,worker,player,clip,draw,playing=false,t=14,anchor,job=null,busy=false,outputUrl,dataUrl,raf,epoch=0;
let demoData=demo(), muted=false, gain;
drawStage($('ribbons'));
function timeline(at){
 const len=(analysis||demoData).len;
 $('elapsed').textContent=stamp(at);$('duration').textContent=stamp(len);
 $('seek').value=at;$('seek').style.setProperty('--pct',(at/len*100)+'%');
 $('seek').setAttribute('aria-valuetext',stamp(at));
}
const title=()=>$('song').value.trim()||(raw?'İsimsiz':'DALGA');
const visual=()=>({...opts,title:title(),artist:$('artist').value.trim()||'FREKANS',instrumental:$('instrumental').checked,note:$('note').value.trim()});
function clean(){
 if(outputUrl)URL.revokeObjectURL(outputUrl);if(dataUrl)URL.revokeObjectURL(dataUrl);
 outputUrl=dataUrl=null;shown('done',false)
}
function render(){draw(t);timeline(t);$('speed').textContent=$('fps').value+' fps'}
function update(){
 clean();draw=makeDraw($('canvas'),analysis||demoData,visual());render()
}
function progress(p,msg){shown('progress',true);$('status').textContent=msg;$('progress').querySelector('progress').value=p}
function lock(on){
 busy=on;document.querySelectorAll('.editor button,.editor input,.editor select,#play,#seek,#restart').forEach(e=>e.disabled=on&&e.id!=='cancel');
 if(!on)shown('progress',false);
 $('drop').classList.toggle('loaded',!!raw);
 $('mute').disabled=!analysis||on;
 volume();
 $('export').querySelector('path').setAttribute('d',!raw?'M12 3v12m-5-7 5-5 5 5M4 15v4q0 1 1 1h14q1 0 1-1v-4':'M12 3v12m-5-5 5 5 5-5M4 15v4q0 1 1 1h14q1 0 1-1v-4');
 $('exportTxt').textContent=on?'İşleniyor…':analysis?'MP4 olarak indir':raw?'Yeniden analiz et':'Şarkı seç';
 $('export').classList.toggle('ready',!!analysis&&!on)
}
function fail(e){if(!analysis){shown('tracktime',false);t=14;$('seek').max=30;$('badge').textContent='Sessiz örnek';update()}$('error').textContent=String(e?.message||e);lock(false)}
function pause(){
 if(playing){playing=false;cancelAnimationFrame(raf);if(player){player.onended=null;try{player.stop()}catch{}player.disconnect();player=null}}
 $('play').setAttribute('aria-label','Oynat');$('play').innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3v18l15-9z"/></svg>'
}
async function play(){
 if(busy)return;
 if(playing){pause();return}
 let len=(analysis||demoData).len;
 if(t>=len-.03)t=0;
 if(clip){
  await ctx.resume();player=ctx.createBufferSource();player.buffer=clip;if(!gain){gain=ctx.createGain();gain.connect(ctx.destination)}gain.gain.value=muted?0:1;player.connect(gain);player.start(0,t);
 }
 anchor=(clip?ctx.currentTime:performance.now()/1000)-t;playing=true;
 $('play').setAttribute('aria-label','Durdur');$('play').innerHTML='Ⅱ';
 function step(){if(!playing)return;t=Math.min(len,(clip?ctx.currentTime:performance.now()/1000)-anchor);render();if(t>=len-.001){pause();return}raf=requestAnimationFrame(step)}
 step()
}
$('play').onclick=()=>play().catch(fail);
$('seek').oninput=e=>{pause();t=+e.target.value;render()};
function wave(){
 if(!analysis)return;
 shown('tracktime',opts.mode!=='full');
 let r=analysis,w=$('wave'),g=w.getContext('2d');w.width=1200;w.height=108;
 const start=+(opts.start??r.chosen),lo=start/r.duration,hi=lo+r.len/r.duration;
 g.fillStyle='#ba9cff23';g.fillRect(lo*1200,0,(hi-lo)*1200,108);
 let peak=Math.max(.001,...r.wave);
 r.wave.forEach((v,i)=>{let x=i/r.wave.length;g.fillStyle=x>=lo&&x<=hi?'#c0a6ff':'#595967';let h=Math.max(4,91*v/peak);g.fillRect(x*1200,54-h/2,4.5,h)});
 $('times').textContent=stamp(start)+' – '+stamp(start+r.len)+'  ·  '+r.bpm+' BPM';
}
function analyze(){
 if(!raw)return;
 analysis=clip=null;
 pause();clean();$('error').textContent='';lock(true);progress(.06,'Tempo ve bölüm aranıyor…');
 if(worker)worker.terminate();
 worker=new Worker(workerURL);
 const pcm=[raw.getChannelData(0).slice(),raw.getChannelData(Math.min(1,raw.numberOfChannels-1)).slice()];
 worker.onmessage=({data})=>{
  if(data.error){worker.terminate();fail(data.error);return}
  if(!data.result){progress(data.p,'Ses katmanları ayrılıyor…');return}
  worker.terminate();worker=null;
  try{
   const r=data.result;
   prepare(r);
   const b=ctx.createBuffer(2,r.channels[0].length,44100);
   r.channels.forEach((v,i)=>b.copyToChannel(v,i));delete r.channels;delete r.meters;
   analysis=r;clip=b;
   $('start').max=Math.max(0,r.duration-r.len);$('start').value=r.chosen;
   $('tempo').placeholder='Otomatik · '+r.bpm;
   $('badge').textContent='Önizleme · '+r.bpm+' BPM';$('fileNote').textContent=stamp(r.duration)+'  ·  '+r.bpm+' BPM';
   t=Math.min(r.len*.75,r.onset?5.5*r.onset:Math.min(20,r.len/2));$('seek').max=r.len;
   update();wave();lock(false)
  }catch(e){fail(e)}
 };
 worker.onerror=()=>fail('Ses işlenemedi. Dosyayı güncel bir tarayıcıda tekrar aç.');
 worker.postMessage({pcm,opts},pcm.map(a=>a.buffer))
}
async function load(file){
 if(!file||busy)return;
 pause();clean();lock(true);
 const id=++epoch;progress(.01,'Ses dosyası açılıyor…');$('error').textContent='';
 try{
  if(!ctx)ctx=new AudioContext({sampleRate:44100});
  const b=await ctx.decodeAudioData(await file.arrayBuffer());
  if(id!==epoch)return;
  if(b.duration<1)throw Error('En az 1 saniyelik bir ses seç.');
  if(ctx.sampleRate!==44100){const off=new OfflineAudioContext(2,Math.ceil(b.duration*44100),44100);const a=off.createBufferSource();a.buffer=b;a.connect(off.destination);a.start();raw=await off.startRendering()}else raw=b;
  if(id!==epoch)return;
  const info=trackInfo(file.name);
  $('artist').value=info.artist;$('song').value=info.title;
  $('instrumental').checked=false;
  $('fileLabel').textContent=file.name;$('note').value=info.note;opts.start=opts.tempo=null;$('tempo').value='';
  analysis=clip=null;shown('tracktime',false);analyze()
 }catch(e){if(id===epoch)fail(e.name==='EncodingError'?'Bu ses dosyası açılamadı. MP3 veya WAV dene.':e)}
}
$('file').onchange=e=>{load(e.target.files[0]);e.target.value=''};
$('drop').onclick=()=>$('file').click();
window.ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')};
window.ondragleave=()=>$('drop').classList.remove('drag');
window.ondrop=e=>{e.preventDefault();if(editor.inert)zoom(false);$('drop').classList.remove('drag');load(e.dataTransfer.files[0])};
for(let group of ['style','mode']){
 const btns=[...$(group).querySelectorAll('button')];
 btns.forEach((b,i)=>b.onclick=()=>{
  if(busy||opts[group]===b.dataset.key)return;
  btns.forEach(z=>z.setAttribute('aria-pressed',String(z===b)));opts[group]=b.dataset.key;
  if(group==='mode'){
   $('hint').textContent=['Sesler sırayla eklenir. Beşinci katmanda tüm sesler çalar.','Seçtiğin bölüm orijinal haliyle çalar.','Şarkının tümü, baştan sona kesintisiz.'][i];
   if(raw)analyze();else{demoData.onset=i?0:2.5;prepare(demoData);update()}
  }else update()
 })
}
$('tempo').onchange=e=>{opts.tempo=e.target.value?Math.min(220,Math.max(45,Math.round(+e.target.value))):null;e.target.value=opts.tempo||'';opts.start=null;analyze()};
$('start').oninput=e=>{opts.start=+e.target.value;wave()};
$('start').onchange=()=>analyze();$('auto').onclick=()=>{opts.start=null;analyze()};
for(const name of ['artist','song','note','fps','instrumental'])$(name).oninput=update;
$('help').onclick=()=>$('dialog').showModal();$('close').onclick=()=>$('dialog').close();
$('cancel').onclick=()=>{
 epoch++;if(job){job.abort=true;return}
 if(worker)worker.terminate();worker=null;lock(false);$('error').textContent='İşlem iptal edildi. Tekrar deneyebilirsin.';
 if(raw){analysis=clip=null;shown('tracktime',false);t=14;$('seek').max=30;$('badge').textContent='Sessiz örnek';update();lock(false)}
};
function downloadData(){
 const {sections,bpm,chosen,len,onset}=analysis,polar=opts.style==='orbit';
 const {scale,offsets,factors}=layout(polar);
 const meta={...visual(),bpm,start:chosen,length:len,layerInterval:onset,omega:'pi/T',radius:polar,scale,offsets,sections:sections.map(s=>({...s,tracks:s.tracks.map((tr,i)=>tr?.coef?{coef:tr.coef.map(v=>v*factors[i])}:tr)}))};
 let a=document.createElement('a');if(dataUrl)URL.revokeObjectURL(dataUrl);a.href=dataUrl=URL.createObjectURL(new Blob([JSON.stringify(meta)],{type:'application/json'}));a.download=title()+'-veri.json';a.click()
}
$('data').onclick=downloadData;
async function encode(){
 if(busy)return;
 if(!raw){$('file').click();return}if(!analysis){analyze();return}
 clean();pause();lock(true);$('error').textContent='';const state=job={abort:false};progress(.01,'MP4 hazırlanıyor…');
 let out;
 try{
  let fps=+$('fps').value,bitrate=6500000;
  if(!await canEncodeVideo('avc',{width:1080,height:1920,bitrate,frameRate:fps}))throw Error('Bu tarayıcı H.264 dışa aktarımını desteklemiyor. Güncel Chrome veya Edge kullan.');
  if(!await canEncodeAudio('aac'))registerAacEncoder();
  const target=new BufferTarget();
  out=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target});
  const vs=new CanvasSource($('canvas'),{codec:'avc',bitrate,keyFrameInterval:2});
  const au=new AudioBufferSource({codec:'aac',bitrate:256000});
  out.addVideoTrack(vs,{frameRate:fps});out.addAudioTrack(au);await out.start();
  const n=Math.max(1,Math.round(analysis.len*fps));
  await au.add(clip);au.close();
  for(let i=0;i<n;i++){
   if(state.abort){await out.cancel();return}
   draw(i/fps);
   await vs.add(i/fps,1/fps);
   if(i%15===0){progress(.04+i/n*.95,'Video oluşturuluyor · %'+Math.floor(100*i/n));timeline(i/fps);await new Promise(resolve=>setTimeout(resolve,0))}
  }
  vs.close();await out.finalize();
  const link=$('save');link.href=outputUrl=URL.createObjectURL(new Blob([target.buffer],{type:'video/mp4'}));
  link.download=title().replace(/[\\/:*?"<>|]/g,'-')+' - Frekans.mp4';shown('done',true);link.click()
 }catch(e){try{if(out?.state==='started')await out.cancel()}catch{}fail(e)}
 finally{job=null;lock(false);render()}
}
$('export').onclick=encode;
update();lock(false);

$('settings').ontoggle=()=>{
 if($('settings').open)$('settings').scrollIntoView({block:'nearest'});
};
$('restart').onclick=()=>{
 if(busy)return;
 const resume=playing;pause();t=0;render();if(resume)play().catch(fail);
};
function volume(){
 if(gain)gain.gain.value=muted?0:1;
 $('mute').querySelector('path').setAttribute('d','M3 9h4l5-4v14l-5-4H3z'+(muted?'M16 9l6 6m0-6-6 6':'M16 9q3 3 0 6M19 5q7 7 0 14'));
 $('mute').title=!analysis?'Örnek sessizdir':muted?'Sesi aç':'Sesi kapat';
 $('mute').setAttribute('aria-label',$('mute').title);
}
$('mute').onclick=()=>{muted=!muted;volume()};
const editor=document.querySelector('.editor');
let trigger;
function zoom(open){
 if(open)trigger=document.activeElement;
 else if(matchMedia('(max-width:760px)').matches)pause();
 document.body.classList.toggle('zoom',open);
 editor.inert=document.querySelector('header').inert=open;
 $('expand').title=open?'Küçült':'Önizlemeyi büyüt';
 $('expand').setAttribute('aria-label',$('expand').title);
 $('expand').querySelector('path').setAttribute('d',open?'M9 4v5H4m11-5v5h5m0 6h-5v5M9 20v-5H4':'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5');
 if(open)$('back').focus();else trigger?.focus();
}
$('mobile').onclick=()=>zoom(true);
$('expand').onclick=()=>zoom(!editor.inert);
$('back').onclick=()=>zoom(false);
document.addEventListener('keydown',e=>{
 if($('dialog').open)return;
 if(e.key==='Escape'&&editor.inert)zoom(false);
 if(e.code==='Space'&&e.target===document.body&&(editor.inert||!matchMedia('(max-width:760px)').matches)){e.preventDefault();play().catch(fail)}
});
const original=['fileLabel','fileNote','hint','badge'].map(id=>[$(id),$(id).innerHTML]);
$('reset').onclick=()=>{
 if(busy)return;
 pause();clean();raw=analysis=clip=null;muted=false;volume();
 Object.assign(opts,{mode:'build',style:'paper',tempo:null,start:null});
 for(const id of ['song','artist','note','tempo'])$(id).value='';
 $('tempo').placeholder='Otomatik';$('fps').value='60';$('error').textContent='';
 for(const [el,value] of original)el.innerHTML=value;
 document.querySelectorAll('[data-key]').forEach(el=>el.setAttribute('aria-pressed',String(['build','paper'].includes(el.dataset.key))));
 demoData=demo();t=14;$('seek').max=30;shown('tracktime',false);
 $('instrumental').checked=false;
 $('settings').open=false;update();lock(false);
 document.querySelector('.tools').scrollTop=0;
};
