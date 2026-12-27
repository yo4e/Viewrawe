import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {entry} from '../objects/entry.js';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
import {skirting} from '../objects/shell.js';
import {casements} from '../objects/sash.js';
const raw=(kind,color,p)=>new T.MeshStandardMaterial({color,...p});
const root=new T.Group();
skirting(root,raw);casements(root,raw);
const parts=[],building=[];
root.traverse(o=>{if(o.isMesh&&o.parent.name!=='Double casement')building.push(o)});
const g=entry(root,raw);
g.traverse(o=>{if(o.isMesh)parts.push(o)});
let count=0,n=0;
for(const [i,o] of parts.entries()){
  if(o.geometry.type==='BufferGeometry'){
    try{check(o.geometry,['Keyhole plate','Lock stile','Knuckle'].includes(o.name)?0:2,true);n++}
    catch(e){console.log(o.name,i);throw e}
  }
  for(const b of [...parts.slice(i+1),...building]){
    if(hits(o,b)){
      console.log(i,o.name,'against',parts.indexOf(b),b.name);count++;
    }
  }
}
console.log({parts:parts.length,solids:n,count});
assert.equal(count,0);

// Five rays traverse the brass and timber. A neighbouring one lands on
// the escutcheon. Stop at the actual shallow interior of the blind lock.
const door=g.getObjectByName('Door leaf');
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1),0,.14);
g.updateMatrixWorld(true);
for(const [x,y] of [[244,906],[244,914],[244,893],[240,911],[248,911],[257,907]]){
  ray.ray.origin.set(x*.001,y*.001,2.031);
  const hits=ray.intersectObject(door,true);
  if(x===257)assert.equal(hits[0]?.object.name,'Keyhole plate');
  else assert.equal(hits.length,0);
}
