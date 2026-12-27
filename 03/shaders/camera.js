// Small, fixed-aperture camera behind a 0.28 mm cover. The two returned
// directions are single reflections from the front and the back of a
// biconvex element. Follow the transmitted ray to the aperture stop.
export const optics=`
  struct LensSample {
    vec2 mount;
    vec2 pupil;
    vec3 front;
    vec3 rear;
    vec3 trim;
    float ferrule;
    float glass;
    float primary;
    float secondary;
  };
  float farSphere(vec3 offset,vec3 d,float r){
    float b=dot(offset,d);
    return sqrt(max(.0,b*b-dot(offset,offset)+r*r))-b;
  }
  LensSample objective(vec2 entry,vec3 d,float px){
    const float n=1.62;
    const float r=2.136;
    const float backR=4.18;
    const vec3 centre=vec3(.0,.0,-2.259);
    const vec3 centre2=vec3(.0,.0,3.559);
    vec3 a=refract(d,vec3(0.,0.,1.),1./1.519);
    vec2 hole=entry-.28*a.xy/a.z;
    vec2 rimP=hole-.131*d.xy/min(-.0001,d.z);
    vec2 u=rimP/max(1.e-6,length(rimP));
    float ferrule=smoothstep(1.083-px,1.14+px,length(rimP))*
      (1.-smoothstep(1.179-px,1.218+px,length(rimP)));
    vec3 chrome=reflect(d,normalize(vec3(-.514*u,1.)));
    LensSample result=LensSample(hole,rimP,vec3(0.,0.,1.),vec3(0.,0.,1.),chrome,ferrule,0.,0.,0.);
    if(length(hole)>1.42||length(rimP)>1.16)return result;
    vec3 p=vec3(hole,0.);
    vec3 m=p-centre;
    float t=dot(m,d);
    float det=t*t-dot(m,m)+r*r;
    if(det<=0.||t>=0.)return result;
    vec3 h=p+d*(-t-sqrt(det));
    float radial=length(h.xy);
    if(radial>1.+px)return result;
    result.glass=1.-smoothstep(.955-px,.986+px,radial);
    vec3 N=normalize(h-centre);
    result.front=reflect(d,N);
    vec2 passF=h.xy-h.z*result.front.xy/max(.0001,result.front.z);
    result.primary=(1.-smoothstep(1.108,1.274,length(passF)))*step(.0,result.front.z);
    vec3 inside=refract(d,N,1./n);
    vec3 k=h+inside*farSphere(h-centre2,inside,backR);
    vec3 M=normalize(centre2-k);
    vec3 T=refract(inside,M,n);
    if(T.z<-.001)result.pupil=k.xy+(-.807-k.z)*T.xy/T.z;
    else result.pupil=vec2(2.);
    vec3 returning=reflect(inside,M);
    vec3 j=k+returning*farSphere(k-centre,returning,r);
    if(j.z<-.399||length(j.xy)>.979)return result;
    vec3 exitD=refract(returning,normalize(centre-j),n);
    if(exitD.z>0.){
      vec2 passR=j.xy-j.z*exitD.xy/exitD.z;
      result.rear=exitD;
      result.secondary=1.-smoothstep(1.108,1.274,length(passR));
    }
    return result;
  }
`;

export const camera=`
  vec2 opticalPoint=mm-vec2(.0,97.46);
  float camAA=clamp(.51*max(length(dFdx(mm)),length(dFdy(mm))),.001,.32);
  if(length(opticalPoint)<1.93){
    vec3 camX=vec3(cos(.073),0.,-sin(.073));
    vec3 camY=normalize(cross(geoWorld,camX));
    mat3 camAxes=mat3(camX,camY,geoWorld);
    LensSample obj=objective(opticalPoint,-viewWorld*camAxes,camAA);
    float mountR=length(obj.mount);
    float annulus=1.-smoothstep(1.296-camAA,1.327+camAA,mountR);
    float opening=1.-smoothstep(.447-camAA,.468+camAA,length(obj.pupil));
    vec3 trimD=camAxes*obj.trim;
    vec3 d1=camAxes*obj.front,d2=camAxes*obj.rear;
    vec3 frontL=gables(vRoom,d1,.073);
    vec3 backL=gables(vRoom,d2,.118);
    vec3 rimL=gables(vRoom,trimD,.316);
    #ifdef ENVMAP_TYPE_CUBE_UV
      frontL+=textureCubeUV(envMap,envMapRotation*d1,.073).rgb*3.86;
      backL+=textureCubeUV(envMap,envMapRotation*d2,.118).rgb*3.86;
      rimL+=textureCubeUV(envMap,envMapRotation*trimD,.316).rgb*3.86;
    #endif
    vec3 black=vec3(.00086,.00082,.00112);
    float sleeve=.5+.5*cos(62.*length(obj.mount));
    vec3 ringL=mix(black*(.728+.697*sleeve),.0022+.094*rimL,obj.ferrule);
    vec3 reflections=obj.primary*frontL*vec3(.0137,.0096,.0213)+
      obj.secondary*backL*vec3(.006,.0138,.0111);
    vec3 cameraBody=black*vec3(1.079,1.34,1.59)*(1.-.927*opening);
    float offAxis=length(obj.pupil);
    float innerRing=1.-smoothstep(.0,.016+camAA,abs(offAxis-.493));
    cameraBody+=vec3(.0023,.0031,.0029)*innerRing;
    cameraBody*=1.-.343*smoothstep(.53,.846,offAxis);
    vec3 lensLight=mix(ringL,cameraBody+reflections,obj.glass);
    float lip=1.-smoothstep(.013,.041+camAA,abs(mountR-1.331));
    totalEmissiveRadiance+=lensLight*annulus+.00143*lip;
  }
`;
