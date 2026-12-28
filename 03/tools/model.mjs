import * as T from '../../vendor/three.module.js';
import fs from 'node:fs';
import {margin} from '../margin.js';
import {compile} from '../../src/cluster.js';
import {room} from '../scene.js';
export const mat=(kind,color,options={})=>{
  const m=new T.MeshStandardMaterial({color,...options});
  m.userData.kind=kind;
  return m;
};
export function data(name){
  const b=fs.readFileSync(new URL('../'+name+'.bin',import.meta.url));
  return new Int16Array(b.buffer,b.byteOffset,b.byteLength/2);
}
export function model(roots,fold,rehung){
  return room(mat,data('loom'),data('warp'),{},roots,fold,rehung);
}

// Picking and visibility must use the final surface, even when its
// emission or incident light was sampled on a coarser set of vertices.
export function visibleModel(){
  const groups=compile(model());
  if(!process.argv.includes('--control')){
    for(const o of groups)if(['cordate','peltate'].includes(o.material.userData.finish))margin(o.geometry);
  }
  return groups;
}
