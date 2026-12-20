(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const main = $('#main');
  const sections = [...main.querySelectorAll('[data-page]')];
  const nav = $('nav');
  const menu = $('#destinations');
  const lens = $('.lens');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...nav.querySelectorAll('a')];

  let activePage;
  const centers = [];
  let hover=null, focused=null, dragging=false;

  let left=0, right=0, targetL=0, targetR=0, vL=0, vR=0, motionFrame=0, lastTick=0;
  let warm=false;

  // The two sides chase the same target on independent springs. The leading
  // side responds first so the highlights stretch and settle with the lens.
  function paint(){
    lens.style.transform='translate3d('+left+'px,-50%,0)';
    lens.style.width=Math.max(28,right-left)+'px';
    // Bend the labels toward the centre of the moving highlight.
    const half=(right-left)/2,mid=left+half;
    centers.forEach((center,i)=>{
      const focus=Math.max(0,1-Math.abs(mid-center)/(half+16));
      links[i].style.setProperty('--zoom',String(1+(reduced.matches?0:.05*focus*focus)));
    });
    lens.style.setProperty('--squish',String(Math.max(.88,1-Math.abs(vR-vL)*.00016)));
  }
  function move(now){
    // This analytic spring stays stable over a dropped frame. Integrate the
    // full elapsed interval so a busy browser cannot leave the lens behind.
    const dt=Math.max(.001,(now-lastTick)/1000);
    lastTick=now;
    const positive=targetL+targetR>left+right;
    const chase=(x,v,target,lead)=>{
      const f=lead?29:22;
      const d=x-target;
      const attenuation=Math.exp(-f*dt);
      return [target+(d+(v+f*d)*dt)*attenuation,(v-f*(v+f*d)*dt)*attenuation];
    };
    [left,vL]=chase(left,vL,targetL,!positive);
    [right,vR]=chase(right,vR,targetR,positive);
    paint();
    if(Math.abs(left-targetL)+Math.abs(right-targetR)>.13){
      motionFrame=requestAnimationFrame(move);
    }else{
      left=targetL;right=targetR;vL=vR=motionFrame=0;paint();
    }
  }
  function selectLens(instant=false){
    const target=hover||focused||links.find(a=>a.hash==='#'+activePage)||links[0];
    for(const el of links)el.classList.toggle('under-lens',el===target);
    targetL=target.offsetLeft; targetR=targetL+target.offsetWidth;
    if(instant||!warm||reduced.matches){
      cancelAnimationFrame(motionFrame);
      vL=vR=motionFrame=0;
      left=targetL;right=targetR;paint();warm=true;
    }else if(!motionFrame){
      lastTick=performance.now();motionFrame=requestAnimationFrame(move);
    }
  }
  function updateNav(){
    for(const link of links){
      if(link.hash==='#'+activePage)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    selectLens();
  }
  function track(event){
    const r=menu.getBoundingClientRect();
    const x=event.clientX-r.left;
    const closest=links.reduce((a,b)=>Math.abs(x-centers[links.indexOf(a)])<Math.abs(x-centers[links.indexOf(b)])?a:b);
    if(hover!==closest){
      hover=closest;selectLens();
      menu.dataset.tip=hover.getAttribute('aria-label');
      menu.style.setProperty('--tip-x',centers[links.indexOf(hover)]+'px');
    }
    menu.style.setProperty('--light-x',x+'px');
    lens.style.setProperty('--shine',Math.round(100*Math.max(0,Math.min(1,(x-targetL)/(targetR-targetL))))+'%');
  }
  function measureNav(){
    links.forEach((el,i)=>{centers[i]=el.offsetLeft+el.offsetWidth/2});
    selectLens(true);
  }
  new ResizeObserver(measureNav).observe(menu);
  document.fonts.ready.then(measureNav);
  menu.addEventListener('pointermove',e=>{
    if(e.pointerType!=='touch'||dragging)track(e);
  });
  function clearLight(){
    hover=null;selectLens();
    lens.style.removeProperty('--shine');
    menu.style.removeProperty('--light-x');
  }
  menu.addEventListener('pointerleave',()=>{if(!dragging)clearLight()});
  let origin=null,suppressClick=false;
  menu.addEventListener('dragstart',e=>e.preventDefault());
  menu.addEventListener('pointerdown',e=>{
    if(e.button||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    suppressClick=false;
    origin={x:e.clientX,y:e.clientY};
    track(e);
    menu.classList.add('pressed');
  });
  menu.addEventListener('pointermove',e=>{
    if(!origin||dragging||!e.buttons)return;
    if(Math.abs(e.clientX-origin.x)>6){
      dragging=true;menu.setPointerCapture(e.pointerId);track(e);
    }
  });
  function release(e){
    if(!origin)return;
    menu.classList.remove('pressed');
    origin=null;
    if(dragging){
      dragging=false;
      suppressClick=true;
      if(menu.hasPointerCapture(e.pointerId))menu.releasePointerCapture(e.pointerId);
      if(e.type==='pointerup'&&hover&&Math.abs(e.clientY-menu.getBoundingClientRect().top)<90){
        if(hover.hash===location.hash)showPage();
        else location.hash=hover.hash;
      }
    }
    clearLight();
  }
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',release);
  menu.addEventListener('click',e=>{
    if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation();suppressClick=false}
  },true);
  nav.addEventListener('focusin',e=>{
    focused=e.target.closest('a');hover=null;selectLens();
    focused?.scrollIntoView({block:'nearest',inline:'nearest'});
  });
  nav.addEventListener('focusout',()=>{focused=null;selectLens()});
  nav.addEventListener('keydown',event=>{
    const i=links.indexOf(event.target);
    const next={Home:0,End:links.length-1,ArrowLeft:(i+links.length-1)%links.length,ArrowRight:(i+1)%links.length};
    if(i!==-1 && Object.hasOwn(next,event.key)){
      event.preventDefault();links[next[event.key]].focus();
    }
  });

  history.scrollRestoration = 'manual';
  const positions = new Map();
  let route = '';
  let pageAnimation;
  let traversing = false;
  window.addEventListener('popstate', event => {
    // Hash navigations also fire popstate. Our own history entries have a key.
    traversing = Boolean(event.state?.pageKey);
  });
  function showPage(initial = false, opening = false) {
    if (!initial) window.dispatchEvent(new CustomEvent('routechange'));
    const hash = opening ? 'home' : location.hash.slice(1);
    if (hash === 'main' && activePage) {
      main.focus({preventScroll: true});
      window.scrollTo(0, 0);
      return;
    }
    const anchor = document.getElementById(hash);
    const target = anchor?.matches('.project, #about-background') ? anchor : null;
    const requested = hash === 'blog' || hash === 'essays' || hash.startsWith('essays/') ? 'writing' : hash;
    const section = target?.closest('[data-page]') ||
      sections.find(page => page.dataset.page === requested) || $('#page-home');
    const oldPage = activePage;
    activePage = section.dataset.page;
    hover=focused=null;
    document.documentElement.dataset.current=activePage;
    sections.forEach(page => { page.hidden = page !== section; });
    document.title = activePage === 'home' ? 'Arryaa Oduru' :
      section.querySelector('h1').textContent + ' — Arryaa Oduru';
    updateNav();

    route = history.state?.pageKey || String(performance.now());
    if (!history.state?.pageKey && location.protocol !== 'file:') {
      history.replaceState({ ...history.state, pageKey: route }, '');
    }
    if (traversing && positions.has(route)) window.scrollTo(0, positions.get(route));
    else if (target) target.scrollIntoView({block: 'start'});
    else window.scrollTo(0, 0);
    traversing = false;
    if (!initial) (target || main).focus({preventScroll: true});
    window.resizeSculpture?.();
    document.dispatchEvent(new CustomEvent('sectionready',{detail:activePage}));
    pageAnimation?.cancel();
    if (!initial && !reduced.matches && activePage !== oldPage && section.animate) {
      pageAnimation = section.animate(
        [{opacity: 0, transform: 'translateY(4px)'}, {opacity: 1, transform: 'none'}],
        { duration: 190, easing: 'ease-out' }
      );
    }
  }
  window.addEventListener('scroll', () => { positions.set(route, scrollY); }, {passive: true});
  window.addEventListener('hashchange', () => showPage());
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey) return;
    if (link.matches('.skip')) {
      event.preventDefault();
      main.focus({preventScroll: true});
      window.scrollTo(0, 0);
    } else if (link.hash === location.hash) {
      event.preventDefault();
      showPage();
    }
  });
  reduced.addEventListener('change', () => pageAnimation?.cancel());
  const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  const deferPage = reload && !reduced.matches && location.hash && location.hash !== '#home';
  if (deferPage) {
    document.addEventListener('introfinished', () => showPage(true), {once:true});
  }
  showPage(true, Boolean(deferPage));
})();

