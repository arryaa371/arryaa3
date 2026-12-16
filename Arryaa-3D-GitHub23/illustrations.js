// Original project drawings, sized only when the Projects view is visible.
function drawStill(c){
 const r=c.getBoundingClientRect(),d=Math.min(devicePixelRatio,2),w=r.width,h=r.height,x=c.getContext('2d'),kind=+c.dataset.art;
 if (!w || !h || !x) return;
 c.width=w*d;c.height=h*d;x.scale(d,d);
 const rand=n=>{const a=Math.sin(n*127.1+35)*43758.5453;return a-Math.floor(a)};
 if(kind===0){
  const nodes=Array.from({length:70},(_,i)=>{const a=i*2.4,rr=Math.sqrt(i/70)*Math.min(w,h)*.36;return [w*.61+Math.cos(a)*rr,h*.38+Math.sin(a)*rr]});
  x.strokeStyle='#ffffff55';x.lineWidth=.7;
  nodes.forEach((p,i)=>{nodes.slice(i+1).forEach(q=>{if(Math.hypot(p[0]-q[0],p[1]-q[1])<67){x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke()}});x.fillStyle='#fff';x.beginPath();x.arc(...p,i%7?2:4,0,7);x.fill()});
 }else if(kind===1){
  for(let j=0;j<30;j++){x.strokeStyle=`rgba(255,255,255,${.12+j*.008})`;x.lineWidth=.8;x.beginPath();for(let i=0;i<220;i++){const px=i/220*w,py=h*.35+Math.sin(i*.025+j*.06)*45+Math.sin(i*.13+j)*i*.18;x.lineTo(px,py)}x.stroke()}
 }else if(kind===2){
  for(let j=0;j<4;j++){x.strokeStyle='#fff';x.lineWidth=1;x.beginPath();for(let i=0;i<160;i++){const k=i/160,py=h*.25+Math.sin(k*10+j)*30*(1-k)+(j-1.5)*38*(1-k);x.lineTo(w*.1+k*w*.8,py)}x.stroke()}x.fillStyle='#fff';x.beginPath();x.arc(w*.9,h*.25,6,0,7);x.fill();
 }else if(kind===4){
  const left=w*.1,right=w*.9,top=h*.13,bottom=h*.72,years=[.04,.18,.31,.44,.57,.7,.83,.96];
  x.strokeStyle='#ffffff30';x.lineWidth=1;
  years.forEach((year,i)=>{const px=left+(right-left)*year;x.beginPath();x.moveTo(px,top);x.lineTo(px,bottom);x.stroke();x.fillStyle=i%2?'#ffffff66':'#fff';x.fillRect(px-2,bottom-2,4,4)});
  for(let band=0;band<5;band++){x.beginPath();for(let i=0;i<=180;i++){const t=i/180,shock=Math.exp(-Math.pow((t-.46)/.085,2)),recovery=1/(1+Math.exp(-(t-.62)*14)),noise=Math.sin(t*29+band*1.7)*(.018+band*.003),value=.64-shock*.34+recovery*.22+noise;const px=left+t*(right-left),py=top+value*(bottom-top)-band*10;x.lineTo(px,py)}x.strokeStyle=`rgba(255,255,255,${.2+band*.11})`;x.lineWidth=.8+band*.18;x.stroke()}
  x.fillStyle='#fff';for(let i=0;i<120;i++){const px=left+rand(i)*(right-left),py=top+rand(i+200)*(bottom-top);if(rand(i+400)>.6)x.fillRect(px,py,1.2,1.2)}
 }else if(kind===5){
  const nodes=[];for(let ring=0;ring<6;ring++){const count=ring*6+1,radius=ring*Math.min(w,h)*.065;for(let i=0;i<count;i++){const a=i/count*Math.PI*2+ring*.34;nodes.push([w*.56+Math.cos(a)*radius,h*.4+Math.sin(a)*radius*.62,ring])}}
  x.lineWidth=.7;nodes.forEach((p,i)=>{nodes.slice(i+1).forEach(q=>{if(q[2]===p[2]+1&&Math.hypot(p[0]-q[0],p[1]-q[1])<Math.min(w,h)*.13){x.strokeStyle='#ffffff28';x.beginPath();x.moveTo(p[0],p[1]);x.lineTo(q[0],q[1]);x.stroke()}});x.fillStyle=p[2]%2?'#ffffff99':'#fff';x.beginPath();x.arc(p[0],p[1],p[2]?1.7:5,0,Math.PI*2);x.fill()});
  x.strokeStyle='#fff';x.lineWidth=1.2;for(let ring=1;ring<6;ring++){x.beginPath();x.arc(w*.56,h*.4,ring*Math.min(w,h)*.065,0,Math.PI*2);x.strokeStyle=`rgba(255,255,255,${.08+ring*.04})`;x.stroke()}
 }else{
  for(let i=0;i<1900;i++){const a=i*.055,rr=(.6+.22*Math.cos(i*2.4))*Math.min(w,h)*.4,px=w/2+Math.cos(a)*rr,py=h/2+Math.sin(a)*rr*.7+Math.sin(i*.012)*40;x.fillStyle=`rgba(255,255,255,${.15+rand(i)*.55})`;x.fillRect(px,py,1,1)}
 }
}

const drawings = new ResizeObserver(entries => {
  for (const { target } of entries) drawStill(target);
});
for (const canvas of document.querySelectorAll('.still')) drawings.observe(canvas);
