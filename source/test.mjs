import assert from 'node:assert/strict';
import {trackInfo} from './names.js';
assert.deepEqual(trackInfo('Project - Example (Soul Version AI Cover) by @artist.mp3'),{artist:'Project',title:'EXAMPLE',note:'Soul Version AI Cover · @artist'});
assert.equal(trackInfo('Frekans - Dalga (prod. Studio).mp3').title,'DALGA');
assert.equal(trackInfo('Sıcaklık (cover).mp3').title,'SICAKLIK');
assert.equal(trackInfo('Song (Part II).wav').title,'SONG (PART II)');

import {contours,periodicity} from './contours.js';
import {layout,prepare} from './draw.js';
const blank=()=>Array(360).fill(0);
const meters=Array.from({length:5},blank);
const signals=Object.fromEntries(['voice','frequency','wide','body','pitchBass','lowMid','deep'].map(key=>[key,blank()]));
contours(meters,signals);
assert.ok(meters.flat().every(x=>x===0));
assert.equal(periodicity(blank(),44100/2048),0);
const partials=blank();
for(let k=1;k<9;k++)partials[10*k]=1/Math.sqrt(k);
assert.ok(Math.abs(periodicity(partials,22)-220)<8);
signals.voice.fill(.85,50,126).fill(.85,168,222);
signals.frequency.fill(154,50,126).fill(310,168,222);
signals.wide.fill(.5,240,310);
signals.deep.fill(.8,100,240);
signals.body.fill(.72,100,240);
contours(meters,signals);
assert.ok(meters[3][180]>meters[3][90]+.15);
assert.equal(meters[3][147],0);
assert.ok(meters[0][275]>.75 && meters[4][170]>.6);
const analysis={meters,dt:.01,len:3.6,bpm:100,onset:0};
prepare(analysis);
for(const polar of [false,true]){
 const {offsets,scale,factors}=layout(polar);
 const bands=offsets.map((b,i)=>[b,b+scale*factors[i]]).sort((a,b)=>a[0]-b[0]);
 for(let i=1;i<bands.length;i++)assert.ok(bands[i][0]>bands[i-1][1]);
 for(const s of analysis.sections)for(const [i,tr] of s.tracks.entries()){
  if(!tr.coef)continue;
  const exported=tr.coef.map(x=>x*factors[i]);
  for(let j=0;j<tr.v.length;j+=5){
   const val=exported.reduce((sum,x,k)=>sum+x*Math.cos(k*Math.PI*j/(tr.v.length-1)),0);
   assert.ok(Math.abs(val-tr.v[j]*factors[i])<1e-6);
   assert.ok(tr.v[j]>=-1e-6&&tr.v[j]<=1+1e-6);
  }
 }
}
