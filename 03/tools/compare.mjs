// Unit tests for compare.html without browser, image files or renderer.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {validatePair} from './matchplates.mjs';
import {plates,resolveView,destination,splitAt,pairLoader} from '../plates.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const groups=read('views.js').match(/export const sections=(\{[\s\S]+?\n\});/)[1];
const order=Object.values(JSON.parse(groups.replace(/,\s*}/,'}'))).flat();
assert.equal(order.length,42);
assert.equal(plates.length,19);
assert.equal(new Set(plates.map(p=>p[0])).size,plates.length);
const base=new URL('https://example.test/Viewrawe/03/compare.html');
const link=path=>new URL(path,base);
for(const [i,[key,slot,title,note]] of plates.entries()){
  assert.equal(order[slot],key);
  assert.match(key,/^[A-Za-z0-9]+$/);
  assert.ok(title&&note);
  const item=destination(i);
  assert.equal(resolveView(link(item.compare)),i);
  assert.equal(resolveView(link('#'+key)),i);
  assert.equal(link(item.enter).pathname,'/Viewrawe/03/');
  assert.equal(resolveView(link(item.enter)),i);
  for(const [j,image] of item.images.entries()){
    const url=link(image);
    assert.equal(url.origin,base.origin);
    if(j===0)assert.equal(url.search,'');
    else assert.match(url.search,/^\?v=[\da-f]{14}$/);
    assert.equal(url.pathname,'/Viewrawe/docs/plates-03/0'+(j+2)+'/'+key+'.webp');
  }
}
for(const invalid of ['','?view=../x','?view=__proto__','?view=%2F%2Fexample.net','?view=cup%00','#constructor']){
  assert.equal(resolveView(link(invalid)),0);
}
assert.equal(resolveView(link('?view=tip#eye')),plates.findIndex(p=>p[0]==='tip'));
assert.equal(destination(-1).key,plates.at(-1)[0]);
assert.equal(destination(plates.length).key,plates[0][0]);
assert.deepEqual(splitAt(-1),{x:0,label:'実験03のみ',mode:0});
assert.deepEqual(splitAt(110),{x:100,label:'実験02のみ',mode:100});
assert.deepEqual(splitAt(23.6),{x:24,label:'左の実験02が24%、右の実験03が76%',mode:50});
for(let i=1;i<100;i++)assert.equal(splitAt(i).mode,50);
const html=read('compare.html'),code=read('compare.js');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size);
for(const [,id] of code.matchAll(/el\('([^']+)'\)/g))assert.ok(ids.includes(id),id);
for(const id of ['large02','large03'])assert.ok(ids.includes(id));
assert.match(html,/type="range" id="split" disabled/);
assert.equal(html.match(/button disabled data-pos/g).length,3);
assert.match(html,/type="module" src="compare.js"/);
assert.deepEqual([...code.matchAll(/from '([^']+)'/g)].map(m=>m[1]),['./plates.js']);
assert.doesNotMatch(read('plates.js'),/^import /m);

// A stale decode may ignore cancellation. Simulate both late success and
// late failure, and force one failed half of the most recent pair to retry.
const jobs=[],visible=[],failed=[];
const load=pairLoader((url,side,item,signal)=>new Promise((ok,fail)=>{
  jobs.push({signal,pass:()=>ok(url),fail:()=>fail(Error(item.key+' '+side))});
}),(pair,item)=>{
  assert.deepEqual(pair,item.images);
  visible.push(item.key);
},item=>failed.push(item.key));
const first=load(destination(0)),second=load(destination(1)),third=load(destination(2));
assert.ok(jobs.slice(0,4).every(j=>j.signal.aborted));
jobs[5].pass();
await Promise.resolve();
assert.deepEqual(visible,[]);
jobs[4].pass();await third;
jobs[3].pass();jobs[2].fail();await second;
jobs[1].pass();jobs[0].pass();await first;
assert.deepEqual(visible,['cup']);
assert.deepEqual(failed,[]);
const broken=load(destination(3));
jobs[6].fail();await broken;
assert.ok(jobs[7].signal.aborted);
assert.deepEqual(failed,['ear']);
assert.deepEqual(visible,['cup']);
const retry=load(destination(3));
jobs[8].pass();jobs[9].pass();await retry;
assert.deepEqual(visible,['cup','ear']);
console.log(plates.length,'plate routes and gallery slots, slider, URL allowlist, cancellation, failure and retry passed');

const a={key:'cup',version:'02',w:1440,h:900,dpr:1,quality:'high',calls:7,triangles:20,samples:48,
  pose:[0,0,2,0,0,0,38],camera:[0,0,2,0,0,0,1,38,1.6],matrix:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,2,1],
  focus:2,focusPoint:null,frustum:[.009,32],sha256:'a'};
const b={...a,version:'03',focus:2.01,frustum:[.0055,32],sha256:'b'};
validatePair(a,b,'cup');
for(const delta of [
  {w:1280},{dpr:2},{samples:24},{version:'02'},{sha256:'a'},{focusPoint:[0,0,0]},
  {camera:[0,0,2,0,0,0,1,39,1.6]},{camera:[0,.001,2,0,0,0,1,38,1.6]},
  {pose:[0,0,2,0,.1,0,38]},{matrix:b.matrix.map((v,i)=>i===8?.0001:v)}
])assert.throws(()=>validatePair(a,{...b,...delta},'cup'));
console.log('Capture metadata rejects mixed cameras, frame sizes, settings and duplicate files');
