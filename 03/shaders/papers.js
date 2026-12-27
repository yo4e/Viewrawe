import {craft,brdf,finish} from './shared.js';
export function paperSurface(s,key,u){
  if(!['packet','flap','envelope','seal','slip'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D patinaField,satinField;\n'+s.fragmentShader;
  if(key==='seal'){
    brdf(s,`
      vec3 slope,hill;
      vec3 mm=vRoom*1000.;
      vec2 castWax=mineral(patinaField,mm/14.6,geoWorld,slope);
      vec2 scuff=mineral(satinField,mm/25.23,geoWorld,hill);
      float stampHeight=smoothstep(.002,.193,craftUV.x);
      float polish=smoothstep(.97,1.109,craftUV.y)*(1.-smoothstep(1.09,1.192,craftUV.y));
      float patina=.44*(castWax.r-.5)+.36*(castWax.g-.5)+.103*(scuff.g-.5);
      float cloud=smoothstep(.62,.83,castWax.g+.19*(scuff.r-.5));
      vec3 oxide=vec3(.398,.0301,.0141)*(1.+patina)*(1.+.133*stampHeight);
      float blush=.020*cloud+.022*stampHeight;
      diffuseColor.rgb=mix(oxide,vec3(.713,.343,.163),blush);
      roughnessFactor=clamp(.225+.186*(castWax.g-.5)+.078*(scuff.r-.5)-.070*polish+
        stampHeight*.066+cloud*.031,.127,.541);
      normal=normalize(normal+mat3(viewMatrix)*(slope*.109+hill*.112)*detail);
    `);
    finish(s,`
      outgoingLight+=vec3(.091,.018,.003)*totalDiffuse*(1.-facing);
      outgoingLight+=(1.75*finish-1.)*totalSpecular;
    `);
    return;
  }
  if(u.seal){
    s.uniforms.stampAt={value:u.centre};
    s.fragmentShader='uniform vec3 stampAt;\n'+s.fragmentShader;
  }
  if(key==='slip')s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','');
  brdf(s,`
    vec3 ragSlope,ridge;
    vec2 stock=mineral(satinField,vRoom*21.63,geoWorld,ragSlope);
    vec2 fibre=mineral(patinaField,vRoom*7.354,geoWorld,ridge);
    float fox=smoothstep(.637,.942,.64*fibre.y+.51*stock.r);
    diffuseColor.rgb*=1.+detail*(.225*(stock.r-.5)+.162*(fibre.g-.5));
    diffuseColor.rgb*=1.-vec3(.187,.316,.561)*fox;
    normal=normalize(normal+mat3(viewMatrix)*(ragSlope*.197+ridge*.086)*detail);
  `+(key==='slip'?`
    float lettering=texture2D(map,vMapUv).r;
    vec3 ink=vec3(.061,.036,.024)*(.994+.51*(stock.r-.5));
    diffuseColor.rgb=mix(diffuseColor.rgb,ink,lettering);
    vec2 p=abs(vec2(vMapUv.x,fract(vMapUv.y*2.))-.5);
    float shadow=max(smoothstep(.396,.5,p.x),smoothstep(.31,.5,p.y));
    diffuseColor.rgb*=1.-.35*shadow;
    roughnessFactor=.818-.19*lettering;
  `:key==='packet'?`
    float height=craftUV.y;
    float layer=height*7.613+.147*sin(craftUV.x*16.37)+.088*(fibre.g-.5);
    float stripes=(1.-smoothstep(.24,1.06,fwidth(layer)))*cos(6.2831853*layer);
    float end=1.-smoothstep(.18,.84,abs(geoWorld.y));
    diffuseColor.rgb*=1.-end*(.136-.169*stripes+.061*cos(layer*1.011));
    float seam=1.-smoothstep(.011,.253,height);
    diffuseColor.rgb*=1.-.456*seam*end;
    normal=normalize(normal+mat3(viewMatrix)*vec3(0.,end*stripes*.173,0.)*detail);
  `:key==='flap'?`
    float lip=smoothstep(.989,.999,craftUV.y);
    diffuseColor.rgb*=.96+.083*lip;

  `:`
    float x=2.*abs(craftUV.x-.5);
    float d=craftUV.y-.038-.607*(1.-pow(max(0.,sqrt(.00095+x*x)-.031),1.19));
    float folded=1.-x*.619-craftUV.y;
    float occl=exp(-abs(d)/.012);
    diffuseColor.rgb*=1.-occl*.487*(1.-letter)-.317*exp(-abs(folded)/.0035);
    diffuseColor.rgb*=mix(.81,1.,smoothstep(-.007,.006,folded));
  `));
  const under=u.seal?`
    vec2 toSeal=localXZ((vRoom.xz-stampAt.xz)*1000.,.247);
    float aSeal=atan(toSeal.y,toSeal.x);
    float spill=.36*sin(5.*aSeal+.4)+.73*sin(3.*aSeal)+.29*sin(8.*aSeal)+.13*sin(14.*aSeal);
    float gap=length(toSeal)-10.54-spill;
    outgoingLight*=mix(.282+.718*smoothstep(-.36,2.18,gap),1.,letter);
  `:'';
  finish(s,`
    outgoingLight+=(smoothstep(.003,.216,received.g)-1.)*totalSpecular;
    outgoingLight+=totalDiffuse*pow(1.-facing,3.)*.072;
  `+under);
}
