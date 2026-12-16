// Molded keycaps and a two-piece case. Each profile is swept around a
// rounded rectangle. One indexed mesh keeps the entire keyboard in one draw.
export function createKeyboard(THREE, parent) {
  const vertices = [], normals = [], profiles = [], triangles = [];
  const width = 480, depth = 168;
  const corners = 6;
  const skin = corners * 4;

  // Local coordinates are across the board, up from the plate, and toward
  // the typist. The projection in the vertex shader registers this small
  // stage with the fingertips while keeping full depth between the rows.
  function mold(x, z, w, d, section, center, onset, row) {
    const first = vertices.length / 3;
    function put(dx, dz, height, nx, ny, nz) {
      vertices.push(x + dx, height, z + dz);
      normals.push(nx, ny, nz);
      profiles.push(onset, row, dx, dz);
    }
    for (const [h, inset, radius, slope] of section) {
      const angle = slope * Math.PI / 180;
      const wh = w * 0.5 - inset - radius, dh = d * 0.5 - inset - radius;
      const start = vertices.length / 3;
      for (let k = 0; k < 4; k++) {
        const u = (k === 1 || k === 2) ? -wh : wh;
        const v = k >= 2 ? -dh : dh;
        for (let j = 0; j < corners; j++) {
          const a = (k + j / (corners - 1)) * Math.PI / 2;
          const c = Math.cos(a), s = Math.sin(a);
          put(u + radius*c, v + radius*s, h,
            Math.cos(angle)*c, Math.sin(angle), Math.cos(angle)*s);
        }
      }
      if (start !== first) {
        for (let i = 0; i < skin; i++) {
          const a = start + i, b = start + (i+1) % skin;
          triangles.push(a-skin, a, b, a-skin, b, b-skin);
        }
      }
    }
    const top = vertices.length / 3;
    put(0, 0, center, 0, 1, 0);
    for (let i = 0; i < skin; i++)
      triangles.push(top-skin+i, top, top-skin+(i+1)%skin);
  }

  // Height, perimeter inset, corner radius, normal elevation. Two narrow
  // return lips form the seam between the lower shell and the upper plate.
  mold(width/2, depth/2, width, depth, [
    [-35.8, 3.8, 6, -85], [-35.5, 2.5, 5, -44], [-34.4, 1.7, 4.5, -12],
    [-26.6, 1.1, 4.5, -4], [-26.1, 1.1, 4.5, 15], [-25.7, 1.55, 4.5, 80],
    [-25.1, 1.55, 4.5, -75], [-24.9, 0.65, 4.5, -32], [-24.2, 0.4, 4.5, 0],
    [-2, 0, 4.5, 1], [-1, 0.25, 4.5, 30], [-0.4, 0.8, 4.5, 58],
    [0, 1.8, 4.5, 90], [0, 6, 4, 90]
  ], 0, 0, -1);

  const singles = n => Array(n).fill(1);
  const rows = [
    [...singles(13), 2],
    [1.5, ...singles(12), 1.5],
    [1.75, ...singles(11), 2.25],
    [2.25, ...singles(10), 1.75, 1],
    [1, 1, 3, ...singles(10)]
  ];
  const pitch = (width - 14) / 15;
  rows.forEach((keys, row) => {
    let offset = 7;
    keys.forEach((units, column) => {
      const x = offset + pitch*units/2;
      const z = 6 + (row + .5)*31.2;
      const top = [9.25, 8.8, 8.2, 8.5, 9.0][row];
      const jitter = Math.sin(column*4.3 + row*2.9)*.023;
      const onset = 1.02 + x/width*.64 + z/depth*.25 + jitter;
      mold(x, z, pitch*units - 1.6, 29.5, [
        [.02, .35, 3.6, -6], [.75, .06, 3.3, 4],
        [top - 2.3, .94, 3.1, 11], [top - 1.45, 1.23, 3, 23],
        [top - .69, 1.72, 2.8, 45], [top - .18, 2.49, 2.7, 69],
        [top, 3.24, 2.6, 91], [top - .16, 5.8, 2.4, 94],
        [top - .38, 9.3, 2.1, 92], [top - .46, 12.5, 1.45, 91]
      ], top - .49, onset, row);
      offset += pitch*units;
    });
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('profile', new THREE.Float32BufferAttribute(profiles, 4));
  geometry.setIndex(triangles);

  const material = new THREE.ShaderMaterial({
    uniforms: { time: {value: 0} },
    transparent: true,
    depthWrite: true,
    vertexShader: `
      uniform float time;
      attribute vec4 profile;
      varying vec3 N, P;
      varying vec2 projected;
      varying float row, visiblePart, glow;
      void main() {
        float base = smoothstep(.65, 1.59, time);
        float cap = smoothstep(profile.x, profile.x+.63, time);
        row = profile.y;
        vec3 p = position;
        vec3 n = normal;
        float flight = 1.0-cap;
        if (row < 0.0) {
          visiblePart = smoothstep(.0,.78,base);
          glow = .0;
        } else {
          visiblePart = smoothstep(.0,.55,cap);
          // Each cap rotates into its seat, with no bounce or typing.
          float a = flight * (.42 + .12*sin(profile.x*13.));
          mat2 tilt = mat2(cos(a), sin(a), -sin(a), cos(a));
          p.yz = tilt * vec2(p.y - 4., profile.w) + vec2(4.,p.z-profile.w);
          n.yz = tilt * n.yz;
          p.y += flight*(39. + 10.*sin(13.*profile.x));
          p.x += flight*(p.x-240.)*.082;
          glow = 1.0-smoothstep(.01,.45,abs(cap-.69));
        }
        P = p;
        N = n;
        float u = p.x/480., v = p.z/168.;
        vec3 world = vec3(
          mix(502.+414.*u, 360.+481.*u, v),
          -mix(520.+48.*u, 568.+49.*u, v)+p.y*(.8+.2*v),
          154.+175.*v-38.*u+.34*p.y);
        projected = vec2(world.x,-world.y);
        world.y -= 29.*(1.-base);
        world.z -= 15.*(1.-base);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      uniform float time;
      varying vec3 N, P;
      varying vec2 projected;
      varying float row, visiblePart, glow;
      float segment(vec2 p, vec2 a, vec2 b) {
        vec2 d = b-a;
        return length(p-a-clamp(dot(p-a,d)/dot(d,d),0.,1.)*d);
      }
      void main() {
        if (visiblePart < .002) discard;
        vec3 n = normalize(N);
        vec3 ivory = vec3(.851,.837,.793);
        float right = max(0., n.x);
        float up = max(0., n.y);
        float side = max(0., n.z);
        float u = P.x/480., v = P.z/168.;
        float l = sin(1.3*time+P.x*.012+v*2.);
        vec3 c;
        if (row < 0.) {
          // Front fascia catches reflected green at its lip. The sunlit
          // right side rolls into a cooler, dark, recessed assembly seam.
          float h = (P.y+36.)/36.;
          vec3 fascia = mix(vec3(.017,.023,.009),vec3(.155,.18,.085),h);
          fascia += vec3(.092,.097,.064)*pow(h,5.);
          fascia += vec3(.128,.058,.023)*(1.-smoothstep(.1,.50,u));
          c = mix(fascia,ivory*(.81+.15*h),pow(right,.8));
          float seam = 1.-smoothstep(.17,.63,abs(P.y+25.48));
          c *= 1.-.36*seam;
          c += vec3(.08,.077,.044)*(1.-smoothstep(.0,.7,abs(P.y+24.64)))*right;
          float edge = min(min(P.x,480.-P.x),min(P.z,168.-P.z));
          float tray = smoothstep(2.,6.6,edge);
          float ao = tray*(.44+.23*smoothstep(.68,1.,v));
          vec3 plate = ivory * (1.06-ao);
          c = mix(c,plate,up*smoothstep(-2.,-.6,P.y));
          c *= mix(.15,1.,smoothstep(.02,.22,u));
          c += vec3(.063,.058,.036)*smoothstep(-1.4,-.28,P.y)*(1.-tray);
        } else {
          // Occlusion at the sockets, indirect light from adjacent rows,
          // and a soft strip reflection tracing each molded bevel.
          float h = smoothstep(.0,7.6,P.y);
          float bounce = .46-.31*smoothstep(2.55,4.,row);
          float skirt = bounce*(.70+.31*h);
          float diffuse = clamp(.91*up+.82*right-.08*side,.0,1.);
          c = mix(vec3(.075,.08,.045)+ivory*skirt, ivory, diffuse);
          c *= .962+.037*u+.014*l;
          c -= vec3(.064,.055,.043)*max(-n.x,0.);
          c += vec3(.077,.072,.054)*pow(max(0.,dot(n,normalize(vec3(.43,1.,.25)))),14.);
          c += vec3(.10,.084,.042)*glow;
          c *= .52 + .48*smoothstep(.1,4.2,P.y);
        }
        // A precise soft penumbra beneath the stationary fingertips and
        // warm light occluded by the wrist. The shadow arrives with the hand.
        float occlusion = smoothstep(2.15,3.25,time);
        float palm = 1.-smoothstep(.76,1.17,length((projected-vec2(424.,552.))/vec2(110.,57.)));
        float tip = segment(projected,vec2(593.,553.),vec2(481.,586.));
        float second = segment(projected,vec2(565.,545.),vec2(462.,572.));
        float shade = (1.-smoothstep(3.,13.,min(tip,second)))*.82;
        shade = max(shade,palm);
        c *= mix(vec3(1.),vec3(.53,.395,.249),shade*occlusion);
        c *= 1.-.61*occlusion*palm;
        c += vec3(.042,.021,.006)*palm*occlusion;
        c *= 1.-.33*occlusion*(1.-smoothstep(1.,5.,tip));
        c *= .99+.01*l;
        gl_FragColor = vec4(c,visiblePart);
      }
    `
  });
  const keyboard = new THREE.Mesh(geometry, material);
  keyboard.name = 'Ivory keyboard';
  // Vertex projection moves the vertices outside their local profile bounds.
  keyboard.frustumCulled = false;
  parent.add(keyboard);
  return function update(t) {
    keyboard.visible = t > .65;
    material.uniforms.time.value = t;
  };
}
