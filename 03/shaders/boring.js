// A through-hole under an unbroken, flat sheet never changes the outer
// silhouette. Intersect its circular sections in sheet space rather than
// tessellating hundreds of thousands of sub-pixel triangles. Units: mm.
export const steps=[[0,.269],[.0059,.2444],[.022,.22835],[.038,.225],[.361,.225]];
export const bit=`
  // xyz normal points out of the metal, w = depth below the deck.
  vec4 boreHit(vec2 q,vec2 slopeB){
    const vec2 stations[5]=vec2[](`+steps.map(([h,r])=>'vec2('+h.toFixed(6)+','+r.toFixed(6)+')').join(',')+`);
    for(int i=1;i<5;i++){
      vec2 startB=stations[i-1],endB=stations[i];
      vec2 lastB=q+endB.x*slopeB;
      if(dot(lastB,lastB)<endB.y*endB.y)continue;
      float incline=(startB.y-endB.y)/(endB.x-startB.x);
      vec2 pB=q+startB.x*slopeB;
      float a=dot(slopeB,slopeB)-incline*incline;
      float b=dot(pB,slopeB)+incline*startB.y;
      float c=min(0.,dot(pB,pB)-startB.y*startB.y);
      float d=sqrt(max(0.,b*b-a*c));
      // Stable positive root even close to tangency.
      float tB=b>=0.?(-c/max(1.e-12,b+d)):((d-b)/max(1.e-12,a));
      float hB=startB.x+clamp(tB,0.,endB.x-startB.x);
      vec2 sideB=-normalize(q+hB*slopeB);
      return vec4(normalize(vec3(sideB.x,incline,sideB.y)),hB);
    }
    return vec4(0.,1.,0.,.361);
  }
  // Local offset and centre of the nearest row. Reject whole cells,
  // never half of the last circular opening at a border.
  vec4 lattice(vec2 pos){
    float rowB=floor(pos.y/.963+.5);
    float halfB=.5*mod(rowB,2.);
    vec2 centreB=vec2((floor(pos.x/1.114+halfB+.5)-halfB)*1.114,rowB*.963);
    return vec4(pos-centreB,centreB);
  }
`;

export const drill=`
  vec2 nearB=vec2(abs(xy.x)-149.52,xy.y+32.55);
  float spotB=max(length(dFdx(nearB)),length(dFdy(nearB)));
  float amount=1.-smoothstep(.098,.684,spotB);
  vec4 cellB=lattice(nearB);
  vec2 signs=vec2(sign(xy.x),1.);
  vec2 pitchB=-V*signs/max(.0003,viewWorld.y);
  vec2 deltaB=cellB.xy;
  float rd=length(deltaB);
  float lipB=1.-smoothstep(.269-.54*spotB,.269+.54*spotB,rd);
  float insideB=top*step(abs(cellB.z),5.03)*step(abs(cellB.w),50.12);
  vec2 filterB=max(vec2(.001),.47*fwidth(nearB));
  vec2 bulk=1.-smoothstep(vec2(5.29,50.56)-filterB,vec2(5.29,50.56)+filterB,abs(nearB));
  float wideB=top*bulk.x*bulk.y;
  float weight=amount*lipB*insideB;
  float bore=(1.-amount)*.134*wideB;
  if(weight>0.){
    vec2 entryB=deltaB*(min(1.,.268999/max(1.e-7,rd)));
    vec4 wallB=boreHit(entryB,pitchB);
    vec2 XZ=localXZ(wallB.xz*signs,-.073);
    vec3 boreN=vec3(XZ.x,wallB.y,XZ.y);
    bool backingB=wallB.y>.9999;
    float lossB=1.-exp(-6.68*wallB.w);
    float darkB=backingB?.974:min(.941,.411*(1.-wallB.y)+.668*lossB);
    bore+=weight*darkB;
    // An acoustic scrim sits behind the metal. The holes are optical,
    // so the main depth buffer and external shadow caster stay flat.
    vec2 weaveB=(entryB+pitchB*.361)*vec2(82.,91.)+cellB.zw;
    float braidB=cos(weaveB.x)*cos(weaveB.y)*(1.-smoothstep(.014,.069,spotB));
    if(backingB)diffuseColor.rgb*=mix(1.,.681+.532*braidB,weight);
    vec3 drilledN=normalize(mat3(viewMatrix)*(boreN+.072*scaleSlope));
    normal=normalize(mix(normal,drilledN,weight));
    roughnessFactor=mix(roughnessFactor,backingB?.759:.314+.28*lossB,weight);
  }
  roughnessFactor=mix(roughnessFactor,.244,edge*.78);
  metalnessFactor=mix(metalnessFactor,.177,bore);
`;
