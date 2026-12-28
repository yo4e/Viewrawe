import * as T from '../vendor/three.module.js';
import {glazing} from './objects/sash.js';
import {nearGrass} from './shaders/window.js';
import {tileStore} from './tiles.js';

const openings=glazing();
const {max,min,floor,abs,sqrt,hypot,atan2,asin,PI}=Math;
const cols=16,rows=8,edge=528;
const V=(...components)=>new T.Vector3(...components);
const unit=x=>max(0,min(1,x));

// Counterpart of fieldRay. This function only schedules a detail band.
// The shader computes exact image coordinates, including the glass, its
// two faces, the perturbations and the footprint of each pixel.
export function field(v,eye,view,add){
  const h=max(2.5,eye.y+3.76);
  let k=0;
  for(let j=0;j<5;j++){
    const x=v.x+eye.x*k,y=v.z+eye.z*k,r=max(.00001,hypot(x,y));
    const a=-v.y-(.061*r+.034*y+(.025-.03*y/r)*x);
    const u=unit(.5+a/.006);
    k=(max(a-.003,0)+.003*u*u)/h;
  }
  const p=V(v.x+k*eye.x,v.y+k*(eye.y+3.76-1.74),v.z+k*eye.z);
  function mark(d,weight){
    d.applyMatrix3(view).normalize();
    const u=atan2(d.z,d.x)/(2*PI)+.5,t=.5-asin(max(-1,min(d.y,1)))/PI;
    const y=floor(t*rows),x=floor(u*cols)%cols;
    if(y>=2&&y<=4)add(x+y*cols,weight,u,t);
  }
  mark(p.clone(),k<.016?1:.22);
  if(k>.003&&k<.49){p.y-=k*nearGrass;mark(p,unit((k-.003)/.013))}
}
export function coverage(world,w,h){
  const {camera:c,guide,state}=world;
  const ref=state.alpine.value.image.width;
  const f=.5*h*c.projectionMatrix.elements[5];
  const density=(2*PI*f)/ref;
  const result={visible:0,density,rays:0,pages:[]};
  if(density<.954)return result;
  const scores=new Map();
  const eye=c.position;
  const nr=max(9,min(27,Math.round(13*sqrt(h/w))));
  const nc=max(9,min(30,Math.round(13*sqrt(w/h))));
  const d=V();
  for(let j=0;j<nr;j++)for(let i=0;i<nc;i++){
    const x=2*(i+.5)/nc-1,y=2*(j+.5)/nr-1;
    d.set(x,y,.5).unproject(c).sub(eye).normalize();
    const pane=openings[d.z<0?0:1];
    const gap=(pane.origin.z-eye.z)/d.z;
    if(gap<=0||!Number.isFinite(gap)||gap>c.far||
      abs(eye.x+gap*d.x-pane.origin.x)>pane.w*.5||
      abs(eye.y+gap*d.y-pane.origin.y)>pane.h*.5)continue;
    result.rays++;
    const hit=guide.hit(eye,d,c.near,gap+.005,true);
    if(!hit?.object.material.userData.pane)continue;
    result.visible++;
    const centre=1/(.25+x*x+y*y);
    field(d,eye,state.outerView.value,(id,q)=>scores.set(id,(scores.get(id)||0)+q*centre));
  }
  result.pages=Array.from(scores.keys()).sort((a,b)=>scores.get(b)-scores.get(a)||a-b);
  return result;
}
export function horizon(state,small){
  const tiles=tileStore({cols,rows,edge,limit:small?6:10,
    source:id=>'03/valley/'+floor(id/cols)+'-'+id%cols+'.webp'});
  state.valleyTable=tiles.env.table;
  state.valleyData=tiles.env.data;
  state.valleyDetail={value:1};
  function plan(world,w,h,on,ready){
    const start=performance.now();
    const sample=on&&state.valleyDetail.value&&state.ground.value?
      coverage(world,w,h):{visible:0,density:0,rays:0,pages:[]};
    tiles.stats.view={...sample,ms:performance.now()-start};
    tiles.request(sample.pages,ready);
  }
  return {plan,cancel:tiles.cancel,retry:tiles.retry,stats:tiles.stats,get pending(){return tiles.pending}};
}
