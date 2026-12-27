import test from 'node:test';
import assert from 'node:assert/strict';
import {Quality} from '../src/quality.js';
import {halton} from '../src/film.js';
import {advance,views} from '../src/navigation.js';
import {transport} from '../src/cluster.js';
import * as T from '../vendor/three.module.js';

test('subpixel sequence is bounded, deterministic and covers the centre',()=>{
  for(const base of [2,3,5,7]){
    const samples=Array.from({length:256},(_,i)=>halton(i+1,base));
    assert.equal(new Set(samples).size,samples.length);
    assert.ok(samples.every(x=>x>=0&&x<1));
    assert.ok(Math.abs(samples.reduce((s,x)=>s+x,0)/256-.5)<.013);
  }
});
test('seated and walkable preset poses have valid perspective',()=>{
  for(const [label,...poses] of Object.values(views)){
    assert.ok(label.length>0);
    for(const pose of poses){
      assert.equal(pose.length,7);
      assert.ok(pose.every(Number.isFinite));
      assert.ok(pose[6]>0&&pose[6]<90);
    }
  }
});
test('walk limits block the desk, desk chair, easy chair and perimeter',()=>{
  assert.deepEqual(advance(0,-.77,0,-.05),[0,-.784]);
  assert.deepEqual(advance(-.46,.06,0,-.05),[-.46,.06]);
  assert.deepEqual(advance(.442,.26,.05,0),[.442,.26]);
  assert.deepEqual(advance(-1.23,1.9,-.03,.03),[-1.234,1.90]);
  let x=.09,z=1.855;
  for(let i=0;i<100;i++) [x,z]=advance(x,z,0,-.04);
  assert.equal(z,-.784);
  for(let i=0;i<100;i++) [x,z]=advance(x,z,-.03,0);
  assert.ok(x>=-.063);
});
test('render scale responds to sustained slow frames, then recovers',()=>{
  const q=new Quality(false);
  for(let i=0;i<14;i++)q.observe(33.3);
  assert.equal(q.scale,1);
  for(let i=0;i<250;i++)q.observe(33.3);
  assert.equal(q.scale,.55);
  assert.deepEqual(q.limits(1200,800,1,true),[1200,800,14]);
  for(let i=0;i<180;i++)q.observe(16.67);
  assert.equal(q.scale,1);
});
test('coarse pointer quality budget and retina ceiling',()=>{
  const q=new Quality(true);
  const [w,h,n]=q.limits(390,844,3,true);
  assert.equal(n,9);assert.ok(w*h<1603000);assert.ok(w>390);
  assert.ok(q.limits(390,844,3,false)[0]<w);
  q.mode='high';assert.equal(q.limits(390,844,3,true)[2],24);
});
test('incomplete or obsolete light fields fail explicitly',()=>{
  const g=new T.BoxGeometry();
  const groups=[{geometry:g}],n=g.attributes.position.count;
  assert.throws(()=>transport(groups,new Uint8Array(n*3+1)),/Stale/);
  assert.throws(()=>transport(groups,new Uint8Array(n*3-1)),/mismatch/);
  assert.equal(transport(groups,new Uint8Array(n*3)),n);
});
