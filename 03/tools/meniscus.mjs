import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {capillary} from '../objects/capillary.js';
import {kiln,caps,wet,wetRadius} from '../objects/kiln.js';
import {mat} from './model.mjs';
const ref=capillary(40.55,.048,1000,48,.069,4096);
const {R,L2,rise,sine,target,dr}=wet;
function residual(fn){
  let sum=0,peak=0;
  const n=5000,step=.001;
  const angle=d=>{
    const slope=(fn(d-step)-fn(d+step))/(2*step);
    return slope/Math.sqrt(1+slope*slope);
  };
  for(let i=0;i<n;i++){
    const d=(i+.5)*10/n+.005;
    const div=(angle(d-step)-angle(d+step))/(2*step)+angle(d)/(R-d);
    const diff=Math.abs(div-fn(d)/L2);
    sum+=diff*diff;peak=Math.max(peak,diff);
  }
  return {rms:Math.sqrt(sum/n),peak};
}
function ode(profile){
  // Test the discrete height and inclination samples separately from
  // linear interpolation. Each interval has width dr in the radial ODE.
  const {heights:h,sines:s,dr,L2}=profile;
  let sum=0,peak=0;
  for(let i=1;i<h.length-1;i++){
    const div=(s[i+1]-s[i-1])/(2*dr)+s[i]/(i*dr);
    const d=Math.abs(div-h[i]/L2);
    sum+=d*d;peak=Math.max(peak,d);
  }
  return {rms:Math.sqrt(sum/(h.length-2)),peak};
}
const old=d=>.98*Math.exp(-1.63*d)+.22*Math.exp(-.51*d);
let delta=0;
for(let i=0;i<wet.heights.length;i++){
  delta=Math.max(delta,Math.abs(wet.heights[i]-ref.heights[4*i]));
  if(i)assert.ok(wet.heights[i]>wet.heights[i-1]);
}
const check=ode(wet),oracle=ode(ref);
console.log({length:Math.sqrt(L2),wall:rise(0),axis:rise(R),target,sine:sine(0),
  delta,check,oracle,previous:residual(old)});
assert.ok(Math.abs(sine(0)-target)<1e-10&&sine(R)===0&&rise(R)<1e-6);
assert.ok(oracle.peak<check.peak*.1&&delta<.0001);
const root=new T.Group();kiln(root,mat);
const liquid=root.getObjectByName('brew').geometry;
const A=liquid.attributes,p=A.position;
let gap=0,low=Infinity;
for(let i=0;i<p.count;i++){
  const x=1000*p.getX(i),y=1000*p.getY(i)-79.53,z=1000*p.getZ(i);
  const d=A.uv.getX(i);
  assert.ok(Math.abs(y-rise(d))<.00001);
  const horizontal=-(x*A.normal.getX(i)+z*A.normal.getZ(i))/Math.max(1e-7,Math.hypot(x,z));
  assert.ok(Math.abs(horizontal/A.normal.getY(i)-sine(d)/Math.sqrt(1-sine(d)**2))<.00001);
  if(d===0)gap=Math.max(gap,Math.abs(wetRadius(Math.atan2(z,x))-Math.hypot(x,z)));
  low=Math.min(low,A.normal.getY(i));
}
assert.ok(low>0&&gap<.00001);
const all=caps(),b=root.getObjectByName('bubble').geometry.attributes;
let outside=0,base=0,top=0,clear=1,minR=9,maxR=0;
for(const [i,{x,z,r}] of all.entries()){
  for(const other of all.slice(0,i))
    clear=Math.min(clear,Math.hypot(x-other.x,z-other.z)-r-other.r);
  minR=Math.min(minR,r);maxR=Math.max(maxR,r);
}
for(let i=0;i<b.position.count;i++){
  const x=1000*b.position.getX(i),y=1000*b.position.getY(i)-79.53,z=1000*b.position.getZ(i);
  const d=wetRadius(Math.atan2(z,x))-Math.hypot(x,z);
  if(d<0)outside++;
  const v=b.uv.getX(i),above=y-rise(d);
  if(v===0){assert.ok(Math.abs(above+.018)<.00002);base++}
  if(v===1){assert.ok(above>0);top++}
}
console.log({vertices:p.count,clear,minR,maxR,outside,gap,base,top});
assert.equal(top,all.length);assert.equal(outside,0);assert.ok(clear>.00799);


// Check the triangulated surface as well as the differential equation.
// With the 18-micrometre insertion all contact vertices should lie below
// the actual water mesh. All apices must emerge from it.
import {soup,inside} from './overlap.mjs';
const {tree}=soup(root.getObjectByName('brew')),cup=root.getObjectByName('stoneware');
const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3();
function at(node){
  if(!ray.intersectsBox(node.box))return -1;
  if(node.children)return Math.max(...node.children.map(at));
  let max=-1;
  for(const t of node.tris)if(ray.intersectTriangle(t.a,t.b,t.c,false,hit))max=Math.max(max,hit.y);
  return max;
}
let seam=-1,protrusion=1,count=0;
for(let i=0;i<b.position.count;i++){
  const v=b.uv.getX(i);
  if(v!==0&&v!==1)continue;
  ray.origin.fromBufferAttribute(b.position,i);ray.origin.y=.1;
  const y=at(tree);assert.ok(y>0);
  const h=(b.position.getY(i)-y)*1000;
  if(!v)seam=Math.max(seam,h);else protrusion=Math.min(protrusion,h);
}
const q=new T.Vector3();
for(let i=0;i<p.count&&A.uv.getX(i)<0;i++){
  assert.ok(inside(q.fromBufferAttribute(p,i),cup));count++;
}
console.log({seam,protrusion,insideWall:count});
assert.ok(seam<0&&protrusion>0&&count===224);
