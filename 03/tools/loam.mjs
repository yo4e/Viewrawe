import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {containers} from '../objects/pots.js';
import {mat} from './model.mjs';
import {pilea} from '../objects/pilea.js';
import {pothos} from '../objects/pothos.js';
import {augment} from '../augment.js';
import {loam} from '../objects/loam.js';
import {hits,selfCross} from './overlap.mjs';
import {check} from './solid.mjs';
const root=new T.Group(),pots=containers(root,mat);
pothos(pots[0],mat);pilea(pots[1],mat);
console.time('generation');
const mulch=process.argv.includes('--control')?loam(root,mat):augment(root,mat);
console.timeEnd('generation');
const failures=[];
for(const [k,p] of pots.entries()){
  const o=mulch.children[k].children[0],bed=p.getObjectByName('Soil bed');
  const {grains,totals}=o.userData;
  console.log(p.name,grains.length,totals);
  try{check(o.geometry,grains.length*2)}catch(e){failures.push('orientation '+k)}
  const part=i=>{
    let a=0,b=grains.length;
    while(a<b){const m=(a+b)>>1;if(grains[m]>i)b=m;else a=m+1}
    return a;
  };
  const seated=new Set(hits(o,bed,true).map(part));
  const missed=grains.map((_,i)=>i).filter(i=>!seated.has(i));
  if(missed.length)failures.push(['missed',k,missed.length,missed.slice(0,8)]);
  const self=selfCross(o,true);
  if(self.length)failures.push(['collisions',k,self.length,self.slice(0,2)]);
  const bounds=new T.Box3().setFromObject(o,true);
  for(const m of p.children)if(m!==bed&&m.isMesh){
    if(!bounds.intersectsBox(new T.Box3().setFromObject(m,true)))continue;
    if(hits(o,m))failures.push(['contact',k,m.name]);
  }
}
console.log(failures);
assert.equal(failures.length,0);
