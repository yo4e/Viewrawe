import {craft,brdf,finish} from './shared.js';
const stamp=`
  float section(vec2 p,vec2 a,vec2 b){
    vec2 d=b-a;
    return length(p-a-clamp(dot(p-a,d)/dot(d,d),0.,1.)*d);
  }
  float signet(vec2 p){
    float r=length(p);
    float angle=atan(p.y,p.x);
    float ring=1.-smoothstep(.021,.132,abs(r-5.878));
    float profile=1.-smoothstep(.064,.153,section(p,vec2(-1.63,4.78),vec2(.487,-4.63)));
    for(int j=0;j<4;j++)for(int k=0;k<2;k++){
      float i=float(j),m=2.*float(k)-1.;
      vec2 pivot=vec2(.228-.378*i,-3.31+1.89*i+.26*m);
      vec2 v=p-pivot;
      float size=1.-.089*(i-2.)*(i-2.);
      vec2 local=mat2(m*.844,.536,-.536,m*.844)*v;
      local.y+=.13*m;
      float t=local.x/(size*3.33);
      float leaf=.586*sin(3.14159*clamp(t,0.,1.));
      if(t>.0&&t<1.)profile=max(profile,1.-smoothstep(leaf,leaf+.126,abs(local.y)));
    }
    float milled=1.-smoothstep(.024,.147,abs(r-5.44+.107*cos(angle*29.)));
    return max(profile,max(ring,milled*.736));
  }
`;

export function paperSurface(s,key,u){
  if(!['packet','flap','envelope','seal','slip'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D patinaField,satinField;\n'+(key==='seal'?stamp:'')+s.fragmentShader;
  if(key==='seal'){
    brdf(s,`
      vec3 slope;
      vec2 castWax=mineral(patinaField,vRoom*36.32,geoWorld,slope);
      vec2 xy=craftUV;
      float hit=signet(xy);
      float deboss=hit*smoothstep(.5,1.,geoWorld.y);
      vec2 d=vec2(signet(xy+vec2(.068,0.))-signet(xy-vec2(.068,0.)),
        signet(xy+vec2(0.,.068))-signet(xy-vec2(0.,.068)));
      vec2 worldSlope=localXZ(d,-.247);
      normal=normalize(normal+mat3(viewMatrix)*(slope*.216*detail+vec3(worldSlope.x,0.,worldSlope.y)*.68));
      diffuseColor.rgb=vec3(.396,.032,.015)*(1.+.24*(castWax.r-.5)-.49*deboss);
      roughnessFactor=clamp(.297+.218*(castWax.g-.5)+.134*deboss,.192,.648);
    `);
    finish(s,`
      outgoingLight+=vec3(.064,.008,.001)*totalDiffuse*(1.-facing);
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
    diffuseColor.rgb*=1.-occl*.487-.317*exp(-abs(folded)/.0035);
    diffuseColor.rgb*=mix(.81,1.,smoothstep(-.007,.006,folded));
  `));
  const under=u.seal?`
    vec2 toSeal=localXZ((vRoom.xz-stampAt.xz)*1000.,.247);
    float aSeal=atan(toSeal.y,toSeal.x);
    float spill=.36*sin(5.*aSeal+.4)+.73*sin(3.*aSeal)+.29*sin(8.*aSeal)+.13*sin(14.*aSeal);
    float gap=length(toSeal)-10.54-spill;
    outgoingLight*=.282+.718*smoothstep(-.36,2.18,gap);
  `:'';
  finish(s,under+`
    outgoingLight+=(smoothstep(.003,.216,received.g)-1.)*totalSpecular;
    outgoingLight+=totalDiffuse*pow(1.-facing,3.)*.072;
  `);
}
