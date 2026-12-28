import {printPanes} from './objects/herbarium.js';
import {glazing} from './objects/sash.js';
import {glassPlane} from './objects/computer.js';
// Finite planar receivers. From the reflected eye each surface is its own
// off-axis image plane. Its near clip plane rejects objects on the dry side
// of the virtual camera, without needing a screen-space hit or history.
import * as T from '../vendor/three.module.js';
const vec=(x,y,z)=>new T.Vector3(x,y,z);
export const receivers=[
  ...glazing(),...printPanes(),glassPlane(),
  {key:'coffee',origin:vec(.15,.84953,-1.39),normal:vec(0,1,0),axis:vec(1,0,0),w:.083,h:.083}
];
// Only the deep images at the gables are used for bulk refraction.
const isWindow=key=>key==='meadow'||key==='pass';
export const mirrorRange=12;
export function mirrorState(){
  const result={paneOptics:{value:1},glazeArt:{value:1},mirror:{value:1}};
  for(const {key} of receivers){
    result[key+'Image']={value:null};
    result[key+'Valid']={value:0};
    if(isWindow(key)){
      result[key+'Depth']={value:null};
      result[key+'Eye']={value:vec(0,0,0)};
    }
  }
  return result;
}
export function planar(renderer,scene,groups,cut,state,type,small){
  const view=new T.PerspectiveCamera(),field=new T.Frustum(),clip=new T.Matrix4();
  const delta=vec(),basis=new T.Matrix4();
  const stats={passes:0,triangles:0,calls:0};
  const glass=groups.filter(m=>m.material.userData.reflector);
  const planes=receivers.map(o=>{
    const {w,h,axis,normal}=o;
    const up=axis.clone().cross(normal).normalize();
    const area=groups.filter(m=>m.material.userData.reflector===o.key);
    const angle=new T.Quaternion().setFromRotationMatrix(basis.makeBasis(axis,up,normal.clone().negate()));
    const depthTexture=isWindow(o.key)?new T.DepthTexture(1,1):null;
    const rt=new T.WebGLRenderTarget(1,1,{type,depthTexture,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
    return {...o,up,area,angle,rt,eye:vec(100,100,100),still:false};
  });
  function reflect(camera,frustum){
    stats.passes=stats.triangles=stats.calls=0;
    const save=renderer.getRenderTarget();
    const still=!state.travel.value;
    let changed=false;
    for(const o of planes){
      const {origin,axis,up,normal,w,h,angle,eye,rt,area,key}=o;
      const valid=state[key+'Valid'];
      valid.value=0;
      if(!state.mirror.value||!area.some(m=>frustum.intersectsBox(m.geometry.boundingBox)))continue;
      delta.subVectors(camera.position,origin);
      const height=delta.dot(normal);
      const px=w*renderer.domElement.height*camera.projectionMatrix.elements[5]/(2*Math.max(.008,delta.length()));
      if(height<.001||px<9)continue;
      if(o.smallPane&&(!state.glazeArt.value||px<42))continue;
      const resolution=still?(small?448:832):(small?192:320);
      const width=Math.min(resolution,Math.max(128,Math.ceil(px/128)*128));
      valid.value=o.smallPane?T.MathUtils.smoothstep(px,42,118):T.MathUtils.smoothstep(px,9,29);
      // A distant reflected feature can shift by roughly the projected
      // separation of the two eyes. Cache a wider piece of the pupil for
      // weak reflections. The first ray of a still starts a new exposure.
      const policy=state.freshEye.value;
      const tol=key==='coffee'?.31:key==='panel'?.64:o.smallPane?1.13:1.72;
      const radius=policy===2?Math.min(.00118,tol*w/Math.max(1,px)):.001192;
      if(policy!==1&&!(policy===2&&state.firstRay.value)&&rt.width===width&&o.still===still&&
         eye.distanceToSquared(camera.position)<(still?radius*radius:1e-13))continue;
      rt.setSize(width,Math.round(width*h/w));
      eye.copy(camera.position);o.still=still;
      view.position.copy(eye).addScaledVector(normal,-2*height);
      view.quaternion.copy(angle);
      view.updateMatrixWorld();
      const x=-delta.dot(axis),y=-delta.dot(up);
      view.near=height;view.far=height+mirrorRange;
      view.projectionMatrix.makePerspective(x-w*.5,x+w*.5,y+h*.5,y-h*.5,view.near,view.far);
      view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
      field.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      cut(field,true);
      // Keep the transmitted landscape and waviness in a reflected
      // window. Never read the active render target, or a reflection
      // from an earlier pose. All other planar reflections stop here.
      for(const m of glass){
        const sash=m.material.userData.pane;
        m.visible=m.visible&&!!sash&&sash!==key;
      }
      state.reflectionPass.value=1;
      renderer.setRenderTarget(rt);
      renderer.render(scene,view);
      state.reflectionPass.value=0;
      state[key+'Image'].value=rt.texture;
      if(isWindow(key)){
        state[key+'Depth'].value=rt.depthTexture;
        // Use the actual eye that last refreshed this texture. In a
        // still it can be a neighbouring point on the aperture.
        state[key+'Eye'].value.copy(eye);
      }
      changed=true;
      stats.passes++;
      stats.calls+=renderer.info.render.calls;
      stats.triangles+=renderer.info.render.triangles;
    }
    if(changed)renderer.setRenderTarget(save);
  }
  function trim(){
    for(const o of planes){
      if(state[o.key+'Valid'].value||o.rt.width===1)continue;
      state[o.key+'Image'].value=null;
      if(isWindow(o.key))state[o.key+'Depth'].value=null;
      o.rt.setSize(1,1);
    }
  }
  return {reflect,stats,trim};
}
