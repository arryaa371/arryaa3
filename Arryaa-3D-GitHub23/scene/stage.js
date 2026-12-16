// The keys and hand share a fixed registration. The camera reframes only
// while the landscape and keys form, before the hand receives any light.
export function createStage(THREE, canvas, context, image) {
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:false,antialias:false});
  renderer.setClearColor(0x000000,1);
  renderer.autoClear=true;
  renderer.debug.onShaderError=(gl,program,vert,frag)=>{
    throw new Error(gl.getProgramInfoLog(program)+' '+gl.getShaderInfoLog(vert)+' '+gl.getShaderInfoLog(frag));
  };
  const camera=new THREE.OrthographicCamera(0,1320,0,-737,.1,4800);
  camera.position.z=2000;
  const scene=new THREE.Scene();
  const set=new THREE.Group();
  scene.add(set);
  const meadow=createMeadow(THREE,set);
  const glass=createGlass(THREE,set);
  const keys=createKeyboard(THREE,set);
  const hand=createHand(THREE,set,image);

  // Mip levels integrate the emitted light over successively wider areas.
  // Use them for a small, warm optical bloom without a full-sized blur chain.
  const target=new THREE.WebGLRenderTarget(1,1,{
    generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter,
    depthBuffer:true, stencilBuffer:false
  });
  const finish=new THREE.Scene();
  const lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={picture:{value:target.texture},scale:{value:1},strength:{value:0}};
  const composite=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){ coord=uv;gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`
      uniform sampler2D picture;
      varying vec2 coord;
      uniform float scale, strength;
      vec3 sampleBloom(float level){
        vec3 c=textureLod(picture,coord,max(0.,level+log2(scale))).rgb;
        float l=dot(c,vec3(.32,.59,.09));
        return c*smoothstep(.06,.63,l);
      }
      void main(){
        vec3 c=texture2D(picture,coord).rgb;
        vec3 light=sampleBloom(2.55)*.18+sampleBloom(4.15)*.22+sampleBloom(5.8)*.14;
        vec3 halo=light*vec3(1.,.95,.69);
        c=1.-(1.-c)*exp(-halo*.81);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        c+=grain*(.0+.032*smoothstep(.04,.38,c.g));
        gl_FragColor=vec4(max(c,vec3(0.))*strength,1.);
      }`
  });
  finish.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),composite));
  let width=1320,height=737;
  function resize(w,h,density){
    width=w; height=h;
    const ratio=Math.min(density,4096/Math.max(w,h),Math.sqrt(8850000/(w*h)));
    const pw=Math.round(w*ratio), ph=Math.round(h*ratio);
    renderer.setSize(pw,ph,false);
    target.setSize(pw,ph);
    uniforms.scale.value=pw/1320;
  }
  function draw(t,dx=0,dy=0) {
    const f=Math.min(1,Math.max(0,t/2.13));
    const retreat=(1-f)**3;
    const viewW=1320*(1-.33*retreat),viewH=viewW*height/width;
    camera.left=660-.5*viewW+92*retreat;
    camera.right=camera.left+viewW;
    camera.top=-368.5+viewH/2-141*retreat;
    camera.bottom=camera.top-viewH;
    camera.updateProjectionMatrix();
    set.rotation.y=.105*retreat;
    meadow(t);
    glass(t,dx,dy);
    keys(t);
    hand(t);
    uniforms.strength.value=Math.min(1,Math.max(0,t*4));
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(finish,lens);
  }
  return {resize,draw};
}
