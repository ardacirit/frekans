// A decorative interference pattern behind the video. Never drawn into the export.
export function drawStage(canvas){
 const w=canvas.width,h=canvas.height,c=canvas.getContext('2d');
 c.clearRect(0,0,w,h);
 const colors=['#9d71ff','#b28aff','#7754ff','#7c7dff','#679dff'];
 const gradient=c.createLinearGradient(0,0,w,0);
 colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
 c.strokeStyle=gradient;
 c.globalCompositeOperation='lighter';
 for(let family=0;family<2;family++){
  for(let line=0;line<54;line++){
   const u=line/53;
   c.beginPath();
   for(let x=0;x<=w;x+=3){
    const f=x/w, k=2*Math.PI;
    const lift=Math.sin(k*(f*1.23+u*.42-.18));
    const z=family
     ? .51+.095*Math.cos(k*(1.85*f-u*.29))+.095*lift+.14*(u-.5)
     : .51+.17*Math.sin(k*(f*1.62-.26+u*.23))+.063*Math.cos(k*(f*3.05+u*.49))+.19*(u-.5);
    c.lineTo(x,h*z);
   }
   c.globalAlpha=(.12+.55*(1-u)**2)*(family?.42:1);
   c.lineWidth=family?1.35:1.65;
   c.stroke();
  }
 }
}
