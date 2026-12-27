// Trace the glossy lobe through an atlas built from the 3D scene.
// For each hit, gather radiance from the off-axis mirrored camera.
// Use the filtered probe when the local field or image has no data.
export const reflectedDesk=`
uniform float varnishValid;
uniform vec3 localEye;
uniform vec4 localBounds,localClip;
uniform sampler2D localReflection;
uniform sampler2D envelopeLight;
vec2 slab(vec4 h,float loY,float hiY){
  vec2 a=vec2(max(h.x,loY),min(h.y,hiY));
  if(a.y>=a.x&&h.y>0.)return a;
  return vec2(max(h.z,loY),min(h.w,hiY));
}
vec4 layersAt(vec2 q){
  ivec2 size=ivec2(3072,1792);
  vec4 h=texelFetch(envelopeLight,clamp(ivec2(q*vec2(size)),ivec2(0),size-1),0);
  h.a=clamp((h.a*255.-128.)/127.,0.,1.);
  return .438*h*h;
}
// Four consecutive Y samples per tile, adjacent tiles share one.
// Hardware interpolation along XZ on square roots, then Y on distance.
float atDistance(vec2 at,float y){
  float j=clamp((y-.014)*250.,0.,95.999);
  float tile=floor(j/3.);
  vec2 xy=clamp(vec2(384.,224.)*at,vec2(.5),vec2(383.5,223.5));
  xy+=vec2(mod(tile,8.)*384.,1792.+224.*floor(tile/8.));
  vec4 d=textureLod(envelopeLight,xy/vec2(3072.,2688.),0.);
  d.w=clamp((255.*d.w-128.)/127.,0.,1.);
  d=.384*d*d;
  float r=j-tile*3.;
  return r<1.?mix(d.x,d.y,r):r<2.?mix(d.y,d.z,r-1.):mix(d.z,d.w,r-2.);
}
vec4 localHit(vec2 uv,vec2 shift,float h,float a,float scale){
  float H=localClip.x;
  float r=H*h/(H+h);
  vec2 q=uv+shift*r*localBounds.zw;
  float edge=min(min(q.x,q.y),min(1.-q.x,1.-q.y));
  float level=clamp(log2(1.+a*r*scale*.257),0.,4.5);
  vec4 c=textureLod(localReflection,clamp(q,vec2(0.),vec2(1.)),level);
  float coverage=smoothstep(0.,.008,edge)*smoothstep(.005,.06,c.a);
  return vec4(c.rgb/max(.06,c.a),1.)*(coverage*(1.-smoothstep(.267,.437,h)));
}
vec4 varnishRay(vec2 uv,vec2 slope,vec3 incoming,float a,float scale){
  if(incoming.y<=.003)return vec4(0.);
  vec2 planeXY=uv/localBounds.zw+localBounds.xy;
  vec2 st=(planeXY+vec2(1.058,1.788))/vec2(1.536,.896);
  vec2 dir=incoming.xz/incoming.y;
  vec2 move=dir/vec2(1.536,.896);
  float front=.00001;
  // Up to 20 mm above the desk, test the 0.5 mm vertical sections.
  // Re-check a crossing at its upper face to avoid false silhouettes.
  const int steps=13;
  for(int i=0;i<steps;i++){
    float y=min(.438,front*1.371+.000121);
    vec2 at=st+move*y;
    if(min(at.x,at.y)<.0||max(at.x,at.y)>=1.)break;
    vec4 heights=layersAt(at);
    vec2 interval=slab(heights,front,y);
    if(interval.y>=interval.x&&interval.y<y-.000035){
      vec4 next=layersAt(st+move*interval.y);
      interval=slab(next,interval.x,interval.y);
    }
    if(interval.y>=interval.x){
      float h=mix(interval.x,interval.y,.68);
      return localHit(uv,dir-slope,h,a,scale);
    }
    front=y;
  }
  // Bounded, relaxed march in a sampled unsigned distance volume.
  // Resolve close approaches against the finer sections.
  for(int i=0;i<28;i++){
    if(travel&&i>=19)break;
    float h=front;
    vec2 at=st+move*h;
    if(h>.398||min(at.x,at.y)<0.||max(at.x,at.y)>=1.)break;
    float dist=atDistance(at,h);
    if(dist<.00221){
      vec4 layers=layersAt(at);
      vec2 hit=slab(layers,h-.00074,h+.00074);
      if(hit.y<hit.x&&dist>.00068){
        front+=.00234*incoming.y;
        continue;
      }
      return localHit(uv,dir-slope,h,a,scale);
    }
    front+=(dist+min(.003,.42*dist))*incoming.y;
  }
  return vec4(0.);
}

vec3 nearby(vec3 p,vec3 n,vec3 v,vec3 f0,float roughness,vec3 previous){
  vec2 uv=(p.xz-localBounds.xy)*localBounds.zw;
  if(varnishValid<=0.||v.y<=0.||n.y<.7||min(uv.x,uv.y)<0.||max(uv.x,uv.y)>1.)return vec3(.0);
  float nv=dot(n,v);
  if(nv<=.00001)return vec3(.0);
  vec2 slope=(p.xz-localEye.xz)/localClip.x;
  float a=roughness*roughness;
  vec3 axis=normalize(vec3(n.y,-n.x,0.));
  vec3 crossAxis=cross(n,axis);
  mat3 basis=mat3(axis,crossAxis,n);
  vec3 eye=normalize(vec3(a*dot(v,axis),a*dot(v,crossAxis),nv));
  float r2=dot(eye.xy,eye.xy);
  vec3 across=r2>.00000001?vec3(-eye.y,eye.x,0.)*inversesqrt(r2):vec3(1.,0.,0.);
  vec3 along=cross(eye,across);
  float smithV=.5+.5*sqrt(1.+a*a*max(0.,1./(nv*nv)-1.));
  float scale=sqrt(localClip.z*localClip.w);
  vec3 add=vec3(.0);
  float taken=0.,total=0.;
  float spin=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float noiseAngle=fract(areaShift.y+.684*spin);
  float interval=fract(areaShift.x+spin);
  int count=travel?4:9;
  for(int i=0;i<9;i++){
    if(i>=count)break;
    // Uniform points on the projected visible disk of a stretched
    // GGX hemisphere, mapped back to the original normal distribution.
    float u=(float(i)+interval)/float(count);
    float phi=6.2831853*fract(noiseAngle+.618033989*float(i));
    float x=sqrt(u)*cos(phi),y=sqrt(u)*sin(phi);
    y=mix(sqrt(max(0.,1.-x*x)),y,.5*(1.+eye.z));
    vec3 unit=across*x+along*y+eye*sqrt(max(0.,1.-x*x-y*y));
    vec3 h=basis*normalize(vec3(a*unit.xy,max(.0,unit.z)));
    vec3 l=reflect(-v,h);
    float nl=dot(n,l);
    if(nl<.0001)continue;
    float smithL=.5*sqrt(1.+a*a*max(0.,1./(nl*nl)-1.))-.5;
    float w=smithV/(smithV+smithL);
    vec3 F=mix(f0,vec3(1.),pow(clamp(1.-dot(v,h),.0,1.),5.))*w;
    vec4 local=varnishRay(uv,slope,l,a,scale);
    float weight=F.g;
    total+=weight;
    taken+=local.a*weight;
    add+=local.rgb*F;
  }
  float factor=taken/max(.00001,total);
  return varnishValid*(add/float(count)-previous*factor);
}
`;
