import * as T from '../../vendor/three.module.js';
import fs from 'node:fs';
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
export function model(){
  return room(mat,data('loom'),data('warp'));
}
