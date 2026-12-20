(() => {
  'use strict';
  const root=document.documentElement;
  const canvas=document.getElementById('scene');
  const stage=document.getElementById('stage');
  const poster=document.getElementById('poster');
  const skip=document.getElementById('skip-scene');
  const controls=document.querySelector('.scene-controls');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const first=root.dataset.current==='home' && !reduced.matches;
  const smallScreen=matchMedia('(max-width: 900px), (pointer: coarse)');
  let assembling=first, paused=reduced.matches, inFrame=true;
  let world, movie, reveal, ambient, showSkip, loading=false, fallback=false, software=false;
  let t=first?0:5, prev=0, lastDraw=0, frame=0, arriving=0, timeout=0;
  let tx=0,ty=0,x=0,y=0;
  let width=0,height=0,density=0,needFrame=true;
  const home=()=>root.dataset.current==='home';
  const changed=()=>document.dispatchEvent(new Event('introchange'));

  function start(){
    clearTimeout(arriving);
    t=prev=lastDraw=x=y=0;
    poster.hidden=true;
    if(movie)selectFilm(true);
    clearTimeout(showSkip);
    showSkip=setTimeout(()=>{if(assembling)root.classList.add('begun')},800);
    assembling=true;
    paused=false;
    root.classList.remove('arrived','begun');
    root.classList.add('assembling');
    scrollTo(0,0);
    init();
    changed();
    invalidate();
  }
  function finish(animate=false){
    if(!assembling)return;
    assembling=false;
    t=Math.max(t,4.1);
    clearTimeout(showSkip);
    if(movie)selectFilm(false);
    resetPlayPrompt();
    root.classList.remove('assembling','begun');
    if(animate&&!reduced.matches){
      root.classList.add('arrived');
      arriving=setTimeout(()=>root.classList.remove('arrived'),1200);
    }
    document.dispatchEvent(new Event('introfinished'));
    changed();
    invalidate();
  }
  function resetPlayPrompt(){
    playPrompt?.remove();
    playPrompt=null;
  }
  let playPrompt=null;
  function still(error){
    if(fallback)return;
    fallback=true;
    clearTimeout(timeout);
    if(error)console.warn('Using the still render.',error);
    if(movie){
      for(const clip of [reveal,ambient]){clip?.pause();clip?.remove()}
      movie=null;
    }
    poster.src='assets/scene.webp';
    poster.hidden=false;
    canvas.hidden=controls.hidden=true;
    finish();
    schedule();
  }
  function schedule(){
    if(movie){
      if(!inFrame||!home()||paused||document.hidden)movie.pause();
      else if(movie.paused){
        if(movie.readyState>=2){poster.hidden=true;movie.hidden=false}
        const clip=movie;
        clip.play().catch(error=>{
          if(clip!==movie||error.name==='AbortError')return;
          if(!assembling||error.name!=='NotAllowedError'){still(error);return}
          clearTimeout(timeout);
          if(playPrompt)return;
          root.classList.add('begun');
          playPrompt=document.createElement('button');
          playPrompt.type='button';
          playPrompt.textContent='Play intro';
          playPrompt.style.cssText='width:auto;padding:0 18px';
          playPrompt.onclick=()=>{
            resetPlayPrompt();
            clip.play().catch(error=>{if(clip===movie)still(error)});
          };
          controls.prepend(playPrompt);
        });
      }
      return;
    }
    if(!world||fallback||!inFrame||!home()||document.hidden){
      cancelAnimationFrame(frame);
      frame=prev=lastDraw=0;
      return;
    }
    if(!frame && (!paused||needFrame))frame=requestAnimationFrame(loop);
  }
  function invalidate(){
    needFrame=true;
    schedule();
  }
  function loop(now){
    frame=0;
    // Keep input responsive on machines rasterizing in software.
    const rate=software?24:60;
    if(!needFrame && lastDraw && now-lastDraw<1000/rate-1){
      schedule();
      return;
    }
    const delta=prev?Math.min(.25,Math.max(0,(now-prev)/1000)):0;
    prev=lastDraw=now;
    if(!paused){
      t+=delta;
      x+=(tx-x)*(1-Math.exp(-delta*3.4));
      y+=(ty-y)*(1-Math.exp(-delta*3.4));
    }
    try{
      if(needFrame){
        const bounds=stage.getBoundingClientRect();
        const w=bounds.width, h=bounds.height;
        if(!w||!h)return;
        const scale=software?Math.min(1.4,1260/w):smallScreen.matches?
          Math.min(2,1920/w,Math.max(1.5,devicePixelRatio)):Math.min(3,Math.max(1.6,devicePixelRatio));
        if(w!==width||h!==height||density!==scale){
          world.resize(w,h,scale);
          width=w;height=h;density=scale;
        }
        needFrame=false;
      }
      world.draw(t,x,y);
      poster.hidden=true;
    }catch(error){switchToFilm();return}
    if(assembling && t>.55){
      root.classList.add('begun');
      if(t>=4.1)finish(true);
      }
    schedule();
  }

  // The fallback deliberately starts both segments at zero. This keeps
  // skipping and reduced motion reliable even without HTTP range support.
  function selectFilm(opening){
    clearTimeout(timeout);
    if(movie){movie.pause();movie.hidden=true}
    movie=opening?reveal:ambient;
    const clip=movie;
    if(!clip.hasAttribute('src'))clip.src=opening?'assets/reveal.mp4':'assets/ambient.mp4';
    else if(clip.currentTime>0)clip.currentTime=0;
    if(!opening && clip.readyState<2){
      poster.src='assets/scene.webp';
      poster.hidden=false;
      clip.hidden=true;
    }else{
      clip.hidden=false;
      poster.hidden=true;
    }
      if(clip.readyState<2)timeout=setTimeout(()=>still(),12000);
  }
  function switchToFilm(){
    if(fallback||movie)return;
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    frame=0;
    world=null;
    useFilm();
  }
  function useFilm(){
    if(fallback||movie)return;
    reveal=document.createElement('video');
    if(!reveal.canPlayType('video/mp4; codecs="avc1.640028"')){still();return}
    ambient=document.createElement('video');
    ambient.loop=true;
    for(const clip of [reveal,ambient]){
      clip.muted=true;
      clip.defaultMuted=true;
      clip.playsInline=true;
      clip.preload='auto';
      clip.disablePictureInPicture=true;
      clip.hidden=true;
      clip.setAttribute('aria-label',canvas.getAttribute('aria-label'));
      clip.addEventListener('error',()=>{if(clip===movie)still()});
      clip.addEventListener('loadeddata',()=>{
        if(clip!==movie)return;
        clearTimeout(timeout);
        if(paused && !poster.hidden)return;
        poster.hidden=true;
        clip.hidden=false;
        });
      stage.appendChild(clip);
    }
    reveal.addEventListener('playing',()=>{
      if(!ambient.hasAttribute('src'))ambient.src='assets/ambient.mp4';
    });
    reveal.addEventListener('timeupdate',()=>{
      if(movie===reveal && reveal.currentTime>.55)root.classList.add('begun');
    });
    reveal.addEventListener('ended',()=>{if(movie===reveal)finish(true)});
    canvas.hidden=true;
    selectFilm(assembling);
    schedule();
  }

  function init(){
    if(!home()||world||loading||fallback)return;
    if(paused && !assembling){
      canvas.hidden=true;
      poster.src='assets/scene.webp';
      poster.hidden=false;
      return;
    }
    loading=true;
    canvas.hidden=false;
    let gl;
    try{gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'})}catch{}
    if(!gl){useFilm();return}
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    software=!!debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
    if(software && document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')){
      useFilm();
      return;
    }
    const script=document.createElement('script');
    script.src='assets/world.js';
    script.onerror=switchToFilm;
    timeout=setTimeout(switchToFilm,15000);
    script.onload=async()=>{
      try {
        if(fallback||movie)return;
        const ready=await window.startWorld(canvas,gl);
        if(fallback||movie)return;
        world=ready;
        clearTimeout(timeout);
        invalidate();
      } catch(error) {switchToFilm()}
    };
    document.head.append(script);
  }

  skip.addEventListener('click',()=>finish());
  window.addEventListener('keydown',e=>{if(e.key==='Escape')finish()});
  window.addEventListener('pointermove',e=>{
    if(paused||e.pointerType==='touch'||!home())return;
    tx=2*e.clientX/innerWidth-1;
    ty=2*e.clientY/innerHeight-1;
  },{passive:true});
  document.addEventListener('pointerleave',()=>{tx=ty=0});
  new ResizeObserver(invalidate).observe(stage);
  new IntersectionObserver(([entry])=>{
    inFrame=entry.isIntersecting;
    schedule();
  }).observe(stage);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();switchToFilm()});
  document.addEventListener('visibilitychange',schedule);
  window.addEventListener('pageshow',invalidate);
  window.addEventListener('routechange',()=>{
    finish();
    root.classList.remove('arrived');
  });
  document.addEventListener('sectionready',()=>{init();invalidate()});
  reduced.addEventListener('change',()=>{
    paused=reduced.matches;
    if(paused)finish();
    else init();
    prev=0;
    invalidate();
  });
  if(first)start();
  init();
})();


