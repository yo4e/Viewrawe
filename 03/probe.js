// Parallax corrected radiance probes. Capture once per region, in the same
// WebGL scene, while every off-axis caster is still available. A close object
// must not appear from the inside in its own reflected environment.
import {asset} from './edition.js';
import * as T from '../vendor/three.module.js';
export const points={
  room:{p:[-.12,1.31,-.83]},
  fluted:{p:[-.671,1.242,-1.806],omit:'vessel'},
  entry:{p:[.244,.998,2.017],omit:'knob'},
  cremone:{p:[-.12771,1.5759,-1.861073],omit:'cremone'},
  bolt:{p:[1.1265,1.20087,2.081073],omit:'bolt'},
  writing:{p:[.004,.853,-1.15]},
  ceramic:{p:[.15,.835,-1.39],omit:'cup'},
  jade:{p:[-.83,1.103,-1.417],omit:'shade'},
  lamp:{p:[-.769,.918,-1.313]},
  below:{p:[-.764,.132,-1.774],omit:'plug'},
  keyboard:{p:[-.436,.805,-1.323]},
  letter:{p:[-.798,.986,-1.600],omit:'signet'},
  flora:{p:[-.83,.827,-1.114],omit:'spectacles'}
};
// Decode each roughness level *before* interpolation between PMREM
// levels. On GPUs lacking half-float linear filtering this stays compatible
// with ordinary, linearly filtered RGBA8. The 1/5 restores the strength
// convention used by the original room probes.
const decode=T.ShaderChunk.cube_uv_reflection_fragment.replace(
  /(vec3 color[01] = )(bilinearCubeUV\([^;]+\));/g,'$1(exp2(11.*$2)-1.)/160.;'
);
export function attachProbe(m,probes){
  if(probes){
    const before=m.onBeforeCompile;
    m.onBeforeCompile=s=>{
      before(s);
      s.fragmentShader=s.fragmentShader.replace('#include <cube_uv_reflection_fragment>',decode);
    };
  }
  const u=m.userData;
  const tag=u.probe||(u.nib||u.journal||u.desk?'writing':null);
  if(!tag)return;
  if(probes){
    m.envMap=probes[tag];
    m.envMapIntensity=u.nib?7.35:u.desk?4.3:5.1;
  }
  const configure=m.onBeforeCompile,cache=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>cache+tag;
  m.onBeforeCompile=s=>{
    configure(s);
    // All cloned, flattened batches use physical world positions.
    const casement=tag==='cremone'||tag==='bolt';
    s.uniforms.sampleCentre={value:new T.Vector3(...points[tag].p)};
    s.fragmentShader='uniform vec3 sampleCentre;\n'+s.fragmentShader.replace(
      /reflectVec=normalize\(reflectedPoint-vec3\([^)]*\)\);/,
      'reflectVec=normalize(reflectedPoint-sampleCentre);');
    // The frame projects beyond the interior box. Blend back toward
    // its directional environment instead of sampling behind the glass.
    if(tag==='below')s.fragmentShader=s.fragmentShader
      .replace('vec3(1.92,2.62,2.16)','vec3(1.92,.738,2.16)')
      .replace('vec3(-1.92,0.,-1.94)','vec3(-1.92,0.,-1.91168)');
    if(tag==='letter')s.fragmentShader=s.fragmentShader
      .replace('vec3(1.92,2.62,2.16)','vec3(-.646,1.046,-1.558)')
      .replace('vec3(-1.92,0.,-1.94)','vec3(-.945,.978,-1.707)')
      .replace('reflectVec=normalize(reflectedPoint-sampleCentre);',
        'if(reflectedPoint.z< -1.55801)reflectVec=normalize(reflectedPoint-sampleCentre);');
    if(casement)s.fragmentShader=s.fragmentShader.replace(
      'reflectVec=normalize(reflectedPoint-sampleCentre);',
      'reflectVec=normalize(mix(reflectVec,normalize(reflectedPoint-sampleCentre),.51*smoothstep(.32,.87,t)));');
  };
}
export async function readProbes(){
  const probes={},loader=new T.TextureLoader();
  await Promise.all(Object.keys(points).map(async name=>{
    const t=await loader.loadAsync(asset('light/'+name+'.webp'));
    t.mapping=T.CubeUVReflectionMapping;
    t.flipY=t.generateMipmaps=false;
    t.minFilter=t.magFilter=T.LinearFilter;
    t.colorSpace=T.NoColorSpace;
    probes[name]=t;
  }));
  return probes;
}

export function bakeProbes(renderer,scene,groups){
  const filter=new T.PMREMGenerator(renderer),type=T.HalfFloatType;
  const lut=new Uint8ClampedArray(65536),from=new Float64Array(65536);
  const prior=new Float64Array(65536),proposed=new Float64Array(65536);
  const metrics={};
  const gamma=x=>x<.0031308?12.92*x:1.055*x**(1/2.4)-.055;
  const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  for(let i=0;i<32768;i++){
    const t=T.DataUtils.fromHalfFloat(i);
    if(!Number.isFinite(t))continue;
    from[i]=t;
    lut[i]=255*Math.log2(1+32*t)/11;
    prior[i]=linear(Math.min(255,Math.round(gamma(t/5)*255))/255)*5-t;
    proposed[i]=(2**(lut[i]*11/255)-1)/32-t;
  }
  function encode(key,pmrem){
    const {width:w,height:h}=pmrem;
    const can=document.createElement('canvas');
    can.width=w;can.height=h;
    const c=can.getContext('2d'),pixels=c.createImageData(w,h);
    const raw=new Uint16Array(w*h*4);
    renderer.readRenderTargetPixels(pmrem,0,0,w,h,raw);
    let n=0,above=0,clip=0,peak=0,old=0,log=0,darkOld=0,darkLog=0;
    for(let i=0;i<raw.length;i++){
      if(i%4===3){pixels.data[i]=255;continue}
      const k=raw[i],v=from[k];pixels.data[i]=lut[k];
      n++;peak=Math.max(v,peak);
      if(v>5)above++;
      if(v>63.96875)clip++;
      old+=prior[k]**2;log+=proposed[k]**2;
      if(v<.12){darkLog+=proposed[k]**2;darkOld+=prior[k]**2}
    }
    metrics[key]={n,above,clip,peak,old,log,darkOld,darkLog};
    c.putImageData(pixels,0,0);
    const url=can.toDataURL('image/webp',1);
    can.width=1;can.height=1;
    return url;
  }
  const result={};
  const rt=new T.WebGLCubeRenderTarget(256,{type});
  const eye=new T.CubeCamera(.0036,22,rt);
  for(const [key,{p,omit}] of Object.entries(points)){
    // The glowing tube has its own term on the first specular hit.
    // Exclude that one emitter from PMREM. Keep its lit surroundings.
    for(const mesh of groups){
      const u=mesh.material.userData;
      mesh.visible=!u.bulb&&(!omit||u.exclude!==omit);
    }
    eye.position.set(...p);
    eye.update(renderer,scene);
    const pmrem=filter.fromCubemap(rt.texture);
    result[key]=encode(key,pmrem);
    if(key==='room'){
      scene.environment=pmrem.texture;scene.environmentIntensity=1.1;
    }else pmrem.dispose();
  }
  for(const mesh of groups)mesh.visible=true;
  rt.dispose();filter.dispose();
  window.probeMetrics=metrics;
  return result;
}
