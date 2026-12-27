import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {casements} from '../objects/sash.js';
import {plaster} from '../objects/shell.js';
import {timbers} from '../objects/timber.js';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
const raw=(kind,color,params)=>new T.MeshStandardMaterial({color,...params});
const root=new T.Group(),walls=plaster(root,raw);
const {products}=timbers(root,raw);
for(const {g,panes} of casements(root,raw)){
  const fixtures=[];
  assert.equal(panes.length,4);
  g.traverse(o=>{if(o.isMesh)fixtures.push(o)});
  let intersections=0;
  for(const [j,o] of fixtures.entries()){
    try{
      if(o.geometry.type==='BufferGeometry')check(o.geometry,2,true);
    }catch(e){console.error(o.name);throw e}
    for(const a of [...fixtures.slice(j+1),...walls,...products.map(t=>t.body)]){
      if(!hits(o,a))continue;
      console.error(o.name,'against',a.name);intersections++;
    }
  }
  console.log(g.name,fixtures.length,'pieces',intersections,'intersections');
  assert.equal(intersections,0);
}


// Regression for a fold in the meadow below the horizon. The sampled
// vertical tangent must increase, not just stay within the panorama.
for(const z of [.095,.41,1,1.21,1.64,2.17,2.67]){
  const h=Math.max(3.1,z+3.76);
  let last=-1;
  for(let i=0;i<=10000;i++){
    const t=i*.001,x=Math.max(0,t-.082),a=1.74/h;
    const q=Math.min(t,.082)+x*((1-a)*.171/(.171+x)+a);
    assert(q>last);last=q;
  }
}
