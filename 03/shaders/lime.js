import {brdf,craft,finish} from './shared.js';
import {slopeTools} from './beam.js';

export function plasterSurface(s,key){
  if(key!=='wash'&&key!=='shallow')return;
  craft(s);
  s.fragmentShader=slopeTools+'uniform sampler2D floatField,patinaField,xylem;\n'+s.fragmentShader
    .replace('#include <map_fragment>','').replace('#include <normal_fragment_maps>','');
  brdf(s,`
    vec2 p=craftUV;
    vec2 uv=vec2(p.x*.6363,p.y*.6489);
    // Exclude the joints in the plastered wall scan. A second sample on
    // the middle of the next strip spans the missing band.
    vec2 clean=uv+vec2(.125,.273);
    float joint=smoothstep(.211,.429,abs(fract(uv.x*4.)-.5));
    vec3 coarse=mix(texture2D(map,uv).rgb,texture2D(map,clean).rgb,joint);
    vec3 slates=mix(texture2D(normalMap,uv).rgb,texture2D(normalMap,clean).rgb,joint);
    vec4 floatMarks=texture2D(floatField,p*1.1697);
    vec4 wash=texture2D(floatField,mat2(.932,.362,-.362,.932)*p*.4381);
    vec4 chalk=texture2D(patinaField,p*vec2(3.706,4.082));
    vec4 sand=texture2D(patinaField,p*vec2(16.62,14.14));
    vec4 pores=texture2D(xylem,p*24.173);
    float scuff=smoothstep(.21,.844,1.-vRoom.y)*.138;
    float salt=1.-smoothstep(.115,.649,pores.a);
    float val=.991+.26*(floatMarks.r-.498)+.215*(sand.r-.491)+.129*(pores.r-.482);
    val+=.772*(coarse.g-.522)+.076*(chalk.a-.472)+.128*(wash.a-.47)-salt*.186;
    vec3 pigment=mix(vec3(1.,1.016,1.023),vec3(.983,.941,.893),wash.a);
    pigment*=val-scuff*chalk.a;
    diffuseColor.rgb*=mix(vec3(1.),pigment,detail);
    vec2 slope=(slates.rg-.502)*.78+.431*(floatMarks.gb-.503)+.326*(wash.gb-.502);
    slope+=.278*(chalk.gb-.501)+.379*(sand.gb-.5)+.322*(pores.gb-.494);
    normal=normalize(normal+mat3(viewMatrix)*slopeInRoom(vec3(p,0.),vec3(slope,0.),geoWorld,vRoom)*detail);
    roughnessFactor=clamp(roughnessFactor+(slates.b-.65)*.183+.107*(wash.a-.508),.76,.998);
  `);
  finish(s,`
    outgoingLight+=totalSpecular*(.461*smoothstep(.001,.147,received.g)-1.);
  `);
}
