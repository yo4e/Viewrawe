import {heart} from './cordate.js';
import {craft,brdf,finish} from './shared.js';

const ducts=`
    float depth=length(craftUV);
    float angle=atan(craftUV.y,craftUV.x+.00001);
    vec2 mm=craftUV*33.;
    vec4 paths=texture2D(ribsField,.5+.4705*craftUV);
    float beam=paths[int(floor(serial*4.))];
    float core=smoothstep(.013,.91,beam)*.731;
    float node=(1.-smoothstep(.013,.052,depth+.0043*sin(3.*angle)))*.712;
    float split=beam*.894;
    float narrow=smoothstep(.291,.873,depth);
    float dryEdge=smoothstep(.962,1.,depth);
    float ridge=.067*beam*(1.-.428*depth)-.113*node;
    float flap=sin(8.*angle+2.73*length(craftUV));
    ridge+=.022*flap*depth;
    vec3 green=mix(vec3(.034,.113,.0094),vec3(.137,.288,.042),.608*serial+.228*age+.081*narrow);
    vec3 hue=mix(green,vec3(.139,.27,.053),.128*flap+.114*age);
    float margin=dryEdge;
    float macula=node;
`;
const common=`
    vec2 grid=(mm+vec2(58.3*serial,38.623*age))*.03126;
    vec4 sap=texture2D(areoleField,grid);
    vec4 pulp=texture2D(areoleField,.376*grid+.138);
    vec4 wax=texture2D(areoleField,grid*1.77);
    float little=clamp((sap.r-.163)*.71,.0,1.);
    float middle=.343*split+.118*(pulp.r-.172);
    float structure=clamp(core+.61*middle+.109*little,0.,1.)*detail;
    float crossSection=clamp(core*.917+middle+.984*macula+.271*little,.0,1.);
    float tone=.61*(pulp.a-.502)+.328*(sap.a-.5)+.289*(wax.a-.5)+.031*(little-.5);
    float pale=(1.-side)*.154+structure*.532+margin*.251+macula*.91;
    hue=mix(hue,vec3(.398,.489,.157),clamp(pale,.01,1.));
    float spot=smoothstep(.771,.874,sap.a+.313*(wax.a-.5));
    hue=mix(hue,vec3(.299,.133,.034),spot*detail*clamp(margin+.191*serial,.0,1.));
    diffuseColor.rgb=mix(diffuseColor.rgb,hue*(1.+tone*detail),surface);
    float heightMM=(.761-1.06*side)*ridge+side*.0042*(sap.x-.5)+.019*(pulp.a-.5);
    vec3 vx=dFdx(vRoom)*1.e3,vy=dFdy(vRoom)*1.e3;
    vec3 bx=cross(vy,geoWorld),by=cross(geoWorld,vx);
    float div=dot(vx,bx);
    vec3 ripple=(dFdx(heightMM)*bx+dFdy(heightMM)*by)*sign(div)/max(.000001,abs(div));
    vec3 micro=(.127*(wax.gb-.5)+.162*(sap.gb-.5)).xyx;
    micro-=geoWorld*dot(geoWorld,micro);
    normal=normalize(normal+mat3(viewMatrix)*detail*(micro-.81*clamp(ripple,-.18,.18)));
    roughnessFactor=clamp(.472-.119*side+.079*structure+.211*(pulp.a-.5)+.084*margin,.221,.584);
`;
const back=`
    vec3 indirect=mix(vec3(.34),reverseSide,gi);
    float visibility=smoothstep(.00043,.083,received.g+.19*indirect.g);
    vec3 flux=diffuseColor.rgb*vec3(.261,.629,.173);
    flux*=.913-.823*crossSection;
    outgoingLight+=translucent*indirect*flux;
    outgoingLight-=(1.-finish*visibility)*totalSpecular;
    outgoingLight+=finish*visibility*fresnel*.313*gables(vRoom,R,material.roughness);
`;
export function leaves(s,key){
  if(!['rib','peltate','cordate'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D heartField,ribsField,areoleField,patinaField,glazeField;\n'+s.fragmentShader;
  if(key==='rib'){
    brdf(s,`
      vec3 ribsBump;
      vec2 freckle=mineral(glazeField,vRoom*73.56,geoWorld,ribsBump);
      vec4 sap=texture2D(areoleField,vRoom.xy*vec2(52.,12.63));
      float serial=craftUV.x;
      float stroke=mod(craftUV.y,1.)/.82;
      vec3 stalk=mix(vec3(.091,.196,.016),vec3(.257,.326,.047),.67*serial+.193*stroke);
      float bark=1.-smoothstep(.0,.839,craftUV.y);
      float seams=1.-smoothstep(.11,.203,abs(fract(stroke*19.+serial+sap.a*.13)-.5));
      stalk=mix(stalk,vec3(.147,.073,.032),bark*(.423+.456*seams));
      if(craftUV.y>=3.&&craftUV.y<5.){
        float dry=clamp(.69*stroke+.53*serial+.117*sap.a,.0,.961);
        if(craftUV.y>=4.)dry=.64+.18*sap.r;
        stalk=mix(vec3(.101,.176,.023),vec3(.479,.214,.091),dry);
        float shell=smoothstep(.841,.91,stroke);
        stalk*=1.+.451*shell;
        roughnessFactor=.734;
      }
      if(craftUV.y>=5.){
        float ring=fract(16.*craftUV.y+.017*(sap.g-.45)+.087*serial);
        float node=1.-smoothstep(.0,.127,min(ring,1.-ring));
        float eye=1.-smoothstep(.0,.032,abs(.953-ring));
        vec3 trunk=mix(vec3(.057,.16,.026),vec3(.169,.263,.05),serial);
        stalk=mix(trunk,vec3(.157,.192,.046),node);
        stalk=mix(stalk,vec3(.461,.319,.126),eye);
        if(craftUV.y>=6.){
          float tip=smoothstep(.38,.871,stroke+.162*(sap.a-.5));
          stalk=mix(vec3(.199,.103,.04),vec3(.329,.193,.091),tip);
          roughnessFactor=.771;
        }
      }
      if(craftUV.y>=2.&&craftUV.y<3.){
        float sheath=1.-smoothstep(.108,.467,stroke+.071*(sap.a-.5)+.144*(serial-.5));
        stalk=mix(stalk,vec3(.311,.328,.046),sheath*.743);
      }
      stalk*=1.+detail*(.518*(sap.a-.5)+.49*(freckle.x-.481));
      diffuseColor.rgb=mix(diffuseColor.rgb,stalk,surface);
      normal=normalize(normal+.236*detail*mat3(viewMatrix)*ribsBump);
    `);
    return;
  }
  s.vertexShader='attribute vec3 opposite; varying vec3 reverseSide;\n'+
    s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n reverseSide=opposite*opposite*4.;');
  s.fragmentShader='varying vec3 reverseSide;uniform float translucent;\n'+
    s.fragmentShader.replace('#include <color_fragment>','');
  brdf(s,`
    float serial=vColor.x;
    float age=vColor.y;
    float side=vColor.z;
  `+(key==="cordate"?heart:ducts)+common);
  finish(s,back);
}
