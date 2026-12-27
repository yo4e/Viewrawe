// A needle-felt pad is wider near the loaded face than near its seat.
// The wool rug already has a displacement model. On oak, relax the
// underside against the assembled planks once after the room is built.
import * as T from '../../vendor/three.module.js';
import {material,smooth,turn} from '../forms.js';
import {seatOn} from './pressure.js';
import {soften} from '../mill.js';

const {cos,sin,max}=Math;
export function spun(mat){
  return material(mat,'ferrule','metal',0xbf8e50,{metalness:.864,roughness:.34});
}
export function pressed(mat){
  const m=material(mat,'feltPad','plain',0x645244,{roughness:.914});
  m.userData.fuzz={hue:m.color.toArray(),length:.000438,amp:.74,density:3.1,
    tilt:.71,thickness:.000027};
  return m;
}

export function disc(start,end,r,seed,ground=false){
  const rows=[[0,0],[.12,0],[.26,0],[.43,0],[.58,0],[.72,0],[.81,0],[.88,0],[.917,0],
    [.946,.022],[.974,.083],[.988,.169],[1,.342],[.996,.475],[.991,.624],
    [.992,.811],[.979,.923],[.971,.977],[.952,1.],[.934,1.],[0,1.]];
  const g=turn(rows.map(([x,t])=>[x*r,start+(end-start)*t,t]),76,(rho,y,a,t)=>{
    const n=sin(a*5+seed)*.061+cos(a*9+seed*3)*.045+.056*sin(27*a+t*7.9+seed);
    const R=rho+n*smooth(rho/r*1.21);
    const taper=smooth(t/.18)*smooth((1-t)/.21);
    return [R*cos(a),y+taper*.061*cos(13*a+seed+4*t),R*sin(a),t,seed];
  });
  if(ground)g.userData.stockHeight=end-start;
  return soften(g);
}

function conform(o,planks){
  const g=o.geometry,{position:p,uv}=g.attributes,ids=g.index.array;
  const limits=new T.Box3().setFromObject(o,true).expandByScalar(.003);
  planks=planks.filter(b=>new T.Box3().setFromObject(b,true).intersectsBox(limits));
  const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.018);
  const floor=new Float64Array(p.count);
  const y=new Float64Array(p.count);
  const adj=Array.from({length:p.count},()=>new Set());
  const visits=[];
  for(let i=0;i<p.count;i++){
    if(uv.getX(i)>.92)continue;
    const a=cast.ray.origin.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    a.y=.01;
    const hit=cast.intersectObjects(planks,false)[0];
    floor[i]=hit?hit.point.y*1000+.009:-.83;
    y[i]=max(-.23,floor[i]);
    visits.push(i);
  }
  for(let i=0;i<ids.length;i+=3)for(let k=0;k<3;k++){
    const a=ids[i+k],b=ids[i+(k+1)%3];
    adj[a].add(b);adj[b].add(a);
  }
  // Projected relaxation of a graph membrane with an external load.
  // Limit sag at board joints, and keep the adhesive face unchanged.
  for(let j=0;j<18;j++)for(const i of visits){
    let sum=-.23,mass=1;
    for(const n of adj[i]){
      const r=(p.getX(i)-p.getX(n))**2+(p.getZ(i)-p.getZ(n))**2;
      const w=3.2/(1+r*1e6);
      sum+=y[n]*w;mass+=w;
    }
    y[i]=max(floor[i],sum/mass);
  }
  for(const i of visits){
    const t=uv.getX(i);
    p.setY(i,p.getY(i)+y[i]*.001*(1-smooth((t-.025)/.82)));
  }
  g.userData.bearing=seatOn(o,planks);
  soften(g);
  g.computeBoundingBox();g.computeBoundingSphere();
}
export function loadChair(root){
  root.updateMatrixWorld(true);
  const planks=root.getObjectByName('Waxed oak').children.filter(o=>/^(Floorboard|Clouts)/.test(o.name));
  root.getObjectByName('Fireside chair').traverse(o=>{
    if(o.geometry?.userData.stockHeight)conform(o,planks);
  });
}
