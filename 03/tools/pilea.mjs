import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {containers} from '../objects/pots.js';
import {pilea} from '../objects/pilea.js';
import {margin} from '../margin.js';
import {check} from './solid.mjs';
import {hits,soup,inside} from './overlap.mjs';
import assert from 'node:assert/strict';
const root=new T.Group(),g=containers(root,mat)[1];
const [dish,pot,earth]=g.children;
const {main,joints,stipules,scars}=pilea(g,mat);root.updateMatrixWorld(true);
const fail=[];
if(!process.argv.includes('--control'))for(const {blade} of joints){
  blade.geometry.applyMatrix4(blade.matrixWorld);
  margin(blade.geometry);
  blade.geometry.applyMatrix4(blade.matrixWorld.clone().invert());
}
function solid(o){
  try{check(o.geometry,2,true)}
  catch(e){console.log(o.name,e.message);fail.push(o.name)}
}
solid(main);
assert.ok(hits(main,earth));
for(const [i,{stem,blade}] of joints.entries()){
  solid(stem);solid(blade);
  const vertices=soup(stem).vertices;
  if(vertices.slice(0,13).some(p=>!inside(p,main))||vertices.slice(-15,-2).some(p=>!inside(p,blade)))fail.push(i+" exposed rim");
  if(!inside(vertices.at(-2),main)||!inside(vertices.at(-1),blade))fail.push(i+" uncovered centre");
  if(!hits(stem,main)||!hits(stem,blade))fail.push(i+' disconnected from '+(!hits(stem,main)?'trunk':'leaf'));
  let low=1,top=0;
  for(const p of soup(blade).vertices){
    low=Math.min(low,p.y-.8255);
    top=Math.max(top,p.y+1.1*Math.abs(p.x)-3.062);
  }
  if(low<.006||top>.0001)fail.push(i+' against roof or board, clearance mm '+(low*1000).toFixed(2)+', '+(top*1000).toFixed(2));
  const previous=joints.slice(0,i).flatMap(j=>[j.blade,j.stem]);
  for(const a of [stem,blade])for(const b of [...previous,dish,pot,earth,...(a===blade?[main]:[])]){
    if(hits(a,b))fail.push(a.name+' vs '+b.name);
  }
}
const extras=[...stipules,...scars];
for(const [i,o] of extras.entries()){
  solid(o);
  if(!hits(o,main))fail.push(o.name+' detached');
  for(const b of [...extras.slice(i+1),...joints.map(j=>j.blade)])if(hits(b,o))fail.push(o.name+' vs '+b.name);
  for(const [k,j] of joints.entries())if(i>=stipules.length||Math.floor(i/2)!==k)if(hits(j.stem,o))fail.push(o.name+' vs '+j.stem.name);
}
console.log(joints.length+' articulated blades',fail);assert.equal(fail.length,0);
