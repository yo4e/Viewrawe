// Finite patch of varnish. First clip its flat face to the primary
// frustum, then pad the reflected view for a range of specular directions.
// In reflected space z = H + height above the table. R,G,B are radiance,
// A is coverage. The room outside this band stays in the filtered probe.
import * as T from '../vendor/three.module.js';
const plane=.77;
const outline=[[-1.02,-1.74],[.44,-1.74],[.44,-.94],[-1.02,-.94]]
  .map(([x,z])=>new T.Vector3(x,plane,z));

export function glossyArea(frustum,camera,width,height){
  let loop=outline;
  for(const clip of frustum.planes){
    const input=loop;
    loop=[];
    for(let i=0;i<input.length;i++){
      const a=input[i],b=input[(i+1)%input.length];
      const s=clip.distanceToPoint(a),t=clip.distanceToPoint(b);
      if(s>=0)loop.push(a);
      if((s>=0)!==(t>=0))loop.push(a.clone().lerp(b,s/(s-t)));
    }
    if(loop.length<3)return null;
  }
  let area=0,left=2,right=-2,bottom=2,top=-2,sum=0;
  const projected=loop.map(p=>p.clone().project(camera));
  for(let i=0;i<loop.length;i++){
    const a=projected[i],b=projected[(i+1)%loop.length];
    area+=a.x*b.y-a.y*b.x;
    const p=loop[i];
    left=Math.min(left,p.x);right=Math.max(right,p.x);
    bottom=Math.min(bottom,p.z);top=Math.max(top,p.z);
    sum+=camera.position.distanceTo(p);
  }
  area=Math.abs(area)*width*height/8;
  if(area<24)return null;
  const distance=sum/loop.length;
  const pad=Math.min(.217,distance*.197+.027);
  left=Math.max(-1.17,left-pad);right=Math.min(.59,right+pad);
  top=Math.min(-.79,top+pad);bottom=Math.max(-1.89,bottom-pad);
  const density=height*camera.projectionMatrix.elements[5]/(2*distance);
  // When viewing almost parallel to the desk, a high reflected
  // object can project between the camera's foot and the near edge.
  const h=camera.position.y-plane;
  const weight=.398/(h+.398);
  const foot=(edge,eye)=>edge+weight*(eye-edge);
  const {x,z}=camera.position;
  left=Math.min(left,foot(left,x));
  right=Math.max(right,foot(right,x));
  bottom=Math.min(bottom,foot(bottom,z));
  top=Math.max(top,foot(top,z));
  return {left,bottom,w:right-left,h:top-bottom,density,area};
}

export function varnishState(){
  return {varnish:{value:1},varnishValid:{value:0},localEye:{value:new T.Vector3()},
    localBounds:{value:new T.Vector4()},localClip:{value:new T.Vector4()},
    localReflection:{value:null}};
}
export function varnishMirror(r,scene,groups,cut,state,type,small){
  const view=new T.PerspectiveCamera(),edge=new T.Frustum(),project=new T.Matrix4();
  const rt=new T.WebGLRenderTarget(1,1,{type,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const omit=groups.filter(({material:m})=>m.userData.desk||m.userData.bulb||
    (m.userData.reflector&&!m.userData.screen)||m.transparent);
  view.rotation.x=Math.PI/2;
  const eye=new T.Vector3(30,30,30),facing=new T.Quaternion(),colour=new T.Color();
  let lens,aspect,stillOld,windowWidth,windowHeight;
  const stats={width:0,height:0,area:0,updates:0};
  function capture(main,frustum,count){
    state.varnishValid.value=0;
    stats.area=0;
    const H=main.position.y-plane;
    if(!state.varnish.value||H<.003||H>1.85)return;
    const {width,height}=r.domElement;
    const box=glossyArea(frustum,main,width,height);
    if(!box)return;
    const {left,bottom,w,h,density,area}=box;
    const still=!state.travel.value;
    stats.area=area;
    state.varnishValid.value=T.MathUtils.smoothstep(area,24,810)
      *T.MathUtils.smoothstep(H,.003,.009)*(1-T.MathUtils.smoothstep(H,1.56,1.85));
    if(state.freshEye.value!==1&&!(state.freshEye.value===2&&state.firstRay.value)
      &&still===stillOld&&eye.distanceToSquared(main.position)<(still?1.59e-6:1.e-14)
      &&facing.angleTo(main.quaternion)<1.e-5&&lens===main.fov&&aspect===main.aspect
      &&windowWidth===width&&windowHeight===height)return;
    eye.copy(main.position);facing.copy(main.quaternion);lens=main.fov;aspect=main.aspect;
    windowWidth=width;windowHeight=height;stillOld=still;
    const cap=still?(small?736:1216):(small?320:512);
    const px=Math.min(Math.max(155,density*(still?.99:.636)),cap/Math.max(w,h));
    const round=x=>Math.max(64,Math.ceil(x*px/32)*32);
    rt.setSize(round(w),round(h));
    view.position.set(eye.x,plane-H,eye.z);
    view.updateMatrixWorld();
    view.near=H;view.far=H+.438;
    view.projectionMatrix.makePerspective(left-eye.x,left+w-eye.x,bottom+h-eye.z,bottom-eye.z,H,view.far);
    view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
    edge.setFromProjectionMatrix(project.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
    cut(edge,true);
    for(const m of omit)m.visible=false;
    const previous=r.getRenderTarget(),sky=scene.background,alpha=r.getClearAlpha();
    const previousPanel=state.panelValid.value;
    r.getClearColor(colour);
    state.panelValid.value=0;
    state.reflectionPass.value=1;
    scene.background=null;r.setClearColor(0,0);
    r.setRenderTarget(rt);r.render(scene,view);
    r.setRenderTarget(previous);scene.background=sky;
    state.panelValid.value=previousPanel;
    r.setClearColor(colour,alpha);state.reflectionPass.value=0;
    state.localReflection.value=rt.texture;
    state.localBounds.value.set(left,bottom,1/w,1/h);
    state.localClip.value.set(H,view.far,rt.width/w,rt.height/h);
    state.localEye.value.copy(eye);
    stats.width=rt.width;stats.height=rt.height;stats.updates++;
    count.passes++;
    count.triangles+=r.info.render.triangles;count.calls+=r.info.render.calls;
  }
  function trim(){
    if(state.varnishValid.value||rt.width===1)return;
    state.localReflection.value=null;windowHeight=0;
    rt.setSize(1,1);
    stats.width=stats.height=0;
  }
  return {capture,stats,trim};
}
