import assert from 'node:assert/strict';
import {model} from './model.mjs';
import {check} from './solid.mjs';
import {fair} from '../objects/turning.js';
import {rnd} from '../forms.js';

const r=rnd(404149);
let tested=0;
for(let k=0;k<1000;k++){
  let t=0;
  const reference=Array.from({length:11},()=>[t+=.134+32*r()**2,6+19*r()]);
  const fine=fair(reference);
  assert.ok(reference.every(v=>fine.includes(v)));
  let j=1;
  for(let i=1;i<fine.length;i++){
    const [a,b]=fine[i-1],[x,y]=fine[i];
    if(x>reference[j][0])j++;
    assert.ok(a<x);
    const end=reference[j][1];
    assert.ok((y-b)*(end-y)>=-1.e-10);
    tested++;
  }
}
const root=model();
let count=0,checked=0,before=0,after=0,oldRows=0,rows=0;
root.traverse(o=>{
  const stats=o.userData.turning;
  if(!stats&&!['Front post','Stretcher','Baluster','Cross stay','Tulip foot'].includes(o.name))return;
  if(o.isMesh){check(o.geometry,2,true);checked++}
  if(!stats)return;
  before=Math.max(before,stats.before);after=Math.max(after,stats.after);
  oldRows+=stats.oldRows;rows+=stats.rows;count++;
});
console.log({tested,count,checked,before,after,oldRows,rows});
assert.ok(after<=.023);assert.equal(count,6);
assert.ok(rows>oldRows&&checked>=22);
