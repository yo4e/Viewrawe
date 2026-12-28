// In motion we shade once per primitive and pixel. History carries linear
// light in RGB and positive view distance in A. Reconstruct the surface
// in the last camera, reject changed visibility, then clip the remaining
// estimate to the current colour neighbourhood. Still frames never read it.
import * as T from '../vendor/three.module.js';
const filter=`
  uniform int walking;
  uniform bool continuous;
  uniform vec2 lensStep;
  uniform mat4 lastEye;
  vec4 gatherTap(ivec2 at,float z,float tol){
    vec4 hit=texelFetch(lastPlate,at,0);
    float gate=1.-smoothstep(tol,2.1*tol,abs(hit.a-z));
    return vec4(hit.rgb,1.)*gate;
  }
  vec3 traverse(vec3 p,vec3 c){
    if(!continuous||walking==3)return c;
    // Use the centre of the output pixel at the observed depth. The
    // previous image stores the reconstruction at its own pixel centre.
    p.xy-=2.*span*pixel*lensStep*(-p.z);
    vec4 q=lastEye*vec4(p,1.);
    if(q.w<=clip.x||q.w>=clip.y)return c;
    vec2 st=.5+.5*q.xy/q.w;
    if(any(lessThan(st,pixel))||any(greaterThan(st,1.-pixel)))return c;
    vec2 pos=st/pixel-.5;
    ivec2 a=ivec2(floor(pos));
    vec2 t=fract(pos);
    float tolerance=(.0015+3.1*span.y*pixel.y)*q.w;
    vec4 h=mix(mix(gatherTap(a,q.w,tolerance),gatherTap(a+ivec2(1,0),q.w,tolerance),t.x),
               mix(gatherTap(a+ivec2(0,1),q.w,tolerance),gatherTap(a+ivec2(1),q.w,tolerance),t.x),t.y);
    if(h.a<.075)return c;
    vec3 older=h.rgb/h.a;
    vec3 lo=c,hi=c,mean=vec3(0.),square=vec3(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec3 tap=min(texture2D(image,v+pixel*vec2(i,j)).rgb,vec3(14.));
      lo=min(lo,tap);hi=max(hi,tap);
      mean+=tap;square+=tap*tap;
    }
    mean/=9.;
    vec3 deviation=sqrt(max(vec3(0.),square/9.-mean*mean));
    vec3 pad=vec3(.0003)+.016*mean;
    vec3 lower=max(lo,mean-1.39*deviation)-pad;
    vec3 upper=min(hi,mean+1.39*deviation)+pad;
    // Clip towards the box centre, preserving the direction of colour.
    vec3 centre=.5*(upper+lower),offset=older-centre;
    vec3 scale=abs(offset)/max(vec3(.00001),.5*(upper-lower));
    float u=max(1.,max(scale.r,max(scale.g,scale.b)));
    vec3 filtered=centre+offset/u;
    float strength=walking>=4?.436:.724;
    float weight=strength*smoothstep(.05,.76,h.a)*inversesqrt(u);
    if(walking>=5){
      // The surface does not describe the motion of a specular image.
      // Reduce trust for an abrupt light change rather than dragging
      // an old reflected highlight along the object. Keep the effect
      // strong on low-energy texture near the pixel size.
      vec3 diff=abs(filtered-c);
      vec3 spanL=sqrt(max(vec3(.00004),.5*(filtered+c)));
      vec3 qd=diff/(.052*spanL+.002+.16*deviation);
      float change=dot(qd,vec3(.244,.647,.109));
      float reacting=walking==8?smoothstep(1.45,3.98,change):smoothstep(.81,2.84,change);
      float crisp=1.-smoothstep(.20,1.32,u-1.);
      float surfaceMix=walking==8?.536:walking==7?.66:walking==6?.572:.48;
      weight*=mix(surfaceMix,.026,reacting)/strength;
      vec3 detail=clamp(c-mean,-deviation,deviation);
      filtered=clamp(filtered+detail*((walking==8?.205:.25)*crisp),lo,hi);
    }
    return mix(c,filtered,weight);
  }
`;
const jitter=[[.162,.162],[-.162,-.162],[-.342,.342],[.342,-.342],
  [-.111,-.401],[.111,.401],[.395,.128],[-.395,-.128]];

export function journey(film){
  const {U,world}=film;
  U.walking={value:0};U.continuous={value:false};
  U.lensStep={value:new T.Vector2()};U.lastEye={value:new T.Matrix4()};
  const shader=film.integrate.material;
  shader.fragmentShader=shader.fragmentShader.replace('void main(){',filter+'\nvoid main(){')
    .replace('if(feedback){',`if(walking!=0){
        gl_FragColor=vec4(traverse(p,irradiance),-p.z);
      }else if(feedback){`);
  const gl=film.r.getContext();
  const sizes=format=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES));
  const depth=film.hdr?sizes(gl.DEPTH_COMPONENT24):[];
  film.coverage=film.hdr?sizes(gl.RGBA16F).filter(k=>depth.includes(k)):[];
  film.motion=film.recommended=film.coverage.includes(4)?5:film.hdr?1:0;
  let live=false,counter=0,angle=0,lastCut=-1;
  const last=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion();
  return function update(c,w,h,dt){
    const mode=film.lightPreview&&film.motion?1:film.motion;
    const enabled=!!(dt>0&&mode&&film.hdr);
    const keep=live&&enabled&&dt<165&&lastCut===world.cutStamp&&
      film.sum.width===w&&film.sum.height===h&&
      c.position.distanceToSquared(position)<.0144&&
      c.quaternion.angleTo(rotation)<.137&&Math.abs(Math.log(angle/c.fov))<.16;
    const ask=mode===6?2:4;
    const samples=enabled&&mode>=3&&mode!==7&&film.coverage.includes(ask)?ask:0;
    if(film.image.samples!==samples){film.image.dispose();film.image.samples=samples}
    U.walking.value=enabled?mode:0;
    U.continuous.value=keep;
    U.lensStep.value.set(0,0);
    live=enabled;
    if(!enabled)return;
    U.lastEye.value.multiplyMatrices(last,c.matrixWorld);
    last.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    position.copy(c.position);rotation.copy(c.quaternion);
    angle=c.fov;lastCut=world.cutStamp;
    counter=keep?counter+1:0;
    if(keep&&mode===2){
      const [x,y]=jitter[(counter-1)%jitter.length];
      U.lensStep.value.set(x,y);
      c.projectionMatrix.elements[8]+=2*x/w;c.projectionMatrix.elements[9]+=2*y/h;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
  };
}
