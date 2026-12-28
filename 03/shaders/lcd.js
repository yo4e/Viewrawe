// Finite, textured emitter. Integrate only its specular path here. The
// diffuse path is in the offline solve. The portable panel coordinates
// are also used by the cover glass and its planar reflection camera.
import {laminate,stripes} from './panel.js';
import {glassPlane} from '../objects/computer.js';
const panel=glassPlane();
const vector=v=>'vec3('+v.toArray().map(x=>x.toFixed(10)).join(',')+')';
export const housing=`
const vec3 displayCentre=`+vector(panel.origin)+`;
const vec3 displayOut=`+vector(panel.normal)+`;
const vec3 displayAxis=`+vector(panel.axis)+`;
const vec3 displayUp=`+vector(panel.normal.clone().cross(panel.axis).normalize())+`;
float fillet(vec2 st, vec2 extent,float radius){
  vec2 d=abs(st)-extent+radius;
  return length(max(d,vec2(0.)))+min(0.,max(d.x,d.y))-radius;
}
`;

export const screenPixel=`
uniform sampler2D displayArt;
uniform float displayGain;
uniform float displayLayer;
vec3 screenPixel(vec2 mm,float level,float oblique,vec3 ray){
  vec2 pixel=mm+displayLayer*advanceCover(ray,displayOut,displayAxis,displayUp);
  vec3 colour=textureLod(displayArt,pixel/vec2(304.,190.)+.5,level).rgb;
  vec3 T=(1.-frontCoat(oblique,99.64))/(1.-frontCoat(1.,99.64));
  return colour*displayGain*(.39+.61*sqrt(oblique))*mix(vec3(1.),T,displayLayer);
}
`;

export const lobe=`
vec4 displayGGX(vec3 p,vec3 n,vec3 v,vec3 f0,float rough,vec2 offset,bool quick){
  float h=dot(displayOut,p-displayCentre);
  float nv=dot(n,v);
  if(h<=.00001||nv<.001)return vec4(0.);
  float a=max(.006,rough*rough),a2=a*a;
  float g1=.5+.5*sqrt(1.+a2*max(0.,1./(nv*nv)-1.));
  vec3 tangent=normalize(cross(n,abs(n.x)<.82?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  mat3 frame=mat3(tangent,cross(n,tangent),n);
  vec3 wi=normalize(vec3(a,a,1.)*(v*frame));
  vec3 sum=vec3(0.);
  float taken=0.,energy=0.;
  const int count=16;
  if(quick)offset.x=mix(.5,offset.x,.45);
  for(int i=0;i<16;i++){
    if(i>=count)break;
    // Uniform spherical cap for a visible GGX normal. Stretch to
    // the mirror hemisphere, form its half-vector, then undo the stretch.
    float z=1.-(1.+wi.z)*(float(i)+offset.x)/float(count);
    float phi=6.283185307*fract(offset.y+.618033989*float(i));
    vec3 cap=vec3(sqrt(max(0.,1.-z*z))*vec2(cos(phi),sin(phi)),z);
    vec3 nh=frame*normalize((cap+wi)*vec3(a,a,1.));
    vec3 l=reflect(-v,nh);
    float nl=dot(n,l);
    if(nl<.0001)continue;
    float g2=.5*sqrt(1.+a2*max(0.,1./(nl*nl)-1.))-.5;
    float weight=g1/(g1+g2);
    vec3 F=mix(f0,vec3(1.),pow(clamp(1.-dot(nh,v),0.,1.),5.))*weight;
    energy+=F.g;
    float oblique=-dot(l,displayOut);
    if(oblique<.001)continue;
    float t=h/oblique;
    vec3 at=p+t*l-displayCentre;
    vec2 mm=1000.*vec2(dot(at,displayAxis),dot(at,displayUp));
    float radius=clamp(1000.*t*a*(quick?.94:.146),.31,16.);
    float edge=fillet(mm,vec2(158.55,100.105),10.23);
    if(edge>=radius)continue;
    float inside=1.-smoothstep(-radius,radius,edge);
    taken+=inside*F.g;
    float glow=1.-smoothstep(-radius,radius,fillet(mm,vec2(152.,95.),4.));
    float level=clamp(log2(radius*7.41),.0,7.7);
    vec3 emit=screenPixel(mm,level,oblique,l);
    sum+=F*(glow*emit+inside*vec3(.0047,.0044,.0041));
  }
  return vec4(sum/float(count),taken/max(.00001,energy));
}
`;
export function finiteDisplay(s){
  s.fragmentShader='uniform float monitor;\n'+housing+laminate+stripes+screenPixel+lobe+s.fragmentShader;
}
export const correction=`
  if(monitor>.0&&geoWorld.y>.32&&finish>.0){
    vec3 ne=inverseTransformDirection(normal,viewMatrix);
    float spin=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec2 offset=fract(areaShift+vec2(spin,.6338*spin));
    vec4 screenL=displayGGX(vRoom,ne,viewWorld,material.specularColor,material.roughness,offset,travel);
    vec3 background=totalSpecular+fresnel*gables(vRoom,R,material.roughness)*.39;
    outgoingLight+=monitor*finish*vis*smoothstep(.32,.92,geoWorld.y)*(screenL.rgb-screenL.a*background);
  }
`;
