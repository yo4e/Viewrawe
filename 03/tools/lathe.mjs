// The assembled scene is tested, including each fitted disc after pressure.
import * as T from '../../vendor/three.module.js';
import {model} from './model.mjs';
import {check} from './solid.mjs';
import {hits,soup,inside} from './overlap.mjs';
import {heights} from './sole.mjs';
import assert from 'node:assert/strict';

const root=model();
const oak=root.getObjectByName('Waxed oak').children.filter(o=>/^(Floorboard|Clouts)/.test(o.name));
const bounds=o=>new T.Box3().setFromObject(o,true);
const floor=heights(oak,17),boxes=oak.map(bounds);
const pads=root.getObjectsByProperty('name','Underlay');
const clearance=[],join=[],easing=[],log={constraints:0,adjustments:0,solids:0,cycles:0,intersections:0};
function report(name,data){
  data.sort((a,b)=>a-b);
  console.log(name,data.length,[0,.01,.25,.5,.75,.99,1].map(v=>+data[Math.round((data.length-1)*v)].toFixed(6)));
}
function test(o,genus=0){
  check(o.geometry,2-2*genus,true);
  log.solids++;
}
function meet(m,o){
  const n=bounds(m);
  assert.ok(!hits(m,o),[m.name,o.name].join(' / '));
  assert.equal(inside(n.getCenter(new T.Vector3()),o),false);
  const top=heights([o],7);
  const u=n.getCenter(new T.Vector3());
  for(let k=0;k<48;k++){
    const a=k*Math.PI/24;
    const y=top(1000*u.x+13*Math.cos(a),1000*u.z+13*Math.sin(a),null,1000*n.min.y+.02);
    join.push(n.min.y*1000-y);
  }
}
for(const d of pads){
  const l=d.parent.children,index=l.indexOf(d),spindle=d.parent.name==='Turned leg';
  const foot=l[index+(spindle?2:1)];
  console.log(d.parent.name,foot.name);
  test(d);test(foot);
  meet(foot,d);
  if(spindle){
    const leg=l[index+1],band=l[index+3];
    test(leg);test(band,1);log.cycles++;
    meet(leg,foot);
    assert.ok(!hits(leg,band));
    for(let k=0;k<48;k++){
      const a=k*Math.PI/24;
      const dir=new T.Vector3(Math.cos(a),0,Math.sin(a));
      const ray=new T.Raycaster(leg.localToWorld(new T.Vector3(0,.449,0)),dir,0,.05);
      const hit=ray.intersectObject(band,false)[0];
      easing.push(hit.distance*1000-28.81);
    }
  }else{
    const top=bounds(foot),beam=l.filter(v=>v.isMesh&&v!==foot&&bounds(v).clone()
        .expandByScalar(.00002).intersectsBox(top)&&bounds(v).min.y>top.min.y+.0001);
    assert.equal(beam.length,1);
    assert.equal(hits(beam[0],foot),false);
    join.push((bounds(beam[0]).min.y-top.max.y)*1000);
  }
  const box=bounds(d);
  for(const [i,o] of oak.entries())if(box.intersectsBox(boxes[i])&&hits(o,d))log.intersections++;
  const {index:I,attributes:{uv},userData:{bearing}}=d.geometry;
  log.constraints+=bearing.constraints;log.adjustments+=bearing.adjustments;
  for(const {a,b,c,i} of soup(d).tris){
    if([0,1,2].some(k=>uv.getX(I.getX(i*3+k))!==0))continue;
    for(let j=0;j<=5;j++)for(let k=0;k<=5-j;k++){
      const v=a.clone().multiplyScalar(1-(j+k)/5).addScaledVector(b,j/5).addScaledVector(c,k/5).multiplyScalar(1000);
      const y=floor(v.x,v.z);
      if(isFinite(y))clearance.push(v.y-y);
    }
  }
}
report('Felt to oak',clearance);report('Bearing surfaces',join);report('Collar clearance',easing);
console.log(log);
assert.equal(pads.length,10);
assert.ok(clearance.length>200000&&clearance.every(d=>d>.004&&d<4));
assert.ok(join.length===584&&join.every(v=>Math.abs(v-.006)<.0001));
assert.ok(easing.length===96&&easing.every(v=>v>.14&&v<.17));
assert.equal(log.intersections,0);
