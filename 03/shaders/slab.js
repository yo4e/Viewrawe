// The front face in sash.js is -38 mm. The nearest bed of putty is at
// -42.04. A 4 mm pane fits inside it. M. Rubin (1985), clear window glass,
// https://doi.org/10.1016/0165-1633(85)90052-8 . n and 4πk/λ (in m⁻¹)
// evaluated at 610, 550 and 460 nm. See SOURCES.md. The film is much too
// thick for coherent phase addition under broadband daylight.
export const slab=`
  const vec3 indexSheet=vec3(1.52246849,1.5251389,1.53105345);
  const vec3 extinction=vec3(10.747337,5.026548,4.559407);
  const float gauge=.004;
  // Sum intensity for each polarization separately. Keep the first
  // three images distinct. Collapse the dim higher orders into the third.
  void distribution(vec3 F,vec3 a,inout vec3 face,inout vec3 ghost,
                    inout vec3 rest,inout vec3 through){
    vec3 pass=.5*a*(1.-F)*(1.-F);
    vec3 roundTrip=a*a*F*F;
    vec3 one=pass*a*F;
    face+=.5*F;
    ghost+=one;
    rest+=one*roundTrip/(1.-roundTrip);
    through+=pass/(1.-roundTrip);
  }
  void partitionLight(float c,out vec3 face,out vec3 ghost,out vec3 rest,out vec3 through){
    vec3 u=sqrt(1.-(1.-c*c)/(indexSheet*indexSheet));
    vec3 a=exp(-extinction*gauge/u);
    vec3 s=(c-indexSheet*u)/(c+indexSheet*u);
    vec3 p=(u-indexSheet*c)/(u+indexSheet*c);
    face=vec3(0.);ghost=vec3(0.);rest=vec3(0.);through=vec3(0.);
    distribution(s*s,a,face,ghost,rest,through);
    distribution(p*p,a,face,ghost,rest,through);
  }
  // Given a point at room depth z, q=z/(h+z) is linear in the
  // off-axis depth-buffer value. A ray displaced by b at the pane and
  // by d in slope moves (1-q)*b + q*h*d on the mirror image plane.
  vec2 displace(vec2 atPane,vec2 atInfinity,float depth,float h,float span){
    return mix(atPane,atInfinity,depth*span/(h+span));
  }
`;
