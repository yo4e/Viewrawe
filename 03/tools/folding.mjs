// A check in millimetres on the *assembled triangles*, without the book.
// Open the outer temple first. Keep the other one in its current pose.
// Cylindrical bounds cover the entire arc, not just a few poses.
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {spectacles} from '../objects/optic.js';

const frame=new T.Group();
spectacles(frame,mat,true);
frame.updateMatrixWorld(true);
const parts=[],supports=[],centre=new T.Vector3();
let mass=0;
frame.traverse(o=>{
  if(!o.isMesh)return;
  const {position:p}=o.geometry.attributes;
  const vertices=Array.from({length:p.count},(_,i)=>
    new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).multiplyScalar(1000));
  const I=o.geometry.index.array,{s=0,axis}=o.userData.fold??{};
  // Sensitivity check with nominal densities only. No manufacturer data.
  const density=({pad:1.1,acetate:1.3,reader:2.5})[o.name]??8.5;
  for(let i=0;i<I.length;i+=3){
    const a=vertices[I[i]],b=vertices[I[i+1]],c=vertices[I[i+2]];
    const m=a.dot(new T.Vector3().crossVectors(b,c))*density/6;
    mass+=m;
    centre.addScaledVector(a,m*.25).addScaledVector(b,m*.25).addScaledVector(c,m*.25);
  }
  const feet=vertices.filter(v=>v.y<=.0061);
  assert(vertices.every(v=>v.y>.0058));
  if(o.name==='acetate'){
    assert(feet.length>12);
    supports.push(feet[0],feet.at(-1));
  }
  parts.push({name:o.name,s,axis,vertices,I});
});
centre.divideScalar(mass);
assert.equal(supports.length,4);
const v=a=>a.toArray().map(x=>+x.toFixed(3));
supports.sort((a,b)=>Math.atan2(a.z-centre.z,a.x-centre.x)-Math.atan2(b.z-centre.z,b.x-centre.x));
const margin=Math.min(...supports.map((p,i)=>{
  const q=supports[(i+1)%4];
  return ((q.x-p.x)*(centre.z-p.z)-(q.z-p.z)*(centre.x-p.x))/Math.hypot(q.x-p.x,q.z-p.z);
}));
console.log({contactXZ:supports.map(p=>v(p)),modelGrams:mass/1000,modelCentre:v(centre),margin});
assert(margin>1.5);
const tau=2*Math.PI,rad=86*Math.PI/180,epsilon=1e-7;
const Z=new T.Vector3(0,0,1);
function open({s,axis,vertices}){
  for(const p of vertices)p.sub(axis).applyAxisAngle(Z,s*rad).add(axis);
}
function cells({I,name,vertices},axis,s,sweep){
  const pp=vertices.map(p=>new T.Vector3(-s*(p.x-axis.x),axis.y-p.y,0));
  const result=[];
  const nearest=new T.Vector3();
  const area=(a,b)=>a.x*b.y-a.y*b.x;
  for(let i=0;i<I.length;i+=3){
    const j=I[i],k=I[i+1],l=I[i+2];
    const a=pp[j],b=pp[k],c=pp[l];
    // Projection can be degenerate, so explicitly include all edge minima.
    let lo=Infinity;
    for(const [u,w] of [[a,b],[b,c],[c,a]]){
      nearest.subVectors(w,u);
      const t=Math.max(0,Math.min(1,-nearest.dot(u)/(nearest.lengthSq()||1)));
      lo=Math.min(lo,nearest.multiplyScalar(t).add(u).length());
    }
    const det=[area(a,b),area(b,c),area(c,a)];
    if(Math.min(...det)>0||Math.max(...det)<0)lo=0;
    const hi=Math.max(a.length(),b.length(),c.length());
    let u=-Math.PI,w=Math.PI;
    if(lo>epsilon){
      const q=Math.atan2(a.y,a.x);
      const angle=p=>q+Math.atan2(a.x*p.y-a.y*p.x,a.dot(p));
      const qa=angle(b),qb=angle(c);
      u=Math.min(q,qa,qb);w=Math.max(q,qa,qb);
      assert(w-u<Math.PI+epsilon);
    }
    result.push({x:lo,X:hi,y:Math.min(vertices[j].z,vertices[k].z,vertices[l].z),
      Y:Math.max(vertices[j].z,vertices[k].z,vertices[l].z),a:u,b:w+sweep,name});
  }
  return result;
}
function tree(list){
  const root={x:Infinity,X:-Infinity,y:Infinity,Y:-Infinity};
  for(const c of list){
    root.x=Math.min(root.x,c.x);root.X=Math.max(root.X,c.X);
    root.y=Math.min(root.y,c.y);root.Y=Math.max(root.Y,c.Y);
  }
  if(list.length<=12)root.leaves=list;
  else{
    const x=root.X-root.x>root.Y-root.y;
    list.sort(x?(a,b)=>a.x+a.X-b.x-b.X:(a,b)=>a.y+a.Y-b.y-b.Y);
    const m=list.length>>1;
    root.left=tree(list.slice(0,m));root.right=tree(list.slice(m));
  }
  return root;
}
function separated(a,b){
  return a.x>b.X+epsilon||b.x>a.X+epsilon||a.y>b.Y+epsilon||b.y>a.Y+epsilon;
}
for(const s of [-1,1]){
  const fixed=parts.filter(p=>p.s!==s),moving=parts.filter(p=>p.s===s);
  assert.equal(moving.length,4);
  const {axis}=moving[0];
  const targets=tree(fixed.flatMap(p=>cells(p,axis,s,0)));
  const suspect={};
  function visit(b,q){
    if(separated(q,b))return;
    if(b.left){visit(b.left,q);visit(b.right,q);return}
    for(const p of b.leaves){
      if(separated(q,p))continue;
      const shift=tau*Math.round((q.a+q.b-p.a-p.b)/(2*tau));
      if(q.a>p.b+shift+epsilon||p.a+shift>q.b+epsilon)continue;
      const id=q.name+' / '+p.name;
      suspect[id]=(suspect[id]||0)+1;
    }
  }
  for(const o of moving){
    for(const q of cells(o,axis,s,rad))visit(targets,q);
    open(o);
  }
  const tip=moving.find(o=>o.name==='acetate').vertices;
  const p=tip.at(-1); // centre of the last, collapsed ring of the cap
  const drop=p.z-axis.z;
  console.log({side:s,unfoldedEnd:v(p),drop,suspect});
  assert(drop>15&&p.y<-119&&s*p.x>50&&s*p.x<65);
  assert.deepEqual(suspect,{});
}
