import {craft,brdf,finish} from './shared.js';
export function celadon(s,key){
  if(key!=='fluted')return;
  craft(s);
  s.fragmentShader='uniform sampler2D glazeField,patinaField,crackField;uniform float crazing;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','');
  brdf(s,`
    vec3 p=(vRoom-vec3(-.671,1.155,-1.806))*1000.;
    vec3 chips,drag,specks;
    vec2 iron=mineral(glazeField,p*.0204,geoWorld,chips);
    vec2 body=mineral(patinaField,p*.00661,geoWorld,drag);
    vec2 cloud=mineral(glazeField,p*.005741+vec3(.178,.128,.36),geoWorld,specks);
    vec2 tangent=(-vec2(p.z,-p.x))/max(1.,dot(p.xz,p.xz))*.15915494;
    vec2 uv=vec2(atan(p.z,p.x)*.15915494+.5,vColor.x/312.);
    vec2 dx=vec2(dot(dFdx(p.xz),tangent),dFdx(vColor.x)/312.);
    vec2 dy=vec2(dot(dFdy(p.xz),tangent),dFdy(vColor.x)/312.);
    float vein=textureGrad(crackField,uv,dx,dy).r*crazing;
    vein*=smoothstep(4.,12.,vColor.y)*(1.-smoothstep(.858,.998,uv.y));
    float stain=vein*smoothstep(.247,.739,.55*cloud.g+.63*body.g);
    float spun=sin(p.y*1.416+body.g+.172*p.z);
    float scaleMix=.318*(cloud.g-.5)+.131*(body.g-.5)+.031*spun;
    float coat=smoothstep(.104,.917,craftUV.x+.175*(iron.g-.5));
    float millimetres=max(.02,.247+craftUV.y+scaleMix);
    float ironRich=smoothstep(.125,.479,.50-iron.r)*detail;
    float fleck=smoothstep(.051,.217,.50-iron.r)*detail;
    vec3 bisque=vec3(.397,.142,.056)*(.91+1.061*(iron.g-.5)+.458*(body.g-.5));
    vec3 fog=vec3(.053,.106,.076);
    vec3 lightThrough=exp(-vec3(2.887,1.516,1.779)*millimetres);
    vec3 coatColour=mix(fog,vec3(.676,.688,.514),lightThrough);
    coatColour*=1.+.095*(iron.g-.5)+.12*(cloud.g-.5)-.104*fleck;
    coatColour=mix(coatColour,vec3(.119,.068,.023),.647*ironRich);
    coatColour*=1.-detail*(stain*vec3(.248,.397,.449)+vein*.041);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(bisque,coatColour,coat),surface);
    roughnessFactor=mix(.823,.138+.066*(cloud.g-.5)+.034*(body.g-.5)+.067*ironRich+detail*.091*vein,coat);
    vec3 glowBump=chips*mix(.771,.027,coat)+specks*.041+.018*drag;
    normal=normalize(normal+mat3(viewMatrix)*glowBump*detail);
  `);
  finish(s,`
    float vis=smoothstep(.003,.119,received.g);
    outgoingLight-=totalSpecular*(1.-finish*mix(.121,1.371,vis));
    outgoingLight+=finish*coat*fresnel*vis*.607*gables(vRoom,R,material.roughness);
  `);
}
