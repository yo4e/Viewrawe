import * as T from '../../vendor/three.module.js';
import {check} from './solid.mjs';
import {hits,selfCross} from './overlap.mjs';
import {containers} from '../objects/pots.js';
import {fracture} from '../fracture.js';
import {mat} from './model.mjs';
import assert from 'node:assert/strict';
const pots=containers(new T.Group(),mat);
let failures=0;
for(const p of pots){
  const [,pot,bed,g]=p.children,particles=g.userData.grains;
  const extra=fracture(g.geometry);
  console.log(p.name,extra);
  const seated=new Set(hits(g,bed,true).map(i=>particles.findIndex(q=>q[3]*4>i)));
  console.log(seated.size,particles.length);
  if(seated.size!==particles.length||hits(g,pot)||selfCross(g))failures++;
  try{check(g.geometry,2*particles.length)}catch(e){failures++}
}
assert.equal(failures,0);
