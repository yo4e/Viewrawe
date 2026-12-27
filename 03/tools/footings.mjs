import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {model} from './model.mjs';
import {hits,soup} from './overlap.mjs';
import {check} from './solid.mjs';
import {heights} from './sole.mjs';

const room=model();
const frame=room.getObjectByName('Waxed oak');
const oak=frame.children.filter(o=>o.name.startsWith('Floorboard'));
const rug=room.getObjectByName('Pile');
const floor=heights(oak,17),yarn=heights([rug],14);
let sets=0;
const near=[],press=[],enter=[];
function gap(top,bottom){
  assert.equal(hits(top,bottom),false);
  const support=heights([bottom],9);
  const pv=soup(top).vertices;
  const y0=Math.min(...pv.map(p=>p.y*1000));
  const di=[];
  const low=pv.filter(p=>1000*p.y<y0+.001);
  const first=new T.Box3().setFromPoints(low).getCenter(new T.Vector3());
  // Only the contact patch, not the rolled, overhanging outer edge.
  for(let i=0;i<36;i++){
    const x=first.x*1000+11*Math.cos(i*Math.PI/18);
    const z=first.z*1000+11*Math.sin(i*Math.PI/18);
    const v=support(x,z,null,y0+.003);
    assert.ok(Number.isFinite(v));di.push(y0-v);
  }
  assert.equal(di.length,36);
  near.push(...di);
}
const rests=[];
for(const name of ['Writing chair','Fireside chair']){
  const group=room.getObjectByName(name);
  const all=group.children;
  const legs=all.filter(o=>['Front post','Back post','Tulip foot'].includes(o.name));
  for(const [i,base] of all.entries()){
    if(!['Felt','Glide'].includes(base.name))continue;
    const shoe=all[i+1];
    const centre=new T.Box3().setFromObject(base,true).getCenter(new T.Vector3());
    const leg=legs.find(o=>{
      const p=soup(o).vertices.filter(v=>v.y<.025);
      return p.length&&new T.Box3().setFromPoints(p).getCenter(new T.Vector3()).distanceTo(centre)<.03;
    });
    assert.ok(leg);
    console.log(base.name,shoe.name,leg.name);
    for(const o of [base,shoe])check(o.geometry,2,true);
    gap(leg,shoe);gap(shoe,base);sets++;
    if(base.geometry.userData.stockHeight){rests.push(base);continue}
    const attr=base.geometry.attributes.uv;
    for(const [k,p] of soup(base).vertices.entries()){
      if(attr.getX(k)!==0)continue;
      press.push(yarn(p.x*1000,p.z*1000)-p.y*1000);
    }
  }
}
const d=rests[0];
const uv=d.geometry.attributes.uv;
for(const {a,b,c,i} of soup(d).tris){
  const id=d.geometry.index.array;
  if(uv.getX(id[3*i])||uv.getX(id[3*i+1])||uv.getX(id[3*i+2]))continue;
  for(let j=0;j<=6;j++)for(let k=0;k<=6-j;k++){
    const p=a.clone().multiplyScalar(1-(j+k)/6).addScaledVector(b,j/6).addScaledVector(c,k/6);
    const test=floor(1000*p.x,1000*p.z);
    if(isFinite(test))enter.push(p.y*1000-test);
  }
}
function table(data){
  const sorted=data.slice().sort((a,b)=>a-b);
  console.log(sorted.length,[0,.05,.5,.95,1].map(t=>+sorted[Math.round(t*(sorted.length-1))].toFixed(5)));
}
console.log('Interruptions');table(near);table(press);table(enter);
const box=new T.Box3().setFromObject(d,true);
const cuts=oak.filter(o=>new T.Box3().setFromObject(o,true).intersectsBox(box)&&hits(d,o));
console.log('board intersections',cuts.length);
assert.equal(sets,8);
assert.equal(rests.length,1);
assert.ok(near.every(v=>v>.001&&v<.012));
assert.ok(press.every(v=>v>0&&v<1));
assert.ok(enter.length>30000&&Math.min(...enter)>.005&&Math.max(...enter)<1.5);
assert.equal(cuts.length,0);
console.log(d.geometry.userData.bearing);
