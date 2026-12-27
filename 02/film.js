import * as T from '../vendor/three.module.js';
import {halton} from '../src/film.js';

// A moving camera draws a single pinhole exposure. Still views integrate
// aperture and pixel jitter in linear RGB. One additive target avoids
// quantising each sub-exposure to display sRGB or storing two HDR histories.
const vertexShader=`
  varying vec2 v;
  void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const negative=`
  varying vec2 v;
  uniform sampler2D image,depth;
  uniform vec2 span,pixel,clip;
  uniform float weight,contact,phase;
  vec3 point(vec2 uv){
    float z=texture2D(depth,uv).x;
    float d=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
    return vec3((2.*uv-1.)*span,-1.)*d;
  }
  void main(){
    vec3 L=texture2D(image,v).rgb;
    vec3 p=point(v);
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    // Very little screen-space occlusion near paper: the desk patches
    // already contain contacts (including objects outside the picture).
    float a=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583)))+phase)*6.2831853;
    vec2 axis=vec2(cos(a),sin(a));
    float r=2.*span.y*pixel.y*(-p.z);
    float occ=0.;
    for(int j=0;j<7;j++){
      axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
      float delta=2.+float(j*j)*.87;
      vec3 b=point(v+pixel*axis*delta)-p;
      float l=length(b);
      occ+=max(0.,(dot(n,b)-.39*r)/max(.000001,l)-.082)*(1.-smoothstep(4.*r,68.*r,l));
    }
    float amount=mix(.17,1.45,smoothstep(.37,1.1,-p.z));
    L*=1.-contact*min(.55,occ*amount/7.);
    gl_FragColor=vec4(min(L,vec3(14.))*weight,weight);
  }
`;
const print=`
  varying vec2 v;
  uniform sampler2D source;
  uniform float compensation,gain,curve;
  vec3 srgb(vec3 c){
    return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  }
  vec3 shoulder(vec3 c){
    // Preserve colour ratios through diffuse highlights, then roll
    // individual channels gently into the display's white point.
    const float knee=.55;
    vec3 x=max(c-knee,0.)/(1.-knee);
    return min(c,vec3(knee))+(1.-knee)*(1.-1./(1.+x+.32*x*x));
  }
  void main(){
    vec2 uv=v-.5;
    vec3 E=texture2D(source,v).rgb*compensation*gain;
    E*=1.-.29*dot(uv,uv);
    E*=vec3(.969,1.,1.049);
    vec3 old=E*(2.51*E+.053)/(E*(2.43*E+.59)+.14);
    vec3 c=shoulder(max(E,0.));
    c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),.042);
    c=srgb(clamp(mix(old,c,curve),0.,1.));
    float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor=vec4(c+.0039*(noise-.5),1.);
  }
`;

export class Film{
  constructor(r,world){
    this.r=r;this.world=world;
    const type=world.type;
    this.hdr=type===T.HalfFloatType;
    this.image=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)});
    this.sum=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false});
    this.eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const square=new T.PlaneGeometry(2,2);
    const U=this.U={};
    for(const [key,x] of Object.entries({
      image:this.image.texture,depth:this.image.depthTexture,source:this.sum.texture,
      pixel:new T.Vector2(),span:new T.Vector2(),clip:new T.Vector2(),
      weight:1,compensation:1,contact:1,phase:0,curve:1,gain:1.22
    }))U[key]={value:x};
    const pass=(fragmentShader,options={})=>new T.Mesh(square,new T.ShaderMaterial({
      uniforms:U,vertexShader,fragmentShader,depthTest:false,depthWrite:false,...options
    }));
    this.integrate=pass(negative,{transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor});
    this.present=pass(print);
    this.lens=true;this.cull=true;this.aperture=.327;
  }
  focus(){
    const {scene,camera,focusPoint}=this.world;
    camera.updateMatrixWorld();
    if(focusPoint){
      const z=-focusPoint.clone().applyMatrix4(camera.matrixWorldInverse).z;
      if(z>.012)return z;
    }
    const ray=new T.Raycaster();
    ray.setFromCamera({x:0,y:0},camera);
    return ray.intersectObjects(scene.children,false).find(h=>h.object.visible&&h.object.isMesh&&!h.object.material.transparent)?.distance??6;
  }
  expose(w,h,i=0,still=false,count=24){
    const {r,image,sum,world,U}=this,{scene,camera:c,state}=world;
    if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false);
    image.setSize(w,h);sum.setSize(w,h);
    c.aspect=w/h;c.updateProjectionMatrix();
    const p=c.position.clone();
    if(still&&i===0){world.visibility(this.cull);this.distance=this.focus()}
    if(still){
      c.projectionMatrix.elements[8]+=(halton(i+1,2)-.5)*2/w;
      c.projectionMatrix.elements[9]+=(halton(i+1,3)-.5)*2/h;
      const d=this.distance;
      if(this.lens&&d<1.55){
        // Bound the circle of confusion for distant objects in a close
        // macro lens, where sparse samples otherwise form multiple edges.
        const allowed=Math.min(1,Math.tan(c.fov*Math.PI/360)*3.72);
        const radius=this.aperture*Math.sqrt((i+.5)/count)*Math.min(.0029,d*.016)
          * Math.min(1,(1.55-d)*1.8)*allowed;
        const angle=(i+1)*2.399963;
        const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
        c.translateX(x);c.translateY(y);
        c.projectionMatrix.elements[8]-=x*c.projectionMatrix.elements[0]/d;
        c.projectionMatrix.elements[9]-=y*c.projectionMatrix.elements[5]/d;
      }
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    state.travel.value=!still;state.phase.value=halton(i+1,7);
    const pile=world.visibility(this.cull);
    r.setRenderTarget(image);r.render(scene,c);
    const {triangles,calls}=r.info.render;
    c.position.copy(p);c.updateProjectionMatrix();c.updateMatrixWorld();
    U.span.value.set(1/c.projectionMatrix.elements[0],1/c.projectionMatrix.elements[5]);
    U.pixel.value.set(1/w,1/h);U.clip.value.set(c.near,c.far);
    U.phase.value=state.phase.value;
    // With RGBA8 use the standard recursive mean via the blend unit.
    const mat=this.integrate.material;
    mat.blendDst=this.hdr?T.OneFactor:T.OneMinusSrcAlphaFactor;
    U.weight.value=this.hdr?1:1/(i+1);
    U.compensation.value=this.hdr?1/(i+1):1;
    r.setRenderTarget(sum);r.autoClear=i===0;
    r.render(this.integrate,this.eye);
    r.autoClear=true;r.setRenderTarget(null);r.render(this.present,this.eye);
    return {w,h,triangles,calls,pile,samples:i+1,still};
  }
}
