import {rows,step,slopes} from '../shoulder.js';
// Signed clearance, in millimetres, in the q = h + r - 40 chart.
// The 3D ray is never flattened to a 2D radial ray. Both its azimuth
// and radial derivative change along the flight.
export const porcelain=`
uniform sampler2D shoulder;
float cupAz(vec2 p){
  return atan(p.y,p.x+.000001)*.159154943;
}
vec4 cupLookup(vec3 p,float r){
  float q=clamp(p.y+r-40.,0.,15.);
  return textureLod(shoulder,vec2(cupAz(p.xz),(q*${step}.+.5)/${rows+slopes+1}.),0.);
}
float cupGap(vec3 p){
  float r=length(p.xz);
  return cupLookup(p,r).a+40.-r;
}
float cupSlope(vec3 p,vec3 d,float t){
  vec2 at=p.xz+t*d.xz;
  float radius=max(.00001,length(at));
  float v=dot(at,d.xz)/radius;
  float k=max(0.,v)/max(.00001,max(0.,v)+d.y);
  float q=textureLod(shoulder,vec2(cupAz(at),(${rows}.+.5+${slopes}.*k)/${rows+slopes+1}.),0.).a;
  return t+(q-(p.y+t*d.y+radius-40.))/max(.0001,d.y+v);
}
float cupReach(vec3 p,vec3 d){
  float u=dot(p.xz,d.xz),a=max(.000001,dot(d.xz,d.xz));
  float edge=sqrt(max(0.,u*u+a*(43.*43.-dot(p.xz,p.xz))));
  return max(0.,(edge-u)/a);
}
// Return a ray parameter for the first hit. Far from tangency only
// the sign of the clearance matters. Negative elevations do not escape.
float lipTrace(vec3 p,vec3 d,out float dist){
  dist=0.;
  float end=min(cupReach(p,d),(12.5-p.y)/max(d.y,.0001));
  vec3 q=p+end*d;
  if(d.y<=.0)return -1.;
  if(length(q.xz)<38.8)return 1.;
  float gap=cupGap(q);
  if(q.y>8.6){
    // Project twice to the support of the current radial slice.
    float a=clamp(cupSlope(p,d,end),0.,end);
    float b=clamp(cupSlope(p,d,a),0.,end);
    float test=cupGap(p+b*d);
    if(test<gap){end=b;gap=test;}
  }
  if(gap>.16)return gap;
  float lo=0.,hi=end;
  float nearGap=cupGap(p);
  if(nearGap<.0)nearGap=.0;
  for(int j=0;j<9;j++){
    float m=(lo+hi)*.5;
    float a=cupGap(p+d*m);
    if(a>.0){lo=m;nearGap=a;}
    else hi=m;
  }
  dist=mix(lo,hi,clamp(nearGap/max(1.e-6,nearGap-cupGap(p+d*hi)),0.,1.));
  return gap;
}
`;
