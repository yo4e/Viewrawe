// Browser-dispatched wheel deltas, not a physical input-device test.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';

const live=process.argv.includes('--live');
const route=process.argv.includes('--previous-link')?'/03-preview/':process.argv.includes('--number')?'/03/':'/';
await studio(async(p,origin)=>{
  const angles=()=>p.evaluate(()=>[lab.nav.yaw,lab.nav.pitch]);
  const results=[];
  const ready=()=>p.waitForFunction(()=>window.lab?.stats.done,null,{timeout:80000});
  const wheel=async(x,y)=>{
    const start=await angles();
    // Project the old centre ray at a fixed, finite distance into the
    // changed camera. Also assert that scrolling did not translate/zoom.
    const pose=await p.evaluate(()=>{
      const c=lab.nav.c;
      return {point:c.position.clone().set(0,0,-2).applyQuaternion(c.quaternion).add(c.position).toArray(),
        eye:c.position.toArray(),fov:c.fov};
    });
    await p.mouse.wheel(x,y);
    await p.waitForFunction(a=>a[0]!==lab.nav.yaw||a[1]!==lab.nav.pitch,start,{timeout:5000});
    const result=await p.evaluate(({point})=>{
      const c=lab.nav.c;
      c.updateMatrixWorld();
      const v=c.position.clone().fromArray(point).project(c);
      return {eye:c.position.toArray(),fov:c.fov,px:[v.x*innerWidth/2,-v.y*innerHeight/2]};
    },pose);
    assert.deepEqual(result.eye,pose.eye);assert.equal(result.fov,pose.fov);
    const delta=(await angles()).map((v,i)=>Math.sign(v-start[i]));
    if(x)assert(Math.abs(result.px[0])>5&&Math.sign(result.px[0])===-delta[0]);
    if(y)assert(Math.abs(result.px[1])>5&&Math.sign(result.px[1])===delta[1]);
    return delta;
  };
  const cursor=()=>p.locator('canvas').evaluate(c=>getComputedStyle(c).cursor);
  const on=()=>p.evaluate(()=>['axisX','axisY'].map(id=>document.getElementById(id).checked));
  const storage=()=>p.evaluate(()=>['02','03'].map(k=>['axisX','axisY'].map(id=>localStorage.getItem('viewrawe'+k+'.'+id))));
  assert.deepEqual(await on(),[false,false]);
  assert.deepEqual(await storage(),[[null,null],[null,null]]);
  await p.mouse.move(338,241);
  assert.equal(await cursor(),'default');
  await p.waitForFunction(()=>getComputedStyle(document.querySelector('canvas')).cursor==='none',null,{timeout:3200});
  await p.mouse.move(340,243);await p.mouse.down();
  assert.equal(await cursor(),'none');
  await p.mouse.move(350,242);assert.equal(await cursor(),'none');
  await p.mouse.up();
  assert.equal(await cursor(),'default');
  assert.deepEqual(await wheel(33,21),[1,-1]);assert.equal(await cursor(),'none');
  assert.deepEqual(await wheel(-33,-21),[-1,1]);
  await p.keyboard.press('h');await p.mouse.move(341,245);
  assert.equal(await cursor(),'none');await p.keyboard.press('h');
  await p.keyboard.press('r');
  assert.deepEqual(await on(),[true,true]);
  assert.deepEqual(await wheel(24,26),[-1,1]);
  assert.match(await p.innerText('#axis-notice'),/左右・上下を反転/);
  await p.click('#info');await p.click('#flip-axes');await p.click('#close');
  assert.deepEqual(await on(),[false,false]);
  console.log('idle, drag, wheel, clean cursor hidden. Aim arrow, both-axis toggle passed.');
  for(const [i,j] of [[0,0],[1,0],[0,1],[1,1]]){
    await p.click('#info');
    await p.setChecked('#axisX',!!i);await p.setChecked('#axisY',!!j);
    const box=await p.locator('#close').boundingBox();
    await p.click('#close');await p.waitForSelector('#help',{state:'hidden'});
    // A dialog click leaves the pointer over a toolbar button at some
    // sizes. Only the canvas receives a look gesture.
    const targets=await p.evaluate(({x,y,width,height})=>[document.elementFromPoint(
      x+width/2,y+height/2)?.closest('button')?.id,document.elementFromPoint(338,241).tagName],box);
    if(!i&&!j)console.log('Pointer after closing, gesture target',targets);
    assert.equal(targets[1],'CANVAS');
    await p.mouse.move(338,241);
    const a=await wheel(35,0),b=await wheel(-35,0);
    const c=await wheel(0,35),d=await wheel(0,-35);
    assert.deepEqual([a,b,c,d],[[i?-1:1,0],[i?1:-1,0],[0,j?1:-1],[0,j?-1:1]]);
    results.push({i,j,positive:[a[0],c[1]]});
  }
  console.log('wheel [yaw,pitch]',results);
  assert.deepEqual(await storage(),[[null,null],['02','02']]);
  // Preserve 03's explicit vertical sign across editions, but never
  // inherit an unrelated horizontal preference from experiment 02.
  await p.evaluate(()=>{
    localStorage.removeItem('viewrawe03.axisX');localStorage.setItem('viewrawe02.axisX','02');
    localStorage.setItem('viewrawe02.axisY','01');
  });
  await p.goto(origin+(route==='/'?'/03-preview/':'/')+'?lab',{waitUntil:'domcontentloaded'});
  await ready();
  assert.deepEqual(await on(),[false,true]);
  assert.deepEqual(await storage(),[['02','01'],[null,'02']]);
  await p.mouse.move(336,243);
  assert.deepEqual(await wheel(31,23),[1,1]);
  await p.keyboard.press('r');
  await p.goto(origin+'/03/?lab',{waitUntil:'domcontentloaded'});
  await ready();
  assert.deepEqual(await on(),[true,false]);
  assert.deepEqual(await storage(),[['02','01'],['02','01']]);
  await p.mouse.move(334,244);
  assert.deepEqual(await wheel(31,23),[-1,-1]);
  console.log('03 signs persisted across aliases. 02 keys intact.');
  const ranges=[];
  for(const [width,height] of [[320,568],[375,812],[430,932],[568,320],[720,434],[844,390],[980,520],[1024,768]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>lab.nav.select('cup'));
    const result=await p.evaluate(()=>{
      const selectors=['.word','#gallery','#orbit','#fps','#clean','#info','nav','#magnify','#pad'];
      const boxes=selectors.map(k=>[k,document.querySelector(k).getBoundingClientRect()]).filter(([,r])=>r.width>0);
      const report=[];
      for(const [i,[name,r]] of boxes.entries()){
        if(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)report.push([name,'outside']);
        for(const [other,b] of boxes.slice(i+1)){
          const area=Math.max(0,Math.min(r.right,b.right)-Math.max(r.left,b.left))*Math.max(0,Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top));
          if(area>1)report.push([name,other,Math.round(area)]);
        }
      }
      return report;
    });
    ranges.push([width,height,...result]);
  }
  console.log(JSON.stringify(ranges));assert.ok(ranges.every(r=>r.length===2));
  const pinned=await p.evaluate(()=>{
    const {nav}=lab;
    nav.select('pages');
    const u=innerWidth*.72,v=innerHeight*.61;
    const p=nav.aim(u,v).point;
    nav.zoom(2.61,u,v);
    return p.distanceTo(nav.aim(u,v).point);
  });
  assert.ok(pinned<.000001);
  console.log('zoom anchor error (m)',pinned);
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Blocked','SecurityError')}}));
  await p.goto(origin+'/?lab',{waitUntil:'domcontentloaded'});
  await ready();
  assert.deepEqual(await on(),[false,false]);
  await p.keyboard.press('r');await p.mouse.move(326,253);
  assert.deepEqual(await wheel(33,31),[-1,1]);
  console.log('Blocked storage leaves in-session reversal available.');
},860,535,{live,route:route+'?lab'});
