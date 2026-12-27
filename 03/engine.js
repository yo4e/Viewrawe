import {planar} from './mirrors.js';
import {readProbe,bakeProbe} from './probe.js';
import {cutList} from '../src/visibility.js';
import {fibres} from '../src/fibre.js';
import * as T from '../vendor/three.module.js';
import {compile,transport} from '../src/cluster.js';
import {fields,illuminate} from './materials.js';
import {surfaces} from '../src/surface.js';

export async function build(renderer,makeScene,progress) {
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(53,1,.0055,32);
  const state={travel:{value:false},detail:{value:1},gi:{value:1},phase:{value:0}};
  const bake=new URLSearchParams(location.search).has('bake');
  const [{mat,backdrop},room,desk,lighting,bytes]=await Promise.all([
    surfaces(),bake?null:readProbe('room'),bake?null:readProbe('desk-probe'),fields(),
    fetch('03/light/vertices.bin').then(r=>{
      if(!r.ok)throw Error('Light data HTTP '+r.status);
      return r.arrayBuffer();
    })
  ]);
  Object.assign(state,lighting);
  progress('書斎の道具を組み立てています');
  await new Promise(requestAnimationFrame);
  performance.mark('materialsReady');
  const model=makeScene(mat);
  performance.mark('modellingReady');
  const groups=compile(model);
  performance.mark('geometryReady');
  const vertices=transport(groups,new Uint8Array(bytes));
  const total=groups.reduce((n,o)=>n+o.geometry.index.count/3,0);
  for(const material of new Set(groups.map(o=>o.material))){
    illuminate(material,state);
    const u=material.userData;
    if(!bake&&(u.nib||u.journal||u.desk)){
      material.envMap=desk;
      material.envMapIntensity=(u.nib?7.6:4.35);
    }
  }
  scene.add(...groups);
  scene.background=backdrop;
  scene.backgroundIntensity=4.85;
  scene.backgroundRotation.set(.051,3.21,0);
  const small=matchMedia('(pointer:coarse)').matches;
  const lamp=new T.SpotLight(0xffbb6b,.83,1.7,1.23,.8,2);
  lamp.position.set(-.83,1.042,-1.40);
  lamp.target.position.set(-.785,.64,-1.35);
  lamp.castShadow=true;lamp.shadow.mapSize.set(512,512);
  lamp.shadow.camera.near=.026;lamp.shadow.bias=-.0003;
  lamp.shadow.normalBias=.0012;lamp.shadow.radius=2.5;
  scene.add(lamp,lamp.target);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  progress('窓の光を計算しています');
  await new Promise(requestAnimationFrame);
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  // Render the lamp shadow map once before visibility compacts any indices.
  // The depth-only camera pass is a single pixel and uses no background.
  const tmp=new T.WebGLRenderTarget(1,1),depth=new T.MeshDepthMaterial();
  scene.overrideMaterial=depth;scene.background=null;
  renderer.setRenderTarget(tmp);renderer.render(scene,camera);renderer.setRenderTarget(null);
  scene.overrideMaterial=null;scene.background=backdrop;
  depth.dispose();tmp.dispose();
  if(bake){
    const result=bakeProbe(renderer,scene,false);
    const local=bakeProbe(renderer,scene,true);
    scene.environment=result.texture;scene.environmentIntensity=1.10;
    window.encodeProbe=()=>[result.encode(),local.encode()];
  }else{
    scene.environment=room;scene.environmentIntensity=5.50;
  }
  performance.mark('lightingReady');
  const frustum=new T.Frustum(),clip=new T.Matrix4();
  const update=fibres(scene,groups),cut=cutList(groups);
  const mirrors=planar(renderer,scene,groups,cut,state,type,small);
  performance.mark('transportReady');
  function visibility(enabled=true){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    mirrors.reflect(camera,frustum);
    cut(frustum,enabled);
    return update(camera,renderer.domElement.height,frustum,state.detail.value>0);
  }
  return {scene,camera,state,mirrors,total,vertices,batches:groups.length,visibility,type,small};
}

export function webGL(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  return renderer;
}
