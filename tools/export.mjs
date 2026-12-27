/** Binary interchange for the offline irradiance baker. All geometry in metres. */
import * as T from '../vendor/three.module.js';
import {study} from '../src/study.js';
import {compile} from '../src/cluster.js';
import fs from 'node:fs';
function mat(kind,color,options={}) {
  return new T.MeshStandardMaterial({color,...options});
}
const groups=compile(study(mat));
const file=fs.openSync(process.argv[2],'w');
let count=0,tri=0;
function put(a){fs.writeSync(file,a)}
put(new Uint32Array([groups.length]));
for(const {geometry:g,material:m} of groups){
  const n=g.attributes.position.count,t=g.index.count/3;
  count+=n;tri+=t;
  put(new Uint32Array([n,t,m.transparent?1:0]));
  put(new Float32Array(m.color.toArray()));
  put(g.attributes.position.array);put(g.attributes.normal.array);
  put(new Uint32Array(g.index.array));
}
fs.closeSync(file);
console.log({batches:groups.length,vertices:count,triangles:tri});
