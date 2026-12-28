import * as T from '../vendor/three.module.js';

// Forward scattering in the screen image. This is a small *redistribution*
// of linear light, including dim sources. A constant field stays constant.
// Each reduction uses [1,3,3,1]/8 on even grids. Bilinear reconstruction
// broadens the lobes; the set approximates a PSF with a long, dim tail.
const levels=6;
const low=`
  uniform sampler2D plate;
  // For each axis gather the transpose of linear upsampling. Normalize
  // the weights per output, and combine each pair in one bilinear read.
  // The outer half of each boundary pixel has clamp-to-edge weight 1.
  vec3 reduction(float k,float n){
    if(n<1.5)return vec3(.5,.5,1.);
    float count=ceil(.5*n);
    float rate=n/count;
    float x=(k+.5)*rate-.5;
    float t=fract(x);
    vec4 w=max(vec4(0.),1.-vec4(1.+t,t,1.-t,2.-t)/rate);
    if(k<.5)w.xy=vec2(0.,1.);
    if(k>count-1.5)w.zw=vec2(1.,0.);
    vec2 pair=w.xz+w.yw;
    vec2 uv=(floor(x)+vec2(-.5,1.5)+w.yw/pair)/n;
    return vec3(uv,pair.x/(pair.x+pair.y));
  }
  void main(){
    vec2 size=vec2(textureSize(plate,0));
    vec3 u=reduction(floor(gl_FragCoord.x),size.x);
    vec3 w=reduction(floor(gl_FragCoord.y),size.y);
    vec3 top=mix(texture2D(plate,vec2(u.y,w.x)).rgb,texture2D(plate,vec2(u.x,w.x)).rgb,u.z);
    vec3 bottom=mix(texture2D(plate,vec2(u.y,w.y)).rgb,texture2D(plate,vec2(u.x,w.y)).rgb,u.z);
    vec3 E=mix(bottom,top,w.z);
    gl_FragColor=vec4(E,1.);
  }
`;
const lens=`
  uniform sampler2D halo[6];
  uniform float flare,bands[6];
  vec3 scatter(vec2 uv){
    vec3 a=texture2D(source,uv).rgb;
    if(flare<=0.)return a;
    vec3 veil=vec3(0.);
    #pragma unroll_loop_start
    for(int i=0;i<6;i++){
      veil+=texture2D(halo[i],uv).rgb*bands[i];
    }
    #pragma unroll_loop_end
    return mix(a,veil,min(.25,flare*.045));
  }
`;
export function spectrum(shorter){
  const w=new Float32Array(levels);
  let total=0;
  for(let i=0;i<levels;i++){
    // Relative to the displayed frame, not the position in world space.
    const t=Math.log2(560/shorter)+i;
    const a=Math.max(0,-t),b=Math.max(0,t-3.6);
    w[i]=Math.exp(-.195*t-.91*a*a-.75*b*b);
    total+=w[i];
  }
  return w.map(k=>k/total);
}
export function diffusion(film){
  const {r,present,eye,U,world}=film;
  const maps=Array.from({length:levels},()=>new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,type:world.type
  }));
  const bands=U.bands={value:spectrum(560)};
  U.halo={value:maps.map(m=>m.texture)};U.flare={value:1};
  const plate={value:null};
  const down=new T.Mesh(present.geometry,new T.ShaderMaterial({
    vertexShader:present.material.vertexShader,fragmentShader:low,uniforms:{plate},
    depthTest:false,depthWrite:false
  }));
  const mat=present.material;
  mat.fragmentShader=mat.fragmentShader.replace('texture2D(source,v).rgb','scatter(v)')
    .replace('void main(){',lens+'\nvoid main(){');
  let span=0;
  return function(){
    if(U.flare.value<=0)return;
    const {sum}=film;
    const size=Math.min(sum.width,sum.height);
    if(span!==size){span=size;bands.value=spectrum(size)}
    let input=sum;
    for(const m of maps){
      m.setSize(Math.ceil(input.width/2),Math.ceil(input.height/2));
      plate.value=input.texture;
      r.setRenderTarget(m);r.render(down,eye);
      input=m;
    }
  };
}
