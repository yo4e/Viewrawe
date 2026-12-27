// Probe the routed flex in world space, including its masked ends.
// No nominal desk/floor heights are used for the contact measurements.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {model} from './model.mjs';
import {soup,hits} from './overlap.mjs';
import {heights} from './sole.mjs';
import {check} from './solid.mjs';
const scene=model(),cord=scene.getObjectByName('braid');
const area=o=>new T.Box3().setFromObject(o,true);
const b=area(cord),collisions=[],surfaces=[];
const outlet=scene.getObjectByName('Outlet plate');
const back=scene.getObjectByName('Ogee 0');
let neighbours=0;
scene.traverse(o=>{
  if(!o.isMesh||o===cord||!b.intersectsBox(area(o)))return;
  neighbours++;
  if(hits(cord,o))collisions.push([o.name,o.parent.name]);
  if(o.material.userData.desk||o.material.userData.finish==='oak')surfaces.push(o);
});
assert.deepEqual(collisions,[]);
const plate=area(outlet);
assert.equal(hits(outlet,back),false);
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1));
const gaps=[];
for(const x of [plate.min.x+.007,(plate.min.x+plate.max.x)/2,plate.max.x-.007])
  for(const y of [plate.min.y+.008,(plate.min.y+plate.max.y)/2,plate.max.y-.008]){
    ray.ray.origin.set(x,y,plate.min.z);
    const [hit]=ray.intersectObject(back,false);
    gaps.push(hit.distance*1000);
  }
assert.ok(Math.max(...gaps)<.01);
for(const [name,chi] of [['Grommet',0],['Spinning',2],['Strain relief',0],['Bezel',0],['Plug',2]]){
  check(scene.getObjectByName(name).geometry,chi,true);
}
for(const [a,b] of [['Grommet','Spinning'],['Strain relief','Plug'],['Bezel','Plug']]){
  assert.equal(hits(scene.getObjectByName(a),scene.getObjectByName(b)),false);
}
const top=heights(surfaces);
let desk=Infinity,floor=Infinity;
const vertices=soup(cord).vertices;
for(const v of vertices){
  const h=v.y*1000,q=h-top(v.x*1000,v.z*1000,null,h+6);
  if(h>766)desk=Math.min(desk,q);
  if(h<50)floor=Math.min(floor,q);
}
assert.ok(desk>=0&&desk<.05&&floor>=0&&floor<.1);
console.log({neighbours,cordVertices:vertices.length,closestMM:{desk,floor},outletMM:Math.max(...gaps)});
