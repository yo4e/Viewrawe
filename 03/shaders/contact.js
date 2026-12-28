// Short-range horizon integral. Use only the lost part of the cosine
// integral, so a flat plane remains exactly neutral for any slice angle.
// At rest the angle and sample radii change with each physical lens ray.
// The longer-range, off-frame visibility is solved in the offline bake.
const contact=`
  uniform float horizon,pathContact;
  uniform mat4 fromEye;
  uniform bool quick;
  vec3 closerEdge(vec3 p,vec2 dv){
    vec3 a=point(v+dv)-p;
    vec3 b=p-point(v-dv);
    return dot(a,a)<dot(b,b)?a:b;
  }
  // Integral from 0 to theta of (A cos(theta) + B sin(theta)) sin(theta).
  float arcLight(float A,float B,float c){
    float h=max(0.,1.-c*c);
    return .5*(A*h+B*(acos(clamp(c,-1.,1.))-c*sqrt(h)));
  }
  float side(vec3 p,vec3 eye,vec2 dir,float A,float B,float metres,float extent,float offset){
    float h0=-B*inversesqrt(max(1.e-8,A*A+B*B));
    float h=h0;
    int count=quick?4:7;
    float radius=min(77.,extent/metres);
    float power=log2(max(1.,radius/1.56))/float(count);
    for(int j=0;j<7;j++){
      if(j>=count)break;
      float stepD=1.56*exp2((float(j)+offset)*power);
      vec2 uv=v+floor(dir*stepD+.5)*pixel;
      if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
      vec3 hit=point(uv)-p;
      float len=max(.000001,length(hit));
      // Tangent-relative bias suppresses feedback on flat grazing surfaces,
      // especially on mobile depth buffers and near the camera far plane.
      float q=dot(eye,hit)/len-(.42*metres+.0000021*(-p.z))/len-.018;
      float attenuation=1.-smoothstep(.17,1.,len/extent);
      h=max(h,mix(h0,q,attenuation));
    }
    return max(0.,arcLight(A,B,h0)-arcLight(A,B,h));
  }
  float obscured(vec3 p,float metres){
    if(p.z< -10.)return 0.;
    vec3 dx=closerEdge(p,vec2(pixel.x,0.));
    vec3 dy=closerEdge(p,vec2(0.,pixel.y));
    vec3 n=normalize(cross(dx,dy));
    vec3 eye=normalize(-p);
    float A=max(.0001,dot(eye,n));
    float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float phi=fract(phase+seed)*3.14159265;
    vec2 dir=vec2(cos(phi),sin(phi));
    vec3 d=vec3(dir,0.);
    d=normalize(d-eye*dot(d,eye));
    float B=dot(n,d);
    float extent=min(.061,.0087+13.*metres);
    float offset=fract(phase*13.19+seed*7.61);
    float occ=side(p,eye, dir,A, B,metres,extent,offset)
             +side(p,eye,-dir,A,-B,metres,extent,fract(offset+.47));
    // Avoid double-counting the areas where our dense light maps have
    // already resolved contacts all the way down to the paper fibres.
    vec3 w=(fromEye*vec4(p,1.)).xyz;
    vec3 desk=abs(w-vec3(-.29,.779,-1.34));
    float broad=1.-smoothstep(.0,.006,max(max(desk.x-.73,desk.z-.4),desk.y-.013));
    float fade=quick?.54:1.;
    return clamp(occ*mix(.752,.284,broad)*fade,0.,.66);
  }
`;
export function horizons(film){
  const mat=film.integrate.material;
  const U=film.U;
  U.pathContact={value:1};U.horizon={value:1};U.fromEye={value:film.world.camera.matrixWorld};
  U.quick=film.world.state.travel;
  U.rayShift={value:U.span.value.clone()};
  // Keep the previous estimator as an A/B control for the same camera.
  mat.fragmentShader=mat.fragmentShader
    .replace('uniform vec2 span,pixel,clip;','uniform vec2 span,pixel,clip,rayShift;')
    .replace('(2.*uv-1.)*span','(2.*uv-1.+rayShift)*span')
    .replace('vec3 L=texture2D(image,v).rgb;', 'vec4 sceneSample=texture2D(image,v); vec3 L=sceneSample.rgb;')
    .replace('void main(){',contact+'\nvoid main(){')
    .replace('float occ=0.;','float legacy=0.; if(horizon<1.){ float occ=0.;')
    .replace('L*=1.-contact*min(.55,occ*amount/7.);',`
       legacy=min(.55,occ*amount/7.);
     }
     // The depth under a lens follows the straight camera ray. It can
     // occlude that path, never the window reflection or the bent ray.
     float samePath=mix(1.,clamp(sceneSample.a,0.,1.),pathContact);
     if(contact>0.)L*=1.-contact*samePath*mix(legacy,horizon>0.?obscured(p,r):0.,horizon);
    `);
}
