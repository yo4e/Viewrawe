import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {eraser,trim} from '../objects/eraser.js';
import {mat} from './model.mjs';
import {hits} from './overlap.mjs';
import {check} from './solid.mjs';
const [a,b]=eraser(new T.Group(),mat).children;
check(a.geometry,2);check(b.geometry,0);
const intersection=hits(a,b,true);
assert.equal(intersection.length,0);
const {seat,r,ac,bc}=trim;
const g=b.geometry.attributes,p=g.position;
let min=Infinity,max=0,top=0,base=0,inner=0,low=1e5;
for(let i=0;i<p.count;i++){
  const x=1000*p.getX(i),y=1000*p.getY(i)-seat;
  const q=Math.hypot(Math.max(0,Math.abs(x)-ac),Math.max(0,Math.abs(y)-bc))-r;
  low=Math.min(low,y+seat);
  min=Math.min(min,q);
  if(g.color.getX(i)===0&&g.color.getY(i)>=.1){
    max=Math.max(max,q);inner++;
    if(y>5.5)top++;
  }
  if(Math.abs(y+seat)<.00001)base++;
}
console.log({min,max,low,base,top,inner});
assert.ok(min>.00399&&max<.33);
assert.ok(low>-.00001&&low<.00001&&base>750);


import {rest} from './rest.mjs';
import {scraps,blank,supports,traces} from '../objects/curls.js';
const group=new T.Group();
scraps(group,mat);
for(const [i,chip] of group.children.entries()){
  const g=chip.geometry,P=g.attributes.position;
  check(g,2,true);
  const [,,,l,w,t]=traces[i];
  const shape=blank(l,w,t,i);
  const {match,centre}=rest(shape);
  assert.deepEqual(match,supports[i]);
  const tri=new T.Triangle(...match.map(index=>
    new T.Vector3().fromBufferAttribute(shape.attributes.position,index)));
  const n=tri.getNormal(new T.Vector3());
  if(n.y<0)n.negate();
  const {x,z}=centre.applyQuaternion(new T.Quaternion().setFromUnitVectors(n,new T.Vector3(0,1,0)));
  const angles=[];
  let low=1;
  for(let j=0;j<P.count;j++){
    low=Math.min(low,P.getY(j));
    if(P.getY(j)<.000001)angles.push(Math.atan2(P.getZ(j)-z,P.getX(j)-x));
  }
  angles.sort((a,b)=>a-b);
  const largest=Math.max(...angles.map((a,k)=>(angles[k+1]??(2*Math.PI+angles[0]))-a));
  console.log(i,low,angles.length,largest);
  assert.ok(Math.abs(low)<1.e-9);
  assert.ok(largest<Math.PI,'Supports surround the projected centre of mass');
  for(const other of group.children.slice(i+1))assert.ok(!hits(chip,other));
}
a.parent.position.set(.142,0,-1.172);
a.parent.rotation.y=-.36;
a.parent.updateMatrixWorld(true);
// Recreate after the transform to avoid reusing cached local-space BVHs.
for(const obj of [a,b]){
  const worldMesh=new T.Mesh(obj.geometry,obj.material);
  worldMesh.applyMatrix4(obj.matrixWorld);
  for(const chip of group.children)assert.ok(!hits(worldMesh,chip));
}
