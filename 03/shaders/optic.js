// Stock materials for the atlas and its folded reading glasses.
import {glassPath,behindLens,farSide,reading} from './reading.js';
import {translucentParts} from './resin.js';
import {craft,brdf,finish} from './shared.js';

function transmit(s,u){
  s.uniforms.opticOrigin={value:u.centre};
  s.uniforms.opticRight={value:u.right};
  s.uniforms.opticAxis={value:u.axis};
  s.fragmentShader=`
    uniform vec3 opticOrigin,opticAxis;
    uniform float readerReady,bend;
    uniform sampler2D readerBehind,readerDepth;
    uniform mat4 readerPV,readerVP;
    vec2 gateUV(vec3 p){
      vec4 q=readerPV*vec4(p,1.);
      return .5+q.xy*(.5/max(.00001,q.w));
    }
    vec3 throughGate(vec2 uv){
      float d=textureLod(readerDepth,uv,0.).r;
      vec4 q=readerVP*vec4(vec3(uv,d)*2.-1.,1.);
      return q.xyz/max(.00001,q.w);
    }
  `+glassPath+behindLens+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('void main() {',farSide+'void main() {');
  brdf(s,`
    vec3 incident=normalize(vRoom-cameraPosition);
    bool towards=dot(geoWorld,opticAxis)>0.;
    vec3 inner=refract(incident,geoWorld,1./1.519);
    // Solve the second intersection in world space, in metres. The back
    // surface normal must face the incoming ray at this second interface.
    float radius=towards?.170:.100;
    vec3 C=opticOrigin+opticAxis*((towards?.0004:.00295)-radius);
    vec3 O=vRoom-C;
    float B=dot(inner,O);
    float H=B*B+radius*radius-dot(O,O);
    float depth=-B+(towards?-1.:1.)*sqrt(max(.0,H));
    vec3 leave=vRoom+inner*depth;
    vec3 inward=(towards?1.:-1.)*normalize(leave-C);
    vec3 exitRay=refract(inner,inward,1.519);
  `);
  finish(s,`
    if(secondaryGlass>.5){
      ${reading}
    }else{
    vec3 F=clamp(fresnel,vec3(0.),vec3(1.));
    // Back reflection is less intense and displaced by the glass meniscus.
    vec3 secondRay=refract(reflect(inner,inward),-geoWorld,1.519);
    vec3 highlight=F*(gables(vRoom,R,.066)+gables(leave,secondRay,.084)*.54);
    vec3 reflected=(outgoingLight-totalDiffuse+highlight+.46*totalSpecular)*finish;
    float weight=readerReady*step(.5,dot(exitRay,exitRay))*step(.0,depth)*step(depth,.009);
    vec3 under=vec3(0.);
    if(weight>.0){
      // The atlas plane is a good initial guess. Back-project depth twice
      // to handle the folded temples between the book and the lens.
      float t=clamp((.7992-leave.y)/min(-.008,exitRay.y),.001,2.);
      vec2 straight=gateUV(vRoom);
      vec2 uv=gateUV(leave+exitRay*t);
      for(int j=0;j<2;j++){
        vec3 hit=throughGate(uv);
        float along=dot(hit-leave,exitRay);
        if(along>.0)uv=gateUV(leave+exitRay*min(along,3.));
      }
      uv=mix(straight,uv,bend);
      weight*=1.-smoothstep(.482,.499,max(abs(uv.x-.5),abs(uv.y-.5)));
      under=texture2D(readerBehind,clamp(uv,.001,.999)).rgb;
    }
    vec3 transmittance=(1.-F)*(1.-.82*F)*exp(-min(.01,max(0.,depth))*vec3(7.74,2.4,4.75));
    diffuseColor.a=mix(.126,1.,weight);
    outgoingLight=under*transmittance*weight+reflected/diffuseColor.a;
    }
  `);
}

