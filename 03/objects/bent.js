// Laminated bentwood. The material coordinates belong to the straight
// billet. Vertices carry the fibre direction after bending as two angles.
// They remain attached to the tenon even on a tight bend.
import * as T from '../../vendor/three.module.js';
import {Skin,tau,repeat,mesh} from '../forms.js';
import {join,soften,path} from '../mill.js';
const {sin,cos,hypot}=Math;
export const circle=(r,n=28,k=1)=>repeat(n,(_,q)=>[r*cos(q*tau),k*r*sin(q*tau)]);
export function bent(rows,curve,seed,yaw=.28){
  const s=new Skin(),rest=[];
  const ids=rows.map(([t,section])=>{
    const a=curve(0,t-.02,0),b=curve(0,t+.02,0);
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    // Keep the angle continuous about the upright axis. The vertical
    // component dominates for posts, so encode the horizontal projection.
    const L=hypot(dx,dy,dz),ux=dx/L,uy=dy/L,uz=dz/L;
    const U=cos(yaw)*ux+sin(yaw)*uz,V=cos(yaw)*uz-sin(yaw)*ux;
    const add=(x,z)=>{
      const q=s.add(...curve(x,t,z),U/(1+uy),V/(1+uy));
      rest.push(t*.001+seed*.795,x*.001+seed*.279,z*.001+seed*.133);
      return q;
    };
    return section?section.map(([x,z])=>add(x,z)):null;
  });
  for(const k of [0,ids.length-1]){
    if(ids[k])throw Error('Cap not requested');
    const t=rows[k][0],nearest=ids[k?ids.length-2:1];
    const index=s.add(...curve(0,t,0),s.uv[nearest[0]*2],s.uv[nearest[0]*2+1]);
    ids[k]=Array(nearest.length).fill(index);
    rest.push(t*.001+seed*.795,seed*.279,seed*.133);
  }
  join(s,ids);
  const g=soften(s.geometry());
  g.setAttribute('color',new T.Float32BufferAttribute(rest,3));
  return g;
}

export function stock(length,width,depth,r,pitch=22,capR=r*.45,n=5){
  const outline=path(width,depth,r,n,24);
  const L=length/2;
  const ends=[[0,capR+.15],[0,capR],[.094*capR,.577*capR],[.358*capR,.229*capR],
    [.716*capR,.039*capR],[capR,0]];
  const N=Math.ceil((length-2*capR)/pitch);
  const rows=[[-L,null],...ends.map(([d,i])=>[-L+d,outline(i)])];
  for(let i=1;i<N;i++)rows.push([(i/N-.5)*(length-2*capR),outline()]);
  rows.push(...ends.reverse().map(([d,i])=>[L-d,outline(i)]),[L,null]);
  return rows;
}

// A material can be shared across many different pieces. Avoid per-board
// draw calls while keeping a distinct section and growth rings for each.
export function workshop(g,m,yaw=.28){
  let serial=0;
  return (rows,curve,material=m,tag='Bentwood')=>{
    const seed=(.17+1.72451*++serial)%1;
    const obj=mesh(g,material,bent(rows,curve,seed,yaw));
    obj.name=tag;
    return obj;
  };
}
