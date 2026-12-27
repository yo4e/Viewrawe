import * as T from '../vendor/three.module.js';

export function halton(i,base){
  let x=0,f=1;
  while(i>0){f/=base;x+=f*(i%base);i=Math.floor(i/base)}
  return x;
}
const vertexShader=`
  varying vec2 v;
  void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}
`;
const filmShader=`
  varying vec2 v;
  uniform sampler2D image,depth,history;
  uniform vec2 pixel, halfSpan;
  uniform float gain,weight,phase,contact;
  uniform vec2 clip;
  uniform sampler2D sunDepth;
  uniform mat4 lightSpace;
  uniform bool moving;
  // Average in-scattered sunlight along the visible length of each ray.
  // Fixed lights and their cached depth are shared with the surface pass.
  #include <packing>
  vec3 air(vec3 p,float r){
    float extent=length(p);
    if(moving||extent>.97*clip.y||extent<.4)return vec3(0.);
    vec3 start=lightSpace[3].xyz, stepV=(mat3(lightSpace)*p)/12.;
    vec3 at=start+r*stepV;
    float sum=0.;
    for(int j=0;j<12;j++){
      float depth=unpackRGBAToDepth(texture2D(sunDepth,at.xy));
      sum+=step(at.z,depth);
      at+=stepV;
    }
    return vec3(1.,.795,.534)*sum*extent*(.021/12.);
  }
  vec3 point(vec2 uv) {
    float z=texture2D(depth,uv).x;
    float d=clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
    return vec3((2.*uv-1.)*halfSpan,-1.)*d;
  }
  float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  void main(){
    vec3 src=texture2D(image,v).rgb;
    vec3 p=point(v);
    vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
    float r=noise(gl_FragCoord.xy+phase*16.);
    float phi=6.2831853*r;
    vec2 dir=vec2(cos(phi),sin(phi));
    // Scale to the current pixel cone, cap the kernel at 16 cm.
    float slope=2.*halfSpan.y*pixel.y*(-p.z);
    float radius=min(.16,max(.005,42.*slope));
    float occ=0.;
    vec3 glow=vec3(0.);
    int taps=moving?5:12;
    for(int i=0;i<12;i++){
      if(i>=taps)break;
      float t=(float(i)+.55)/float(taps);
      dir=mat2(-.7373689,.6754903,-.6754903,-.7373689)*dir;
      vec2 q=v+pixel*dir*max(1.7,radius*t*t/slope);
      vec3 diff=point(q)-p;
      float d=length(diff);
      float a=max(0.,(dot(normal,diff)-.24*slope)/max(.00001,d)-.082);
      occ+=a*(1.-smoothstep(.002,radius,d));
      vec3 sampleColor=texture2D(image,v+pixel*dir*t*t*54.).rgb;
      glow+=clamp(sampleColor-.68,0.,3.);
    }
    if(-p.z<clip.y-.5)src*=1.-contact*min(.77,occ*3.65/float(taps));
    src+=glow*(.06/float(taps))+air(p,r);
    vec2 uv=v-.5;
    vec3 c=src*gain*(1.-.54*dot(uv,uv));
    // Soft shoulder and a small lift for shadow detail.
    c=max(vec3(0.),c);
    c=(c*(2.51*c+.053))/(c*(2.43*c+.59)+.14);
    c=mix(c,vec3(dot(c,vec3(.22,.69,.09))),.077);
    c=pow(clamp(c,.0,1.),vec3(.454545));
    c=clamp(c*1.052-.025,0.,1.);
    c+=.006*(noise(gl_FragCoord.xy)-.5);
    gl_FragColor=vec4(mix(texture2D(history,v).rgb,c,weight),1.);
  }
`;