export function optics(s,u){
  const key=u.finish;
  if(!['reader','optical','acetate','pad','die','buckram','leaves','backstrip'].includes(key))return;
  craft(s);
  if(key==='reader'){transmit(s,u);return}
  s.fragmentShader='uniform sampler2D patinaField,satinField;\n'+s.fragmentShader;
  if(key==='optical'||key==='acetate'||key==='pad'){
    brdf(s,`
      vec3 p=vRoom*1000.;
      vec3 slope,hill;
      vec2 rub=mineral(patinaField,p/23.1,geoWorld,slope);
      vec2 tone=mineral(patinaField,p/106.5,geoWorld,hill);
      float wear=clamp((.34-rub.r)*1.34+.76*rub.g+.45*tone.g,.03,.85);
    `+(key==='optical'?`
      float channel=1.-smoothstep(.031,.21,abs(craftUV.x-.5));
      float dark=channel*.38+.84*wear;
      float scuff=smoothstep(.712,.91,rub.r);
      diffuseColor.rgb*=1.18-dark*vec3(.66,.827,.98)+.35*scuff;
      roughnessFactor=clamp(.172+.237*wear+.061*channel-.092*scuff,.136,.47);
      metalnessFactor=.942-.091*wear;
      normal=normalize(normal+mat3(viewMatrix)*(slope*.113+hill*.055)*detail);
    `:key==='acetate'?`
      float curl=sin(dot(p,vec3(1.32,.45,.6))+.96*sin(p.x*3.2)+2.6*wear+6.29*rub.g);
      float tortoise=smoothstep(.387,.792,.58*wear+.3*tone.g+.328*rub.g+.148*curl);
      diffuseColor.rgb=mix(vec3(.014,.0041,.003),vec3(.391,.119,.019),tortoise*tortoise);
      totalEmissiveRadiance+=vec3(.018,.004,.001)*tortoise;
      roughnessFactor=.175+.073*rub.g;
      normal=normalize(normal+mat3(viewMatrix)*slope*.064*detail);
    `:`
      diffuseColor.rgb=vec3(.72,.519,.357)*(.976+.146*wear);
      totalEmissiveRadiance+=vec3(.041,.029,.022);
      roughnessFactor=.341;
    `));
    finish(s,`
      float access=smoothstep(.001,.176,received.g);
      outgoingLight+=(finish*(.28+.72*access)-1.)*totalSpecular;
      outgoingLight+=finish*fresnel*gables(vRoom,R,material.roughness)*access*.357;
    `);
    if(key!=='optical')translucentParts(s,key);
    return;
  }
  if(key==='leaves'){
    brdf(s,`
      vec3 slope,hill;
      vec2 paper=mineral(satinField,vRoom*23.7,geoWorld,slope);
      vec2 age=mineral(patinaField,vRoom*6.41,geoWorld,hill);
      float layer=craftUV.x*8.+.032*sin(vRoom.z*209.)+.023*(age.g-.5);
      float width=fwidth(layer);
      float visible=1.-smoothstep(.29,1.,width);
      float fold=1.-smoothstep(.0,.158,abs(fract(craftUV.x+.5)-.5));
      float strip=cos(layer*6.283185);
      float fibre=paper.r-.5;
      float fox=smoothstep(.621,.792,.57*age.g+.57*paper.r);
      diffuseColor.rgb*=vec3(.969,1.,.988)*(1.+fibre*.33-strip*visible*.178-.196*fold);
      diffuseColor.rgb*=1.-fox*vec3(.12,.26,.36);
      roughnessFactor=.86+.07*fibre;
      normal=normalize(normal+mat3(viewMatrix)*(slope*.245+vec3(0.,visible*sin(6.283185*layer)*.175,0.))*detail);
    `);
    return;
  }
  const cover=key==='die';
  if(cover)s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','');
  brdf(s,`
    vec2 xy=localXZ(vRoom.xz-vec2(-.831,-1.136),.158)*1000.;
    vec3 hill,slope;
    vec2 napTone=mineral(patinaField,vRoom*8.94,geoWorld,hill);
    vec2 nick=mineral(satinField,vRoom*21.2,geoWorld,slope);
    vec2 pos=`+(key==='backstrip'?'vec2(craftUV.x*11.,craftUV.y)':'vec2(xy.x,xy.y+(vRoom.y-.7992)*570.)')+`;
    vec2 loom=pos/vec2(.43,.476)+vec2(.011,.016)*sin(pos.yx*1.67)+.057*(napTone.g-.5);
    float threadWidth=max(fwidth(loom.x),fwidth(loom.y));
    float yarn=detail*(1.-smoothstep(.317,.975,threadWidth));
    vec2 phi=loom*6.283185;
    float warp=smoothstep(-.16,.16,cos(phi.x*.5)*cos(phi.y*.5));
    float reliefYarn=mix(cos(phi.x),cos(phi.y),warp);
    float weave=reliefYarn*yarn;
    vec2 raised=sin(phi)*vec2(1.-warp,warp)*yarn*.257;
    float gold=0.;
    vec2 edge=vec2(0.);
    `+(cover?`
      vec2 unit=1./vec2(textureSize(map,0));
      gold=texture2D(map,vMapUv).r;
      edge=vec2(texture2D(map,vMapUv+vec2(unit.x,0.)).r-texture2D(map,vMapUv-vec2(unit.x,0.)).r,
        texture2D(map,vMapUv+vec2(0.,unit.y)).r-texture2D(map,vMapUv-vec2(0.,unit.y)).r);
      edge*=.249*(1.-smoothstep(.71,2.56,threadWidth));
      float hot=smoothstep(.69,.92,nick.g+.118*weave+.12*(napTone.g-.5));
      gold*=1.-hot*detail;
    `:key==='backstrip'?`
      float z=abs(pos.y);
      float prox=min(min(abs(z-34.),abs(z-61.)),min(abs(z-89.),abs(z-98.)));
      float blur=min(.94,fwidth(z)*.5);
      gold=1.-smoothstep(.18-blur,.245+blur,abs(prox-2.41));
      gold*=1.-smoothstep(.75,.896,nick.g);
    `:'')+`
    float worn=clamp((max(abs(xy.x)-78.,abs(xy.y)-104.)+1.4)*.235,0.,1.);
    float scuff=worn*smoothstep(.36,.84,napTone.g+nick.r*.39);
    float fadeCloth=1.+.22*(napTone.g-.5)+.46*(nick.r-.5)+.26*weave;
    vec3 dyed=diffuseColor.rgb*fadeCloth;
    dyed=mix(dyed,vec3(.145,.126,.071)*fadeCloth,.416*scuff);
    vec3 foil=vec3(.768,.461,.139)*(.927+.36*(napTone.g-.5)+.25*(nick.r-.5)+.113*weave);
    diffuseColor.rgb=mix(dyed,foil,gold);
    roughnessFactor=mix(.764-.112*scuff,.382+.203*(nick.r-.5)+.043*weave,gold);
    metalnessFactor=.811*gold;
    vec2 qSlope=localXZ(raised*(1.-.77*gold)+edge,-.158);
    vec3 bumps=vec3(qSlope.x,0.,qSlope.y);
    bumps-=geoWorld*dot(geoWorld,bumps);
    normal=normalize(normal+mat3(viewMatrix)*(bumps+slope*.172*detail));
  `);
  finish(s,`
    float access=smoothstep(.014,.409,received.g);
    outgoingLight+=(finish*mix(.073,1.,access)-1.)*totalSpecular;
    outgoingLight+=finish*fresnel*gables(vRoom,R,material.roughness)*.37*access*gold;
    outgoingLight+=pow(1.-facing,3.)*(1.-gold)*.107*totalDiffuse;
  `);
}
