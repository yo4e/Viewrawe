import {brush} from './brush.js';
import {asset} from './edition.js';
import {horizon} from './horizon.js';
import {casing} from './casing.js';
import {growth} from './growth.js';
import {margin} from './margin.js';
import {section} from './leaf.js';
import {shoulder} from './shoulder.js';
import {fingering} from './fingering.js';
import {storage as residency} from './storage.js';
import {marbling} from './objects/resin.js';
import {shells} from './boundary.js';
import {flitches} from './flitches.js';
import {screening} from './screening.js';
import {survey} from './survey.js';
import {varnishMirror,varnishState} from './local.js';
import {sunlight} from './sky.js';
import {diffuseSeeds} from './diffusion.js';
import {frayed} from './fray.js';
import {rug} from './rug.js';
import {weaver} from './loom.js';
import {through} from './gate.js';
import {planar} from './mirrors.js';
import {loadSheets} from './objects/herbarium.js';
import {readProbes,bakeProbes,attachProbe} from './probe.js';
import {cutList} from '../src/visibility.js';
import {fuzz} from './fuzz.js';
import * as T from '../vendor/three.module.js';
import {compile} from '../src/cluster.js';
import {fields,illuminate} from './materials.js';
import {surfaces} from '../src/surface.js';

// RGB stores square roots of linear irradiance, A the fraction of the
// tubular lamp seen from each surface. Both share the same GPU buffer.
function transport(groups,bytes,sun){
  let n=0;
  for(const {geometry:g,material:m} of groups){
    const size=4*g.attributes.position.count;
    if(n+size>bytes.length)throw Error('Lighting and geometry differ');
    // Materials can span several batches. Only omit the analytic tube
    // if no vertex in any of them has even one visible-light code.
    m.userData.seesTube??=false;
    if(!m.userData.seesTube)for(let i=n+3;i<n+size;i+=4){
      if(bytes[i]){m.userData.seesTube=true;break}
    }
    const data=new T.InterleavedBuffer(bytes.subarray(n,n+size),4);
    g.setAttribute('bounce',new T.InterleavedBufferAttribute(data,3,0,true));
    g.setAttribute('glow',new T.InterleavedBufferAttribute(data,1,3,true));
    g.setAttribute('sunlit',new T.BufferAttribute(sun.subarray(n/4,(n+size)/4),1,true));
    if(m.userData.lamina){
      // The opposite vertex in each front/back pair was lit by the
      // other hemisphere. Reuse its three transport bytes as a varying.
      if(['cordate','peltate'].includes(m.userData.finish))section(g,m.userData.finish==='cordate');
      const twin=new Uint8Array(3*size/4);
      for(let i=0;i<size/4;i++){
        if(g.attributes.color.getZ(i)!==1-(i%2))throw Error('Unpaired lamina');
        const k=n+(i^1)*4;
        for(let j=0;j<3;j++)twin[3*i+j]=bytes[k+j];
      }
      g.setAttribute('opposite',new T.BufferAttribute(twin,3,true));
    }
    n+=size;
  }
  if(n!==bytes.length)throw Error('Unexpected light field length');
  return n/4;
}

