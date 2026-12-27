import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {kiln} from '../objects/kiln.js';
import {chips} from '../objects/cork.js';
import {mat} from './model.mjs';
const root=new T.Group();kiln(root,mat);
const cup=root.getObjectByName('stoneware').geometry;
const disc=root.getObjectByName('cork').geometry;
let seat=0,edge=100,low=100,footHigh=0,top=0,floor=0,stationary=0,scallop=0;
function sample(g,fn){
  const {position:p,uv}=g.attributes;
  for(let i=0;i<p.count;i++)
    fn(1000*p.getX(i),1000*p.getY(i),1000*p.getZ(i),uv.getX(i),uv.getY(i),i);
}
sample(cup,(x,y,z)=>{
  low=Math.min(low,y);
  if(y<=4.85001){
    edge=Math.min(edge,Math.hypot(x,z));footHigh=Math.max(footHigh,Math.hypot(x,z));seat++;
  }
  if(Math.hypot(x,z)>30.44)assert.ok(y>4.9);
});
const visible=new Set();
sample(disc,(x,y,z,r,h)=>{
  top=Math.max(top,y);floor=Math.min(floor,y);
  if(h===0)assert.equal(y,0);
  if(r<30.46&&h>4.849){assert.ok(Math.abs(y-4.85)<.00001);stationary++}
  if(h>4.849&&r>31||r>55){
    const v=chips(x,y,z);visible.add(v.id);
    if(h>4.849)scallop=Math.max(scallop,Math.abs(y-4.85));
  }
});
console.log({seat,edge,footHigh,low,top,floor,stationary,scallop,sites:visible.size});
assert.ok(seat>=220&&edge>28&&footHigh<30.42&&Math.abs(low-4.85)<.00001);
assert.ok(floor===0&&top<4.93&&stationary>6000);
