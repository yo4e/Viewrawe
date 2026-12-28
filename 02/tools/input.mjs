// Browser-delivered wheel deltas (CSS pixels), not physical finger travel.
// Run with a local server or pass the URL of the Pages root.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const base=process.argv[2]||'http://127.0.0.1:8022/';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
const errors=[];
try{
  for(const old of [true,false]){
    const p=await browser.newPage({viewport:{width:1280,height:800}});
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,300))});
    const response=await p.goto(base+(old?'01/':'02/')+'?lab&view=attic');
    assert(response.ok());
    const ready=()=>p.waitForFunction(()=>window.lab?.stats.done,null,{timeout:60000});
    await ready();
    const pose=()=>p.evaluate(()=>{const n=lab.nav;return {yaw:n.yaw,pitch:n.pitch,mag:n.magnification,pos:n.c.position.toArray()}});
    async function wheel(dx,dy,sign){
      const a=await pose();
      await p.mouse.move(560,400);
      await p.mouse.wheel(dx,dy);
      await p.waitForFunction(a=>lab.nav.yaw!==a.yaw||lab.nav.pitch!==a.pitch,a);
      const b=await pose();
      const u=b.yaw-a.yaw,v=b.pitch-a.pitch;
      assert(Math.sign(u)===Math.sign(sign*dx)&&Math.sign(v)===Math.sign(-sign*dy));
      assert.equal(a.mag,b.mag);
      console.log(old?'01':'02',dx,dy,'yaw/pitch',u.toFixed(4),v.toFixed(4));
    }
    for(const [x,y] of [[62,0],[0,62],[-62,0],[0,-62]])await wheel(x,y,old?1:-1);
    if(!old){
      await p.click('#info');await p.check('#axisX');await p.click('#close');
      await wheel(62,0,1);await wheel(0,62,-1);
      await p.click('#info');await p.check('#axisY');await p.click('#close');
      await wheel(62,62,1);
      await p.reload();await ready();await wheel(62,62,1);
      await p.click('#info');await p.uncheck('#axisX');await p.uncheck('#axisY');await p.click('#close');
      await p.click('#view-pages');await ready();
      const a=await pose();
      await p.mouse.click(400,420);
      assert(await p.evaluate(()=>!!lab.world.focusPoint));
      await p.click('#orbit');
      await p.mouse.move(690,410);await p.mouse.down();
      await p.mouse.move(620,404,{steps:8});await p.mouse.up();await ready();
      let b=await pose();
      assert(Math.abs(b.pos[0]-a.pos[0])>.03);
      console.log('orbit',a.pos,b.pos);
      await p.click('#orbit');await p.click('#view-tip');await ready();
      const start=await pose();
      await p.mouse.dblclick(610,410,{delay:30});await ready();
      b=await pose();
      assert(Math.abs(start.pos[1]-b.pos[1])>.008);
      console.log('inspect',start.pos,b.pos);
      await p.click('#closer');
      assert((await pose()).mag>1.2);
      await p.keyboard.press('Escape');await ready();
      const before=await pose();
      await p.keyboard.down('w');await p.waitForTimeout(720);await p.keyboard.up('w');
      const after=await pose();
      assert(after.pos[2]<before.pos[2]-.05);
      console.log('walk',before.pos[2],after.pos[2]);
      for(const key of ['side','cap','spread']){
        await p.click('#info');await p.click('[data-pose='+key+']');await ready();
        assert.equal(await p.evaluate(()=>lab.nav.preset),key);
      }
      const motion=await p.evaluate(async()=>{
        const frame=()=>new Promise(requestAnimationFrame);
        const out=[];
        for(const key of ['pages','attic']){
          const {nav,quality}=lab;
          quality.mode='auto';quality.scale=1;quality.buffer=[];nav.select(key);
          while(!lab.stats.done)await frame();
          const yaw=nav.yaw,pitch=nav.pitch,r=key==='pages'?.155:.65;
          const intervals=[],widths=[];
          let t=await frame();
          for(let i=0;i<108;i++){
            nav.yaw=yaw+r*Math.sin(i*.053);
            nav.pitch=pitch+.28*r*Math.cos(i*.053);
            nav.update();const now=await frame();
            if(i>=12){intervals.push(now-t);widths.push(lab.stats.w)}
            t=now;
          }
          const sorted=[...intervals].sort((a,b)=>a-b);
          out.push({view:key,meanFps:+(96000/intervals.reduce((a,b)=>a+b)).toFixed(2),
            median:+sorted[48].toFixed(2),p95:+sorted[91].toFixed(2),
            widths:[Math.min(...widths),Math.max(...widths)]});
        }
        return out;
      });
      console.log('motion',JSON.stringify(motion));
    }
    await p.close();
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
