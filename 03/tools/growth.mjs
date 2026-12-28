import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {compile} from '../../src/cluster.js';
import {containers} from '../objects/pots.js';
import {pothos} from '../objects/pothos.js';
import {pilea} from '../objects/pilea.js';
import {growth} from '../growth.js';
const root=new T.Group(),[a,b]=containers(root,mat);
pothos(a,mat);pilea(b,mat);
let rings=0,nodes=0,deviation=0,seam=0,edges=0,length=0,shortest=999;
const histogram={};
const v=new T.Vector3(),u=v.clone(),q=v.clone();
for(const mesh of compile(root).filter(o=>o.material.userData.finish==='rib')){
  const list=growth(mesh.geometry);
  const {position:p,cane}=mesh.geometry.attributes;
  for(const s of list){
    const {start,n,kind}=s;
    nodes++;length+=s.length;
    histogram[kind]=(histogram[kind]||0)+1;
    for(let i=0;i<s.rings;i++){
      rings++;const j=start+i*n;
      v.set(0,0,0);
      for(let k=j;k<j+n;k++)v.add(q.fromBufferAttribute(p,k));
      v.divideScalar(n);
      if(i){
        const arc=cane.getZ(j)-cane.getZ(j-n);
        shortest=Math.min(shortest,arc);
        deviation=Math.max(deviation,Math.abs(1000*v.distanceTo(u)-arc));
      }
      u.copy(v);
      for(let k=0;k<n;k++){
        const r=j+k,t=j+(k+1)%n;
        const m=new T.Vector2().fromBufferAttribute(cane,r);
        const e=new T.Vector2().fromBufferAttribute(cane,t);
        const delta=Math.atan2(m.cross(e),m.dot(e));
        seam=Math.max(seam,Math.abs(delta-2*Math.PI/n));
        deviation=Math.max(deviation,Math.abs(cane.getW(r)-1000*v.distanceTo(q.fromBufferAttribute(p,r))));
        assert.ok(m.lerp(e,.5).length()>.9);
        assert.equal(cane.getZ(r),cane.getZ(j));
        edges++;
      }
    }
    const end=start+s.rings*n;
    assert.equal(cane.getZ(end),0);
    assert.equal(cane.getZ(end+1),cane.getZ(end-1));
  }
}
console.log({nodes,rings,edges,length,shortest,deviation,seam,histogram});
assert.ok(nodes===124&&shortest>0&&deviation<.00004&&seam<1.e-7);
