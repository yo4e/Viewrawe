import {seam,circuit} from '../objects/saddle.js';
import {brdf,finish,craft} from './shared.js';

// Distance from a needle hole and the continuous arclength, measured on
// the same tapered, rounded quadrilateral as the thread in objects/saddle.
const marks=`
  vec2 padPlane=localXZ(vRoom.xz-vec2(-.48,-.41),.28)*1000.;
  padPlane.x/=(1.-.064*padPlane.y/197.);
  vec2 e=abs(padPlane)-vec2(${seam.A.toFixed(2)},${seam.B.toFixed(2)});
  float radial=length(max(e,0.))+min(max(e.x,e.y),0.);
  float seamR=${(seam.R-seam.ditch).toFixed(4)};
  float qTurn=seamR*1.57079632679;
  float runLen=${(circuit/seam.stitches).toFixed(8)};
  float arc=0.;
  if(min(e.x,e.y)>.0){
    float alpha=atan(e.y,e.x)*seamR;
    if(padPlane.y>.0)arc=padPlane.x>.0?alpha:342.+2.*qTurn-alpha;
    else arc=padPlane.x>.0?982.+4.*qTurn-alpha:640.+2.*qTurn+alpha;
  }else if(e.x>e.y){
    arc=padPlane.x>.0?4.*qTurn+1131.+padPlane.y:2.*qTurn+491.-padPlane.y;
  }else{
    arc=padPlane.y>.0?qTurn+171.-padPlane.x:3.*qTurn+811.+padPlane.x;
  }
  float sweep=(fract(arc/runLen+.5)-.5)*runLen;
  float ds=radial-seamR;
  vec2 holes=vec2(ds/.56,(sweep+ds*.48)/.724);
  float h2=dot(holes,holes);
  float footprint=length(fwidth(padPlane));
  float resolution=1.-smoothstep(.621,2.85,footprint);
  float higher=smoothstep(71.,72.,craftUV.y);
  float gap=exp(-ds*ds*.951)*higher;
  float pierce=exp(-h2*1.68)*resolution*higher;
  float lip=(exp(-.52*h2)-exp(-1.71*h2))*resolution*higher;
  float seating=exp(-.98*dot(padPlane/vec2(134.,131.),padPlane/vec2(134.,131.)));
  float rubbed=exp(-.0125*(radial-41.)*(radial-41.));
  float lowerCord=exp(-abs(craftUV.y-30.)*.48);
  float upperCord=exp(-abs(craftUV.y-62.7)*.34);
  float coverOcclusion=1.-.504*gap-.348*lip-.283*upperCord-.327*lowerCord;
  coverOcclusion*=1.-pierce*.957;
  float wearPad=clamp(.698*seating+.642*rubbed-.16*gap+.32*lip,0.,1.);
  vec2 direction=normalize(sign(padPlane)*max(e,.00001));
  if(min(e.x,e.y)<=0.)direction=e.x>e.y?vec2(sign(padPlane.x),0.):vec2(0.,sign(padPlane.y));
  vec2 dHole=localXZ(direction*holes.x+vec2(-direction.y,direction.x)*holes.y,-.28);
  vec4 fold=texture2D(strainField,padPlane/460.+.5)-vec4(.502,.502,.502,.49);
  fold*=smoothstep(65.,72.,craftUV.y);
  vec2 axisFold=localXZ(fold.gb,-.28);
  vec3 sunk=vec3(axisFold.x,0.,axisFold.y)*.748-vec3(dHole.x,0.,dHole.y)*pierce*.78;
`;
const leather=`
  vec3 aHide,bHide,cHide,dHide;
  vec2 grain=mineral(grainField,vRoom/vec3(.034,.0365,.0329),geoWorld,aHide);
  vec2 ridges=mineral(grainField,vRoom/vec3(.157,.168,.236),geoWorld,bHide);
  vec2 scratches=mineral(patinaField,vRoom*11.63,geoWorld,cHide);
  vec2 mottled=mineral(map,vRoom*3.09,geoWorld,dHide);
  float burnish=clamp(wearPad*(.739+.476*scratches.g)+.064*grain.g-.218*fold.a,0.,1.);
  float fineCut=smoothstep(.72,.963,scratches.x)*burnish;
  float sheenHide=mix(.746,1.132,burnish);
  vec3 warm=diffuseColor.rgb*vec3(.623,.781,.896);
  float dye=(grain.r-.5)*.733+.192*(ridges.g-.5)+.311*(mottled.r-.75)+.278*(ridges.x-.5)+.072*(scratches.g-.5)+.477*fold.r-.212*fold.a;
  vec3 abrasion=vec3(.295,.148,.055)*smoothstep(.413,.968,burnish+.21*dye)*(.77+.214*dye);
  diffuseColor.rgb=mix(warm,(warm*sheenHide*(1.+dye)+abrasion*.276+vec3(.192,.094,.059)*(fineCut+.739*max(.0,fold.r)))*coverOcclusion,detail);
  roughnessFactor=clamp(roughnessFactor+(.18*(grain.g-.5)+.11*(ridges.y-.5)-.172*burnish-.07*fineCut+.192*fold.r+.129*fold.a)*detail,.178,.772);
  vec3 roll=sunk+(aHide*.493+bHide*.224+cHide*.105)*(1.-.46*burnish);
  normal=normalize(normal+mat3(viewMatrix)*roll*detail);
`;

export function saddleSurface(s,key){
  if(!['saddle','sinew','cord'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D grainField, strainField, patinaField;\n'+s.fragmentShader;
  if(key==='sinew'){
    brdf(s,`
      float lengthMM=craftUV.x;
      float weave=lengthMM*31.62+craftUV.y*5.18;
      float freq=1.-smoothstep(.042,.184,fwidth(lengthMM));
      float lay=(.476-.373*sin(weave)-.136*sin(weave*2.+.62))*freq;
      float dip=1.-smoothstep(.0,.23,abs(fract(lengthMM/${(circuit/seam.stitches).toFixed(8)}+.5)-.5));
      diffuseColor.rgb*=(1.-.446*dip)*(1.-.287*lay);
      roughnessFactor+=.119*lay;
      normal=normalize(normal+mat3(viewMatrix)*vec3(0.,.136*cos(weave)*freq,0.));
    `);
    return;
  }
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','')
    .replace('#include <map_fragment>','');
  brdf(s,(key==='saddle'?marks:`
    vec4 fold=vec4(.0);vec3 sunk=vec3(0.);
    float coverOcclusion=1.;
    float wearPad=.166+.364*max(.0,craftUV.y);
  `)+leather);
  finish(s,`
    float skyVisibility=smoothstep(.007,.213,received.g);
    vec3 shine=gables(vRoom,R,material.roughness);
    outgoingLight+=(finish*mix(.086,.961,skyVisibility)*coverOcclusion-1.)*totalSpecular;
    outgoingLight+=finish*skyVisibility*coverOcclusion*shine*fresnel*.628;
  `);
}
