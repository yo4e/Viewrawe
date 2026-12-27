// Follow the chief ray to the opposite sphere and follow the first ghost
// back to a *different* point on the entrance sphere. All distances used
// in the intersection are millimetres in the axes of the spectacle lens.
export const glassPath=`
  const vec3 crown=vec3(1.51432,1.51872,1.52238);
  struct Path {
    vec3 outPoint;vec3 march;vec3 ghost;vec3 ghostPoint;
    float lengthMM;float F;float T;float G;float edge;
    vec3 bounce;float more;float rail;float runMM;
  };
  float sFresnel(float a,float b,float ratio){
    float u=(ratio*a-b)/max(.000001,ratio*a+b);
    float v=(a-ratio*b)/max(.000001,a+ratio*b);
    return .5*(u*u+v*v);
  }
  float rimDistance(vec2 p){
    // z=21.04 sin(t)(1-.128 sin(t)). Invert on the physical branch.
    float z=p.y/21.04;
    float b=2.*z/(1.+sqrt(max(.0,1.-.512*z)));
    float a=p.x/(25.43*(1.-.054*b));
    return (1.-length(vec2(a,b)))*22.8;
  }
  float opposite(vec3 p,vec3 d,bool towardBack,out vec3 endNormal){
    float r=towardBack?170.:100.;
    vec3 k=p-vec3(0.,towardBack?-169.6:-97.05,0.);
    float B=dot(d,k);
    float c=dot(k,k)-r*r;
    float root=sqrt(max(0.,B*B-c));
    // Rationalized near root avoids subtracting two radii.
    float t=c/((towardBack?root:-root)-B);
    endNormal=(towardBack?1.:-1.)*normalize(k+t*d);
    return t;
  }
  Path crownRay(vec3 p,vec3 d,vec3 n,float ior){
    bool front=n.y>0.;
    vec3 u=refract(d,n,1./ior);
    vec3 N;
    float t=opposite(p,u,front,N);
    vec3 hit=p+t*u;
    vec3 leave=refract(u,N,ior);
    float first=sFresnel(-dot(d,n),-dot(u,n),1./ior);
    float second=sFresnel(-dot(u,N),-dot(leave,N),ior);
    vec3 v=reflect(u,N),m;
    float s=opposite(hit,v,!front,m);
    vec3 again=hit+s*v;
    vec3 ghost=refract(v,m,ior);
    float third=sFresnel(-dot(v,m),-dot(ghost,m),ior);
    float edge=smoothstep(-.035,.026,rimDistance(hit.xz))*step(.0,t)*step(t,9.);
    float inside=smoothstep(-.035,.026,rimDistance(again.xz))*step(.0,s)*step(s,9.);
    float loss=1.-first;
    float rail=loss*((1.-edge)+edge*second*(1.-inside));
    return Path(hit,leave,ghost,again,t,first,edge*loss*(1.-second),
      edge*inside*loss*second*(1.-third),edge,reflect(v,m),
      edge*inside*loss*second*third,rail,t+s);
  }
  // A single ray remains inside after each split. Send the escaped
  // part to the lighting model and continue with the reflected part.
  float nextExit(inout Path path,bool toBack,float ior,out vec3 escaped){
    vec3 n;
    vec3 u=path.bounce;
    float t=opposite(path.ghostPoint,u,toBack,n);
    path.ghostPoint+=u*t;
    path.runMM+=t;
    float openRim=smoothstep(-.035,.026,rimDistance(path.ghostPoint.xz))*step(.0,t)*step(t,9.);
    path.rail+=(1.-openRim)*path.more;
    path.more*=openRim;
    escaped=refract(u,n,ior);
    float f=sFresnel(-dot(u,n),-dot(escaped,n),ior);
    float result=path.more*(1.-f);
    path.more*=f;
    path.bounce=reflect(u,n);
    return result;
  }
`;

export const behindLens=`
  uniform float secondaryGlass,dispersion,recurrence;
  uniform vec3 opticRight;
  float rangeToGlass(vec3 p,vec3 d){
    float t=d.y<-.01?clamp((.7992-p.y)/d.y+.00014,.0008,.34):.19;
    vec4 first=readerPV*vec4(p,1.);
    vec4 last=readerPV*vec4(p+d*t,1.);
    vec3 a=.5+.5*first.xyz/max(1.e-6,first.w);
    vec3 b=.5+.5*last.xyz/max(1.e-6,last.w);
    float lo=0.,hi=1.;
    // The support, a folded arm or the printed board can all be the
    // nearest hit. Interpolate in homogeneous screen depth, not distance.
    for(int k=1;k<=9;k++){
      float u=float(k)/9.;
      vec3 x=mix(a,b,u);
      float depth=textureLod(readerDepth,clamp(x.xy,.00001,.99999),0.).r;
      if(x.z>=depth-.000002){hi=u;break;}
      lo=u;
    }
    for(int k=0;k<5;k++){
      float u=(lo+hi)*.5;
      vec3 x=mix(a,b,u);
      float depth=textureLod(readerDepth,clamp(x.xy,.00001,.99999),0.).r;
      if(x.z>=depth-.000002)hi=u;
      else lo=u;
    }
    vec2 uv=mix(a.xy,b.xy,hi);
    float along=dot(throughGate(clamp(uv,.0001,.9999))-p,d);
    return along>.00001?min(along,3.):t;
  }
`;

