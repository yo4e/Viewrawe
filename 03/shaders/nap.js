import {brdf,finish,craft} from './shared.js';

const velvet=`
uniform sampler2D napField,patinaField;
uniform float pile,combing;
varying vec3 vNapBias;
// Broad return toward a source seen on the same side of the pile.
// Retroreflection is part of the lobe here, not an independent light.
float velvetReturn(vec3 n,vec3 meanAxis,vec3 l,vec3 eye){
  vec3 h=l+eye;
  h*=inversesqrt(max(1.e-6,dot(h,h)));
  float a=(dot(h,meanAxis)-.64279)*4.07;
  float closeRay=max(0.,1.-dot(l,eye));
  return max(0.,dot(n,l))*exp(-a*a-7.48*closeRay);
}
float velvetGlint(vec3 n,vec3 l,vec3 viewDir,float k){
  // Sine distribution after Estevez & Kulla. Use an inexpensive reciprocal
  // visibility factor and a broad source. This is not their full BSDF.
  vec3 H=normalize(l+viewDir);
  float ax=clamp(dot(n,H),0.,1.);
  float D=(2.+k)*.15915494*pow(max(.0001,1.-ax*ax),k*.5);
  float nv=max(.034,dot(n,viewDir));
  float nl=clamp(.122+.88*dot(n,l),0.,1.);
  return D*nl/(.33+3.67*(nl+nv-nl*nv));
}
`;
const seam=`
    float reliefPile=vColor.z;
    float hem=exp(-abs(craftUV.x)*.179);
    float bite=exp(-abs(abs(craftUV.x)-3.37)*2.163);
    float panel=1.-smoothstep(-2.,1.,craftUV.x);
    float seamShade=clamp(.439*hem+.316*bite,0.,.665);
    vec2 clothCoordinate=vColor.xy;
    float spaced=abs(fract(craftUV.y*.2614)-.5);
    float stitch=exp(-1.97*abs(abs(craftUV.x)-4.16))*
      (1.-smoothstep(.048,.132,spaced))*(1.-smoothstep(.746,2.48,fwidth(craftUV.y)));
    float dyeScale=(1.-seamShade-.05*panel)*(1.-stitch*.377);
`;

const surface=`
    vec3 pileNormal,changes,stamp,baseTex;
    vec2 velvetFiber=mineral(napField,vRoom*vec3(56.,52.,54.),geoWorld,pileNormal);
    vec2 bunch=mineral(patinaField,vRoom*vec3(5.16,3.29,4.537),geoWorld,changes);
    vec2 original=mineral(map,vRoom*vec3(16.7,18.7,19.1),geoWorld,baseTex);
    vec2 clumps=mineral(napField,vRoom*vec3(15.07,12.13,14.76),geoWorld,stamp);
    vec3 sideN=vec3(-.581,.024,.814);
    vec3 leanN=normalize(sideN-geoWorld*dot(geoWorld,sideN)+vec3(.014,-.33,.013));
    float fade=smoothstep(.000053,.0007,length(fwidth(vRoom)));
    vec4 sweeping=texture2D(patinaField,clothCoordinate/vec2(.317,.437)+bunch.g*.063);
    float variation=(original.x-.621)*.754+(velvetFiber.r-.48)*1.559+
       (clumps.r-.48)*.47+.174*(bunch.g-.5);
    float napDirection=(sweeping.a-.51)*.327+(bunch.g-.49)*.281+(clumps.y-.49)*.392;
    vec3 tip=stamp*.191+pileNormal*.186+changes*.081;
    vec3 napN=normalize(geoWorld+leanN*(.113+napDirection)+tip*detail);
    vec3 eyeW=normalize(cameraPosition-vRoom);
    float graze=clamp(1.-abs(dot(eyeW,geoWorld)),0.,1.);
    float brushed=dot(eyeW,leanN)*napDirection;
    float flatten=clamp(.4*reliefPile+.61*(velvetFiber.g-.5)+.264*bunch.g,0.,1.);
    float napHeight=clamp(length(vNapBias),.59,1.);
    vec3 biasDir=vNapBias/napHeight;
    vec3 slope=biasDir-geoWorld*dot(biasDir,geoWorld);
    float Wnap=pile*combing;
    // The fine tilt follows local surface variations, while the average
    // follows the same pressure gradient as the explicit strands.
    vec3 woven=normalize(biasDir+tip*detail+napDirection*leanN*.73);
    napN=normalize(mix(napN,woven,.86*Wnap));
    brushed+=.71*Wnap*dot(eyeW,slope);
    flatten=mix(flatten,.674*flatten+.326*(1.-napHeight)/.387,Wnap);
    vec3 velvetBase=diffuseColor.rgb*vec3(.682,.7,.607);
    vec3 castDye=mix(vec3(.76,.819,.671),vec3(1.06,1.021,1.118),smoothstep(-.45,.285,brushed));
    float factor=(1.+variation*detail)*(1.-.295*reliefPile)*dyeScale;
    diffuseColor.rgb=velvetBase*clamp(factor,.16,2.19)*mix(vec3(1.),castDye,pile);
    normal=normalize(normal+mat3(viewMatrix)*tip*detail);
    roughnessFactor=clamp(roughnessFactor+.218*flatten-.032,.546,.971);
`;

