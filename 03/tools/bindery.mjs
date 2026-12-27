// The actual editions and bindings on the shelves, including tilted
// volumes, the one over the letters, and the five separate piles.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {mat} from './model.mjs';
import {bindery} from '../objects/volumes.js';
import {library,pigeonholes} from '../objects/archive.js';
import {papers} from '../objects/papers.js';
import {soup,inside,selfCross,hits,separation} from './overlap.mjs';
import {check} from './solid.mjs';
const root=new T.Group(),desk=new T.Group(),lib=bindery(mat);
root.add(desk);desk.position.set(-.29,.77,-1.558);
library(root,mat,lib);pigeonholes(desk,mat,lib);papers(desk,mat,lib);
root.updateMatrixWorld(true);
const books=[];
root.traverse(o=>{if(o.name.startsWith('Volume '))books.push(o)});
let pieces=0,tris=0,comparisons=0,contacts=0,near=0;
const uncertain=[],pairs=[],errors=[],gaps=[];
for(const b of books){
  const [w,h,d]=b.userData.bound;
  assert.equal(b.children.length,6);
  for(const [i,o] of b.children.entries()){
    const s=check(o.geometry,2,true);
    if(i===4&&s.faces>1000)near++;
    pieces++;tris+=s.faces;
    const {tris:faces,vertices}=soup(o);
    for(const [a,c] of selfCross(o,true)){
      const gap=1000*separation(faces[a],faces[c]);uncertain.push(gap);
      if(gap<1e-5)errors.push([b.name,i,gap,a,c]);
    }
    for(const [j,q] of b.children.entries())if(i<j){
      comparisons++;
      if(hits(o,q)||inside(vertices[0],q)||inside(soup(q).vertices[0],o)){
        pairs.push([b.name,i,j]);
      }
    }
  }
  // In local coordinates the straight shoulder of the leather meets
  // each board below a millimetre from its corner radius.
  const [spine,l,r]=b.children;
  for(const side of [l,r]){
    const sign=Math.sign(side.position.x);
    const x=sign*(w*.5-1.25)*.001;
    for(const amount of [.029,.37,.72,.967]){
      const line=new T.Ray(new T.Vector3(x,.001*h*amount,0),new T.Vector3(0,0,-1));
      function along(o){
        const g=o.geometry,p=g.attributes.position;
        const a=new T.Vector3(),c=a.clone(),d=a.clone(),point=a.clone(),depth=[];
        for(let j=0;j<g.index.count;j+=3){
          a.fromBufferAttribute(p,g.index.getX(j)).add(o.position);
          c.fromBufferAttribute(p,g.index.getX(j+1)).add(o.position);
          d.fromBufferAttribute(p,g.index.getX(j+2)).add(o.position);
          if(line.intersectTriangle(a,c,d,false,point))depth.push(-point.z*1000);
        }
        return depth;
      }
      const mm=Math.min(...along(side))-Math.max(...along(spine));
      gaps.push(mm);assert.ok(mm>.009&&mm<.033,'shoulder distance '+mm);contacts++;
    }
  }
}
console.log({volumes:books.length,near,pieces,tris,comparisons,contacts,uncertain:uncertain.length,
  min:Math.min(...gaps),max:Math.max(...gaps),separationMM:Math.min(...uncertain),errors:errors.slice(0,6),pairs:pairs.slice(0,8)});
assert.equal(books.length,79);assert.equal(near,14);
assert.equal(errors.length,0);assert.equal(pairs.length,0);
