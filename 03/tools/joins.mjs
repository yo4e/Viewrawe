// Topological checks on the same indexed mesh used to bake and render.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {kiln} from '../objects/kiln.js';
export function check(g,chi){
  const {position:p,normal:n}=g.attributes;
  const e=new Map(),dups=[],I=g.index.array;
  let volume=0,area=0,sliver=0,reversed=0;
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),N=a.clone(),d=a.clone();
  for(let k=0;k<I.length;k+=3){
    for(let j=0;j<3;j++){
      const u=I[k+j],v=I[k+(j+1)%3];
      const key=Math.min(u,v)*p.count+Math.max(u,v);
      const list=e.get(key)??[];
      list.push(u<v?1:-1);e.set(key,list);
    }
    a.fromBufferAttribute(p,I[k]);b.fromBufferAttribute(p,I[k+1]);c.fromBufferAttribute(p,I[k+2]);
    volume+=a.dot(d.crossVectors(b,c))/6;
    d.crossVectors(b.sub(a),c.sub(a));
    area+=d.length()/2;
    if(d.lengthSq()<1e-24)sliver++;
    N.fromBufferAttribute(n,I[k]);
    N.add(a.fromBufferAttribute(n,I[k+1])).add(a.fromBufferAttribute(n,I[k+2]));
    if(N.dot(d)<0){reversed++;console.log(k, a.fromBufferAttribute(p,I[k]).multiplyScalar(1000).toArray().map(x=>x.toFixed(2)))}
  }
  for(const [id,l] of e)if(l.length!==2||l[0]+l[1]!==0)dups.push(id);
  const actual=p.count-e.size+I.length/3;
  const result={vertices:p.count,faces:I.length/3,open:dups.length,reversed,sliver,chi:actual,cc:+(volume*1e6).toFixed(2),cm2:+(area*1e4).toFixed(2)};
  console.log(result);
  assert.equal(dups.length,0);assert.equal(sliver,0);assert.equal(reversed,0);
  assert.equal(actual,chi);assert.ok(volume>0);return result;
}
const root=new T.Group();
kiln(root,(kind,color,o)=>new T.MeshStandardMaterial({color,...o}));
check(root.getObjectByName('stoneware').geometry,0);
check(root.getObjectByName('cork').geometry,2);
import {keyboard} from '../objects/keyboard.js';
const laptop=new T.Group();
const raw=(kind,color,o)=>new T.MeshStandardMaterial({color,...o});
keyboard(laptop,raw);
check(laptop.getObjectByName('keytop').geometry,2*78);
check(laptop.getObjectByName('well').geometry,2-2*78);
import {shell} from '../objects/computer.js';
check(shell(),2);
import {glass} from '../objects/lamp.js';
check(glass(),2);
