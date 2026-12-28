import * as T from '../vendor/three.module.js';
import {advance} from '../src/navigation.js';
import {anchor,clamp,pitchLimit,pivot,swing,lensRadius} from './swing.js';
import {Navigation as Inspect} from '../02/navigation.js';
import {views,framing} from './views.js';
export {views};
export class Navigation extends Inspect {
  constructor(...args){
    super(...args);
    this.select('attic');
  }
  aim(x,y){
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.c);
    return this.world.guide.hit(ray.ray.origin,ray.ray.direction,this.c.near,this.c.far);
  }
  select(key) {
    if(!Object.hasOwn(views,key))return;
    this.apply(framing(key,innerWidth/innerHeight),key);
  }
  look(dx,dy){
    this.changed=true;
    super.look(dx,dy);
  }
  apply(pose,key=''){
    this.world.cutStamp=(this.world.cutStamp||0)+1;
    this.changed=false;
    super.apply(pose,key);
  }
  zoom(mult,x,y,fromX=x,fromY=y){
    if(x==null){
      this.changed=true;
      super.zoom(mult);return;
    }
    const ndc=(u,v)=>new T.Vector2(2*u/innerWidth-1,1-2*v/innerHeight);
    const ray=new T.Raycaster();
    ray.setFromCamera(ndc(fromX,fromY),this.c);
    const lo=Math.tan(this.initialFov*Math.PI/360)/Math.tan(82*Math.PI/360);
    this.magnification=clamp(this.magnification*mult,lo,8);
    const fov=360/Math.PI*Math.atan(Math.tan(this.initialFov*Math.PI/360)/this.magnification);
    const p=ndc(x,y);
    const aim=anchor(ray.ray.direction,p.x,p.y,fov,this.c.aspect);
    this.yaw=aim.yaw;this.pitch=aim.pitch;
    this.orbit=null;this.changed=true;
    this.update();
  }
  turn(dx,dy,x=innerWidth/2,y=innerHeight/2){
    if(!this.orbit){
      const h=this.aim(x,y)||this.aim(innerWidth/2,innerHeight/2);
      if(!h)return this.look(dx,dy);
      this.orbit=pivot(this.c,h.point);
    }
    const speed=clamp(1/Math.sqrt(this.magnification),.38,1.23);
    const end=pitchLimit(this.pitch-dy*speed);
    const step=swing(this.c,this.world.guide,this.orbit,this.yaw,this.pitch,
      clamp(dx*speed,-1.8,1.8),end-this.pitch);
    this.c.position.copy(step.position);
    this.yaw=step.yaw;this.pitch=step.pitch;
    this.world.focusPoint=this.orbit.point;
    this.changed=true;
    this.update();
  }
  inspect(x,y){
    const h=this.aim(x,y);
    if(!h)return;
    const dist=clamp(h.distance*.565,.052,.37);
    const o=this.c.position;
    const eye=h.point.clone().lerp(o,Math.min(1,dist/h.distance));
    // Stay on the original side of a lens or window. Retreat gradually
    // if the tracked line only just clears another object.
    const guide=this.world.guide;
    const dir=eye.clone().sub(o),length=dir.length();
    let scale=1;
    if(length>0){
      const glass=guide.hit(o,dir.divideScalar(length),.00001,length,true);
      if(glass)scale=clamp((glass.distance-.013)/length,0,1);
    }
    const next=o.clone().lerp(eye,scale);
    for(let i=0;i<8&&guide.close(next,.013);i++)next.lerp(o,.24);
    const lens=Math.min(innerWidth<innerHeight?59:39,this.c.fov);
    this.apply([...next.toArray(),...h.point.toArray(),lens,h.point.toArray()]);
  }
  leave(){
    this.world.cutStamp=(this.world.cutStamp||0)+1;
    const p=this.c.position,guide=this.world.guide;
    const goal=this.aim(innerWidth/2,innerHeight/2)?.point??this.world.focusPoint;
    const walkable=(x,z)=>
      x>=-1.234&&x<=1.234&&z>=-.784&&z<=1.90&&
      !(x>-.88&&x<-.063&&z<.041)&&!(x>.45&&z<.396);
    if(!walkable(p.x,p.z)||p.y<.48||p.y>Math.min(1.78,2.64-1.1*Math.abs(p.x))||guide.close(p,.055)){
      let score=Infinity,best;
      const dir=new T.Vector3();
      // A clear path to the inspected object wins over a nearer aisle
      // where, for example, the chair back would fill the entire frame.
      for(const [x,z] of [[.105,-.58],[-1.037,-.59],[.31,-.27],[-1.01,.104],
        [.225,.53],[-.58,.27],[-.67,1.05],[.84,.81],[-.02,1.55],[.74,1.53]]){
        const q=new T.Vector3(x,clamp(p.y+.26,.83,Math.min(1.54,2.58-1.1*Math.abs(x))),z);
        let cost=p.distanceTo(q);
        if(cost>=score||guide.close(q,.056))continue;
        if(goal){
          dir.copy(goal).sub(q);
          const d=dir.length();
          if(d<.045||guide.hit(q,dir.normalize(),.002,d-.018))cost+=1.46;
        }
        if(cost<score){best=q;score=cost}
      }
      p.copy(best??new T.Vector3(0,1.23,1.27));
      if(goal){
        dir.copy(goal).sub(p);
        this.yaw=Math.atan2(dir.x,-dir.z);
        this.pitch=clamp(Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),-1.24,1.24);
      }
    }
    this.inspection=false;this.orbit=null;
    this.initialFov=innerWidth<innerHeight?72:59;this.magnification=1;
  }
  walk(dt){
    const k=code=>Number(this.keys.has(code));
    const x=k('KeyD')-k('KeyA')+this.stick[0];
    const z=k('KeyW')-k('KeyS')-this.stick[1];
    const y=k('KeyE')-k('KeyQ');
    const hor=k('ArrowRight')-k('ArrowLeft'),ver=k('ArrowDown')-k('ArrowUp');
    const zoom=k('Equal')+k('NumpadAdd')-k('Minus')-k('NumpadSubtract');
    if(!(x||y||z||hor||ver||zoom)||this.ui.open())return false;
    if(hor||ver)this.look(hor*dt*1.3,ver*dt*1.3);
    if(zoom)this.zoom(Math.exp(zoom*dt*1.34));
    if(x||z||y){
      if(this.inspection)this.leave();
      this.orbit=null;this.world.focusPoint=null;
      const p=this.c.position;
      const speed=((k('ShiftLeft')||k('ShiftRight')) ? .27:.81)*dt/Math.max(1,Math.hypot(x,z));
      const a=Math.sin(this.yaw),b=Math.cos(this.yaw);
      const [u,v]=advance(p.x,p.z,(b*x+a*z)*speed,(a*x-b*z)*speed);
      const ly=clamp(p.y+y*dt*.54,.48,Math.min(1.78,2.64-1.1*Math.abs(u)));
      const candidate=new T.Vector3(u,ly,v);
      const guard=Math.max(.032,lensRadius(this.c));
      if(!this.world.guide.close(candidate,guard))p.copy(candidate);
      this.preset='';this.changed=true;this.update();
    }
    return true;
  }
  bind(){
    const {canvas,pointers,keys}=this;
    const pinch=()=>{
      if(pointers.size!==2)return null;
      const [a,b]=pointers.values();
      return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,span:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))};
    };
    canvas.onpointerdown=e=>{
      if(e.button!==0||pointers.size>1)return;
      this.orbit=null;
      canvas.setPointerCapture(e.pointerId);
      if(pointers.size)for(const p of pointers.values())p.moved=true;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,u:e.clientX,v:e.clientY,moved:pointers.size>0});
      if(pointers.size===2){
        const {x,y}=pinch();this.tap=null;
        this.world.focusPoint=this.aim(x,y)?.point??null;
      }
    };
    canvas.onpointermove=e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      const before=pinch();
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      p.x=e.clientX;p.y=e.clientY;
      if(!p.moved&&Math.hypot(p.x-p.u,p.y-p.v)<(e.pointerType==='touch'?5:2))return;
      p.moved=true;this.tap=null;
      if(before){
        const after=pinch();
        this.zoom(after.span/before.span,after.x,after.y,before.x,before.y);
      }else if(this.inspection&&(e.shiftKey||this.ui.orbit())){
        this.turn(dx*.006,dy*.005,p.u,p.v);
      }else{
        const gain=e.pointerType==='touch'?.0056:.0036;
        this.look(dx*gain,dy*gain);
      }
    };
    canvas.onpointerup=e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      pointers.delete(e.pointerId);this.orbit=null;
      if(p.moved)return;
      const now=performance.now();
      if(this.tap&&now-this.tap.time<365&&Math.hypot(p.x-this.tap.x,p.y-this.tap.y)<25){
        this.inspect(p.x,p.y);this.tap=null;
      }else{
        this.tap={x:p.x,y:p.y,time:now};
        const hit=this.aim(p.x,p.y);
        if(hit){
          this.world.focusPoint=hit.point;
          this.ui.focus(p.x,p.y);this.wake();
        }
      }
    };
    canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
    let lastZoom=-Infinity;
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      const t=e.deltaMode===0?1:e.deltaMode===1?17:110;
      if(e.ctrlKey||e.altKey||e.metaKey){
        if(performance.now()-lastZoom>360)this.world.focusPoint=this.aim(e.clientX,e.clientY)?.point??null;
        lastZoom=performance.now();
        this.zoom(Math.exp(-clamp(e.deltaY*t,-95,95)*(e.ctrlKey?.011:.0038)),e.clientX,e.clientY);
        return;
      }
      const dx=e.deltaX*t,dy=e.deltaY*t;
      const gain=.00295*Math.min(1,100/Math.max(1,Math.hypot(dx,dy)));
      const [sx,sy]=this.ui.signs();
      this.look(sx*dx*gain,sy*dy*gain);
    },{passive:false});
    let scale=1;
    for(const name of ['gesturestart','gesturechange','gestureend']){
      canvas.addEventListener(name,e=>{
        e.preventDefault();
        if(name==='gesturechange'&&pointers.size<2&&e.scale>0)this.zoom(e.scale/scale);
        scale=name==='gestureend'?1:e.scale||1;
      },{passive:false});
    }
    window.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||this.ui.open()||e.isComposing)return;
      if(/^Digit[1-8]$/.test(e.code))this.select(Object.keys(views)[Number(e.code.at(-1))-1]);
      else if(e.code==='Escape'||e.code==='Home'||e.code==='Digit0')this.select('attic');
      else if(e.code==='KeyH'&&!e.repeat)this.ui.hide();
      else if(e.code==='KeyM'&&!e.repeat)this.ui.metrics?.();
      else if(e.code==='KeyR'&&!e.repeat)this.ui.flip();
      else if(e.code==='KeyV'&&!e.repeat)this.ui.catalog?.();
      else if(e.code==='Slash'&&!e.repeat)this.ui.help();
      else if(/^(Key[WASDQE]|ShiftLeft|ShiftRight|Arrow(Up|Right|Left|Down)|Equal|Minus|Numpad(Add|Subtract))$/.test(e.code)){
        if(!keys.has(e.code)){keys.add(e.code);this.wake()}
      }else return;
      e.preventDefault();
    });
    window.addEventListener('keyup',e=>keys.delete(e.code));
    const pad=document.getElementById('pad');
    const rest=()=>{
      this.stick=[0,0];pad.firstElementChild.style.transform='';
    };
    this.cancel=()=>{
      keys.clear();pointers.clear();this.tap=null;this.orbit=null;rest();
    };
    window.addEventListener('blur',this.cancel);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.cancel()});
    const stick=e=>{
      const box=pad.getBoundingClientRect();
      let a=e.clientX-box.left-box.width/2,b=e.clientY-box.top-box.height/2;
      const m=Math.hypot(a,b);
      const d=Math.max(26,m);
      a=m<3?0:a/d;b=m<3?0:b/d;
      this.stick=[a,b];
      pad.firstElementChild.style.transform='translate('+a*24+'px,'+b*24+'px)';
      this.wake();
    };
    pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick(e)};
    pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))stick(e)};
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=rest;
  }
}
