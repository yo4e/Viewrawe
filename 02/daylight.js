// The 01 materials still handle stock maps and room parallax. 02 replaces
// their low-frequency transport with a denser, receiver-space solution and
// uses a separate local probe for the desktop. All lighting is scene-linear.
import * as T from '../vendor/three.module.js';
import {pores} from './walnut.js';
import {shade} from '../src/surface.js';

export async function fields(){
  const loader=new T.TextureLoader();
  const uniforms={vessels:{value:pores()},receiver:{value:1},relief:{value:1},finish:{value:1}};
  await Promise.all(['desk','book','point'].map(async name=>{
    const tex=await loader.loadAsync('02/light/'+name+'.webp');
    tex.flipY=false;
    tex.anisotropy=8;
    uniforms[name+'Light']={value:tex};
  }));
  return uniforms;
}
const common=`
uniform float receiver, relief, finish;
uniform sampler2D vessels,bookLight, pointLight, deskLight;
vec2 localXZ(vec2 v,float yaw){
  float c=cos(yaw),s=sin(yaw);
  return mat2(c,s,-s,c)*v;
}
vec3 field(sampler2D t,vec2 uv){
  vec3 v=texture2D(t,uv+.5).rgb;
  return v*v*4.;
}
float fade(vec2 p){
  return 1.-smoothstep(.389,.494,max(abs(p.x),abs(p.y)));
}
`;
const top=`
  vec2 leaf=localXZ(vRoom.xz-vec2(-.069,-1.15),-.135);
  vec2 along=localXZ(leaf-vec2(.078,.001),atan(-64.,164.))/vec2(.050,.20);
  vec3 wide=field(bookLight,leaf/vec2(.30,.225));
  vec3 local=field(pointLight,along);
  received=mix(received,mix(wide,local,fade(along)),receiver);
  // Exposed stock reflects strongly. The deep valley traps indirect
  // light between the opposing sides of the folded sheet.
  float valley=exp(-abs(leaf.x)/.0065);
  vec3 faceNormal=inverseTransformDirection(geometryNormal,viewMatrix);
  float trapped=clamp(-faceNormal.x*2.96,0.,1.);
  received*=1.108-.226*valley-.108*trapped;
`;
// The HDR sky is brighter than the 8-bit room probe can store. Restore
// the missing reflection of the bright portion of the window above the desk.
// Project the reflected ray onto both panes. The filter width grows with
// roughness; no view-independent streaks are painted into the lacquer.
const glint=`
  vec3 mirror=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
  vec2 at=vRoom.xy+mirror.xy*((2.+vRoom.z)/max(.04,-mirror.z));
  float a=material.roughness*material.roughness;
  vec2 sash=abs(at-vec2(-.15,1.645));
  vec2 skyWindow=1.-smoothstep(vec2(.568,.403)-a,vec2(.618,.443)+a,sash);
  vec2 frame=1.-smoothstep(vec2(.02)-a,vec2(.036)+a,sash);
  float clear=skyWindow.x*skyWindow.y*(1.-.68*frame.x)*(1.-.68*frame.y)*smoothstep(.0,.35,-mirror.z);
  vec2 qBright=(at-vec2(-.55,1.87))*vec2(2.35,2.38);
  float lobe=exp(-dot(qBright,qBright)/(1.+5.*a));
  float nv=max(dot(geometryViewDir,normal),0.);
  vec3 f=mix(material.specularColor,vec3(1.),pow(1.-clamp(nv,0.,1.),5.));
  outgoingLight+=finish*vec3(1.,.989,.95)*f*clear*(.64+7.26*lobe)/(1.+7.*a);
  // Finite window on rough finishes. A broad lobe captures the light
  // reflected by worn graphite grains and lacquer off the mirror axis.
  vec3 bright=normalize(vec3(-.588,1.86,-2.015)-vRoom);
  float spread=.073+.88*a;
  float dist=1.-clamp(dot(bright,mirror),0.,1.);
  float visible=clamp((wn.y+.16)*1.65,0.,1.);
  outgoingLight+=finish*visible*f*exp(-dist/spread)*vec3(.94,.95,.99);
`;
const wood=`
  vec2 q=(vRoom.xz-vec2(-.069,-1.15))/vec2(.46,.37);
  float flatTop=smoothstep(.7697,.76998,vRoom.y);
  received=mix(received,field(deskLight,q),receiver*fade(q)*flatTop);
`;
export function illuminate(m,state){
  const {writingSurface:leaf,nib,desk,journal,cutEdge,below}=m.userData;
  const special=nib||journal||desk;
  shade(m,state);
  const key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'T2'+[!!leaf,!!nib,!!desk,!!journal,!!cutEdge,!!below].join();
  const base=m.onBeforeCompile;
  m.onBeforeCompile=s=>{
    base(s);
    const lighting=`
      vec3 received=vBounce;
      ${leaf?top:desk?wood:''}
      // The paper block scatters a little broad daylight out through
      // exposed fibres and the top sheets. A thin-layer approximation.
      ${cutEdge||below?`
        vec2 xy=localXZ(vRoom.xz-vec2(-.069,-1.15),-.135);
        // Sample broad light inward of the cut, away from the thread.
        float transition=smoothstep(.0,.024,abs(xy.x));
        xy.x=mix(.012,xy.x,transition);
        vec2 block=clamp(xy/vec2(.30,.225),vec2(-.428),vec2(.428));
        vec3 sheet=textureLod(bookLight,block+.5,5.).rgb;
        sheet=4.*sheet*sheet;
        float thin=smoothstep(.772,.782,vRoom.y);
        // Distance from the rounded, open edge. More light reaches
        // the first few mm inside the gaps between lifted sheets.
        vec2 corner=abs(xy)-vec2(.133,.096);
        float inset=.008-length(max(corner,0.))-min(max(corner.x,corner.y),0.);
        float bleed=exp(-max(inset,0.)/.0028);
        float scatter=${cutEdge?'(.221+.24*thin)':'(.116+.218*bleed)*thin'};
        received+=scatter*sheet*vec3(1.0,.887,.688);
      `:''}
      // The field uses the geometric normal. Restore the short-wavelength
      // response to raking light using the estimated window direction.
      vec3 key=normalize(mat3(viewMatrix)*normalize(vec3(-.52,.95,-.89)-vRoom+vec3(0.,.77,-1.15)));
      float delta=dot(normal-normalize(nonPerturbedNormal),key);
      float tooth=1.+clamp(delta,-.54,.55)*${leaf?'1.21':nib?'1.09':'.54'}*relief;
      irradiance+=PI*mix(vec3(.4),received*tooth,gi);
    `;
    s.fragmentShader=common+s.fragmentShader
      .replace('irradiance += PI * mix(vec3(.38,.34,.29),vBounce,gi);',lighting);
    if(desk){
      s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',`
        vec2 timber=vRoom.xz;
        timber.y+=.00048*sin(46.*timber.x+24.*timber.y)+.00012*cos(timber.x*133.);
        vec3 pore=texture2D(vessels,timber/vec2(.072,.036)).rgb-.502;
        diffuseColor.rgb*=1.+pore.r*.7*detail;
        vec3 slope=mat3(viewMatrix)*vec3(pore.g,0.,pore.b);
        normal=normalize(normal+slope*.36*detail);
        roughnessFactor=clamp(roughnessFactor-pore.r*.3*detail,.08,.93);
        #include <lights_physical_fragment>
      `);
    }
    if(special){
      s.fragmentShader=s.fragmentShader
        .replace('reflectVec=normalize(reflectedPoint-vec3(-.12,1.31,-.83));',
          'reflectVec=normalize(reflectedPoint-vec3(.004,.853,-1.15));')
        .replace('#include <opaque_fragment>',`
          // Occlude the blurred probe within the contact footprint as well.
          float ambientVisibility=smoothstep(0.,.32,received.g);
          ${nib?`
          vec3 wn=inverseTransformDirection(geometryNormal,viewMatrix);
          ambientVisibility*=smoothstep(-.6,.33,wn.y);
          `:''}
          outgoingLight+=(finish*ambientVisibility-1.)*totalSpecular;
          ${nib?glint:''}
          #include <opaque_fragment>
        `);
    }
  };
}
