import {craft,brdf,finish} from './shared.js';

// A wax coat worn away on the ridges. The along-board map never crosses
// a scan seam. Smaller scratches and the long grain are in actual metres.
const timber=`
  vec2 uv=craftUV;
  float seed=vColor.g;
  vec3 cut=texture2D(map,uv).rgb;
  vec3 woodNR=texture2D(normalMap,uv).rgb;
  float grain=dot(cut,vec3(.213,.715,.072));
  vec2 wood=vRoom.zx+vec2(1.63,.183)*seed;
  // Use a virtual pith per flitch. On a flat-sawn strip a small change
  // in radius along the tree creates arches. Crossing the bevel exposes
  // the same growth field in section, with no swap to a cut-face decal.
  float boardX=fract((vRoom.x+1.932)*6.7287784679)-.5;
  float flitch=boardX*.14861538462;
  float azimuth=seed*24.772;
  float xCore=.123*sin(azimuth)+.017*sin(wood.x*3.864+seed*48.73);
  float yCore=.073+.061*seed+.016*sin(wood.x*5.121+azimuth);
  float axisX=flitch-xCore+.0017*sin(wood.x*23.174+azimuth);
  float axisY=max(.004,vRoom.y+yCore+.0027*sin(wood.x*9.61-azimuth));
  float radial=length(vec2(axisX,axisY));
  float pitch=radial*(388.78-89.17*seed);
  float grainBias=.826*sin(pitch*.561+azimuth)+.311*cos(pitch*1.861+3.1*seed);
  float bands=pitch+grainBias+.154*sin(pitch*4.179+wood.x*7.233);
  float ledge=1.-smoothstep(.222,.899,fwidth(bands));
  float late=(.5+.5*cos(6.2831853*bands));
  float early=(.5+.5*cos(6.2831853*bands+1.654));
  float vesselDensity=1.+ledge*(1.529*early*early-.483);
  float widthRings=sin(76.34*radial+1.63*seed);
  float transition=ledge*(.064-.242*pow(max(0.,late),3.463));
  float twist=sin(wood.x*83.42+wood.y*21.63+seed*3.31);
  wood.y+=.00483*widthRings+.000816*sin(wood.x*18.3+wood.y*71.73)+.000138*twist;
  vec3 pore=texture2D(vessels,wood/vec2(.082,.033)).rgb-.502;
  vec4 ray=texture2D(rayField,wood/vec2(.0351,.0241))-.502;
  vec4 grainPatch=texture2D(patinaField,wood/vec2(.416,.205));
  vec4 worn=texture2D(patinaField,wood*vec2(16.76,18.9));
  vec4 scratch=texture2D(satinField,wood*vec2(8.873,14.743));
  vec4 wear=texture2D(floorWear,vRoom.xz*vec2(.9137,1.083));
  float edge=clamp(vColor.b,0.,1.);
  float peel=edge*(.39+.657*worn.a);
  float pressure=.191+.817*wear.a+.428*(grainPatch.g-.514);
  float val=1.+1.18*(grain-.56)+transition+.053*widthRings;
  float thin=1.-smoothstep(.00008,.00055,fwidth(wood.y));
  float comb=thin*sin(wood.y*10487.1+.462*twist+3.86*grain);
  vec3 striae=texture2D(vessels,wood/vec2(.167,.069)+vec2(.29,.07)).rgb-.502;
  float minute=(.929*pore.x+.497*striae.x)*vesselDensity+.613*ray.x+.037*comb+.197*(worn.a-.5)+.136*(scratch.r-.5);
  float patina=.193*(grainPatch.a-.47)+.154*(pressure-.57)+.117*(seed-.53);
  float bare=max(.0,wear.r-.516);
  vec3 dye=diffuseColor.rgb*vec3(.723,.606,.493);
  vec3 rich=vec3(.463,.365,.319)+.814*cut;
  vec3 colour=dye*mix(vec3(.633,.37,.254),rich,smoothstep(.15,.864,val));
  colour*=max(.075,val+minute+patina);
  colour=mix(colour,sqrt(dye)*vec3(.738,.661,.521),clamp(peel*.705+.721*bare,0.,.82));
  diffuseColor.rgb=mix(dye,colour,detail)*vColor.r;
  vec2 slope=(woodNR.gr-.502)*vec2(.619,.541);
  slope+=(pore.bg*.561+striae.bg*.219)*vesselDensity+ray.zy*.406+.129*(worn.gb-.502);
  slope.x+=.026*sin(6.283185*bands)*ledge;
  slope+=vec2(.011*comb,.113*(scratch.g-.492))+.141*(wear.gb-.502);
  vec3 shift=vec3(slope.x,0.,slope.y);
  normal=normalize(normal+mat3(viewMatrix)*(shift-geoWorld*dot(geoWorld,shift))*detail);
  float rough=.237*(woodNR.b-.673)+.141*(grainPatch.r-.483)+.091*(worn.a-.475);
  roughnessFactor=clamp(roughnessFactor+detail*(rough-.142*pore.x+
    .167*ray.w+.189*peel+.169*bare-.121*pressure),.23,.71);
`;
const finishWood=`
  float access=smoothstep(.003,.16,received.g);
  float gap=vColor.r;
  vec3 lightGloss=gables(vRoom,R,material.roughness);
  outgoingLight+=(mix(.016,1.,access)*gap*finish-1.)*totalSpecular;
  outgoingLight+=finish*fresnel*lightGloss*access*gap*.371;
`;

