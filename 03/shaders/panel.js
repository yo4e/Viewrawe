// Unpolarised air / transparent film / glass. Sum complex reflections
// as powers using their relative phase. Thickness and wavelength in nm.
export const laminate=`
vec3 stackPower(float r,float t,vec3 phaseCos){
  vec3 crossTerm=2.*r*t*phaseCos;
  return (r*r+t*t+crossTerm)/(1.+r*r*t*t+crossTerm);
}
vec3 frontCoat(float cosine,float thickness){
  float a=clamp(cosine,0.,1.);
  const float n=1.38,k=1.519;
  float b=sqrt(1.-(1.-a*a)/(n*n));
  float c=sqrt(1.-(1.-a*a)/(k*k));
  vec3 phaseCos=cos(12.56637061*n*thickness*b/vec3(612.,548.,464.));
  float s0=(a-n*b)/(a+n*b),p0=(n*a-b)/(n*a+b);
  float s1=(n*b-k*c)/(n*b+k*c),p1=(k*b-n*c)/(k*b+n*c);
  return clamp(.5*(stackPower(s0,s1,phaseCos)+stackPower(p0,p1,phaseCos)),vec3(0.),vec3(1.));
}
`;

// Integrate a periodic aperture over the footprint instead of testing
// subpixels with binary masks. Each channel has unit spatial mean.
export const stripes=`
vec3 gateIntegral(vec3 x,float width){
  return floor(x)+min(vec3(1.),fract(x)/width);
}
vec3 openingAt(vec3 st,float footprint,float width){
  vec3 t=fract(st)+.5*width;
  float r=.5*max(.0001,footprint);
  vec3 integral=(gateIntegral(t+r,width)-gateIntegral(t-r,width))/(2.*r);
  return mix(integral,vec3(1.),smoothstep(.325,1.,footprint));
}
vec3 subPixels(vec2 cell,vec2 extent){
  vec3 col=vec3(cell.x)-vec3(.16666667,.5,.83333333);
  vec3 row=vec3(cell.y-.5);
  vec3 bars=openingAt(col,max(.246,extent.x),.291);
  float horizontal=openingAt(row,max(.158,extent.y),.884).x;
  return mix(vec3(1.),bars*horizontal,.81);
}
vec2 advanceCover(vec3 worldRay,vec3 outward,vec3 axis,vec3 up){
  vec3 inside=refract(worldRay,outward,1./1.519);
  return (.28/max(.1,-dot(inside,outward)))*vec2(dot(inside,axis),dot(inside,up));
}
`;

export const glow=`
  vec3 filmF=frontCoat(ln,99.64);
  if(displayLayer>.5){
    // Front reflections use mm, panel emission the displaced coordinate.
    vec2 rear=mm+advanceCover(-viewWorld,displayOut,displayAxis,displayUp);
    const vec2 pixels=vec2(2560.,1600.);
    vec2 grid=rear/.11875+pixels*.5;
    vec2 footprint=fwidth(grid);
    float aa=1.-smoothstep(.3,1.04,max(footprint.x,footprint.y));
    vec2 filtered=mix(grid,floor(grid)+.5,aa);
    vec2 p=grid/pixels;
    vec3 light=textureGrad(emissiveMap,filtered/pixels,dFdx(p),dFdy(p)).rgb;
    float edgeWidth=max(.031,.481*max(footprint.x,footprint.y)*.11875);
    float edgeDist=fillet(rear,vec2(152.,95.),4.);
    float apertureMask=1.-smoothstep(-edgeWidth,edgeWidth,edgeDist);
    vec3 transmission=(1.-filmF)/(1.-frontCoat(1.,99.64));
    totalEmissiveRadiance=emissive*light*transmission*subPixels(grid,footprint)
      *apertureMask*(.39+.61*sqrt(ln));
  }
`;
