// Independent, small export of the two pots only. The local solver must
// find these *whole groups* in the full room, in the same binary format.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {mat} from './model.mjs';
import {containers} from '../objects/pots.js';
import {pothos} from '../objects/pothos.js';
import {pilea} from '../objects/pilea.js';
import {augment} from '../augment.js';

function pots(revised){
  const root=new T.Group(), [a,b]=containers(root,mat,revised);
  pilea(b,mat,undefined,revised);pothos(a,mat);
  if(revised)augment(root,mat);
  return compile(root).map(({geometry:g,material:m})=>{
    const data=m.userData;
    const p=g.attributes.position,n=p.count,triangles=g.index.count/3;
    const pot=g.boundingBox.max.x<0?'pilea':'pothos';
    if(!['soil','loam','rib'].includes(data.finish))return null;
    assert(data.fine&&data.kind!=='metal');
    const hash=createHash('sha256');
    for(const array of [
      new Uint32Array([n,triangles,6]),
      new Float32Array(new T.Color(data.albedo).toArray()),
      p.array,g.attributes.normal.array,new Uint32Array(g.index.array)
    ]) hash.update(array);
    const patch={pot,material:data.finish,n,triangles,sha256:hash.digest('hex')};
    if(data.finish==='soil'){
      let a=0,end=n;
      const uv=g.attributes.uv;
      while(a<end&&uv.getY(a)<.1)a++;
      while(end>a&&uv.getX(end-1)>0)end--;
      for(let j=a;j<end;j++)assert(uv.getX(j)===0&&uv.getY(j)>.1);
      patch.top=[a,end];
    }
    return patch;
  }).filter(Boolean);
}
const before=pots(false),after=pots(true);
const unique=(a,b)=>a.filter(section=>!b.some(older=>older.sha256===section.sha256));
const removed=unique(before,after),inserted=unique(after,before);
const ordered=list=>list.map(({pot,material})=>pot+'/'+material).sort();
assert.deepEqual(ordered(removed),['pilea/rib','pilea/soil','pothos/soil']);
assert.deepEqual(ordered(inserted),['pilea/loam','pilea/rib','pilea/soil','pothos/loam','pothos/soil']);
const record={removed,inserted};
const path=new URL('./roots.json',import.meta.url);
if(process.argv.includes('--record'))writeFileSync(path,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
else assert.deepEqual(record,JSON.parse(readFileSync(path,'utf8')));
console.table([...removed,...inserted].map(({pot,material,n,triangles,top})=>({pot,material,n,triangles,top})));
