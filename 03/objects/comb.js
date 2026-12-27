import * as T from '../../vendor/three.module.js';
import {Skin,tau,repeat} from '../forms.js';
import {path,cap,waist,join,soften,relax} from '../mill.js';
const {cos,sin}=Math;
export const camber=x=>536-22*cos(x*.00673);
export const arc=x=>226-.000258*x*x;
export const socketAt=i=>[131*i/3,camber(131*i/3),arc(131*i/3)];

// The comb is drilled after the rail is curved. The blind holes therefore
// have vertical cylindrical walls even on the two outer, uphill shoulders.
export function comb(){
  const s=new Skin(),outline=path(379,31.6,6.27,7,6.74);
  const bevel=[[0,5.18],[0,5.02],[.188,3.661],[.672,2.51],[1.46,1.492],
    [2.51,.671],[3.661,.188],[5.02,0]];
  const profile=[...bevel.map(([h,d])=>[-23+h,d]),[-8,0],[8,0],
    ...bevel.slice().reverse().map(([h,d])=>[23-h,d])];
  const rows=waist(s,outline,profile);
  join(s,rows);
  const base=s.index.length;cap(s,rows[0],[],1,-1);relax(s,base);
  const bores=[];
  for(let i=-3;i<=3;i++){
    const [cx,cy,cz]=socketAt(i);
    const sockets=[[3.81,7.993],[4.03,8.18],[18.93,8.18],[21.12,8.211],[22.217,8.241],
      [22.49,8.345],[22.851,8.757],[22.987,9.035],[23,9.415],[23,9.924]].map(([h,r])=>
      repeat(32,(_,u)=>{
        const x=cx+r*cos(tau*u);
        const z=cz+r*sin(tau*u)-arc(x);
        return s.add(x,h,z);
      }));
    join(s,sockets,true);
    cap(s,sockets[0]);
    bores.push(sockets.at(-1));
  }
  const top=s.index.length;cap(s,rows.at(-1),bores);relax(s,top);
  const g=s.geometry(),p=g.attributes.position,uv=g.attributes.uv;
  const dye=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*1000,y=p.getY(i),z=p.getZ(i);
    dye[3*i]=p.getX(i)+.593;dye[3*i+1]=y+.437;dye[3*i+2]=z+.881;
    p.setXYZ(i,x*.001,y+camber(x)*.001,z+arc(x)*.001);
    const dir=new T.Vector3(1,22*.00673*sin(.00673*x),-.000516*x);
    dir.applyAxisAngle(new T.Vector3(0,1,0),.28).normalize();
    uv.setXY(i,dir.x/(1+dir.y),dir.z/(1+dir.y));
  }
  g.setAttribute('color',new T.BufferAttribute(dye,3));
  return soften(g);
}
