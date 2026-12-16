/* One persistent point cloud; four original three-dimensional target geometries.
   The protein is a designed molecular illustration, not an experimentally solved structure. */
(() => {
  const canvas = document.querySelector('#field');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const count = 5200, tau = Math.PI * 2, duration = 12, hold = 8;
  let width = 0, height = 0, elapsed = 0, previous = 0;
  let paused = reduced.matches, visible = false, frame = null;
  const random = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
  const mix = (a,b,t) => a + (b-a)*t;
  const smooth = t => t*t*t*(t*(t*6-15)+10);
  const norm = p => { const n=Math.hypot(...p)||1;return p.map(x=>x/n); };
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const lerp3 = (a,b,t) => a.map((v,i)=>mix(v,b[i],t));

  function sphere(i) {
    const y=1-2*(i+.5)/count, a=i*2.399963229728653;
    const r=Math.sqrt(1-y*y), contour=1+.045*Math.sin(a*3)*Math.sin(Math.acos(y)*6);
    return [r*Math.cos(a)*contour,y*contour,r*Math.sin(a)*contour, .72];
  }

  // A spatial knowledge graph: visible hubs, local neighborhoods, and long-range connections.
  const nodes = Array.from({length:42},(_,i)=>{
    const y=1-2*(i+.5)/42,a=i*2.399963229728653;
    const r=Math.sqrt(1-y*y),depth=.72+random(i+3)*.30;
    return [r*Math.cos(a)*depth,y*depth,r*Math.sin(a)*depth];
  });
  const edges=[];
  nodes.forEach((p,i)=>{
    const near=nodes.map((q,j)=>({j,d:Math.hypot(...q.map((v,k)=>v-p[k]))})).filter(q=>q.j!==i).sort((a,b)=>a.d-b.d);
    near.slice(0,3).forEach(({j})=>{if(i<j)edges.push([i,j]);});
    if(i%7===0)edges.push([i,(i+19)%42]);
  });
  function graph(i) {
    if(i<1900){
      const j=i%nodes.length,p=nodes[j],k=Math.floor(i/nodes.length);
      const y=1-2*(k+.5)/46,a=k*2.3999632297,r=Math.sqrt(Math.max(0,1-y*y));
      const radius=j%7===0?.071:.044;
      return [p[0]+r*Math.cos(a)*radius,p[1]+y*radius,p[2]+r*Math.sin(a)*radius,1];
    }
    const k=i-1900,edge=edges[k%edges.length],u=(Math.floor(k/edges.length)+.5)/Math.ceil((count-1900)/edges.length);
    const p=lerp3(nodes[edge[0]],nodes[edge[1]],u);
    const jitter=.003;
    return [p[0]+(random(i)-.5)*jitter,p[1]+(random(i+1)-.5)*jitter,p[2]+(random(i+2)-.5)*jitter,.62];
  }

  // A continuous folded backbone with three alpha-helical domains and connecting loops.
  const axes=[ [[-.65,-.68,-.12],[-.48,.65,.08]], [[.0,.66,-.25],[.22,-.68,.05]], [[.63,-.58,.0],[.53,.57,.22]] ];
  const paths=[];
  axes.forEach((axis,j)=>{
    const start=axis[0],end=axis[1],direction=norm(end.map((v,k)=>v-start[k]));
    const normal=norm(cross(direction,[0,0,1])),binormal=cross(direction,normal);
    for(let k=0;k<220;k++){
      const u=k/219,a=u*tau*3.5+j*.7,center=lerp3(start,end,u);
      paths.push(center.map((v,d)=>v+.185*(normal[d]*Math.cos(a)+binormal[d]*Math.sin(a))));
    }
    if(j<2){
      const from=paths[paths.length-1],next=axes[j+1][0];
      // Raised loops join the helices into one folded chain.
      for(let k=1;k<=70;k++){
        const u=k/70,p=lerp3(from,next,u);
        p[1]+=(j===0?1:-1)*.25*Math.sin(Math.PI*u);p[2]+=.23*Math.sin(Math.PI*u);
        paths.push(p);
      }
    }
  });
  function protein(i){
    const u=(i+.5)/count*(paths.length-1),j=Math.floor(u),center=lerp3(paths[j],paths[Math.min(j+1,paths.length-1)],u-j);
    const tangent=norm(paths[Math.min(j+2,paths.length-1)].map((v,k)=>v-paths[Math.max(j-1,0)][k]));
    const n=norm(cross(tangent,[0,0,1])),b=cross(tangent,n),a=i*2.3999632297;
    // Flattened ribbon with a fine tubular edge rather than an undifferentiated cloud.
    const across=Math.sin(a)*.065,thickness=Math.cos(a)*.019;
    return [...center.map((v,k)=>(v+n[k]*across+b[k]*thickness)*1.08),.75+random(i)*.25];
  }

  // Extruded token: milled circular rim, recessed crescent, raised eight-point compass star.
  const star=[];
  for(let k=0;k<16;k++){
    const a=-Math.PI/2+k*Math.PI/8,r=k%2?.15:(k%4===0?.47:.35);
    star.push([Math.cos(a)*r,Math.sin(a)*r-.02]);
  }
  const face=[];
  for(let i=0;face.length<2500;i++){
    const a=i*2.3999632297,r=Math.sqrt(random(i+81))*.89,x=Math.cos(a)*r,y=Math.sin(a)*r;
    // Negative-space crescent, directly inspired by the supplied token mark.
    const outer=x*x+(y+.05)*(y+.05)<.79*.79;
    const inner=x*x+(y-.13)*(y-.13)<.79*.79;
    if(outer&&!inner&&y<.08)continue;
    // Leave room for the raised star's independent particles.
    const theta=Math.atan2(y+.02,x),segment=((theta+Math.PI/2+tau)%tau)/(Math.PI/8),j=Math.floor(segment);
    const boundary=mix(j%2?.15:(j%4===0?.47:.35),(j+1)%2?.15:((j+1)%4===0?.47:.35),segment-j);
    if(Math.hypot(x,y+.02)<boundary)continue;
    face.push([x,y]);
  }
  function token(i){
    if(i<1400){
      const a=i*2.3999632297,z=(random(i+5)-.5)*.25,r=.94+.035*Math.cos(Math.floor(random(i)*6)*Math.PI/3);
      return [Math.cos(a)*r,Math.sin(a)*r,z,.75];
    }
    if(i<3900){const p=face[i-1400];return [p[0],p[1],i%5===0?-.125:.125,i%5===0?.4:.56];}
    // Uniform barycentric samples over the sixteen triangles forming the star.
    const k=i-3900,j=k%16,a=star[j],b=star[(j+1)%16],r=Math.sqrt(random(k+19)),v=random(k+83);
    return [r*mix(a[0],b[0],v),-.02+r*(mix(a[1],b[1],v)+.02),.17+random(i)*.025,1];
  }
  // Sort spatially once. A dot keeps its index for the entire animation and follows a continuous trajectory.
  function ordered(fn){
    const key=p=>Math.floor((Math.atan2(p[2],p[0])+Math.PI)*12)*100+Math.floor((p[1]+1.5)*25);
    return Array.from({length:count},(_,i)=>{
      const point=fn(i);
      return {point, order:key(point)};
    }).sort((a,b)=>a.order-b.order).map(entry=>entry.point);
  }
  const targets=[sphere,graph,protein,token].map(ordered);
  const names=['Sphere','Knowledge graph','Protein fold','Token'];
  const projected=Array.from({length:count},()=>({x:0,y:0,r:0}));
  const buckets=Array.from({length:24},()=>[]);
  // Dim blue points recede behind the illuminated face of the sculpture.
  const inks=buckets.map((_,i)=>{
    const t=(i+.5)/buckets.length;
    return `rgba(${Math.round(mix(83,245,t))}, ${Math.round(mix(154,246,t))}, ${Math.round(mix(190,239,t))}, ${t})`;
  });
  function size(){
    const rect=canvas.getBoundingClientRect();
    const d=Math.min(devicePixelRatio,2);
    if(width===rect.width && height===rect.height && canvas.width===Math.round(width*d))return;
    width=rect.width;height=rect.height;
    canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);
    ctx.setTransform(d,0,0,d,0,0);
    sync();
  }
  function render(time){
    const stage=Math.floor(time/duration)%4,local=time%duration;
    const blend=local<hold?0:smooth((local-hold)/(duration-hold));
    const current=targets[stage],next=targets[(stage+1)%4];
    const angle=time*tau/duration+.12,cs=Math.cos(angle),sn=Math.sin(angle);
    const side=Math.min(width,height),scale=side*.408,tilt=.10,ct=Math.cos(tilt),st=Math.sin(tilt);
    const radius=Math.min(1.14,Math.max(.66,side*.0019));
    ctx.clearRect(0,0,width,height);
    for(const bucket of buckets)bucket.length=0;
    for(let i=0;i<count;i++){
      const a=current[i],b=next[i],x=mix(a[0],b[0],blend),y=mix(a[1],b[1],blend),z=mix(a[2],b[2],blend);
      const rx=x*cs+z*sn,rz=-x*sn+z*cs,ry=y*ct-rz*st,depth=y*st+rz*ct;
      const perspective=4.8/(4.8-depth),p=projected[i];
      p.x=width*.5+rx*scale*perspective;p.y=height*.5+ry*scale*perspective;
      const luminance=mix(a[3],b[3],blend);
      const opacity=Math.min(.98,Math.max(.13,(.34+(depth+1)*.5)*luminance));
      p.r=radius*(i%11===0?1.45:1)*perspective;
      buckets[Math.floor(opacity*buckets.length)].push(p);
    }
    for(let j=0;j<buckets.length;j++){
      ctx.fillStyle=inks[j];ctx.beginPath();
      for(const p of buckets[j]){ctx.moveTo(p.x+p.r,p.y);ctx.arc(p.x,p.y,p.r,0,tau);}
      ctx.fill();
    }
    const transition=blend>0?names[(stage+1)%4]:'holding';
    if(canvas.dataset.form!==names[stage])canvas.dataset.form=names[stage];
    if(canvas.dataset.transition!==transition)canvas.dataset.transition=transition;
  }
  function tick(now){
    if(previous)elapsed+=Math.min((now-previous)/1000,.05);
    previous=now;
    render(elapsed);
    frame=requestAnimationFrame(tick);
  }
  // Freeze time offscreen and during entry. Even a paused sculpture needs
  // a fresh static frame when Home becomes visible or changes dimensions.
  function sync(){
    if(frame!==null)cancelAnimationFrame(frame);
    frame=null;
    previous=0;
    if(!visible||document.hidden||!width||!height||document.documentElement.classList.contains('assembling'))return;
    render(elapsed);
    if(!paused)frame=requestAnimationFrame(tick);
  }
  function setPaused(value){
    paused=value;
    sync();
  }
  reduced.addEventListener('change',event=>setPaused(event.matches));
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('introchange',sync);
  // Expose only resize to the existing section router; the animation clock survives navigation.
  window.resizeSculpture=size;
  size();setPaused(paused);
})();