export async function build(renderer,makeScene,progress) {
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(53,1,.0055,32);
  const state={freshEye:{value:2},firstRay:{value:false},fibres:{value:1},travel:{value:false},detail:{value:1},gi:{value:1},phase:{value:0}};
  const query=new URLSearchParams(location.search);
  const bake=query.has('bake');
  const rest=async name=>{
    const response=await fetch(asset(name+'.bin'));
    if(!response.ok)throw Error('Shape '+name+' HTTP '+response.status);
    return new Int16Array(await response.arrayBuffer());
  };
  const cache=async name=>{
    const r=await fetch(asset('light/'+name+'.bin'));
    if(!r.ok)throw Error('Light data '+name+' HTTP '+r.status);
    return r.arrayBuffer();
  };
  const [{mat,backdrop},probes,lighting,bytes,sky,pattern,solved,pages,shields]=await Promise.all([
    surfaces(),bake?null:readProbes(),fields(),
    cache('vertices'),cache('sun'),
    rest('loom'),rest('warp'),loadSheets(),rest('shields')
  ]);
  const sun=sunlight(sky,bytes.byteLength/4);
  Object.assign(state,lighting,sun.uniforms,varnishState());
  state.alpine={value:backdrop};
  const small=matchMedia('(pointer:coarse)').matches;
  const landscape=horizon(state,small);
  progress('書斎の道具を組み立てています');
  await new Promise(requestAnimationFrame);
  performance.mark('materialsReady');
  const model=makeScene(mat,pattern,solved,pages);
  performance.mark('modellingReady');
  Object.assign(state,shells(model),{laidPaper:{value:pages.laid},variegated:{value:1},pigment:{value:marbling()}});
  const groups=compile(model);
  flitches(model,groups);
  fingering(groups);
  for(const mesh of groups)if(mesh.material.userData.finish==='rib')growth(mesh.geometry);
  state.bark={value:1};
  state.handling={value:1};
  state.monitor={value:1};
  state.displayLayer={value:1};
  state.displayArt={value:pages.lakeshore};
  state.displayGain={value:groups.find(o=>o.material.userData.screen).material.emissiveIntensity};
  performance.mark('geometryReady');
  const samples=transport(groups,new Uint8Array(bytes),sun.samples);
  if(!(query.has('lab')&&query.has('facets'))){
    for(const mesh of groups)if(mesh.geometry.attributes.bladeMM)margin(mesh.geometry);
  }
  const vertices=groups.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
  for(const o of groups)if(o.material.userData.finish==='cased')casing(o.geometry);
  state.opal={value:1};
  state.turning={value:1};
  state.combing={value:1};
  for(const o of groups)brush(o.geometry,o.material.userData.finish);
  state.shoulder={value:shoulder(groups)};
  state.lip={value:1};
  state.tissue={value:1};
  diffuseSeeds(groups);
  const total=groups.reduce((n,o)=>n+o.geometry.index.count/3,0);
  for(const material of new Set(groups.map(o=>o.material))){
    illuminate(material,state);
    attachProbe(material,probes);
  }
  scene.add(...groups);
  // Both openings have their own transmitted sky. Avoid an additional
  // cubemap and avoid temporarily overriding the equirectangular sampler.
  if(query.has('dome')&&query.has('lab')){
    scene.background=backdrop;
    scene.backgroundIntensity=4.85;
    scene.backgroundRotation.set(0,-sun.rotation,0);
  }
  progress('窓の光を計算しています');
  await new Promise(requestAnimationFrame);
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  if(bake){
    state.reflectionPass.value=1;
    const result=bakeProbes(renderer,scene,groups);
    state.reflectionPass.value=0;
    window.encodeProbe=()=>result;
  }else{
    scene.environment=probes.room;scene.environmentIntensity=5.50;
  }
  performance.mark('lightingReady');
  const frustum=new T.Frustum(),clip=new T.Matrix4();
  const legacy=query.has('lab')&&query.has('bins');
  let cut=legacy?cutList(groups):null;
  const guide=survey(groups);
  if(!cut)cut=screening(guide,shields.buffer);
  const masks={limit:16,stats:cut.stats};
  const weave=weaver(scene,groups,camera,state);
  const rugPile=rug(scene,groups,camera,state);
  const tails=frayed(scene,groups,camera,state);
  const strands=fuzz(scene,groups,camera,small,state);
  const mirrors=planar(renderer,scene,groups,cut,state,type,small);
  const varnish=varnishMirror(renderer,scene,groups,cut,state,type,small);
  const transmit=through(renderer,scene,groups,cut,state,type,small);
  if(!(query.has('lab')&&query.has('center'))){
    for(const m of new Set(scene.children.map(o=>o.material).filter(Boolean))){
      const apply=m.onBeforeCompile.bind(m),key=m.customProgramCacheKey();
      m.onBeforeCompile=(s,r)=>{
        apply(s,r);
        s.vertexShader='#undef varying\n#define varying centroid out\n'+s.vertexShader;
        s.fragmentShader='#undef varying\n#define varying centroid in\n'+s.fragmentShader;
      };
      m.customProgramCacheKey=()=>key+'-centroid';
    }
  }
  const trim=!bake&&!(query.has('lab')&&query.has('retain'));
  const storage=residency(groups,state,trim);
  performance.mark('transportReady');
  const extras={passes:0,calls:0,triangles:0};
  function visibility(enabled=true){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    state.focalThread.value=state.focalRug.value=0;
    state.varnishValid.value=0;
    state.resinReady.value=0;
    mirrors.reflect(camera,frustum);
    varnish.capture(camera,frustum,mirrors.stats);
    transmit(camera,frustum,mirrors.stats);
    // Only release inactive targets at the start of a new exposure.
    // This avoids churn on either side of the frustum during movement.
    if(trim&&state.firstRay.value){mirrors.trim();varnish.trim();transmit.trim()}
    extras.passes+=mirrors.stats.passes;
    extras.calls+=mirrors.stats.calls;
    extras.triangles+=mirrors.stats.triangles;
    cut(frustum,enabled,camera.position,masks.limit);
    weave.update(renderer.domElement.height,frustum);
    rugPile.update(renderer.domElement.height,frustum);
    tails.update(renderer.domElement.height,frustum);
    return strands.update(renderer.domElement.height,frustum);
  }
  return {scene,camera,guide,masks,state,landscape,storage,extras,mirrors,varnish,weave,rugPile,tails,strands,total,vertices,samples,batches:groups.length,visibility,type,small};
}

export function webGL(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  return renderer;
}
