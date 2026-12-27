import * as T from '../vendor/three.module.js';
const pi=Math.PI,clamp=(x,l,h)=>Math.min(h,Math.max(l,x));

// Eye, target, vertical angle. Portrait poses keep the object in frame.
export const views={
  attic:['全景',[.09,1.39,1.855,-.014,1.064,-.969,59],[-.075,1.42,1.89,-.24,1.177,-1.185,76]],
  bureau:['机上',[-.259,1.343,-.459,-.292,.895,-1.285,48],[-.36,1.38,-.33,-.333,.91,-1.35,75]],
  pages:['ノート',[-.131,1.032,-.933,-.068,.783,-1.149,44],[-.158,1.143,-.867,-.061,.786,-1.161,66]],
  cup:['珈琲',[.254,.961,-1.217,.15,.818,-1.394,38],[.26,.941,-1.214,.148,.826,-1.386,55]],
  sofa:['ソファ',[-.064,1.129,.88,1.16,.491,-.26,44],[-.188,1.095,1.12,1.118,.48,-.25,66]],
  wool:['編み地',[.714,.840,-.444,.879,.604,-.348,41],[.714,.84,-.444,.879,.604,-.348,54]]
};
export function advance(x,z,dx,dz){
  const hit=(a,b)=> (a>-.88&&a<-.063&&b>-.81&&b<.041)
    ||(a>.45&&b<.396);
  const X=clamp(x+dx,-1.234,1.234),Z=clamp(z+dz,-.784,1.90);
  if(!hit(X,z))x=X;
  if(!hit(x,Z))z=Z;
  return [x,z];
}

