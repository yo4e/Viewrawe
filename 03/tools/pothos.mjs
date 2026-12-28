import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {containers} from '../objects/pots.js';
import {pothos} from '../objects/pothos.js';
import {casements} from '../objects/sash.js';
import {margin} from '../margin.js';
import {check} from './solid.mjs';
import {hits,soup,inside} from './overlap.mjs';
import assert from 'node:assert/strict';
const root=new T.Group(),g=containers(root,mat)[0];
const [dish,pot,earth]=g.children;
const window=casements(root,mat)[0];
const parts=[dish,pot,earth],fail=[];
window.g.traverse(o=>{if(o.isMesh)parts.push(o)});
const {stems,joints,roots}=pothos(g,mat);root.updateMatrixWorld(true);
if(!process.argv.includes('--control'))for(const {blade} of joints){
  blade.geometry.applyMatrix4(blade.matrixWorld);
  margin(blade.geometry);
  blade.geometry.applyMatrix4(blade.matrixWorld.clone().invert());
}
function solid(o){
  try{check(o.geometry,2,true)}
  catch(e){console.log(o.name,e.message);fail.push(o.name)}
}
for(const branch of stems){
  solid(branch);
  if(!hits(branch,earth))fail.push(branch.name+' detached');
  for(const other of parts)if(other!==earth&&hits(branch,other))fail.push(branch.name+' vs '+other.name);
  parts.push(branch);
}
for(const {stem,blade,main,id} of joints){
  solid(stem);solid(blade);
  const p=soup(stem).vertices;
  if(p.slice(0,16).some(v=>!inside(v,main))||p.slice(-18,-2).some(v=>!inside(v,blade)))fail.push(id+' exposed');
  if(!hits(stem,main)||!hits(stem,blade))fail.push(id+' unattached');
  for(const other of parts){
    if(hits(blade,other))fail.push(blade.name+' vs '+other.name);
    if(main!==other&&hits(stem,other))fail.push(stem.name+' vs '+other.name);
  }
  parts.push(stem,blade);
}
for(const {root,main} of roots){
  solid(root);
  if(!hits(root,main))fail.push(root.name+' detached');
  for(const b of parts)if(b!==main&&hits(root,b))fail.push(root.name+' vs '+b.name);
  parts.push(root);
}
console.log(joints.length,'leaves, problems:',fail);assert.equal(fail.length,0);