const soft=`
    vec3 mainL=normalize(vec3(-.41,1.842,-2.)-vRoom);
    vec3 backL=normalize(vec3(.826,1.33,2.203)-vRoom);
    float napR=3.172+3.31*flatten;
    float glint=velvetGlint(napN,mainL,eyeW,napR)+.914*velvetGlint(napN,backL,eyeW,napR);
    float view=pow(graze,2.14);
    vec3 fibreReflectance=mix(sqrt(velvetBase)*1.47,vec3(.82,.855,.632),view);
    vec3 diffuseBounce=mix(vec3(dot(received,vec3(.232,.725,.043))),received,.64);
    float retro=velvetReturn(geoWorld,biasDir,mainL,eyeW)+.914*velvetReturn(geoWorld,biasDir,backL,eyeW);
    glint+=.097*Wnap*retro;
    vec3 sheen=fibreReflectance*diffuseBounce*(2.082*glint+.404*view)*
       (1.-.4*flatten)*clamp(factor,.173,1.681);
    float loss=clamp(.013+.132*view+.715*glint,.0,.45);
    outgoingLight-=totalSpecular*.812;
    outgoingLight+=pile*(sheen-loss*totalDiffuse);
`;

// Two differently combed layers of matted wool. At the rim, frayed
// ends switch to visible strands in the same way as the upholstered seat.
function felt(s){
  craft(s);
  s.fragmentShader='uniform sampler2D napField,patinaField;\n'+s.fragmentShader;
  brdf(s,`
    vec3 fly,baseNap,crimp;
    vec3 feltP=vRoom+craftUV.y*.0037;
    vec2 curl=mineral(patinaField,feltP*33.01,geoWorld,crimp);
    vec2 roll=mineral(napField,feltP*vec3(31.,67.,34.),geoWorld,baseNap);
    vec2 knot=mineral(napField,(feltP+.000092*crimp)*vec3(71.,48.,73.),geoWorld,fly);
    float load=smoothstep(.0,.385,craftUV.x)*(1.-smoothstep(.74,1.,craftUV.x));
    float mixFelt=(knot.r-.49)*1.28+(roll.g-.49)*.88+(curl.r-.51)*.37;
    vec3 tintFelt=mix(vec3(.81,.8,.926),vec3(1.249,1.19,.982),roll.r);
    diffuseColor.rgb*=tintFelt*clamp(1.+mixFelt*detail,.19,2.4)*(.69+.34*load);
    normal=normalize(normal+mat3(viewMatrix)*(.38*fly+.23*baseNap)*detail);
  `);
  finish(s,`
    outgoingLight-=totalSpecular*(.978-.29*load*smoothstep(.003,.089,received.g));
    outgoingLight+=totalDiffuse*pow(1.-facing,2.)*.38*load;
  `);
}

export function nap(s,key){
  if(key==='feltPad')return felt(s);
  if(!['velour','upholstered','piping'].includes(key))return;
  craft(s);
  s.vertexShader='attribute vec3 napBias; varying vec3 vNapBias;\n'+s.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vNapBias=napBias;');
  s.fragmentShader=velvet+s.fragmentShader
    .replace('#include <map_fragment>','').replace('#include <normal_fragment_maps>','')
    .replace('#include <color_fragment>','');
  const trim=key==='upholstered'?`
    float reliefPile=.287+.674*exp(-abs(craftUV.x-11.)*2.739);
    vec2 clothCoordinate=localXZ(vRoom.xz,-.62);
    float dyeScale=.94-.333*reliefPile;
  `:`
    float reliefPile=.062;
    vec2 clothCoordinate=vRoom.xy;
    float dyeScale=.883+.231*craftUV.y;
  `;
  brdf(s,(key==='velour'?seam:trim)+surface);
  finish(s,soft);
}