export class Navigation {
  constructor(canvas,world,wake,ui) {
    this.canvas=canvas;this.world=world;this.c=world.camera;
    this.keys=new Set();this.pointers=new Map();
    this.stick=[0,0];this.wake=wake;this.ui=ui;
    this.bind();this.select('attic');
  }
  select(key) {
    const view=views[key];if(!view)return;
    this.apply(view[innerWidth/innerHeight<.88?2:1],key);
  }
  apply(pose,key=''){
    const [x,y,z,a,b,c,fov]=pose;
    this.c.position.set(x,y,z);
    this.yaw=Math.atan2(a-x,z-c);this.pitch=Math.atan2(b-y,Math.hypot(a-x,c-z));
    this.initialFov=fov;this.magnification=1;
    this.preset=key;
    this.inspection=key!=='attic';
    this.update();
  }
  update(){
    const c=this.c;
    c.rotation.set(this.pitch,-this.yaw,0,'YXZ');
    c.fov=360/pi*Math.atan(Math.tan(this.initialFov*pi/360)/this.magnification);
    c.updateProjectionMatrix();c.updateMatrixWorld();
    this.ui.pose(this.preset,this.magnification);
    this.wake();
  }
  look(dx,dy){
    const k=Math.tan(this.c.fov*pi/360)*1.85;
    this.yaw+=dx*k;
    this.pitch=clamp(this.pitch-dy*k,-1.52,1.52);
    this.update();
  }
  zoom(mult){
    const lo=Math.tan(this.initialFov*pi/360)/Math.tan(82*pi/360);
    this.magnification=clamp(this.magnification*mult,lo,8);
    this.update();
  }
  inspect(x,y){
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.c);
    const h=ray.intersectObjects(this.world.scene.children,false).find(o=>o.object.isMesh&&o.object.visible&&!o.object.material.transparent);
    if(!h)return;
    const dist=Math.max(.055,Math.min(h.distance*.6,.39));
    const eye=h.point.clone().addScaledVector(ray.ray.direction,-dist);
    this.apply([...eye.toArray(),...h.point.toArray(),innerWidth<innerHeight?59:39]);
  }
  walk(dt){
    const k=s=>+this.keys.has(s);
    const x=k('KeyD')-k('KeyA')+this.stick[0];
    const z=k('KeyW')-k('KeyS')-this.stick[1];
    const y=k('KeyE')-k('KeyQ');
    const hor=k('ArrowRight')-k('ArrowLeft'),ver=k('ArrowDown')-k('ArrowUp');
    const zoom=k('Equal')+k('NumpadAdd')-k('Minus')-k('NumpadSubtract');
    if(!(x||y||z||hor||ver||zoom))return false;
    if(hor||ver)this.look(hor*dt*1.3,ver*dt*1.3);
    if(zoom)this.zoom(Math.exp(zoom*dt*1.34));
    if(x||z||y){
      const p=this.c.position;
      // From a close inspection return to the free aisle on the same
      // side of the desk before walking. Never steer through furniture.
      if(this.inspection){
        if(p.z<-.76||p.x>.45&&p.z<.396||p.x<-.063&&p.x>-.88&&p.z<.041){
          const desk=p.z<-.67;
          p.set(desk?.075:.14,1.25,desk?-.47:.535);
          this.yaw=desk?-.35:1;this.pitch=desk?-.41:-.61;
          this.initialFov=59;this.magnification=1;
        }else p.y=clamp(p.y,.53,1.57);
        this.inspection=false;
      }
      const spd=(k('ShiftLeft')?.27:.81)*dt/Math.max(1,Math.hypot(x,z));
      const a=Math.sin(this.yaw),b=Math.cos(this.yaw);
      [p.x,p.z]=advance(p.x,p.z,(b*x+a*z)*spd,(a*x-b*z)*spd);
      p.y=clamp(p.y+y*dt*.54,.48,Math.min(1.78,2.64-1.1*Math.abs(p.x)));
      this.preset='';this.update();
    }
    return true;
  }
  bind(){
    const {canvas,pointers,keys}=this;
    const pinch=()=>{const [a,b]=pointers.values();return Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))};
    canvas.onpointerdown=e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      if(pointers.size)for(const p of pointers.values())p.moved=true;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,dx:0,dy:0,moved:pointers.size>0});
    };
    canvas.onpointermove=e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      const span=pointers.size===2?pinch():0;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      p.dx+=dx;p.dy+=dy;p.x=e.clientX;p.y=e.clientY;
      if(Math.hypot(p.dx,p.dy)>5)p.moved=true;
      if(span)this.zoom(pinch()/span);
      else {
        const gain=e.pointerType==='touch'?.0056:.0036;
        this.look(dx*gain,dy*gain);
      }
    };
    canvas.onpointerup=e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      pointers.delete(e.pointerId);
      if(!p.moved){
        const now=performance.now();
        if(this.tap&&now-this.tap.time<340&&Math.hypot(p.x-this.tap.x,p.y-this.tap.y)<25){
          this.inspect(p.x,p.y);this.tap=null;
        }else this.tap={x:p.x,y:p.y,time:now};
      }
    };
    canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      const t=e.deltaMode===0?1:e.deltaMode===1?17:110;
      if(e.ctrlKey||e.altKey||e.metaKey){
        this.zoom(Math.exp(-clamp(e.deltaY*t,-95,95)*(e.ctrlKey?.011:.0038)));return;
      }
      const dx=e.deltaX*t,dy=e.deltaY*t;
      const gain=.00295*Math.min(1,100/Math.max(1,Math.hypot(dx,dy)));
      this.look(dx*gain,dy*gain);
    },{passive:false});
    // Desktop WebKit supplies a GestureEvent for some trackpad pinches.
    // The two-pointer path already covers direct touch on a phone.
    let scale=1;
    for(const event of ['gesturestart','gesturechange','gestureend']){
      canvas.addEventListener(event,e=>{
        e.preventDefault();
        if(event==='gesturechange'&&pointers.size<2&&e.scale>0)this.zoom(e.scale/scale);
        scale=event==='gestureend'?1:e.scale||1;
      },{passive:false});
    }
    window.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||this.ui.open())return;
      if(/^Digit[1-6]$/.test(e.code))this.select(Object.keys(views)[Number(e.code.at(-1))-1]);
      else if(e.code==='Escape'||e.code==='Home'||e.code==='Digit0')this.select('attic');
      else if(e.code==='KeyH'&&!e.repeat)this.ui.hide();
      else if(e.code==='Slash')this.ui.help();
      else if(/^(Key[WASDQE]|ShiftLeft|Arrow(Up|Right|Left|Down)|Equal|Minus|Numpad(Add|Subtract))$/.test(e.code)){
        keys.add(e.code);this.wake();
      }else return;
      e.preventDefault();
    });
    window.addEventListener('keyup',e=>keys.delete(e.code));
    const pad=document.getElementById('pad');
    function reset(){
      keys.clear();pointers.clear();pad.firstElementChild.style.transform='';
    }
    window.addEventListener('blur',()=>{reset();this.stick=[0,0]});
    const stick=e=>{
      const box=pad.getBoundingClientRect();
      let a=e.clientX-box.left-box.width/2,b=e.clientY-box.top-box.height/2;
      const d=Math.max(26,Math.hypot(a,b));a/=d;b/=d;
      this.stick=[a,b];pad.firstElementChild.style.transform='translate('+a*24+'px,'+b*24+'px)';
      this.wake();
    };
    pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick(e)};
    pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))stick(e)};
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>{
      this.stick=[0,0];pad.firstElementChild.style.transform='';
    };
  }
}
