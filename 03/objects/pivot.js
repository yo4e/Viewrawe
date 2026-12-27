// Real bores through the display cradle, aluminium saddles, seals and
// thrust washers. X runs along the pin. The cradle rotates with the lid.
import {Skin,group,mesh,repeat,turn,tau} from '../forms.js';
import {cap,join,soften} from '../mill.js';
const {sin,cos,PI}=Math;

export function part(g,m,name,section,n=60){
  const o=mesh(g,m,soften(turn(section,n)));
  o.name=name;
  return o;
}

// Revolved section wrapped back into itself instead of capped on axis.
export function annulus(g,m,name,profile,n=64){
  const s=new Skin();
  const loops=profile.map(([r,h])=>repeat(n,(_,f)=>s.add(r*cos(f*tau),h,r*sin(f*tau))));
  join(s,loops);s.bridge(loops.at(-1),loops[0]);
  const o=mesh(g,m,soften(s.geometry()));
  o.name=name;o.userData.annular=true;
  return o;
}

function sleeve(g,m,name,x,width,rim,ease){
  const s=new Skin();
  const left=x-width*.5,right=x+width*.5;
  const rows=[[left,ease],[left+ease*.21,ease*.373],[left+ease*.61,ease*.083],
    [left+ease,0],[right-ease,0],[right-ease*.61,ease*.083],[right-ease*.21,ease*.373],[right,ease]];
  const shell=rows.map(([u,b])=>rim.map(([y,z])=>{
    const shrink=1-b/Math.hypot(y,z);
    return s.add(u,y*shrink,z*shrink);
  }));
  const inside=rows.map(([u,b])=>repeat(60,(_,t)=>s.add(u,(1.916+.51*b)*cos(tau*t),(1.916+.51*b)*sin(tau*t))));
  join(s,shell,true);join(s,inside);
  for(const i of [0,rows.length-1])cap(s,shell[i],[inside[i]],0,i?1:-1);
  const o=mesh(g,m,soften(s.geometry()));
  o.name=name;o.userData.annular=true;
  return o;
}

function washer(g,m,name,side,x,r,width,e=.063){
  const a=side*x-width/2,b=a+width;
  const t=annulus(g,m,name,[
    [1.961,a],[r-e,a],[r-.296*e,a+.119*e],[r-.074*e,a+.538*e],
    [r,a+e],[r,b-e],[r-.074*e,b-.538*e],[r-.296*e,b-.119*e],
    [r-e,b],[1.961,b],[1.921,b-.54*e],[1.921,a+.54*e]
  ]);
  t.rotation.z=-PI/2;
}
export function pivotJoint(g,alloy,lower,dark,hinge,{height,pivot,tilt,lift}){
  const joint=group(g,'Friction hinge',0,height,pivot);
  const lid=group(joint,'Lid');
  lid.rotation.x=tilt;
  const shape=repeat(64,(_,t)=>{
    const a=.674+(tau-.674-.862)*t;
    return [3.96*cos(a),3.96*sin(a)];
  });
  const end=lift-101.4-.006;
  shape.push([2.574,-3.006],[2.943,-2.683],[3.366,-2.413],[3.858,-2.23],[4.36,-2.144],
    [5.61,-2.12],[end-.173,-2.069],[end-.034,-1.938],[end,-1.766],
    [end,-.593],[end-.037,-.474],[end-.173,-.391],[5.797,-.312],
    [5.467,-.133],[5.171,.341],[4.82,1.137],[4.372,1.694],[3.878,2.064],[3.471,2.252]);
  sleeve(lid,dark,'Display cradle',0,246.46,shape,.103);
  const length=144.770;
  const shaft=part(joint,hinge,'Pivot',[[0,-length],[1.733,-length],[1.863,-length+.083],
    [1.879,-length+.17],[1.879,length-.17],[1.863,length-.083],[1.733,length],[0,length]]);
  shaft.rotation.z=-PI/2;
  const half=Array.from({length:29},(_,i)=>{
    const a=i*2.197/28;
    return [4.306*cos(a),4.306*sin(a)];
  });
  half.push([-2.893,3.332],[-3.277,3.258],[-4.069,3.202],[-4.198,3.147],[-4.301,3.013],[-4.334,2.913]);
  const foot=[...half,...half.slice(1).reverse().map(([a,b])=>[a,-b])];
  for(const side of [-1,1]){
    washer(joint,hinge,'Inboard washer',side,123.945,4.148,1.091);
    washer(joint,lower,'Seal',side,124.959,4.072,.791,.094);
    sleeve(joint,alloy,'Saddle',side*134.734,18.28,foot,.171);
    washer(joint,hinge,'Outer sleeve',side,144.169,3.89,.453);
    washer(joint,dark,'Retainer',side,144.552,2.691,.212,.033);
    const stop=part(joint,hinge,'End cap',[[0,-.237],[3.196,-.237],[3.366,-.174],[3.431,-.087],
      [3.44,.011],[3.407,.129],[3.322,.203],[3.212,.236],[2.921,.249],
      [2.852,.222],[2.73,.168],[2.691,.156],[0,.156]]);
    stop.position.x=side*.145013;stop.rotation.z=-side*PI/2;
  }
  return lid;
}
