// The entire folded frame must fit, including both ends and both pins.
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {group} from '../forms.js';
import {flora} from '../objects/flora.js';
import {mat} from './model.mjs';
import {framing,views} from '../views.js';
const root=new T.Group();
flora(group(root,'Alpine flora',-831,770,-1136,.158),mat,true);
root.updateMatrixWorld(true);
const glasses=root.getObjectByName('Reading glasses');
assert.deepEqual(framing('folded',1.6),views.folded[1]);
const ranges=[];
for(const [w,h] of [[1200,750],[1440,900],[1366,768],[1024,768],[820,820],[768,1024],
                    [390,844],[375,812],[320,568],[360,880],[844,390]]){
  const [x,y,z,a,b,c,fov]=framing('folded',w/h);
  const camera=new T.PerspectiveCamera(fov,w/h,.0055,32);
  camera.position.set(x,y,z);camera.lookAt(a,b,c);camera.updateMatrixWorld();
  const p=new T.Vector3(),box=new T.Box3();
  let parts=0;
  glasses.traverse(o=>{
    if(!o.isMesh)return;
    const pts=o.geometry.attributes.position;
    parts++;
    for(let i=0;i<pts.count;i++)box.expandByPoint(p.fromBufferAttribute(pts,i).applyMatrix4(o.matrixWorld).project(camera));
  });
  assert.equal(parts,29);
  const {min,max}=box;
  const edge=.5*(1-Math.max(-min.x,-min.y,max.x,max.y));
  console.log(w,h,fov.toFixed(1),(edge*100).toFixed(1)+'%');
  assert(edge>.035&&min.z>-1&&max.z<1);
  ranges.push(edge);
}
console.log(ranges.length,'sizes, minimum margin',Math.min(...ranges));
