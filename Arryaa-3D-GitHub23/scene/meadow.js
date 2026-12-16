// A pair of graded surfaces. Stations describe each ridgeline and the fall of
// grazing light across it. In projection X is right, -Y is down, +Z is near.
export function createMeadow(THREE, parent) {
  const clock = { value: 0 };
  const pixelScale = { value: 1 };
  const dimensions = new THREE.Vector2();
  let state = 0x685eb95e;
  const random = () => ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296);
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = (a,b,x) => {
    const t = clamp((x-a)/(b-a));
    return t*t*(3-2*t);
  };
  const bell = x => Math.exp(-x*x);

  // Nonuniform cubic Hermite splines keep both the profile and its first
  // derivative continuous at the joins. Rows are [x, crest, foot, rim, width].
  function profile(stations) {
    const end = stations.length-1;
    const slopes = stations.map((row,i) => {
      const a = stations[Math.max(0,i-1)], b = stations[Math.min(i+1,end)];
      return row.map((_,j) => (b[j]-a[j]) / (b[0]-a[0]));
    });
    return x => {
      let i=0;
      while (i+1<end && x>stations[i+1][0]) ++i;
      const a=stations[i], b=stations[i+1], w=b[0]-a[0], u=(x-a[0])/w;
      const v=1-u, A=v*v*(1+2*u), B=u*u*(3-2*u);
      return a.map((val,j) => val*A + b[j]*B + u*v*w*(v*slopes[i][j]-u*slopes[i+1][j]));
    };
  }

  const rear = profile([
    [371,534,535,.10,20],[440,497,563,.25,38],[504,456,563,.27,50],
    [552,432,565,.32,53],[580,430,566,.29,46],[606,422,564,.32,40],
    [646,396,552,.23,43],[670,395,541,.36,32],[706,395,529,.31,34],
    [734,388,520,.42,30],[756,392,508,.47,40],[780,403,500,.28,45],
    [815,417,500,.20,33],[836,444,445,.10,32]
  ]);
  const fore = profile([
    [468,538,539,.20,53],[555,505,581,.31,53],[612,479,591,.41,41],
    [669,455,606,.43,45],[706,438,617,.40,37],[746,425,624,.42,26],
    [787,412,636,.39,17],[815,408,642,.41,14],[853,410,646,.44,13],
    [873,414,643,.52,17],[906,429,639,.56,26],[931,449,636,.60,34],
    [961,471,634,.62,43],[997,499,625,.64,52],[1039,522,620,.61,73],
    [1070,541,620,.62,118],[1105,554,615,.61,140],[1134,566,599,.57,119],
    [1166,584,584,.47,89]
  ]);

  const positions=[], grades=[], triangles=[];
  const bladeCounts = [8900,40600], dropCounts = [6800,36500];
  const particlesFor = ([rearCount,frontCount]) => ({
    data:new Float32Array(9*(frontCount+rearCount)), size:0
  });
  const grass=particlesFor(bladeCounts), dew=particlesFor(dropCounts);
  function buildSlope(sample, x0, x1, z0, z1, cols, rows, blades, drops) {
    const front = sample === fore;
    const start = positions.length/3;
    const columns=[];
    for (let i=0; i<=cols; i++) {
      const x=x0+(x1-x0)*i/cols;
      const [,top,foot,rim,span]=sample(x);
      // Undulations taper out at each end of the ribbon.
      const taper = smooth(0,28,foot-top);
      const crest = top + taper*(.59*Math.sin(.146*x) + .56*Math.sin(.221*x+1.9) + .29*Math.sin(.47*x));
      const base = foot + taper*(.91*Math.sin(.16*x+2.8) + .5*Math.sin(.31*x));
      const column=[];
      for (let j=0; j<=rows; j++) {
        const v=j/rows, s=v*(.28+.72*v);
        const y=crest+(base-crest)*s;
        const d=y-crest;
        const z=z0 + (z1-z0)*v + taper*v*(1-v)*Math.sin(x*.021)*9;
        const distance = d + 2.15*Math.sin(.09*x-.065*y) + 1.2*Math.sin(.183*x+.11*y);
        const face = rim*Math.exp(-Math.pow(Math.max(0,distance)/span,1.42));
        // A warm reflected light climbs the lower contour. Near the middle it
        // grazes only the crest, leaving the face in near-black silhouette.
        let bounce;
        if (front) {
          const near = 551+.22*(x-866)+.00094*(x-866)*(x-866)+2.3*Math.sin(x*.12);
          const fill = .49*smooth(735,873,x)*(1-smooth(987,1090,x));
          const edge = near-11+.12*(x-854);
          bounce = fill * smooth(edge-18,edge+13,y) * (.64+.36*bell((near+14-y)/37));
          bounce += .135*bell((x-708)/63)*bell((y-503)/16);
          bounce += .135*bell((x-772)/61)*bell((y-518)/48);
          bounce += .095*bell((x-704)/124)*bell((y-550)/50);
          bounce += .095*bell((x-650)/85)*bell((y-478)/32);
          bounce += .056*bell((x-994)/146)*bell((y-588)/41);
          bounce += .022*bell((x-997)/60);
        } else {
          bounce = .18*smooth(9,60,d)+.09*bell((x-715)/61)*bell((y-433)/25);
        }
        const fade = smooth(x0,x0+56,x)*smooth(0,front?12:8,base-y);
        const intensity = clamp((face+bounce+.009) * (1+.033*Math.sin(.13*x+.07*y)+.03*Math.sin(.27*y-.03*x)));
        const sheen = bell(d/12);
        const light = intensity*fade;
        positions.push(x,-y,z);
        grades.push(light,sheen,fade);
        column.push([x,-y,z,light,sheen,fade]);
        if (i<cols && j<rows) {
          const a=start+i*(rows+1)+j, b=a+rows+1;
          triangles.push(a,a+1,b,b,a+1,b+1);
        }
      }
      columns.push(column);
    }
    // Barycentric scattering inside actual terrain triangles means the grass
    // stays attached when the camera turns. Bias a few seeds to the skyline.
    function scatter(target,count) {
      const p = new Float32Array(6);
      for (let i=0; i<count; i++) {
        let f=random()*cols;
        if (front && random()<.43) f=cols*(.33+.63*random());
        const u=Math.floor(f), sx=f-u;
        const v=random();
        const g=rows*(random()<.15 ? v*v : Math.pow(v,.76));
        const k=Math.floor(g), sy=g-k;
        const a=columns[u][k], b=columns[u+1][k], c=columns[u][k+1], d=columns[u+1][k+1];
        for (let j=0; j<6; j++) {
          p[j] = sx+sy<1 ? a[j]+(b[j]-a[j])*sx+(c[j]-a[j])*sy :
            d[j]+(c[j]-d[j])*(1-sx)+(b[j]-d[j])*(1-sy);
        }
        if (p[5]<.035 || p[3]<.046 && random()>.17) continue;
        const offset = target.size++ * 9;
        p[2]+=.28;
        target.data.set(p,offset);
        target.data[offset+6]=random();
        target.data[offset+7]=random();
        target.data[offset+8]=random();
      }
    }
    scatter(grass,blades);
    scatter(dew,drops);
  }
  buildSlope(rear,371,836,-40,-15,88,24,bladeCounts[0],dropCounts[0]);
  buildSlope(fore,468,1166,-11,65,154,44,bladeCounts[1],dropCounts[1]);

  // The same wind phase moves grass tips, lifts glints and changes the
  // illumination of the nap. Different length scales keep gusts irregular.
  const shared = `
    uniform float t;
    attribute vec3 grade;
    varying vec3 tint;
    varying float alpha;
    float wind(vec3 p) {
      float wave = sin(dot(p,vec3(.034,.019,.026))-1.53*t);
      return .56*wave+.28*sin(.081*p.x+.056*p.z-2.28*t+.87*wave)+.16*sin(.13*p.y+t);
    }
    float waveStart(vec3 p) {
      return max(.05,.055+.87*smoothstep(360.,1170.,p.x)+.10*sin(p.x*.013+p.z*.021)+.10*(p.z+40.)/105.);
    }
    vec3 lift(vec3 p,float k) {
      return p + vec3(-46.*k*k,-64.*k, -22.*k);
    }
    vec3 olive(float c) {
      return vec3(c,c*.927 + .036*smoothstep(.0,.18,c),c*(.49+.21*smoothstep(.34,.79,c)));
    }
  `;
  function material(vertex, fragment, additive=false) {
    return new THREE.ShaderMaterial({
      uniforms: { t:clock, px:pixelScale },
      vertexShader: shared+vertex,
      fragmentShader: 'varying vec3 tint; varying float alpha;\n'+fragment,
      transparent:true, depthWrite:false,
      side:THREE.DoubleSide, forceSinglePass:true,
      blending:additive?THREE.AdditiveBlending:THREE.NormalBlending
    });
  }
  function install(mesh,order,name) {
    mesh.name=name;
    mesh.renderOrder=order;
    mesh.frustumCulled=false;
    parent.add(mesh);
  }
  const surface = new THREE.BufferGeometry();
  surface.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  surface.setAttribute('grade',new THREE.Float32BufferAttribute(grades,3));
  surface.setIndex(triangles);
  const surfaceMat=material(`
    varying vec2 xy;
    void main() {
      xy=position.xy;
      float age=t-waveStart(position);
      float k=1.-smoothstep(.15,1.0,age);
      vec3 p=lift(position,k);
      float breeze=wind(position);
      float front=smoothstep(.35,.73,age)*(1.-smoothstep(.73,1.1,age));
      float c=grade.x*(.79+.085*breeze);
      tint=olive(c)+vec3(.12,.088,.039)*front;
      alpha=smoothstep(.17,.92,age)*smoothstep(.0,.9,grade.z);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying vec2 xy;
    float grain(vec2 p) {
      vec3 v=fract(vec3(p.xyx)*.1031);
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z)-.5;
    }
    void main() {
      if (alpha<.001) discard;
      vec2 p=xy+vec2(.41*xy.y,.07*xy.x);
      float detail=1.-smoothstep(.4,1.75,fwidth(p.x));
      float a=grain(floor(p*1.4));
      float b=grain(floor(p*vec2(2.9,1.7)));
      vec3 base=tint*(1.+.125*a+.19*b*detail);
      gl_FragColor=vec4(base,alpha);
    }`);
  surfaceMat.depthWrite=true;
  install(new THREE.Mesh(surface,surfaceMat),-120,'Velvet ridges');

  function particles({data,size},instances) {
    const geometry=instances?new THREE.InstancedBufferGeometry():new THREE.BufferGeometry();
    const used=data.subarray(0,size*9);
    const buffer=instances ? new THREE.InstancedInterleavedBuffer(used,9)
                           : new THREE.InterleavedBuffer(used,9);
    if (instances) {
      geometry.instanceCount=size;
      geometry.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0, .5,0,0, 0,1,0],3));
    }
    geometry.setAttribute(instances?'root':'position',new THREE.InterleavedBufferAttribute(buffer,3,0));
    geometry.setAttribute('grade',new THREE.InterleavedBufferAttribute(buffer,3,3));
    geometry.setAttribute('seed',new THREE.InterleavedBufferAttribute(buffer,3,6));
    return geometry;
  }
  const blades=material(`
    attribute vec3 seed, root;
    void main() {
      float age=t-waveStart(root);
      float k=1.-smoothstep(.15,1.,age);
      float breeze=wind(root);
      float h=(.85+2.7*seed.y)*smoothstep(.12,.91,age);
      float bend=breeze+.87*(seed.z-.46);
      vec3 p=lift(root,k);
      p.x+=position.x*(.45+.71*seed.x)+position.y*h*(.54*bend+.27);
      p.y+=position.y*h;
      p.z+=position.y*h*seed.z;
      float light=grade.x*(.42+seed.x*.8+position.y*.58+.14*breeze);
      tint=olive(light)+vec3(.09,.071,.035)*position.y*grade.y;
      alpha=.73*smoothstep(.12,.83,age)*grade.z;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    void main(){ gl_FragColor=vec4(tint,alpha); }
  `);
  install(new THREE.Mesh(particles(grass,true),blades),-119,'Wind-swept grass');

  const sparks = material(`
    attribute vec3 seed;
    uniform float px;
    varying float impulse;
    void main() {
      float age=t-waveStart(position)-seed.x*.17;
      float life=smoothstep(.0,.27,age);
      float k=1.-smoothstep(0.,.86,age);
      float gather=4.*k*(1.-k);
      float breeze=wind(position);
      float angle=6.283*seed.y+2.3*k;
      vec3 p=lift(position,k);
      p.x+=k*(36.+91.*seed.z)*cos(angle) + breeze*.78;
      p.y+=k*(135.*seed.x+39.*sin(angle)) + 1.6*seed.z+.5*breeze;
      p.z+=k*(seed.z-.5)*88.+1.7;
      float l=grade.x;
      float phase=t*(.69+1.82*seed.y)+seed.z*31.+breeze*2.3;
      float flicker=.50+.5*sin(phase);
      float dew=smoothstep(.065,.32,l)*.60+.58*grade.y+.22;
      float flash=pow(flicker,5.)*(.45+seed.x*.75);
      float strength=(.064+.244*seed.z*seed.z+flash)*dew*grade.z;
      strength*=smoothstep(.011,.085,l);
      impulse=smoothstep(.71,1.,seed.x)*flash+gather*.33;
      float hot=.07+.73*seed.y*seed.y;
      float size=(.69+1.68*hot+.45*flash)*(1.+.46*gather);
      tint=mix(vec3(1.,.71,.32),vec3(1.,.976,.77),.42+.56*seed.x);
      float diameter=px*size;
      gl_PointSize=clamp(diameter,1.,28.);
      alpha=life*(strength+.54*gather)*min(1.,diameter*diameter);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying float impulse;
    void main() {
      vec2 q=gl_PointCoord-.5;
      float r=dot(q,q);
      float spark=exp(-19.*r)+.16*impulse*exp(-8.*r);
      gl_FragColor=vec4(tint,spark*alpha);
    }`,true);
  const glints=new THREE.Points(particles(dew,false),sparks);
  glints.onBeforeRender=(renderer,scene,camera) => {
    // gl_PointSize is in physical framebuffer pixels, including on Retina.
    renderer.getDrawingBufferSize(dimensions);
    const basis=glints.matrixWorld.elements;
    const scale=Math.hypot(basis[0],basis[1],basis[2]);
    pixelScale.value=dimensions.x*.5*Math.abs(camera.projectionMatrix.elements[0])*scale;
  };
  install(glints,-118,'Grazing sunlight');
  return t => { clock.value=t; };
}
