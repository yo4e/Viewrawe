// Browser-dispatched wheel deltas, not a physical input-device test.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';

await studio(async p=>{
  const angles=()=>p.evaluate(()=>[lab.nav.yaw,lab.nav.pitch]);
  const results=[];
  const wheel=async(x,y)=>{
    const start=await angles();
    await p.mouse.wheel(x,y);
    await p.waitForFunction(a=>a[0]!==lab.nav.yaw||a[1]!==lab.nav.pitch,start);
    return (await angles()).map((v,i)=>Math.sign(v-start[i]));
  };
  await p.mouse.move(338,241);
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
    assert.deepEqual([a,b,c,d],[[i?1:-1,0],[i?-1:1,0],[0,j?-1:1],[0,j?1:-1]]);
    results.push({i,j,positive:[a[0],c[1]]});
  }
  console.log('wheel [yaw,pitch]',results);
  const storage=()=>p.evaluate(()=>['02','03'].map(k=>['axisX','axisY'].map(id=>localStorage.getItem('viewrawe'+k+'.'+id))));
  assert.deepEqual(await storage(),[[null,null],['01','01']]);
  // Only the disposable Chrome context used by this test.
  await p.evaluate(()=>{
    localStorage.removeItem('viewrawe03.axisX');localStorage.setItem('viewrawe02.axisX','02');
    localStorage.setItem('viewrawe02.axisY','02');
  });
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.lab?.stats.done);
  assert.ok(!await p.isChecked('#axisX')&&await p.isChecked('#axisY'));
  assert.deepEqual(await storage(),[['02','02'],[null,'01']]);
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
},860,535,{live:process.argv.includes('--live'),route:'/03/?lab'});
