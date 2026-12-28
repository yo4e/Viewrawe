import * as T from '../vendor/three.module.js';

// Histogram slices approximate the bilateral base of a log-luminance
// image. Separate low contrast texture from large changes in exposure.
// Work before grading and display conversion, on linear scene light.
const grid=`
  layout(location=0) out vec4 bin0;
  layout(location=1) out vec4 bin1;
  layout(location=2) out vec4 bin2;
  layout(location=3) out vec4 bin3;
`;
const offsets=`
  const vec4 channels=vec4(0.,1.,2.,3.);
  const vec3 Yweights=vec3(.2126,.7152,.0722);
  float exposureBin(vec3 x){return log2(max(.00048828125,dot(x,Yweights)))+11.;}
`;
const classify=grid+offsets+`
  uniform highp sampler2D source;
  uniform float compensation;
  uniform int side;
  void main(){
    ivec2 dst=ivec2(gl_FragCoord.xy)*side;
    ivec2 extent=textureSize(source,0)-1;
    vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.),d=vec4(0.);
    for(int j=0;j<side;j++)for(int i=0;i<side;i++){
      ivec2 p=min(dst+ivec2(i,j),extent);
      vec3 energy=texelFetch(source,p,0).rgb*compensation;
      vec4 q=exposureBin(energy)-channels;
      a+=max(vec4(0.),vec4(1.)-abs(q));
      b+=max(vec4(0.),vec4(1.)-abs(q-4.));
      c+=max(vec4(0.),vec4(1.)-abs(q-8.));
      d+=max(vec4(0.),vec4(1.)-abs(q-12.));
    }
    float inv=1./float(side*side);
    bin0=a*inv;bin1=b*inv;bin2=c*inv;bin3=d*inv;
  }
`;
const spread=grid+`
  uniform highp sampler2D mass[4];
  uniform vec2 stride;
  void main(){
    vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.),d=vec4(0.);
    vec2 uv=gl_FragCoord.xy/vec2(textureSize(mass[0],0));
    for(int i=-7;i<=7;++i){
      float g=.1784*exp2(-.145*float(i*i));
      vec2 p=uv+float(i)*stride;
      a+=texture(mass[0],p)*g;
      b+=texture(mass[1],p)*g;
      c+=texture(mass[2],p)*g;
      d+=texture(mass[3],p)*g;
    }
    bin0=a;bin1=b;bin2=c;bin3=d;
  }
`;
export const grade=offsets+`
  uniform highp sampler2D neighbourhood[4];
  uniform vec2 gridUV;
  uniform float adapt;
  uniform vec4 balance;
  vec2 moment(vec4 mass,vec4 d){
    vec4 w=mass*exp2(-.416*d*d);
    return vec2(dot(w,d),dot(w,vec4(1.)));
  }
  float localMean(vec2 p,float x){
    vec4 d=channels-x;
    vec2 m=moment(texture2D(neighbourhood[0],p),d);
    m+=moment(texture2D(neighbourhood[1],p),d+4.);
    m+=moment(texture2D(neighbourhood[2],p),d+8.);
    m+=moment(texture2D(neighbourhood[3],p),d+12.);
    // Isolated specular pixels do not control the exposure of wood
    // next to them. Keep them close to their global appearance.
    // Splatting a constant value onto two integer bins and gathering
    // with a Gaussian would otherwise shift even a uniform patch.
    if(adapt>1.5)return x+m.x/(m.y+.008);
    float f=fract(x);
    vec2 delta=vec2(-f,1.-f);
    vec2 own=vec2(1.-f,f)*exp2(-.416*delta*delta);
    float bias=dot(own,delta)/(own.x+own.y);
    return x+(m.x-bias*m.y)/(m.y+.008);
  }
  float baseGain(float L){
    float t=L+balance.w;
    float high=.5*(t+sqrt(t*t+.14));
    float low=max(0.,-L-3.65);
    return balance.x*low/(1.+.184*low)-balance.y*high/(1.+.037*high);
  }
  vec3 localPrint(vec3 E,float exposure){
    if(adapt<=0.)return E;
    exposure=max(exposure,.00001);
    float x=exposureBin(E/exposure);
    float mean=localMean(v*gridUV,x);
    float offset=log2(exposure)-11.;
    float base=baseGain(x+offset);
    if(adapt>1.5){
      float d=x-mean;
      return E*exp2(baseGain(mean+offset)+balance.z*d/(1.+.81*d*d));
    }
    float d=baseGain(mean+offset)+balance.z*(x-mean)-base;
    // At a silhouette there need not be any intervening brightness.
    // Roll the *departure* from the monotone curve back to zero as
    // the estimated detail grows. Its maximum magnitude is half s.
    const float s=.125;
    return E*exp2(adapt*(base+d/(1.+d*d/(s*s))));
  }
`;
export function adaptation(film){
  const {r,U,present,eye}=film;
  U.adapt={value:film.hdr?1:0};
  U.balance={value:new T.Vector4(.236,.617,.192,.143)};
  U.gridUV={value:new T.Vector2()};
  U.neighbourhood={value:[null,null,null,null]};
  if(!film.hdr)return ()=>{U.adapt.value=0};
  const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,
    depthBuffer:false,count:4});
  const a=target(),b=target();
  const quad=(fragmentShader,uniforms)=>new T.Mesh(present.geometry,new T.ShaderMaterial({
    glslVersion:T.GLSL3,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader,uniforms,depthWrite:false,depthTest:false
  }));
  const side={value:8},mass={value:a.textures},stride={value:new T.Vector2()};
  const split=quad(classify,{source:U.source,compensation:U.compensation,side});
  const pool=quad(spread,{mass,stride});
  return function(){
    if(U.adapt.value<=0||U.stock.value<.5)return;
    const {width:w,height:h}=film.sum;
    const n=side.value=Math.min(24,Math.max(4,Math.round(Math.min(w,h)/54)));
    const cols=Math.ceil(w/n),rows=Math.ceil(h/n);
    U.gridUV.value.set(w/(n*cols),h/(n*rows));
    a.setSize(cols,rows);b.setSize(cols,rows);
    r.setRenderTarget(a);r.render(split,eye);
    mass.value=a.textures;stride.value.set(1/cols,0);
    r.setRenderTarget(b);r.render(pool,eye);
    mass.value=b.textures;stride.value.set(0,1/rows);
    r.setRenderTarget(a);r.render(pool,eye);
    U.neighbourhood.value=a.textures;
  };
}
