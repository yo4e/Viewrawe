import * as T from '../vendor/three.module.js';

// A staggered 192×128 pattern. Each fragment integrates 8×8 strata.
// Summation by tiles keeps the longest serial loop short. RGBA8 throughout
// so this also works on the fallback path without float render targets.
const code=`
  vec2 packUnit(float e){
    float a=clamp(e,0.,1.)*255.;
    return vec2(floor(a)/255.,fract(a));
  }
  float unpackUnit(vec2 x){return x.r+x.g/255.;}
`;
const tile=code+`
  uniform sampler2D source;
  uniform float compensation;
  void main(){
    ivec2 size=textureSize(source,0);
    ivec2 base=ivec2(gl_FragCoord.xy)*8;
    vec3 sum=vec3(0.);
    for(int j=0;j<8;j++)for(int i=0;i<8;i++){
      vec2 f=vec2(base+ivec2(i,j))+.25+.5*vec2(j%2,i%2);
      vec2 uv=f/vec2(192.,128.);
      float w=.43+exp(-10.*dot(uv-.5,uv-.5));
      vec3 c=texelFetch(source,ivec2(uv*vec2(size)),0).rgb*compensation;
      float L=dot(c,vec3(.2126,.7152,.0722));
      sum+=w*vec3(log2(.00083+max(L,0.)),clamp((L-.895)/.759,0.,1.),1.);
    }
    gl_FragColor=vec4(packUnit((sum.x/sum.z+11.)/16.),sqrt(sum.y/sum.z),sum.z/(1.43*64.));
  }
`;
const valve=code+`
  uniform sampler2D tiles,image;
  uniform float stock;
  // Checkpoint 35. Keep the original UNORM8 quantisation for A/B.
  float previous(){
    float total=0.,w=0.;
    for(int j=0;j<19;j++)for(int i=0;i<29;i++){
      vec2 st=(vec2(float(i),float(j))+.5)/vec2(29.,19.);
      vec2 uv=st-.5;
      float weight=.43+exp(-dot(uv,uv)*10.);
      float L=dot(texture2D(image,st).rgb,vec3(.2126,.7152,.0722));
      total+=weight*log(.018+clamp(L,0.,2.25));
      w+=weight;
    }
    float e=clamp(pow(.223/exp(total/w),.648),.845,2.685);
    return floor(e*85.+.5)/85.;
  }
  void main(){
    if(stock<.5){gl_FragColor=vec4(0.,0.,previous()/3.,1.);return;}
    vec3 sum=vec3(0.);
    for(int j=0;j<16;j++)for(int i=0;i<24;i++){
      vec4 a=texelFetch(tiles,ivec2(i,j),0);
      sum+=a.w*vec3(16.*unpackUnit(a.xy)-11.,a.z*a.z,1.);
    }
    float adapt=clamp(exp2(.551*(log2(.281)-sum.x/sum.z)),1.108,26.);
    float gain=adapt/(1.+.67*pow(sum.y/sum.z,.58));
    gl_FragColor=vec4(packUnit((log2(gain)+1.)/6.),0.,1.);
  }
`;
export function meter(film){
  const {r,U,present,eye}=film;
  const buffer=(w,h)=>new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  const tiles=buffer(24,16),reading=buffer(1,1);
  const quad=(fragmentShader,uniforms)=>new T.Mesh(present.geometry,new T.ShaderMaterial({
    vertexShader:present.material.vertexShader,fragmentShader,uniforms,
    depthTest:false,depthWrite:false
  }));
  U.autoEV={value:1};U.stock={value:1};U.reading={value:reading.texture};
  const gather=quad(tile,{source:U.source,compensation:U.compensation});
  const fold=quad(valve,{tiles:{value:tiles.texture},image:U.image,stock:U.stock});
  return {reading,run(){
    if(U.stock.value>=.5){r.setRenderTarget(tiles);r.render(gather,eye)}
    r.setRenderTarget(reading);r.render(fold,eye);
  }};
}