// Film resolves an exposure in screen space. Nothing is reprojected
// across camera poses. A new lens or movement discards the old history.
export class Film {
  constructor(renderer,world){
    this.r=renderer;this.world=world;
    this.image=new T.WebGLRenderTarget(1,1,{type:world.type,depthTexture:new T.DepthTexture(1,1)});
    this.history=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
    this.square=new T.PlaneGeometry(2,2);
    this.eye=new T.OrthographicCamera(-1,1,1,-1,0,1);
    const U=this.U={};
    for(const [k,value] of Object.entries({
      image:this.image.texture,depth:this.image.depthTexture,history:null,
      pixel:new T.Vector2(),halfSpan:new T.Vector2(),clip:new T.Vector2(),
      weight:1,gain:1.085,phase:0,contact:1,
      sunDepth:world.sun.shadow.map.texture,lightSpace:new T.Matrix4(),moving:false
    }))U[k]={value};
    const pass=(fragmentShader,uniforms)=>new T.Mesh(this.square,new T.ShaderMaterial({
      uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false
    }));
    this.compose=pass(filmShader,U);
    this.blit=pass('varying vec2 v; uniform sampler2D tex; void main(){gl_FragColor=texture2D(tex,v);}',{tex:{value:null}});
    this.cull=true;
    this.lens=true;
  }
  focus(){
    const {scene,camera}=this.world;
    const ray=new T.Raycaster();
    camera.updateMatrixWorld();
    ray.setFromCamera({x:0,y:0},camera);
    return ray.intersectObjects(scene.children,false).find(h=>h.object.isMesh)?.distance??8;
  }
  expose(w,h,i=0,still=false){
    const {r,image,world,U,history}=this,{scene,camera:c,state}=world;
    if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false);
    image.setSize(w,h);
    for(const buffer of history)buffer.setSize(w,h);
    c.aspect=w/h;c.updateProjectionMatrix();
    const p=c.position.clone();
    if(still&&i===0){
      world.visibility(this.cull);
      this.distance=this.focus();
    }
    if(still){
      c.projectionMatrix.elements[8]+=(halton(i+1,2)-.5)*2/w;
      c.projectionMatrix.elements[9]+=(halton(i+1,3)-.5)*2/h;
      const d=this.distance;
      if(this.lens&&d<1.55){
        const radius=Math.sqrt(halton(i+1,5))*Math.min(.0011,d*.0029)*Math.min(1,(1.55-d)*1.8);
        const angle=(i+1)*2.399963;
        const x=Math.cos(angle)*radius,y=Math.sin(angle)*radius;
        c.translateX(x);c.translateY(y);
        c.projectionMatrix.elements[8]-=x*c.projectionMatrix.elements[0]/d;
        c.projectionMatrix.elements[9]-=y*c.projectionMatrix.elements[5]/d;
      }
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    state.travel.value=!still;
    state.phase.value=halton(i+1,7);
    const pile=world.visibility(this.cull);
    U.lightSpace.value.multiplyMatrices(world.sun.shadow.matrix,c.matrixWorld);
    U.moving.value=!still;
    r.setRenderTarget(image);r.render(scene,c);
    const {triangles,calls}=r.info.render;
    c.position.copy(p);c.updateProjectionMatrix();c.updateMatrixWorld();
    U.halfSpan.value.set(1/c.projectionMatrix.elements[0],1/c.projectionMatrix.elements[5]);
    U.clip.value.set(c.near,c.far);
    U.phase.value=state.phase.value;
    U.pixel.value.set(1/w,1/h);
    U.weight.value=1/(i+1);U.history.value=history[1-i%2].texture;
    if(!still){
      r.setRenderTarget(null);r.render(this.compose,this.eye);
      return {w,h,triangles,calls,pile,samples:1,still};
    }
    r.setRenderTarget(history[i%2]);r.render(this.compose,this.eye);
    this.blit.material.uniforms.tex.value=history[i%2].texture;
    r.setRenderTarget(null);r.render(this.blit,this.eye);
    return {w,h,triangles,calls,pile,samples:i+1,still};
  }
}
