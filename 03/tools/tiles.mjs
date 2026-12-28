// Node-only scheduling and page table tests. The separate valley.mjs
// suite uses the browser's decoders and actual landscape.
import assert from 'node:assert/strict';
import {tileStore} from '../tiles.js';
let mode='normal',events=[];
globalThis.createImageBitmap=async b=>({
  width:2,height:2,id:Number(await b.text()),close(){}
});
globalThis.document={
  createElement:()=>({
    getContext:()=>{let sample;return{
      drawImage:image=>{sample=image.id},
      getImageData:()=>({data:new Uint8ClampedArray(16).fill(sample)})
    }}
  })
};
globalThis.fetch=async(id,{signal})=>{
  events.push(id);
  if(mode==='absent'&&id===6)return {ok:false,status:404};
  if(mode==='stall')return new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(new Error('cancelled')),{once:true});
  });
  return {ok:true,blob:async()=>new Blob([String(id)])};
};
const pages=tileStore({cols:4,rows:3,edge:2,limit:4,source:id=>id});
const {table,data}=pages.env;
function check(ids){
  const m=table.value.image.data;
  assert.deepEqual(pages.stats.active,[...ids].sort((a,b)=>a-b));
  for(let id=0;id<12;id++){
    const slot=m[4*id]-1;
    assert.equal(slot>=0,ids.includes(id));
    if(slot<0)continue;
    const pixels=data.value.image.data;
    assert.equal(pixels[slot*16],id);
    assert.equal(pixels[slot*16+15],id);
    const x=id%4,y=Math.floor(id/4);
    for(const [j,k] of [4*y+(x+3)%4,4*y+(x+1)%4,id-4,id+4].entries()){
      assert.equal(!!(m[4*id+1]&(1<<j)),ids.includes(k));
    }
  }
}
async function load(ids,expected){
  const changed=await new Promise(resolve=>{
    pages.request(ids,resolve);
    if(!pages.pending)resolve(false);
  });
  assert.equal(changed,expected);
  assert.ok(!pages.pending);
}
await load([4,7,8,11,2],true);
check([4,7,8,11]);
assert.deepEqual(events,[4,7,8,11]);
await load([7,4,7],false);
check([4,7]);
assert.equal(events.length,4);
mode='stall';
let late=false;
pages.request([0,2,3,8],()=>{late=true});
assert.ok(pages.pending);
pages.cancel();
await new Promise(setImmediate);
assert.ok(!late&&!pages.pending);
assert.equal(pages.stats.cancelled,1);
mode='normal';
await load([4,5,0,8],true);check([4,5,0,8]);
mode='absent';
await load([6,4,5,1],true);check([4,5,1]);
assert.equal(pages.stats.failed,1);
await load([6],false);check([]);
await load([1,4,5],false);check([1,4,5]);
console.log('Slots, budgets, wrap, missing tile, re-entry and cancellation passed',pages.stats);