export function oak(s,name){
  if(name==='under'){
    // Under the 19 mm planks the only accessible environmental lighting
    // passes through the same narrow slits as the diffuse component.
    // Use a diffuse limit for the rough, unpolished substrate.
    s.fragmentShader='uniform sampler2D slotsLight; uniform float slots;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('vec3 received=vBounce;',`
      vec2 originSlot=vRoom.xz+vec2(1.932,1.96);
      vec2 pitch=vec2(3.864/26.,.46);
      vec2 nearestSlot=clamp(floor(originSlot/pitch+.5),vec2(0.),vec2(26.,9.));
      vec2 sep=abs(originSlot-nearestSlot*pitch);
      vec2 trace=sep.x<sep.y?vec2(originSlot.y/4.14,nearestSlot.x):vec2(originSlot.x/3.864,27.+nearestSlot.y);
      vec3 gapLight=texture2D(slotsLight,vec2(trace.x,(trace.y+.5)/37.)).rgb;
      vec3 received=mix(vBounce,.25*gapLight*gapLight,slots);
    `);
    finish(s,`
      vec3 matte=totalDiffuse+.56*material.specularColor*received;
      outgoingLight=mix(outgoingLight,matte,slots);
    `);
    return;
  }
  if(name!=='oak'&&name!=='cutNail')return;
  craft(s);
  s.fragmentShader='uniform sampler2D rayField,patinaField,satinField,floorWear;\n'+s.fragmentShader;
  if(name==='cutNail'){
    brdf(s,`
      vec3 slope;
      vec2 m=mineral(patinaField,(vRoom+craftUV.x)*58.3,geoWorld,slope);
      float bloom=clamp(.581*craftUV.y+.122*craftUV.x+.427*m.g,.0,1.);
      vec3 chisel;
      vec2 fleck=mineral(satinField,vRoom*12.831+craftUV.x,geoWorld,chisel);
      float mark=smoothstep(.431,.727,fleck.y-.282*craftUV.y);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(1.,.782,.643),vec3(.264,.22,.171),mark);
      diffuseColor.rgb*=max(.27,.31+1.37*m.r+.548*fleck.r)*(1.-.781*bloom);
      roughnessFactor=clamp(roughnessFactor+.383*(m.y-.54)+.311*bloom-.264*mark,.209,.84);
      metalnessFactor*=.878-.641*bloom;
      normal=normalize(normal+detail*mat3(viewMatrix)*(.719*slope+.475*chisel));
    `);
    finish(s,`
      float gate=smoothstep(.002,.11,received.g);
      outgoingLight+=(finish*gate-1.)*totalSpecular;
      outgoingLight+=finish*fresnel*gables(vRoom,R,material.roughness)*gate*.443;
    `);
    return;
  }
  s.fragmentShader='uniform sampler2D boardsLight;\n'+s.fragmentShader
    .replace('vec3 received=vBounce;',`
      vec3 received=vBounce;
      vec2 plane=(vRoom.xz-vec2(0.,.11))/vec2(3.864,4.14);
      vec3 atGround=field(boardsLight,plane);
      float openBoard=smoothstep(.52,.97,geoWorld.y)*smoothstep(-.00104,-.00014,vRoom.y);
      float pin=clamp(vColor.b*.851,0.,1.);
      received=mix(received,atGround,receiver*openBoard*(1.-pin));
    `).replace('#include <map_fragment>','')
    .replace('#include <normal_fragment_maps>','').replace('#include <color_fragment>','');
  brdf(s,timber);
  finish(s,finishWood);
}
