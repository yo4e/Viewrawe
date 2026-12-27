import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
import {pictures} from '../objects/herbarium.js';
import {plaster} from '../objects/shell.js';
import {casements} from '../objects/sash.js';
import {entry} from '../objects/entry.js';
const raw=(kind,color,p)=>new T.MeshStandardMaterial({color,...p});
const root=new T.Group();
plaster(root,raw);casements(root,raw);entry(root,raw);
const building=[];
root.traverse(o=>{if(o.isMesh)building.push(o)});
for(const g of pictures(root,raw)){
  g.updateWorldMatrix(true,true);
  let count=0;
  for(const [i,o] of g.children.entries()){
    if(o.geometry.type==='BufferGeometry')check(o.geometry,o.name==='Window mat'?0:2,true);
    for(const b of [...g.children.slice(i+1),...building]){
      if(hits(o,b)){
        console.log(i,o.name,'against',g.children.indexOf(b),b.name);count++;
      }
    }
  }
  const sheet=g.getObjectByName('Herbarium sheet'),glass=g.getObjectByName('Glazing');
  const gap=1000*(glass.position.z-sheet.position.z);
  console.log(g.name,g.children.length,'gap',gap.toFixed(2),'mm, intersections',count);
  assert.ok(gap>4&&gap<5);
  assert.equal(count,0);
}
