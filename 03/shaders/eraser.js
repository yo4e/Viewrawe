import {brdf,craft,finish} from './shared.js';

const jacket=`
    vec2 pos=vec2(craftUV.x,(11.26-craftUV.y)/30.09);
    vec3 maskInk=texture2D(map,pos).rgb;
    vec3 scratchSlope;
    vec2 fibre=mineral(satinField,vRoom*89.12,geoWorld,scratchSlope);
    vec4 grain=texture2D(patinaField,craftUV*vec2(4.96,.0881));
    vec4 veil=texture2D(satinField,craftUV*vec2(6.59,.0187));
    float crease=exp(-pow(max(0.,vColor.z-.28)*1.14,2.));
    float edge=1.-smoothstep(.017,.35,vColor.y);
    float abrasion=.197*crease+.342*edge+.941*maskInk.b;
    float wear=clamp(abrasion*(.816+.71*(grain.a-.5))+.71*(veil.r-.62),0.,1.);
    float lift=smoothstep(.541,.836,wear+fibre.x*.296);
    float ink=vColor.x*(1.-lift*.953);
    vec2 woodpulp=mineral(patinaField,vRoom*145.211,geoWorld,scratchSlope);
    vec3 pulp=mix(vec3(.379,.286,.195),vec3(.891,.773,.564),.74*woodpulp.g+.26*fibre.y);
    float gold=maskInk.r*(1.-.67*wear);
    float grit=grain.r-.5+.39*(veil.r-.5);
    vec3 dye=vec3(.0076,.0217,.047)*(1.+grit*.39+.17*crease);
    dye=mix(dye,vec3(.903,.839,.694),maskInk.g);
    dye=mix(dye,vec3(.867,.486,.137),gold);
    dye=mix(dye,pulp,.48*wear);
    vec3 card=mix(pulp*(.85+.33*woodpulp.r),dye,ink);
    diffuseColor.rgb=mix(diffuseColor.rgb,card,surface);
    float ridge=exp(-2.2*abs(vColor.z-.87));
    // Stamp relief from centred physical differences in the foil plate.
    // Sampling in UV space avoids derivative block steps on diagonal lines.
    vec2 dx=vec2(1./1792.,0.),dy=vec2(0.,1./896.);
    vec2 liftMask=vec2(-.0084,.0037);
    vec2 deltaStamp=vec2(
      dot(liftMask,texture2D(map,pos+dx).xy-texture2D(map,pos-dx).xy)*896.,
      dot(liftMask,texture2D(map,pos+dy).xy-texture2D(map,pos-dy).xy)*448.);
    vec3 du=dFdx(vViewPosition)*1000.,dv=dFdy(vViewPosition)*1000.;
    vec3 R1=cross(dv,normal),R2=cross(normal,du);
    float det=dot(du,R1);
    vec3 bevel=(dot(deltaStamp,dFdx(pos))*R1+dot(deltaStamp,dFdy(pos))*R2)*
      (ink*sign(det)/max(.000015,abs(det)));
    vec3 slope=scratchSlope*(.133+.32*edge+.12*crease+.48*(1.-ink));
    slope+=vec3(grain.g-.5,grain.b-.5,veil.g-.5)*(.119+.151*ridge);
    normal=normalize(normal+detail*(mat3(viewMatrix)*slope+clamp(bevel,vec3(-.21),vec3(.21))));
    roughnessFactor=clamp(.866+grit*.182+wear*.197-.369*ink-.198*gold*ink,.212,.962);
    metalnessFactor=gold*ink*.783;
`;
const gum=`
    vec2 gumPlane=localXZ(vRoom.xz-vec2(.142,-1.172),-.36)*1000.;
    vec3 p=vec3(gumPlane.x,craftUV.y,gumPlane.y);
    vec3 poresD,fineD;
    vec2 stipple=mineral(satinField,vRoom*77.51,geoWorld,poresD);
    vec2 pits=mineral(glazeField,vRoom*113.82,geoWorld,fineD);
    // Strokes and embedded graphite follow the abraded plane.
    vec2 axis=vec2(dot(p,vec3(.825,.051,.387)),dot(p,vec3(.163,.829,-.548)));
    vec2 sheet=axis*vec2(.0189,.211);
    sheet.y+=sin(.87*p.x+1.61*p.y)*.0021+.0058*cos(1.4*axis.x);
    vec4 track=texture2D(patinaField,sheet);
    vec4 drag=texture2D(satinField,sheet*vec2(.86,1.42));
    vec4 stain=texture2D(patinaField,axis*.106);
    float cut=smoothstep(-1.56,.08,craftUV.x+.336*(stain.a-.5));
    float grey=clamp(.48+.741*(track.a-.5)+.64*(stain.a-.5)+.422*(drag.r-.5),0.,1.);
    float dragLine=smoothstep(-.716,-.085,craftUV.x+(.44*track.a-.307));
    float sx=p.x+.21*p.y+5.83;
    float sy=p.y-.278*p.x-4.34+.016*sx*sx+.025*(drag.r-.5);
    float smear=exp(-.032*sx*sx-.178*sy*sy);
    float bandMark=exp(-.032*sx*sx-1.32*sy*sy)+.61*exp(-.063*(sx-2.)*(sx-2.)-4.73*(sy+2.42)*(sy+2.42));
    float hand=texture2D(satinField,vec2(.016*sx,.291*sy)).r;
    float streak=smoothstep(.34,.72,hand+.23*(track.a-.49));
    float rubWeight=.045+.156*smear+(.689+.37*streak)*bandMark;
    float fleck=pow(smoothstep(.638,.895,stipple.r+.107*stain.g),1.2);
    rubWeight+=fleck*(.236+.97*smear);
    float graphite=surface*cut*min(.945,(.088+.657*grey+.115*dragLine+.165*streak)*rubWeight);
    float dirty=smoothstep(-1.421,.226,craftUV.x+.51*(stain.a-.5))*(.41+.59*smear);
    float pinhole=.274*smoothstep(.181,.476,.504-pits.r);
    vec3 rubber=vec3(.823,.799,.722)*(1.+.082*(stipple.r-.51)+.044*(pits.g-.5)-pinhole);
    float edge=1.-smoothstep(.51,4.56,abs(p.z+18.84));
    rubber*=1.-.053*edge*(.43+stain.a);
    rubber=mix(rubber,vec3(.017,.015,.013),graphite);
    diffuseColor.rgb=mix(diffuseColor.rgb,rubber,surface);
    vec3 action=vec3(-.328,.917,-.301);
    vec3 tilt=action*(track.b-.502)*dirty*.495;
    vec3 slope=(.106+.164*dirty)*poresD+.182*fineD;
    normal=normalize(normal+detail*mat3(viewMatrix)*(slope+tilt));
    roughnessFactor=clamp(.765+stipple.r*.101-.337*graphite-.081*dirty,.33,.91);
`;
export function stationery(s,key){
  if(!['vinyl','jacket','scrap'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D satinField,patinaField,glazeField;\n'+s.fragmentShader;
  if(key==='jacket')s.fragmentShader=s.fragmentShader
    .replace('#include <map_fragment>','').replace('#include <color_fragment>','');
  brdf(s,key==='jacket'?jacket:key==='scrap'?`
    vec3 nW;
    vec2 dust=mineral(satinField,vRoom*291.27,geoWorld,nW);
    float grey=clamp(fract(craftUV.y)+.58*(dust.x-.5),.15,.86);
    float endOfRoll=pow(abs(2.*craftUV.x-1.),3.);
    normal=normalize(normal+detail*mat3(viewMatrix)*.44*nW);
    vec3 value=mix(vec3(.024,.019,.013),vec3(.704,.647,.523),grey*grey);
    diffuseColor.rgb=mix(diffuseColor.rgb,value*(1.-endOfRoll*.5),surface);
    roughnessFactor=.766+.08*dust.y;
  `:gum);
  finish(s,`
    float localSky=smoothstep(.001,.244,received.g);
    outgoingLight-=(1.-localSky)*totalSpecular;
    outgoingLight+=localSky*gables(vRoom,R,material.roughness)*fresnel;
  `);
}
