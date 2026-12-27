// Test the joins even when separate charts/materials intentionally duplicate
// a 3D vertex. Weld only by position. UV and normal splits are preserved.
import * as T from '../../vendor/three.module.js';
import {book} from '../book.js';
import {pencil} from '../pencil.js';
import {eraser} from '../eraser.js';
import assert from 'node:assert/strict';

const root=new T.Group(),mat=(k,color,o)=>new T.MeshStandardMaterial({color,...o});
const height=book(root,mat);
const leaves=root.children.filter(o=>o.material.userData.writingSurface);
const get=(name,index)=>root.children.filter(o=>o.name===name)[index];
function shell(name,parts){
  const vertices=new Map(),edges=new Map();
  let faces=0;
  for(const {geometry:g} of parts){
    const p=g.attributes.position;
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
    const ids=Array.from({length:p.count},(_,i)=>{
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e9)).join(',');
      if(!vertices.has(key))vertices.set(key,vertices.size);
      return vertices.get(key);
    });
    const I=g.index.array,tri=new T.Triangle();
    for(let i=0;i<I.length;i+=3){
      tri.setFromAttributeAndIndices(p,I[i],I[i+1],I[i+2]);
      assert(tri.getArea()>1e-15,name+' degenerate triangle');
      for(let j=0;j<3;j++){
        const a=ids[I[i+j]],b=ids[I[i+(j+1)%3]];
        const key=Math.min(a,b)*1e6+Math.max(a,b);
        const value=edges.get(key)||0;
        edges.set(key,value+(a<b?1:4));
      }
      faces++;
    }
  }
  assert(vertices.size<1e6);
  // Exactly two opposite half edges. Euler characteristic of one solid.
  assert.equal(edges.size*2,faces*3);
  for(const edge of edges.values())assert.equal(edge,5,name+' open or reversed edge');
  assert.equal(vertices.size-edges.size+faces,2,name);
  console.log(name,{vertices:vertices.size,edges:edges.size,faces});
}
for(let j=0;j<3;j++){
  const top=j===0?leaves:[get('Flyleaf',j-1),get('Flyleaf',j+2)];
  shell('Sheet '+(j+1),[...top,get('Verso',j),get('Verso',j+3),get('Cut edge',j),get('Cut edge',j+3)]);
}
for(let i=0;i<4;i++)shell('Board '+(i+1),[get('Bookcloth',i)]);
const ray=new T.Raycaster();
let maxError=0;
function sample(x,z){
  ray.set(new T.Vector3(x/1000,.024,z/1000),new T.Vector3(0,-1,0));
  const h=ray.intersectObjects(leaves,false)[0];
  assert(h);
  maxError=Math.max(maxError,Math.abs(height(x,z)-h.point.y*1000));
}
for(let i=0;i<327;i++)sample(46+64*i/326,83-164*i/326);
for(let i=0;i<510;i++)sample(-132+264*((i*.3819661)%1),-103.93+207.86*((i*.814375)%1));
assert(maxError<.0001);
console.log('Max error at 837 support queries (mm)',maxError);
shell('2B',pencil(root,mat,height).children);
shell('Eraser',eraser(new T.Group(),mat).children);
