import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {vessel} from '../objects/vessel.js';
import {harvest,well} from '../objects/wheat.js';
import {mat} from './model.mjs';
import {check} from './solid.mjs';
import {hits,soup} from './overlap.mjs';
const {g,bottle}=vessel(new T.Group(),mat);
const stalks=harvest(g,mat);
g.updateWorldMatrix(true,true);
const bonded=new Map(),parts=[];
function bind(a,b,must=true){
  if(must)assert.ok(hits(a,b),a.name+' missing '+b.name);
  if(!bonded.has(a))bonded.set(a,new Set());
  bonded.get(a).add(b);
}
let count=0,third=0;
for(const {axis,stem,nodes,extra,sleeve} of stalks){
  bind(stem,axis);
  if(sleeve){bind(stem,sleeve);parts.push(sleeve)}
  parts.push(axis,stem,...extra);
  count+=nodes.length;third+=extra.length;
  for(const o of extra)bind(axis,o);
  for(const [i,halves] of nodes.entries()){
    for(const {lemma,glume,awn} of halves){
      bind(lemma,glume);bind(lemma,awn);bind(lemma,axis);
      bind(axis,glume,false);
      if(!i){bind(stem,lemma,false);bind(stem,glume,false)}
      parts.push(lemma,glume,awn);
    }
  }
}
console.log(count,'spikelets,',2*count+third,'florets,',third,'in third position');
const list=parts.map(o=>({o,box:soup(o).tree.box})).sort((a,b)=>a.box.min.y-b.box.min.y);
const errors=[];
for(const [i,{o,box}] of list.entries()){
  check(o.geometry,o.name.startsWith('Straw ')?0:2,true);
  if(hits(o,bottle))errors.push(o.name+' through bottle');
  for(let j=i+1;j<list.length;j++){
    const {o:p,box:q}=list[j];
    if(q.min.y>box.max.y)break;
    if(!q.intersectsBox(box)||bonded.get(o)?.has(p)||bonded.get(p)?.has(o))continue;
    if(hits(o,p))errors.push(o.name+' vs '+p.name);
  }
}
console.log(parts.length,'closed parts,',errors.length,'unintended overlaps',errors.slice(0,12));
assert.equal(errors.length,0);

// Bound the clearance from above by measuring the nearest point on
// the other surface to a vertex. Both directions include the lip roll.
function nearest(start,goal,low,high){
  let d=Infinity;
  const tri=new T.Triangle(),q=new T.Vector3();
  for(const p of soup(start).vertices)if(p.y>low&&p.y<high){
    function visit(cell){
      if(cell.box.distanceToPoint(p)>=d)return;
      if(cell.children)return cell.children.forEach(visit);
      for(const {a,b,c} of cell.tris){
        tri.set(a,b,c).closestPointToPoint(p,q);
        d=Math.min(d,q.distanceTo(p));
      }
    }
    visit(soup(goal).tree);
  }
  return d;
}
let i=0;
for(const {stem} of stalks){
  const centre=i===8;
  const minY=Math.min(...soup(stem).vertices.map(p=>p.y));
  const off=minY-g.position.y-well*.001;
  assert.ok(off>=0&&off<=.000033);
  const other=centre?stalks[7].stem:bottle;
  const lo=g.position.y+(centre?.081:.145);
  const hi=g.position.y+(centre?.121:.18);
  const bound=Math.min(nearest(stem,other,lo,hi),nearest(other,stem,lo,hi));
  console.log(i++,'base',Math.round(off*1e6),'µm, vertex distance to',other.name,Math.round(bound*1e6),'µm');
  assert.ok(bound>0&&bound<.000081);
}
