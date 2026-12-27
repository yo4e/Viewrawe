// Measure continuity along the straight runs around the key wells.
// Inputs are the raw, undithered atlas bytes produced by light.cpp.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {layout} from '../objects/keyboard.js';
import {charts,grid} from '../keylight.js';
const labels=Object.values(charts),area=new Uint8Array(grid[0]*grid[1]);
for(const {rect:[u,v,w,h]} of labels){
  assert.ok(u>=0&&v>=0&&w>0&&h>0&&w+u<=grid[0]&&h+v<=grid[1]);
  for(let row=v;row<v+h;row++)for(let col=u;col<u+w;col++)area[row*grid[0]+col]++;
}
assert.ok(area.every(n=>n===1),'disjoint illumination charts');
for(const path of process.argv.slice(2)){
  const data=fs.readFileSync(path);
  const old=data.byteLength===4*896*616;
  const [W,H]=old?[896,616]:data.length===4*1024*1536?[1024,1536]:grid;
  assert.equal(data.length,4*W*H);
  const c=old?{rect:[0,0,W,H],w:321,d:221,z:0}:charts.well;
  const [u,v,w,h]=c.rect;
  function at(x,y){
    const i=4*(x+y*W);
    return (data[i]*.2126+data[i+1]*.7152+data[i+2]*.0722)/127.5;
  }
  function read(x,z){
    const a=u+(.5+x/c.w)*w-.5,b=v+(.5+(z-c.z)/c.d)*h-.5;
    const i=Math.floor(a),j=Math.floor(b),p=a-i,q=b-j;
    const r=(1-q)*((1-p)*at(i,j)+p*at(i+1,j))+q*((1-p)*at(i,j+1)+p*at(i+1,j+1));
    return r*r;
  }
  console.log(path,W,H);
  for(const corner of [false,true])for(const offset of [.18,.25,.35,.48]){
    const dif=[],avg=[];
    for(const {x,z,w,d} of layout()){
      const radius=(d<8?1.99:2.43)+.54;
      for(const side of [-1,1])for(const edge of [0,1]){
        if(corner){
          const r=radius+offset;
          const readAt=t=>read(x+side*(w*.5+.54-radius+r*Math.cos(t)),
            z+(edge?1:-1)*(d*.5+.54-radius+r*Math.sin(t)));
          for(let t=.17;t<Math.PI*.5-.17;t+=.1/r){
            const mid=readAt(t);
            avg.push(mid);
            dif.push(Math.abs(.5*(readAt(t-.376/r)+readAt(t+.376/r))-mid));
          }
          continue;
        }
        const q=side*((edge?d:w)*.5+.54+offset);
        const span=(edge?w:d)*.5+.54-radius-.48;
        const get=s=>read(x+(edge?s:q),z+(edge?q:s));
        for(let p=-span;p<span;p+=.1){
          const mid=get(p);
          avg.push(mid);
          dif.push(Math.abs(.5*(get(p-.376)+get(p+.376))-mid));
        }
      }
    }
    dif.sort((a,b)=>a-b);
    const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
    console.log(corner?'corner':'line',offset,dif.length,...[mean(avg),mean(dif),
      Math.sqrt(mean(dif.map(x=>x*x))),dif[Math.floor(.95*dif.length)],dif.at(-1)].map(x=>x.toFixed(6)));
  }
}
