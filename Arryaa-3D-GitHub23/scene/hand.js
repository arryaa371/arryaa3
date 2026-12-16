// Camera-projected skin on a posed relief. The supplied lighting and silhouette
// are registered at 1320 × 737. Only the hand UVs are sampled from the plate.
export function createHand(THREE, parent, image) {
  const texture = new THREE.Texture(image);
  texture.needsUpdate = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  const mask = document.createElement('canvas');
  mask.width = 2520;
  mask.height = 872;
  const pen = mask.getContext('2d');
  pen.scale(4, 4);
  pen.translate(0, -416);
  const contour = new Path2D(`
    M0 565 C61 559 112 543 171 534
    C218 526 259 519 294 502 C337 482 378 451 407 433
    Q414 428 423 430 Q442 436 451 433 C470 429 493 427 510 426
    C516 426 525 432 537 435 C563 443 575 446 590 454
    C607 465 624 465 620 478 C616 497 593 489 566 479
    Q563 479 565 482 Q582 503 587 517 L599 547
    C601 555 590 556 584 552 L573 545 Q564 546 550 530
    L536 532 C538 547 527 555 514 558 Q487 567 461 558
    C443 553 419 562 403 571 L356 601 C329 615 300 627 256 634
    L0 634 Z
    M424 506 Q436 495 448 496 Q473 500 483 510 Q448 510 424 513 Z
    M499 483 L503 483 Q523 495 534 509 L509 491 Z`);
  pen.fillStyle = '#fff';
  pen.fill(contour, 'evenodd');
  const matte = new THREE.CanvasTexture(mask);
  // Vary the surface depth along the bones and round it across each digit.
  // This also gives the travelling light a continuous field of normals.
  const skin = new THREE.PlaneGeometry(630, 218, 210, 78);
  const pos = skin.attributes.position;
  function segment(x,y,ax,ay,bx,by,r) {
    const dx=bx-ax, dy=by-ay;
    const u=Math.min(1, Math.max(0, ((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)));
    return Math.exp(-((x-ax-dx*u)**2+(y-ay-dy*u)**2)/(r*r));
  }
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i)+315, y=525-pos.getY(i);
    const wrist=segment(x,y,0,606,382,506,53);
    const palm=segment(x,y,365,515,424,462,64);
    const index=segment(x,y,420,453,517,461,24)+segment(x,y,517,461,573,538,17);
    const middle=segment(x,y,483,442,609,476,19);
    const thumb=segment(x,y,377,540,512,538,26);
    const depth=32*wrist+24*palm+11*index+8*middle+18*thumb;
    pos.setXYZ(i,x,-y,448+depth);
  }
  skin.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms:{ skinMap:{value:texture}, matte:{value:matte}, time:{value:0} },
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec2 surface;
      varying vec3 n;
      void main(){
        n=normal;
        surface=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D skinMap,matte;
      uniform float time;
      varying vec2 surface;
      varying vec3 n;
      float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){
        vec2 p=surface;
        float mask=texture2D(matte,vec2(p.x/630.,(634.-p.y)/218.)).a;
        if(mask<.002) discard;
        vec2 uv=vec2(p.x/1320.,1.-p.y/737.);
        vec2 dx=vec2(1.0/1320.,0.),dy=vec2(0.,1.0/737.);
        vec3 skin=texture2D(skinMap,uv).rgb;
        vec3 lo=(texture2D(skinMap,uv+dx).rgb+texture2D(skinMap,uv-dx).rgb+
                 texture2D(skinMap,uv+dy).rgb+texture2D(skinMap,uv-dy).rgb)*.25;
        skin=max(vec3(0.),skin+(skin-lo)*.42-.009);
        float lit=smoothstep(.015,.65,skin.r);
        float pulse=sin(time*.52+dot(p,vec2(.012,.009)));
        vec3 light=normalize(vec3(.46*pulse,.65,.75));
        skin+=lit*(.035*pulse+.049*pow(max(dot(n,light),0.),5.))*vec3(1.,.88,.63);
        skin+=lit*(grain(floor(p*3.))-.5)*.057;
        float lum=smoothstep(2.12,3.28,time);
        float edge=lum*1040.-p.x-110.+(p.y-510.)*.46;
        float appear=smoothstep(-65.,185.,edge)*smoothstep(2.11,2.42,time);
        float band=exp(-pow(abs(edge-62.)/55.,2.));
        skin+=band*vec3(.65,.48,.22)*(.15+lit);
        float fade=smoothstep(0.,86.,p.x)*smoothstep(0.,15.,634.-p.y);
        gl_FragColor=vec4(skin,mask*appear*fade);
      }`
  });
  const mesh = new THREE.Mesh(skin,material);
  mesh.renderOrder=90;
  parent.add(mesh);
  return t=>{ mesh.visible=t>2.12; material.uniforms.time.value=t; };
}
