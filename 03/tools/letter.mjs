// Inspect the assembled packets, including pressure against the two
// different paper levels covered by the wax. No early assembly poses.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {papers} from '../objects/papers.js';
import {bindery} from '../objects/volumes.js';
import {patch,seatOn} from '../objects/pressure.js';
import {mat} from './model.mjs';
import {check} from './solid.mjs';
import {hits,selfCross,soup} from './overlap.mjs';
// Nearly coplanar walls can return an ill-conditioned ray parameter.
// Accept a candidate only after proving separation on a unit axis. The
// two additional in-plane families also work for coplanar triangles.
const clearance=[];
function separate(a,b){
  const triangle=q=>[q.a,q.b,q.c];
  const edges=t=>t.map((v,i)=>v.clone().sub(t[(i+1)%3]));
  const p=triangle(a),q=triangle(b),u=edges(p),v=edges(q);
  const A=u[0].clone().cross(u[1]),B=v[0].clone().cross(v[1]);
  const directions=[A,B,...u.flatMap(d=>v.map(e=>d.clone().cross(e))),
    ...u.map(d=>A.clone().cross(d)),...v.map(d=>B.clone().cross(d))];
  const gap=Math.max(...directions.map(d=>{
    d.normalize();
    const x=p.map(t=>d.dot(t)),y=q.map(t=>d.dot(t));
    return Math.max(Math.min(...x)-Math.max(...y),Math.min(...y)-Math.max(...x));
  }));
  clearance.push(gap*1000);return gap;
}
const parent=new T.Group(),lib=bindery(mat);
parent.position.set(-.29,.77,-1.558);
const pile=papers(parent,mat,lib);parent.updateMatrixWorld(true);
let pieces=0,constraints=0,near=0,pairs=0,faces=0;
const values=[],under=[],beads=[];
for(const g of pile.children){
  if(g.name!=='Paper stack')continue;
  const c=g.children;
  for(const [i,o] of c.entries()){
    const result=check(o.geometry,2,true);pieces++;faces+=result.faces;
    for(const [a,b] of selfCross(o,true)){
      const t=soup(o).tris;
      assert.ok(separate(t[a],t[b])>1e-8,o.name+' self-intersection');
    }
    if(!i)continue;
    const pair=o.name==='seal'?[c[i-2],c[i-1]]:[c[i-1]];
    for(const q of pair){assert.ok(!hits(o,q),o.name+' pierces '+q.name);pairs++}
    const prepared=patch(o,pair);
    // Test separation for all vertices of the clipped overlap polygons.
    const verify=seatOn(o,prepared,.005);
    assert.ok(verify.constraints>0&&verify.adjustments===0,o.name+' support gap');
    constraints+=verify.constraints;
    const p=new T.Vector3(),attr=o.geometry.attributes;
    const count=attr.position.count;
    const gaps=[];
    for(let k=0;k<count;k++){
      if(o.name==='seal'){
        beads.push(attr.uv.getX(k));
        if(attr.uv.getY(k)>.0161)continue;
      }else if(k>=o.geometry.userData.grid)continue;
      p.fromBufferAttribute(attr.position,k).applyMatrix4(o.matrixWorld).multiplyScalar(1000);
      const h=prepared.height(p);
      if(!Number.isFinite(h))continue;
      gaps.push(p.y-h);
    }
    const least=Math.min(...gaps);
    if(least<.013)near++;
    if(o.name==='seal')under.push(...gaps);
    else values.push(...gaps);
  }
}
function summary(values){
  values.sort((a,b)=>a-b);
  return [values.length,...[0,.05,.5,.95,1].map(p=>+values[Math.floor((values.length-1)*p)].toFixed(6))];
}
console.log({clearance:summary(clearance),pieces,faces,constraints,pairs,near,packets:summary(values),underside:summary(under),stamp:summary(beads)});
assert.equal(pieces,38);
assert.equal(near,34);
assert.ok(under[0]>=.005&&under.at(-1)<.37);
assert.ok(beads.at(-1)>.19);