// Insert after the built-in environment functions and uniforms.
export const farSide=`
  vec3 roomRadiance(vec3 p,vec3 d,float rough,bool localHit){
    vec3 radiance=gables(p,d,rough);
    #ifdef ENVMAP_TYPE_CUBE_UV
      vec3 stopRay=max((vec3(1.92,2.62,2.16)-p)/(d+1.e-8),
                       (vec3(-1.92,0.,-1.94)-p)/(d+1.e-8));
      float distanceM=min(stopRay.x,min(stopRay.y,stopRay.z));
      vec3 source=p+d*distanceM;
      if(localHit&&d.y<-.0001){
        float t=(.7992-p.y)/d.y;
        vec3 cover=p+d*t;
        vec2 uv=localXZ(cover.xz-vec2(-.831,-1.136),.158);
        if(t>.0&&t<distanceM&&abs(uv.x)<.081&&abs(uv.y)<.106)source=cover;
      }
      vec3 direction=normalize(source-sampleCentre);
      radiance+=textureCubeUV(envMap,envMapRotation*direction,rough).rgb*5.1;
    #endif
    return radiance;
  }
  vec3 lateLight(Path path,mat3 axis,bool toBack){
    vec3 sum=vec3(.0);
    if(recurrence<.5)return vec3(.076,.043,.018)*(1.-path.edge);
    for(int j=2;j<54;j++){
      if(path.more<.00018)break;
      vec3 escaped;
      float weight=nextExit(path,toBack,crown.y,escaped);
      toBack=!toBack;
      if(weight>.000032){
        vec3 origin=opticOrigin+.001*(axis*path.ghostPoint);
        vec3 d=axis*escaped;
        vec3 transmittance=exp(-max(0.,path.runMM)*vec3(.00121,.00059,.00087));
        float spread=min(.199,.072+float(j)*.0041);
        sum+=weight*transmittance*roomRadiance(origin,d,spread,true);
      }
    }
    // The milled non-polished brass channel, seen through the ground edge.
    return sum+vec3(.076,.043,.018)*path.rail;
  }
`;

export const reading=`
  vec3 zAxis=cross(opticRight,opticAxis);
  mat3 axis=mat3(opticRight,opticAxis,zAxis);
  vec3 baseMM=transpose(axis)*(vRoom-opticOrigin)*1000.;
  vec3 dirLocal=transpose(axis)*incident;
  vec3 normLocal=transpose(axis)*geoWorld;
  Path glass=crownRay(baseMM,dirLocal,normLocal,crown.y);
  vec3 tr=axis*glass.march;
  vec3 outP=opticOrigin+.001*(axis*glass.outPoint);
  vec3 extra=axis*glass.ghost;
  vec3 ghostP=opticOrigin+.001*(axis*glass.ghostPoint);
  // Integrated primary reflection from the room, then a second
  // sampling direction through the meniscus. Do not count the bulb twice.
  vec3 L=totalSpecular*glass.F/max(fresnel.r,.011);
  L+=gables(vRoom,R,.061)*glass.F;
  if(glass.G>1.e-5){
    vec3 backL=roomRadiance(ghostP,extra,.076,false);
    L+=backL*glass.G;
  }
  vec3 baseLight=(outgoingLight-totalDiffuse-totalSpecular)+L;
  float weight=readerReady;
  vec3 under=vec3(0.);
  float clear=glass.T;
  if(weight>0.&&clear>1.e-5){
    float t=rangeToGlass(outP,tr);
    vec2 uv=gateUV(outP+tr*t);
    vec2 straight=gateUV(vRoom);
    uv=mix(straight,uv,bend);
    weight*=1.-smoothstep(.482,.499,max(abs(uv.x-.5),abs(uv.y-.5)));
    under=textureLod(readerBehind,clamp(uv,.001,.999),0.).rgb;
    if(dispersion>.0&&!travel){
      Path red=crownRay(baseMM,dirLocal,normLocal,crown.r);
      Path blue=crownRay(baseMM,dirLocal,normLocal,crown.b);
      vec3 pRed=opticOrigin+axis*(red.outPoint*.001+red.march*t);
      vec3 pBlue=opticOrigin+axis*(blue.outPoint*.001+blue.march*t);
      vec2 r=mix(uv,gateUV(pRed),dispersion*bend);
      vec2 b=mix(uv,gateUV(pBlue),dispersion*bend);
      under.r=textureLod(readerBehind,clamp(r,.001,.999),0.).r;
      under.b=textureLod(readerBehind,clamp(b,.001,.999),0.).b;
    }
  }
  float haze=max(0.,min(9.,glass.lengthMM));
  vec3 passage=exp(-haze*vec3(.00121,.00059,.00087));
  vec3 trim=lateLight(glass,axis,normLocal.y>0.);
  diffuseColor.a=mix(max(.019,1.-clear),1.,weight);
  outgoingLight=(under*clear*passage*weight+trim+baseLight*finish)/diffuseColor.a;
`;
