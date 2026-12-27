// Two proposals for direct GGX on a finite cylinder, combined with the
// balance heuristic. Directions from the real light handle rough surfaces;
// directions drawn around the specular lobe handle polished metals.
// D and both PDFs below omit the same factor of 1/pi.
export const radiator=`
uniform vec2 areaShift;
const float wallRadius=.0178;
const vec2 lampEnds=vec2(-.080,.055);
vec3 lampGGX(vec3 p,vec3 n,vec3 v,float rough,vec3 f0,float visible){
  if(visible<.001||sourceScale<=0.)return vec3(0.);
  vec3 d=vec3(-.83,1.103,-1.417)-p;
  vec2 ends=d.xx+lampEnds;
  float r=length(d.yz);
  vec2 pole=r>.0000001?d.yz/r:vec2(1.,0.);
  float nv=dot(n,v);
  if(nv<=0.||d.y<-.066||dot(d,d)>3.61)return vec3(0.);
  // Outside the side wall we see only the near arc. A point in
  // the axial continuation sees one disk from every azimuth.
  bool beyondAxis=r>wallRadius;
  float extent=beyondAxis?2.*asin(min(1.,wallRadius/max(.000001,r))):6.283185307;
  vec3 tangent=normalize(cross(n,abs(n.x)<.8?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 bitangent=cross(n,tangent);
  float a=max(.003,rough*rough);
  float a2=a*a;
  vec3 sum=vec3(0.);
  const int A=6,B=3;
  for(int k=0;k<A+B;k++){
    bool direct=k<A;
    vec3 l=vec3(0.);
    vec2 transverse;
    float t;
    if(direct){
      float x=(float(k)+areaShift.x)/float(A);
      float angle=extent*(fract(.61803398875*float(k)+areaShift.y)-.5);
      transverse=pole*cos(angle)+vec2(pole.y,-pole.x)*sin(angle);
      t=x;
    }else{
      float j=float(k-A);
      float s=(j+fract(.24+areaShift.y))/float(B);
      float phi=6.283185307*fract(.318+.61803398875*j+areaShift.x);
      vec3 halfDir=normalize(n*sqrt(1.-s)+a*sqrt(s)*(tangent*cos(phi)+bitangent*sin(phi)));
      if(dot(halfDir,v)<=0.)continue;
      l=reflect(-v,halfDir);
      if(dot(n,l)<=0.)continue;
      transverse=dot(l.yz,l.yz)>1.e-14?normalize(l.yz):pole;
      t=0.;
    }
    // Project both extrema of the clipped tube on the unit sphere.
    // The cap visible from an end contributes a disjoint axial interval.
    float centreRay=dot(transverse,d.yz);
    float gap=dot(transverse,vec2(d.z,-d.y));
    float chord2=wallRadius*wallRadius-gap*gap;
    if(chord2<0.)continue;
    float chord=sqrt(chord2);
    float back=centreRay+chord;
    if(back<=0.)continue;
    float front=max(0.,centreRay-chord);
    vec2 q=vec2(ends.x<0.?front:back,ends.y>0.?front:back);
    vec2 omega=ends*inversesqrt(max(vec2(1.e-16),q*q+ends*ends));
    float range=omega.y-omega.x;
    if(range<=0.)continue;
    if(direct){
      float dx=omega.x+t*range;
      l=vec3(dx,sqrt(max(0.,1.-dx*dx))*transverse);
    }else if(l.x<omega.x||l.x>omega.y)continue;
    float nl=dot(n,l);
    if(nl<=0.)continue;
    float x0=front*l.x/max(.0000001,length(l.yz));
    float cap=x0<ends.x?.72:x0>ends.y?.413:1.;
    vec3 h=normalize(v+l);
    float nh=max(0.,dot(n,h)),vh=clamp(dot(v,h),0.,1.);
    float shape=max(a2,1.+nh*nh*(a2-1.));
    float D=a2/(shape*shape);
    float G=.5/max(.000001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    vec3 F=mix(f0,vec3(1.),pow(1.-vh,5.));
    float proposal=float(A)*3.14159265/(extent*range)+float(B)*D*nh/max(.000001,4.*vh);
    sum+=F*(cap*D*G*nl/proposal);
  }
  return sum*(visible*sourceScale)*vec3(75.6,48.,25.8);
}
`;

// A shifted rank-one lattice. Each full sweep permutes 24 intervals
// along each axis. The second sweep samples a different interlacing.
export function illuminateAt(i,moving=false){
  if(moving)return [.5,1/3];
  const pair=Math.floor(i/24)%2;
  return [((12+i*11)%24+.5+.25*pair)/24,
          ((12+i*5+13*pair)%24+.5-.25*pair)/24];
}
