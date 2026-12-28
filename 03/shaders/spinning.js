// Directional grinding on the pressed foot only. The two visible
// sinusoidal components are integrated across a box pixel footprint.
// A broad unresolved lobe takes over as the pitch goes below a pixel.
export const grooves=`
  uniform float turning;
  float boxWave(float period){
    float phi=3.14159265*abs(period);
    return phi<.001?1.:sin(phi)/phi;
  }
  float toolWave(float t,vec2 size,out float response){
    response=boxWave(size.x)*boxWave(size.y);
    response*=1.-smoothstep(.42,.91,max(abs(size.x),abs(size.y)));
    return response*cos(6.2831853*t);
  }
`;
export const spinning=`
  float spun=turning*detail*(1.-smoothstep(38.5,40.,p.y))*smoothstep(20.,24.,r)
    *(1.-smoothstep(78.2,79.3,r))*smoothstep(69.,72.,craftUV.y);
  // The rear cord bushing interrupts the rings at the drilled seat.
  vec2 portDir=vec2(-.8660254,-.5);
  float portDist=length(vec2(dot(p.xz,vec2(-portDir.y,portDir.x)),p.y-8.34));
  spun*=mix(1.,smoothstep(5.56,8.46,portDist),step(66.,dot(p.xz,portDir)));
  float sTool=craftUV.y+.014*sin(.39*p.z+.09*p.x)+.023*(oxide.r-.48);
  vec2 dsTool=vec2(dFdx(sTool),dFdy(sTool));
  // Use an integer number of texture turns and differentiate the unit
  // circle so that the seam at atan +/- pi never selects a coarse mip.
  float azimuth=atan(p.z,p.x+.000001)*.159154943;
  vec2 da=.159154943*vec2(-p.z,p.x)/max(16.,r*r);
  vec2 dPhi=vec2(dot(da,dFdx(p.xz)),dot(da,dFdy(p.xz)));
  vec2 strokeUV=vec2(6.*azimuth,sTool/13.74+.008*sin(12.5663706*azimuth));
  vec2 dStroke=dsTool/13.74+.10053096*cos(12.5663706*azimuth)*dPhi;
  vec4 strokeA=textureGrad(patinaField,strokeUV,vec2(6.*dPhi.x,dStroke.x),vec2(6.*dPhi.y,dStroke.y));
  float slow,fast;
  float track=toolWave(5.61*sTool,5.61*dsTool,slow);
  track+=.42*toolWave(9.93*sTool,9.93*dsTool,fast);
  float brushed=(strokeA.r-.5)*.869+.41*(strokeA.a-.47);
  vec3 hoop=vec3(-p.z,0.,p.x)/max(.01,r);
  vec3 toolAxis=cross(hoop,geoWorld);
  vec3 shave=toolAxis*(.021*track+.184*(strokeA.b-.5));
  float macroWear=1.-smoothstep(.65,.89,wear);
  float areaRough=.016*(1.-.657*slow*slow-.343*fast*fast);
  float crossEye=dot(normalize(vViewPosition),mat3(viewMatrix)*toolAxis);
  float radialGlare=.046*(crossEye*crossEye-.31);
  roughnessFactor=clamp(roughnessFactor+spun*(areaRough+.09*brushed+.013*track+radialGlare),.097,.74);
  diffuseColor.rgb*=1.+spun*(.117*brushed+.009*track);
  normal=normalize(normal+spun*macroWear*mat3(viewMatrix)*shave);
`;
