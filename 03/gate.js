// A transmission pass for thin lenses. Capture a padded window around
// their projected bounds including content immediately beyond the frame.
// The transmission shader uses this camera's depth for a second hit test.
import * as T from '../vendor/three.module.js';
export function gateState(){
  return {readerBehind:{value:null},readerDepth:{value:null},readerReady:{value:0},
    readerPV:{value:new T.Matrix4()},readerVP:{value:new T.Matrix4()},bend:{value:1}};
}
export function through(renderer,scene,groups,cut,state,type,small){
  const target=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1)});
  const omit=groups.filter(o=>o.material.userData.inFront);
  const box=new T.Box3();
  for(const o of groups)if(o.material.userData.reflector==='reader')box.union(o.geometry.boundingBox);
  const centre=box.getCenter(new T.Vector3()),camera=new T.PerspectiveCamera();
  const frustum=new T.Frustum(),point=new T.Vector3();
  const eye=new T.Vector3(10,10,10),dir=new T.Quaternion();
  let angle=0,ratio=0,previousStill=false;
  const crop=new T.Matrix4();
  const inv=state.readerVP.value,pv=state.readerPV.value;
  return (main,field,stats)=>{
    state.readerReady.value=0;
    if(box.isEmpty()||!field.intersectsBox(box))return;
    const pixels=renderer.domElement.height*.069*main.projectionMatrix.elements[5]/Math.max(.01,centre.distanceTo(main.position));
    if(pixels<20)return;
    state.readerReady.value=T.MathUtils.smoothstep(pixels,20,51);
    const still=!state.travel.value;
    if(still===previousStill&&eye.distanceToSquared(main.position)<(still?1.8e-6:1e-14)
      &&dir.angleTo(main.quaternion)<1e-5&&angle===main.fov&&ratio===main.aspect)return;
    eye.copy(main.position);dir.copy(main.quaternion);
    angle=main.fov;ratio=main.aspect;previousStill=still;
    camera.position.copy(eye);camera.quaternion.copy(dir);camera.updateMatrixWorld();
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
    for(let i=0;i<8;i++){
      point.set((i&1?box.max:box.min).x,(i&2?box.max:box.min).y,(i&4?box.max:box.min).z);
      point.applyMatrix4(main.matrixWorldInverse);
      if(point.z>-.005){l=b=-1.13;t=r=1.13;break}
      point.applyMatrix4(main.projectionMatrix);
      l=Math.min(l,point.x);r=Math.max(r,point.x);b=Math.min(b,point.y);t=Math.max(t,point.y);
    }
    const margin=Math.max(.044,.108*(r-l));
    l=Math.max(l-margin,-1.29);b=Math.max(b-margin,-1.29);
    r=Math.min(r+margin,1.29);t=Math.min(t+margin,1.29);
    if(l>=r||b>=t){state.readerReady.value=0;return}
    crop.set(2/(r-l),0,0,-(l+r)/(r-l),0,2/(t-b),0,-(b+t)/(t-b),0,0,1,0,0,0,0,1);
    camera.projectionMatrix.multiplyMatrices(crop,main.projectionMatrix);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    inv.copy(pv).invert();
    frustum.setFromProjectionMatrix(pv);
    const w=(r-l)*.5*renderer.domElement.width,h=(t-b)*.5*renderer.domElement.height;
    const cap=still?(small?1008:1792):(small?448:736);
    const scale=Math.min(still?1.21:.82,cap/Math.max(w,h));
    const round=x=>Math.max(64,Math.ceil(x*scale/64)*64);
    target.setSize(round(w),round(h));
    cut(frustum,true);
    for(const o of omit)o.visible=false;
    const old=renderer.getRenderTarget();
    renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(old);
    state.readerBehind.value=target.texture;
    state.readerDepth.value=target.depthTexture;
    stats.passes++;
    stats.calls+=renderer.info.render.calls;
    stats.triangles+=renderer.info.render.triangles;
  };
}
