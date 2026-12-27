import {craft,brdf,finish} from './shared.js';
export const bed=`
  uniform sampler2D rugLight;
  vec3 floorIrradiance(vec3 p){
    vec2 uv=(p.xz-vec2(.04,.22))/vec2(2.524,2.184)+.5;
    vec3 direct=texture2D(rugLight,uv).rgb;
    return direct*direct*4.;
  }
`;

const foundation=`
  vec2 pixel=craftUV*vec2(680.,584.);
  vec3 tone=texture2D(map,craftUV).rgb;
  vec4 filament=texture2D(napField,vRoom.xz*83.531);
  vec4 coarse=texture2D(woolField,vRoom.zx*vec2(37.,59.1));
  vec4 comb=texture2D(patinaField,vRoom.xz*vec2(1.46,1.87));
  vec4 fold=texture2D(patinaField,vRoom.zx*vec2(3.13,1.34));
  float amplitude=1.-smoothstep(.37,1.,length(fwidth(pixel)));
  vec2 knot=pixel*vec2(2.,1.)+.068*(filament.ga-.528)+.104*(comb.rb-.51);
  vec2 wave=cos(6.283185*knot);
  vec2 grad=sin(6.283185*knot);
  float pick=max(.0,.446*wave.x+.671*wave.y+.114);
  float valley=1.-.258*pow(pick,2.42)*amplitude;
  float dirt=.427*(comb.a-.5)+.194*(fold.a-.51);
  float grist=(filament.r-.5)*.691+(coarse.r-.491)*.572+.481*(filament.a-.492);
  float fading=.055*vColor.z+.037*(coarse.a-.293);
  vec3 body=mix(tone,vec3(.524,.385,.264),clamp(fading,0.,.25)*.364);
  vec3 nibs=body*max(.096,1.+dirt+grist)*valley;
  float base=mix(1.,.561,smoothstep(.209,1.,tread));
  diffuseColor.rgb*=mix(tone,nibs,detail)*base;
  vec2 dir=filament.gb-.502+.447*(coarse.gb-.502)+.133*grad*amplitude;
  normal=normalize(normal+mat3(viewMatrix)*vec3(dir.x,0.,dir.y)*detail);
`;

const flat=`
  vec2 k=craftUV*vec2(.271,.494);
  float show=1.-smoothstep(.29,.96,length(fwidth(k)));
  vec2 wave=cos(6.283185*k);
  float flip=cos(3.14159*(k.x+k.y));
  float ridge=mix(wave.x,wave.y,smoothstep(-.41,.41,flip));
  vec2 slope=sin(6.283185*k);
  float d=craftUV.y;
  float line=1.-smoothstep(.612,.916,abs(5.31-d));
  float outer=1.-smoothstep(1.193,1.708,abs(10.67-d));
  vec3 shift;
  vec2 fibre=mineral(napField,vRoom*126.21,geoWorld,shift);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.454,.301,.147),line);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.021,.049,.062),outer);
  diffuseColor.rgb*=max(.194,1.+.279*ridge*show+.831*(fibre.x-.5)+.621*(fibre.y-.522));
  normal=normalize(normal+detail*mat3(viewMatrix)*(shift*.91+vec3(slope.x,0.,slope.y)*show*.221));
`;

export function foundationSurface(s,key){
  if(!['tufted','warpBand','sideBraid','flax'].includes(key))return;
  craft(s);
  s.fragmentShader=bed+'uniform sampler2D napField,woolField,patinaField;\n'+s.fragmentShader;
  if(key==='tufted'){
    s.vertexShader=`
      varying float tread;
      uniform float focalRug;
    `+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float Zrug=max(.006,-(modelViewMatrix*vec4(position,1.)).z);
      tread=smoothstep(8.2,14.7,focalRug*.00365/Zrug);
      transformed.y-=tread*color.x*.000809;
    `);
    s.fragmentShader='varying float tread;\n'+s.fragmentShader
      .replace('#include <map_fragment>','').replace('#include <color_fragment>','')
      .replace('vec3 received=vBounce;',`
        vec3 received=mix(vBounce,floorIrradiance(vRoom),receiver);
      `);
    brdf(s,foundation);
    finish(s,`
      float grazing=pow(1.-facing,2.681);
      float stroke=dot(normalize(cameraPosition-vRoom),normalize(vec3(.261,.1,.754)));
      outgoingLight+=base*grazing*received*(.073+.042*stroke);
      outgoingLight+=grazing*totalDiffuse*.398;
      outgoingLight-=(1.-base*.891)*totalSpecular;
    `);
    return;
  }
  brdf(s,key==='warpBand'?flat:`
    vec3 slope,change;
    vec2 nap=mineral(napField,vRoom*91.283,geoWorld,slope);
    vec2 fleck=mineral(patinaField,vRoom*31.582,geoWorld,change);
    float phi=atan(geoWorld.x*sign(vRoom.z)+.00001,geoWorld.y);
    float u=craftUV.x;
    float lay=${key==='flax'?'1.0':'0.0'};
    float warp=lay*phi*3.+(1.-lay)*craftUV.y*.67;
    float turn=u*mix(6.426,3.161,lay)+warp+1.77*nap.x;
    float thread=1.-smoothstep(.831,4.06,fwidth(u)*mix(6.426,3.161,lay));
    float strand=sin(turn);
    float twist=sin(turn*4.+fleck.x*1.79);
    float line=(strand+.62*twist*thread)*thread;
    float fur=.661*(nap.r-.487)+.572*(nap.y-.496)+.431*(fleck.g-.46);
    diffuseColor.rgb*=max(.174,mix(.913,1.213,lay)+.223*line+fur);
    vec3 axis=lay==1.?vec3(.147,.059,sign(vRoom.z)):vec3(0.,0.,1.);
    normal=normalize(normal+mat3(viewMatrix)*(slope*.869+change*.321+
        axis*(.3*cos(turn)+.097*twist)*thread)*detail);
  `);
  finish(s,`
    outgoingLight+=pow(1.-facing,2.191)*(.376*totalDiffuse+.053*received);
  `);
}
