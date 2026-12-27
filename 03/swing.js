import * as T from '../vendor/three.module.js';

const pi=Math.PI;
const upLimit=1.554;
export const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export const pitchLimit=a=>clamp(a,-upLimit,upLimit);

// Change focal length around a chosen point without rolling the room.
// x, y in clip space. Solve A·up=sin(pitch)+Y*cos(pitch), then yaw.
export function anchor(v,x,y,fov,aspect){
  const span=Math.tan(fov*pi/360);
  const X=x*span*aspect,Y=y*span;
  const pitch=pitchLimit(Math.asin(clamp(v.y*Math.hypot(1,X,Y)/Math.hypot(1,Y),-1,1))-Math.atan(Y));
  const yaw=Math.atan2(v.x,-v.z)-Math.atan2(X,Math.cos(pitch)-Y*Math.sin(pitch));
  return {pitch,yaw};
}
export function lensRadius(c){
  const t=Math.tan(c.fov*pi/360);
  return Math.max(.009,c.near*Math.hypot(1,t*c.aspect,t)+.0012);
}
export function pivot(c,point){
  const rel=c.position.clone().sub(point).applyQuaternion(c.quaternion.clone().invert());
  return {point:point.clone(),offset:rel,radius:rel.length()};
}

// Bound each subarc by a ball around its midpoint. A point on the
// subarc can deviate from the chord by at most r*(|Δyaw|+|Δpitch|)^2/8.
// Split only near real geometry so one large drag can't tunnel through
// a page, laptop lid, lamp shade or pane between two pointer events.
export function swing(c,guide,orbit,yaw,pitch,dx,dy){
  const {point,offset,radius}=orbit,R=lensRadius(c);
  const amount=Math.abs(dx)+Math.abs(dy);
  const q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ');
  const at=t=>{
    e.y=-(yaw+dx*t);
    e.x=pitch+dy*t;
    return offset.clone().applyQuaternion(q.setFromEuler(e)).add(point);
  };
  const start=c.position.clone();
  function step(a,b,p0,p1,depth){
    const m=(a+b)*.5,d=amount*(b-a);
    const r=R+p0.distanceTo(p1)*.5+radius*d*d*.125;
    if(!guide.close(p0.clone().lerp(p1,.5),r))return b;
    if(depth>=11||r-R<.00008)return a;
    const pm=at(m);
    const t=step(a,m,p0,pm,depth+1);
    if(t<m)return t;
    return step(m,b,pm,p1,depth+1);
  }
  const t=step(0,1,start,at(1),0);
  return {position:at(t),yaw:yaw+t*dx,pitch:pitch+t*dy,progress:t};
}
