import {Skin,mesh,mix} from '../forms.js';
import {cap,soften} from '../mill.js';

// A closed sweep. A profile point (r,z) is r mm outside the clear
// opening and z mm toward the viewer. Ramp the end distances by r to
// make the two intersecting profiles meet in a 45 degree plane.
const rotate=(i,u,v)=>[[u,v],[-v,u],[-u,-v],[v,-u]][i];
export function surround(g,m,stamp,x,y,w,h,profile,{
    pieces=[0,1,2,3],cut=.079,pitch=36,extend,axis=0,name='Moulding'
  }={}){
  const items=[];
  for(const i of pieces){
    const span=(i%2?h:w)*.5,out=(i%2?w:h)*.5;
    const s=new Skin(),steps=Math.max(1,Math.ceil((2*span-71)/pitch));
    const stations=[0,.25,1.07,3.87,10.8,23.1];
    if(span<34)stations.length=3;
    const b=stations.at(-1);
    const runs=stations.map(d=>(_a,length)=>d);
    for(let j=1;j<steps;j++)runs.push((r,length)=>mix(b,length-b,j/steps));
    for(const d of stations.reverse())runs.push((r,length)=>length-d);
    let prior;
    for(const [j,at] of runs.entries()){
      const row=profile.map(([r,z])=>{
        const a=extend?extend(i,r,-1):r,k=extend?extend(i,r,1):r;
        const u=-span-a+cut+at(r,span*2+a+k-2*cut);
        const [px,py]=rotate(i,u,-out-r);
        return s.add(x+px,y+py,z,u*.001,r*.001);
      });
      const sign=i<2?1:-1;
      if(!prior)cap(s,row,[],i%2,-sign);
      else s.bridge(prior,row);
      if(j===runs.length-1)cap(s,row,[],i%2,sign);
      prior=row;
    }
    const o=mesh(g,m,soften(s.geometry()));
    o.name=name+' '+i;
    stamp?.(o,i%2?1:axis);items.push(o);
  }
  return items;
}
