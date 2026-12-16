// Glass is lit in display space against the same virtual studio as the meadow.
// Units for the distance fields are artwork pixels, independent of display DPI.
export function createGlass(THREE, parent) {
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*x*(10+x*(-15+6*x))};
  const noise=`
    float hash(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float valueNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
        mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
    }
    float cloud(vec2 p){
      mat2 r=mat2(1.54,1.26,-1.26,1.54);
      float k=0.;
      for(int i=0;i<5;i++){
        k+=valueNoise(p)*exp2(-float(i)-1.);
        p=r*p+vec2(7.,13.);
      }
      return k;
    }
    float fall(float a,float b,float x){return 1.-smoothstep(a,b,x);}
    float lobe(vec2 p,vec2 wd){p/=wd;return exp(-dot(p,p));}
  `;
  const paneVertex=`
    varying vec2 vUv;
    varying vec3 nrm;
    void main(){
      vUv=uv;
      nrm=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const paneFragment=noise+`
    varying vec2 vUv;
    varying vec3 nrm;
    uniform vec2 size;
    uniform float time, index, amount, reveal;
    float roundedBox(vec2 p,vec2 b,float r){
      vec2 q=abs(p)-b+r;
      return min(max(q.x,q.y),0.)+length(max(q,0.))-r;
    }
    void main(){
      vec2 st=vec2(vUv.x,1.-vUv.y);
      vec2 p=(st-.5)*(size+vec2(14.));
      vec2 uv=p/size+.5;
      float d=roundedBox(p,size*.5,9.);
      float aa=clamp(fwidth(d)*.78,.31,1.32);
      if(d>aa) discard;
      float phase=time*.38+index*1.72;
      float drift=.04*sin(phase)*sin(uv.y*4.);
      vec2 coord=uv+vec2(.023*sin(phase),drift)+nrm.xy*.17;
      float grain=hash(floor(p*2.5))-.5;
      float corner=pow(max(0.,1.-abs(uv.x-.5)*1.6),2.);
      float rim=fall(-.18,aa+.56,abs(d+.75));
      float bevel=fall(-.15,3.45,abs(d+1.7));
      float top=fall(0.,.17,uv.y);
      float side=smoothstep(.74,1.,uv.x);
      vec3 tint=mix(vec3(.16,.286,.303),vec3(.255,.376,.406),uv.y);
      tint+=vec3(.065,.085,.094)*(.5+.5*cos(coord.x*4.2+phase*.24))*(.36+uv.y*.6);
      float alpha=.79;
      if(index<.5){tint*=.95;alpha=.83;}
      if(index>1.5){tint*=vec3(.77,.86,.85);alpha=.82;}
      vec3 chalk=vec3(1.,.948,.783);
      vec3 color=tint;
      float glow=0.;
      if(index>.5 && index<1.5){
        // A wind-sheared bank of sunlit cloud in the far right window.
        vec2 q=coord*vec2(3.6,4.4)+vec2(-.019*time,.02*sin(phase));
        float f=cloud(q);
        float bank=coord.y+.40*coord.x-.758+.28*(f-.49)+.062*sin(5.4*coord.x);
        float crest=smoothstep(-.045,.047,bank);
        float shadow=cloud(q*1.83+3.);
        vec3 valley=mix(vec3(.29,.33,.24),vec3(.59,.56,.41),shadow);
        color=mix(color,valley,.82*crest);
        glow=crest*fall(.07,.29,bank-.39*(shadow-.48));
        color=mix(color,vec3(1.,.967,.868),glow*.91);
        color+=vec3(.16,.13,.092)*exp(-abs(bank-.06)*8.);
        alpha+=crest*.13;
      }
      if(index>1.5){
        // Transmitted panes and moving skylight in the thicker front glass.
        float m=cloud(coord*5.+.02*time);
        float line=coord.y+.39*coord.x-1.12+.23*(m-.55);
        float reflection=exp(-abs(line)*11.)*smoothstep(.57,.92,uv.x);
        glow=reflection;
        color+=chalk*.92*reflection;
        color+=vec3(.25,.21,.15)*smoothstep(.58,.96,uv.y)*fall(.24,.37,uv.x);
        alpha-=.20*max(smoothstep(.6,.88,uv.x),fall(.06,.37,uv.x));
      }
      float reflection=pow(.5+.5*cos(10.*coord.x+coord.y*1.35+phase*.64),10.);
      color+=reflection*vec3(.024,.037,.033);
      float streak=exp(-pow(abs(uv.x-.71+.2*uv.y-.22*sin(phase))*34.,2.));
      color+=vec3(.043,.046,.032)*streak;
      color*=1.-.075*top;
      float glint=clamp(.095+.64*side+.32*uv.y+.32*pow(.5+.5*sin(phase+uv.y*8.+uv.x*3.),4.),0.,1.);
      color+=bevel*glint*chalk*.23;
      color+=chalk*side*pow(max(0.,1.-abs(uv.y-.49)),2.)*bevel*.33;
      if(index>1.5)color+=vec3(.36,.27,.17)*lobe(uv-vec2(.22,.99),vec2(.15,.17));
      color=mix(color,mix(vec3(.37,.535,.545),chalk,glint),rim*(.46+.54*glint));
      float hair=fall(0.,max(aa,.81),abs(p.y+size.y*.5-29.));
      color+=vec3(.29,.294,.245)*hair;
      for(int i=0;i<3;i++){
        vec2 shift=p+size*.5-vec2(13.6+float(i)*16.,14.8);
        float r=length(shift);
        color=mix(color,chalk*.94,fall(.16,max(aa+.19,.9),abs(r-4.55)));
        color+=.13*chalk*fall(0.,6.,r);
      }
      color+=grain*.032;
      alpha=max(alpha,.91*rim);
      float front=reveal*1.58-.2-uv.y+.08*uv.x;
      float trace=fall(0.,.031,abs(front));
      float open=smoothstep(-.062,.065,front);
      color+=chalk*trace*.64;
      color+=chalk*(1.-reveal)*.87*rim;
      gl_FragColor=vec4(color,amount*mix(.95*rim,alpha,open)*fall(-aa,aa,d));
    }`;

  // Three independent panes. Shallow perspective, rolled top edges and
  // matching light strips give the three surfaces a common light source.
  const panes = [
    [600,277,-103,226,192,.043,.132,1.06],
    [886,334,-83,249,205,.062,.099,1.41],
    [764,202,-62,222,198,.038,.128,1.75]
  ].map(([x,y,z,w,h,roll,shear,start],index)=>{
    const geo=new THREE.PlaneGeometry(w+14,h+14,24,18);
    const positions=geo.attributes.position;
    for(let i=0;i<positions.count;i++){
      let px=positions.getX(i),py=positions.getY(i);
      positions.setXYZ(i,px+shear*py,py-roll*px+.00014*px*py,
        .028*px-.07*py);
    }
    geo.computeVertexNormals();
    const uniforms={index:{value:index},size:{value:new THREE.Vector2(w,h)},
      amount:{value:0},reveal:{value:0},time:{value:0}};
    const mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
      uniforms,vertexShader:paneVertex,fragmentShader:paneFragment,
      side:THREE.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false
    }));
    mesh.renderOrder=-150+index;
    parent.add(mesh);
    return (t,dx,dy)=>{
      const u=ease((t-start)/1.77);
      mesh.visible=t>=start;
      if(!mesh.visible)return;
      const offset=1-u;
      const phase=t*.52+index*2.;
      mesh.position.set(x+offset*(index===1?103:-82)+Math.sin(phase*.7)*4+dx*9,
        -y-141*offset+Math.cos(phase)*6.4-dy*6,z+offset*68+Math.sin(phase)*4);
      mesh.rotation.set(-.6*offset+Math.sin(phase*.66)*.044+dy*.04,
        (index===1?-1:1)*offset*.93+Math.cos(phase*.61)*.065+dx*.06,
        offset*(index===0?.22:-.18)+Math.sin(phase)*.009);
      mesh.scale.set(.71+.29*u,.55+.45*u,1);
      uniforms.amount.value=ease((t-start)/.68);
      uniforms.reveal.value=ease((t-start-.12)/1.49);
      uniforms.time.value=t;
    };
  });
  const sphereVertex=`
    varying vec3 vNorm;
    void main(){
      vNorm=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `;
  const sphereFragment=noise+`
    varying vec3 vNorm;
    uniform float time,seed,amount,radius;
    const vec3 gold=vec3(1.,.877,.562);
    const vec3 sun=vec3(1.,.97,.831);
    void main(){
      vec3 n=normalize(vNorm);
      vec2 p=n.xy;
      vec3 refl=reflect(vec3(0.,0.,-1.),n);
      vec3 ray=refract(vec3(0.,0.,-1.),n,.67568);
      // Two interfaces: rays enter the polished shell and leave it at
      // the other point of intersection with the unit sphere.
      vec3 hit=normalize(n-2.*dot(n,ray)*ray);
      vec3 exitRay=refract(ray,-hit,1.48);
      float t=time*.45+seed;
      float fresnel=.035+.965*pow(1.-max(n.z,0.),4.);
      float a=.15*sin(t*.48)+.31*sin(seed*4.2);
      vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p;
      q+=vec2(.072*cos(t+.5),.045*sin(t));
      q.x+=q.y*q.y*(.1+.16*sin(seed));
      q.y+=.042*sin(3.*q.x+2.*q.y+t*.92);
      float rim=smoothstep(.86,1.,length(p));
      float grain=hash(floor((refl.xy+vec2(.13*seed,0.))*radius*1.06));
      float gr=cloud(refl.xy*3.+.13*sin(t));
      float hedge=smoothstep(.25,.48,refl.y+gr*.32+.12*refl.x-.17*sin(t));
      vec3 color=vec3(.008,.019,.016)+.028*(1.-n.z);
      color+=hedge*(vec3(.074,.081,.005)+gold*(.095*gr+.69*pow(grain,16.)));
      color+=vec3(.04,.062,.068)*abs(exitRay.y)*.43;
      // A reversed, curved reflection of the blue panes.
      vec2 rect=vec2(q.x+.41+.24*q.y, q.y-.015);
      float windowLight=fall(.0,.028,roundedWindow(rect));
      windowLight*=.6+.39*cos(seed*3.83+.39*sin(time*.4));
      color+=vec3(.18,.278,.32)*windowLight*(.74+gr*.55);
      color+=vec3(.11,.15,.17)*lobe(q+vec2(.47,.1),vec2(.38,.29));
      float lower=abs(length((q-vec2(.09,.13))*vec2(.84,.86))- .857);
      float inner=abs(length((q-vec2(.13,.23))*vec2(.67,.9))-.801);
      color+=sun*fall(.0,.04,lower)*fall(-.55,.05,q.y)*.47;
      color+=gold*fall(0.,.041,inner)*fall(-.55,.02,q.y)*.32;
      color+=gold*lobe(q-vec2(.1,-.81),vec2(.49,.13))*.49;
      color+=sun*pow(clamp(dot(refl,normalize(vec3(.76,.69,-.39))),0.,1.),36.)*.52;
      color+=sun*pow(clamp(dot(refl,normalize(vec3(-.95,-.23,-.37))),0.,1.),47.)*1.4;
      color+=sun*lobe(p-vec2(.668+.05*sin(t),.561),vec2(.096,.11))*1.23;
      color+=sun*lobe(p-vec2(-.864,-.17),vec2(.085,.215))*.82;
      color+=sun*lobe(p-vec2(-.5,-.737),vec2(.19,.039))*.51;
      color+=sun*fresnel*(.47+.55*gr)+rim*vec3(.16,.145,.067);
      color+=vec3(.028,.032,.016)*gr;
      float ribbon=abs(q.x-.26*q.y+.81-.11*sin(8.*q.y+seed));
      color+=fall(0.,.028,ribbon)*smoothstep(.38,.98,length(p))*sun*.52;
      color+=vec3(.39,.23,.068)*lobe(q-vec2(.27,-.79),vec2(.4,.12));
      color+=vec3(.24,.35,.26)*smoothstep(.89,.96,length(p))*(.35+.65*sin(19.*q.y+time*.4))*.27;
      if(seed>3.5){
        float arc=abs(q.y+.014+q.x*-.40+.16*sin(q.x*3.+t*.21));
        color+=sun*(.13+.72*fall(.04,.29,arc))*(.5+.5*gr);
      }
      gl_FragColor=vec4(color,amount*(.94-.12*windowLight));
    }`.replace('    void main()',`
    float roundedWindow(vec2 p){
      return max(abs(p.x)-.338,abs(p.y)-.297);
    }
    void main()`);
  const orbGeo=new THREE.SphereGeometry(1,72,48);
  const orbs=[
    [495,222,121,56,1.35],[373,354,168,36,1.04],[525,353,134,27,1.73],
    [605,323,88,18.8,2.09],[915,349,102,18.6,2.23],[795,479,128,17.9,1.79],
    [626,369,-135,13.5,2.43]
  ].map(([x,y,z,r,start],i)=>{
    const uniforms={time:{value:0},seed:{value:i},amount:{value:0},radius:{value:r}};
    const orb=new THREE.Mesh(orbGeo,new THREE.ShaderMaterial({
      uniforms,vertexShader:sphereVertex,fragmentShader:sphereFragment,
      transparent:true,depthWrite:false
    }));
    orb.renderOrder=i===6?-156:24+i;
    parent.add(orb);
    const glow=new THREE.Mesh(new THREE.PlaneGeometry(2,2),
      new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
        vertexShader:paneVertex,fragmentShader:noise+`
          uniform float amount, time, seed;
          varying vec2 vUv;
          void main() {
            vec2 q=(vUv-.5)*3.9;
            float k=.71+.25*sin(time*.67+seed*1.47);
            vec2 d=q-vec2(.668+.05*sin(time*.45+seed),.561);
            float s=.32*lobe(d,vec2(.26))+.09*lobe(d,vec2(.45))
              +.20*lobe(d,vec2(.023,.34))+.24*lobe(d,vec2(.28,.021));
            vec2 e=q-vec2(-.88,-.21);
            float fill=.29*lobe(e,vec2(.24,.34))+.083*lobe(e,vec2(.58,.57));
            gl_FragColor=vec4(k*s*vec3(1.,.926,.795)+fill*vec3(.83,1.,.74),amount);
          }`}));
    glow.renderOrder=orb.renderOrder+10;
    parent.add(glow);
    return (t,dx,dy)=>{
      const u=ease((t-start)/1.96);
      const t0=t*.73+i*2.57;
      orb.visible=glow.visible=t>start;
      if(!orb.visible)return;
      const retreat=1-u,curve=Math.sin(u*Math.PI);
      orb.position.set(x+retreat*(660-x)+Math.cos(i*9.)*curve*73+Math.cos(t0*.69)*5-dx*r*.26,
        -y-(501-y)*retreat+curve*30+Math.sin(t0)*8+dy*r*.21,
        z+curve*80+Math.sin(t0)*16);
      orb.scale.setScalar(r*(.02+.98*Math.sqrt(u)));
      glow.position.copy(orb.position);
      glow.position.z+=r;
      glow.scale.setScalar(orb.scale.x*1.95);
      uniforms.time.value=t;
      uniforms.amount.value=ease((t-start)/.79);
    };
  });
  return (t,dx,dy)=>{
    panes.forEach(update=>update(t,dx,dy));
    orbs.forEach(update=>update(t,dx,dy));
  };
}
