import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {computer,computerPose,glassPlane} from '../objects/computer.js';
import {mat} from './model.mjs';
import {hits,inside,soup} from './overlap.mjs';
import {check} from './solid.mjs';

const g=new T.Group();
computer(g,mat,new T.Texture());
g.updateMatrixWorld(true);
const items=[],freq={};
let pairs=0,near=0,triangles=0,bores=0;
g.traverse(o=>{
  if(!o.isMesh)return;
  const name=o.name||o.parent.name||'Body';
  freq[name]=(freq[name]||0)+1;
  const b=new T.Box3().setFromObject(o,true);
  const chi=name==='well'?2-2*78:name==='keytop'?156:o.userData.annular?0:2;
  if(chi===0)bores++;
  try{triangles+=check(o.geometry,chi,true).faces}
  catch(e){console.error('Invalid geometry',name);throw e}
  for(const other of items){
    pairs++;
    if(!b.intersectsBox(other.b))continue;
    near++;
    const d=name+' vs '+other.name;
    assert.ok(!hits(o,other.o),d+' intersection');
    // An entirely nested solid has no intersecting faces. Check one
    // witness for every piece, including the 78 disconnected key caps.
    for(const [p,q] of [[o,other.o],[other.o,o]]){
      if(p.name!=='keytop'){
        assert.ok(!inside(soup(p).vertices[0],q),d+' containment');continue;
      }
      for(const v of soup(p).vertices)if(q===o?b.containsPoint(v):other.b.containsPoint(v)){
        assert.ok(!inside(v,q),d+' cap containment');
      }
    }
  }
  items.push({o,name,b});
});
for(const [k,n] of Object.entries({'Gold contact':96,'Key plunger':78,'Home bar':2,
  'Socket':4,'Silicone':4,'Contact ring':3,'Saddle':2,'Pivot':1,'Lock indicator':1})){
  assert.equal(freq[k],n,k);
}
const mm=p=>p*1000;
const pair=(x,y)=>Math.abs(x-y)<.0002;
for(const {b,name} of items){
  if(name==='Silicone')assert.ok(pair(mm(b.min.y),0));
  if(name==='Saddle')assert.ok(pair(mm(b.min.y)-9.21,.006));
  if(name==='Pivot')assert.ok(pair(mm(b.getCenter(new T.Vector3()).y),computerPose.height));
}
const plane=glassPlane();
g.position.set(computerPose.x*.001,.77,computerPose.z*.001);
g.rotation.y=computerPose.yaw;g.updateMatrixWorld(true);
const lcd=g.getObjectByName('screen'),p=lcd.geometry.attributes.position;
let far=-Infinity;
for(let i=0;i<p.count;i++){
  const d=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(lcd.matrixWorld).sub(plane.origin);
  far=Math.max(far,d.dot(plane.normal));
}
assert.ok(pair(mm(far),0),'optical plane registered to the LCD');
console.log({meshes:items.length,solids:items.length+77,triangles,bores,pairs,near});
