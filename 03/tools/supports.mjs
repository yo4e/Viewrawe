import * as T from '../../vendor/three.module.js';
import {model} from './model.mjs';
import {hits} from './overlap.mjs';
import assert from 'node:assert/strict';
const root=model();
root.updateMatrixWorld(true);
const all=[];
root.traverse(o=>{
  if(o.isMesh){
    const box=new T.Box3().setFromObject(o,true);
    all.push({o,box});
  }
});
for(const label of ['Pilea','Pothos']){
  const g=root.getObjectByName(label),set=new Set();
  const bounds=new T.Box3().setFromObject(g,true).expandByScalar(.00061);
  g.traverse(o=>{if(o.isMesh)set.add(o)});
  const near=all.filter(({o,box})=>bounds.intersectsBox(box)&&!set.has(o));
  const dir=new T.Vector3(0,-1,0);
  const dish=g.getObjectByName('Saucer');
  let min=1,max=0;
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    const origin=g.localToWorld(new T.Vector3(.0435*Math.cos(a),.002,.0435*Math.sin(a)));
    const ray=new T.Raycaster(origin,dir.clone(),0,.006);
    const plane=ray.intersectObjects(near.map(k=>k.o),false)[0];
    ray.ray.origin.copy(plane.point).y-=.00014;ray.ray.direction.negate();
    const base=ray.intersectObject(dish,false)[0];
    const level=base.distance-.00014;
    min=Math.min(min,level);max=Math.max(max,level);
  }
  console.log(label,'saucer support, µm',Math.round(min*1e6),Math.round(max*1e6));
  assert.ok(min>=0&&max<=.0001);
  let count=0;
  for(const p of set){
    const span=new T.Box3().setFromObject(p,true);
    for(const {o,box} of near)if(span.intersectsBox(box)&&hits(p,o)){
      console.log(p.name,'against',o.name,o.parent.name);count++;
    }
  }
  console.log(label,set.size,'parts checked against',near.length,'neighbours,',count,'collisions');
  assert.equal(count,0);
}
