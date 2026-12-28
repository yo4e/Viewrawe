import assert from 'node:assert/strict';
import {Motion,traffic,monitor,environment} from '../instruments.js';

assert.equal(environment('Macintosh Chrome/141.0 Safari/567.0'),'Mac  ·  Chrome 141');
assert.equal(environment('Macintosh Version/19.3 Mobile Safari/600.1',5),'Mac / iPad  ·  Safari 19');
assert.equal(environment('iPhone like Mac OS X CriOS/152.7 Safari/601'),'iPhone 系  ·  Chrome 152');
assert.equal(environment('Windows Chrome/152.7 Edg/151.4'),'Windows  ·  Edge 151');
assert.equal(environment('Android Chrome/151.4 Firefox/124.9'),'Android  ·  Firefox 124');
assert.equal(environment(''),'端末不明  ·  ブラウザ不明');

const motion=new Motion();
const frame=(t,extra={},q='auto')=>motion.frame(t,t+3,{
  w:1200,h:700,still:false,done:false,triangles:550,calls:30,
  secondary:{triangles:44,passes:2},samples:1,...extra
},q);
const still=(t,samples,done)=>frame(t,{still:true,samples,done});
frame(0);frame(40);frame(80);
assert.equal(motion.read().last,null);
frame(120);
assert.equal(motion.read().last.fps,25);
assert(motion.read().active);
for(let i=1;i<=64;i++)frame(120+i*25);
assert.equal(motion.read().last.fps,40);
assert.equal(motion.read().last.intervals,60);
frame(1820,{w:800,h:400,triangles:341});
const final=motion.read().last;
assert.deepEqual([final.small,final.large],[[800,400],[1200,700]]);
assert.deepEqual([final.min,final.max],[341,550]);
assert.equal(final.fps,57*1000/1500);
motion.quiet();
still(1950,1,false);still(1980,2,false);
assert(!motion.read().active);
assert.equal(motion.read().last,final);
assert.equal(motion.read().stopMs,null);
assert.deepEqual(motion.read().batch,{triangles:1100,calls:60,secondary:88,passes:4});
// Late tiles cause an entirely new exposure, with no intervening motion.
still(2340,1,false);still(2370,2,false);still(2400,3,true);
motion.done(2470);
assert.equal(motion.read().stopMs,580);
assert.equal(motion.read().batch.triangles,1650);
assert.equal(motion.read().last,final);
frame(90000);
assert.equal(motion.read().last,final); // idle periods never enter the average
assert.equal(motion.read().stopMs,null);
assert(!motion.read().active);
frame(90100);frame(90300);
assert.equal(motion.read().last.fps,2000/300);
motion.quiet();
for(const t of [100000,101000,102500])frame(t);
assert.equal(motion.read().last.fps,.8);
frame(109000,{},'high');
assert.equal(motion.read().last,null);
frame(110000,{},'high');frame(110500,{},'high');
assert.equal(motion.read().last.fps,2000/1500);
motion.reset();
assert.equal(motion.read().last,null);

const origin='https://test.invalid';
function record(path,t,e,d,entryType='resource'){
  return {name:origin+path,entryType,transferSize:t,encodedBodySize:e,decodedBodySize:d};
}
const records=[
  record('/demo/03-preview/?meter=1',800,500,1100,'navigation'),
  record('/demo/vendor/lib.js?v=2',1300,1000,2020),
  record('/demo/03/light/desk.webp',0,3000,3000),
  record('/demo/03/light/desk.webp',300,3000,3000),
  record('/demo/03/valley/3-5.webp',400,100,100),
  record('/demo/03/loom.bin',811,511,550),
  {name:'blob:https://test.invalid/foo',entryType:'resource'},
  {name:'https://other.invalid/',entryType:'resource'},
  record('/empty',0,0,0),record('/bad',99,NaN,0),
  record('/ignore',300,98,100,'mark')
];
const a=traffic(records,origin);
assert.equal(a.unknown,2);
assert.equal(a.requests,6);
assert.equal(a.zero,1);
assert.equal(a.transfer,3611);
assert.equal(a.encoded,8111);
assert.equal(a.decoded,9770);
assert.deepEqual(a.groups.code,{requests:2,transfer:2100,encoded:1500,decoded:3120});
for(const key of ['requests','encoded','decoded','transfer']){
  assert.equal(Object.values(a.groups).reduce((n,g)=>n+g[key],0),a[key]);
}
assert(traffic([],origin,true).overflow);
// Some versions expose the constructor but reject one of the observed
// entry types. In that case a previous tally must not stay cached.
{
  const old=Object.getOwnPropertyDescriptors(globalThis);
  let n=0;
  try{
    Object.defineProperties(globalThis,{
      location:{value:{origin},configurable:true},
      performance:{value:{getEntriesByType:k=>k==='navigation'?[records[0]]:records.slice(1,1+n)},configurable:true},
      PerformanceObserver:{value:class {observe(){throw new Error('Unsupported')}},configurable:true}
    });
    const tally=monitor(()=>{});
    assert.equal(tally().requests,1);n++;
    assert.equal(tally().requests,2);n++;
    assert.equal(tally().requests,3);
  }finally{
    for(const key of ['location','performance','PerformanceObserver']){
      if(old[key])Object.defineProperty(globalThis,key,old[key]);else delete globalThis[key];
    }
  }
}
console.log('Motion intervals, slow frames, mode and idle breaks, late tiles, byte accounting passed.');
