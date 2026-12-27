import {readProbe,bakeProbe} from './probe.js';
import {cutList} from './visibility.js';
import {fibres} from './fibre.js';
import * as T from '../vendor/three.module.js';
import {compile,transport} from './cluster.js';
import {surfaces,shade} from './surface.js';

export async function build(renderer,makeScene,progress) {
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(53,1,.009,32);
  const state={travel:{value:false},detail:{value:1},gi:{value:1},phase:{value:0}};
  const bake=new URLSearchParams(location.search).has('bake');
  const [{mat,backdrop},atlas,bytes]=await Promise.all([surfaces(),bake?null:readProbe(),fetch('assets/indirect.bin').then(r=>r.arrayBuffer())]);
  progress('木と布を仕立てています');
  await new Promise(requestAnimationFrame);
  performance.mark('materialsReady');
  const model=makeScene(mat);
  performance.mark('modellingReady');
  const groups=compile(model);
  performance.mark('geometryReady');
  const vertices=transport(groups,new Uint8Array(bytes));
  const total=groups.reduce((n,o)=>n+o.geometry.index.count/3,0);
  for(const mesh of groups)shade(mesh.material,state);
  scene.add(...groups);
  scene.background=backdrop;
  scene.backgroundIntensity=3.85;
  scene.backgroundRotation.set(.051,3.21,0);
  const sun=new T.DirectionalLight(0xffdfb3,8.4);
  sun.target.position.set(0,1.25,.12);
  sun.position.copy(sun.target.position).add(new T.Vector3(1.96,3.94,-4));
  const small=matchMedia('(pointer:coarse)').matches;
  const shadow=small?1536:3072;
  Object.assign(sun.shadow.camera,{left:-3.05,right:3.05,top:3.14,bottom:-3.14,near:.3,far:12});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(shadow,shadow);sun.shadow.bias=-.00008;
  sun.shadow.normalBias=.0017;sun.shadow.radius=2.7;
  sun.castShadow=true;
  const lamp=new T.SpotLight(0xffbb6b,.83,1.7,1.23,.8,2);
  lamp.position.set(-.83,1.042,-1.40);
  lamp.target.position.set(-.785,.64,-1.35);
  lamp.castShadow=true;lamp.shadow.mapSize.set(512,512);
  lamp.shadow.camera.near=.026;lamp.shadow.bias=-.0003;
  lamp.shadow.normalBias=.0012;lamp.shadow.radius=2.5;
  scene.add(sun,sun.target,lamp,lamp.target);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  progress('窓の光を計算しています');
  await new Promise(requestAnimationFrame);
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  // Render both shadow maps once before visibility compacts any indices.
  // The depth-only camera pass is a single pixel and uses no background.
  const tmp=new T.WebGLRenderTarget(1,1),depth=new T.MeshDepthMaterial();
  scene.overrideMaterial=depth;scene.background=null;
  renderer.setRenderTarget(tmp);renderer.render(scene,camera);renderer.setRenderTarget(null);
  scene.overrideMaterial=null;scene.background=backdrop;
  depth.dispose();tmp.dispose();
  if(bake){
    const result=bakeProbe(renderer,scene);
    scene.environment=result.texture;scene.environmentIntensity=1.10;
    window.encodeProbe=result.encode;
  }else{
    scene.environment=atlas;scene.environmentIntensity=5.50;
  }
  performance.mark('lightingReady');
  const frustum=new T.Frustum(),clip=new T.Matrix4();
  const update=fibres(scene,groups),cut=cutList(groups);
  performance.mark('transportReady');
  function visibility(enabled=true){
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    cut(frustum,enabled);
    return update(camera,renderer.domElement.height,frustum,state.detail.value>0);
  }
  return {scene,camera,state,sun,total,vertices,batches:groups.length,visibility,type,small};
}

export function webGL(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  return renderer;
}
