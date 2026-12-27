import * as T from '../vendor/three.module.js';
import {advance,views as old} from '../src/navigation.js';
const pi=Math.PI,clamp=(x,l,h)=>Math.min(h,Math.max(l,x));

// Room-space views in metres. The optional eighth entry locks focus at
// the given room-space position independently of the centre of the lens.
const lead=[-.031,.7843,-1.069];
export const views={
  pages:['ノート',[.031,.923,-.889,-.009,.778,-1.098,28.3,[-.026,.784,-1.081]],
    [-.028,.954,-.909,.002,.783,-1.133,55,[-.024,.784,-1.081]]],
  tip:['鉛筆の先',[-.014,.866,-1.001,-.029,.784,-1.075,23,lead],
    [-.017,.845,-1.018,-.032,.784,-1.067,41,lead]],
  cedar:['軸と箔',[.091,.843,-1.101,.018,.787,-1.16,24],
    [.026,.86,-1.099,.014,.787,-1.156,46]],
  seam:['糸綴じ',[-.064,.838,-.996,-.080,.779,-1.068,26],
    [-.051,.856,-.999,-.077,.779,-1.077,48]],
  edge:['小口',[.127,.829,-.971,.054,.776,-1.034,24,[.050,.777,-1.031]],
    [.108,.819,-.989,.043,.777,-1.03,48,[.050,.777,-1.031]]],
  rubber:['消しゴム',[.170,.871,-1.132,.14,.776,-1.169,31],
    [.123,.854,-1.123,.141,.776,-1.17,52]],
  bureau:old.bureau,
  attic:old.attic,
  cap:['軸の末端',[.142,.844,-1.15,.045,.785,-1.2,25],[.107,.847,-1.18,.045,.785,-1.2,49]],
  spread:['見開き',old.pages[1],old.pages[2]],
  side:['接点',[.045,.805,-1.021,-.022,.784,-1.082,22],[.025,.815,-1.024,-.022,.784,-1.082,52]]
};
export class Navigation {
  constructor(canvas,world,wake,ui) {
    this.canvas=canvas;this.world=world;this.c=world.camera;
    this.keys=new Set();this.pointers=new Map();
    this.stick=[0,0];this.wake=wake;this.ui=ui;
    this.bind();this.select('pages');
  }
  select(key) {
    const view=views[key];if(!view)return;
    this.apply(view[innerWidth/innerHeight<.88?2:1],key);
  }
  apply(pose,key=''){
    const [x,y,z,a,b,c,fov]=pose;
    this.c.position.set(x,y,z);
    this.world.focusPoint=pose[7]?new T.Vector3(...pose[7]):null;
    this.yaw=Math.atan2(a-x,z-c);this.pitch=Math.atan2(b-y,Math.hypot(a-x,c-z));
    this.initialFov=fov;this.magnification=1;
    this.preset=key;
    this.orbit=null;
    this.inspection=key!=='attic';
    this.update();
  }
  update(){
    const c=this.c;
    c.rotation.set(this.pitch,-this.yaw,0,'YXZ');
    c.fov=360/pi*Math.atan(Math.tan(this.initialFov*pi/360)/this.magnification);
    c.updateProjectionMatrix();c.updateMatrixWorld();
    this.ui.pose(this.preset,this.magnification,this.inspection);
    this.wake();
  }
  aim(x,y){
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.c);
    return ray.intersectObjects(this.world.scene.children,false).find(o=>o.object.visible&&o.object.isMesh&&!o.object.material.transparent);
  }
  look(dx,dy){
    this.orbit=null;
    this.world.focusPoint=null;
    const k=Math.tan(this.c.fov*pi/360)*1.85;
    this.yaw+=dx*k;
    this.pitch=clamp(this.pitch-dy*k,-1.52,1.52);
    this.update();
  }
  // Inspect the silhouette from either side without moving the subject.
  // Keep this close orbit above the tabletop. Normal look remains available
  // for the room or if the centre ray does not hit a desk object.
  turn(dx,dy){
    if(!this.orbit){
      const h=this.aim(innerWidth/2,innerHeight/2);
      if(!h||h.distance>.43||h.point.y<.766||h.point.y>.89||h.point.z>-.93)return this.look(dx,dy);
      this.orbit={point:h.point,radius:h.distance};
    }
    const {point,radius}=this.orbit;
    this.yaw+=dx;
    this.pitch=clamp(this.pitch-dy,-1.53,-Math.max(.135,Math.asin(Math.min(.9,.023/radius))));
    const a=radius*Math.cos(this.pitch);
    this.c.position.set(point.x-Math.sin(this.yaw)*a,point.y-radius*Math.sin(this.pitch),point.z+Math.cos(this.yaw)*a);
    this.world.focusPoint=point;
    this.update();
  }
  zoom(mult){
    const lo=Math.tan(this.initialFov*pi/360)/Math.tan(82*pi/360);
    this.magnification=clamp(this.magnification*mult,lo,8);
    this.update();
  }
  inspect(x,y){
    const h=this.aim(x,y);
    if(!h)return;
    const dist=Math.max(.055,Math.min(h.distance*.6,.39));
    const eye=h.point.clone().lerp(this.c.position,Math.min(1,dist/h.distance));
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
      this.world.focusPoint=null;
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
      this.orbit=null;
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
        if(this.inspection&&(e.shiftKey||this.ui.orbit()))this.turn(dx*.006,dy*.005);
        else this.look(dx*gain,dy*gain);
      }
    };
    canvas.onpointerup=e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      pointers.delete(e.pointerId);
      if(!p.moved){
        const now=performance.now();
        if(this.tap&&now-this.tap.time<340&&Math.hypot(p.x-this.tap.x,p.y-this.tap.y)<25){
          this.inspect(p.x,p.y);this.tap=null;
        }else{
          this.tap={x:p.x,y:p.y,time:now};
          const hit=this.aim(p.x,p.y);
          if(hit){this.world.focusPoint=hit.point;this.ui.focus(p.x,p.y);this.wake()}
        }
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
      const [sx,sy]=this.ui.signs();
      this.look(sx*dx*gain,sy*dy*gain);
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
      if(/^Digit[1-8]$/.test(e.code))this.select(Object.keys(views)[Number(e.code.at(-1))-1]);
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
