// Exercise the static comparison separately from both WebGL scenes.
// No lab parameters, screenshots of placeholders, or hidden renderers.
// node 03/tools/split.mjs [--touch] [--live] [--images=...]
import {studio} from './studio.mjs';
import {plates,destination} from '../plates.js';
import assert from 'node:assert/strict';
import {join} from 'node:path';
const touch=process.argv.includes('--touch'),live=process.argv.includes('--live');
const dir=process.argv.find(a=>a.startsWith('--images='))?.slice(9);
const [width,height]=touch?[390,844]:[1416,880];
const first=plates.findIndex(p=>p[0]==='cup');
const fixture=plates.findIndex(p=>p[0]==='hinge');
const prepare=async page=>{
  if(!live){
    // A local response with a broken WebP payload must disable the
    // comparison until a successful retry. Never interfere with Pages.
    await page.route(/\/plates-03\/03\/hinge\.webp\?v=[0-9a-f]{14}$/,route=>route.fulfill({
      status:200,contentType:'image/webp',body:Buffer.from('invalid')
    }),{times:1});
  }
};
await studio(async(p,origin)=>{
  const click=sel=>touch?p.tap(sel):p.click(sel);
  const ready=async pos=>{
    const item=destination(pos);
    await p.waitForFunction(({title,key})=>{
      const el=id=>document.getElementById(id);
      return el('picture').getAttribute('aria-busy')==='false'&&
        el('title').textContent===title&&
        el('pair').children.length===2&&
        [...el('pair').children].every(q=>q.complete&&new URL(q.src).pathname.endsWith('/'+key+'.webp'));
    },item,{timeout:25000});
    const values=await p.evaluate(()=>{
      const attr=(id,name='href')=>document.getElementById(id).getAttribute(name);
      const links=[...document.querySelectorAll('#list a')];
      return {
        active:links.findIndex(e=>e.hasAttribute('aria-current')),
        total:links.length,range:document.getElementById('split').disabled,
        src:[...document.querySelectorAll('#pair img')].map(i=>[i.getAttribute('src'),i.naturalWidth,i.naturalHeight]),
        urls:[attr('large02'),attr('large03')],enter:attr('enter'),
        overflow:document.documentElement.scrollWidth-innerWidth
      };
    });
    assert.equal(values.active,item.i);assert.equal(values.total,plates.length);
    assert(!values.range&&values.overflow<=1);
    assert.deepEqual(values.src,item.images.map(q=>[q,1440,900]));
    assert.deepEqual(values.urls,item.images);assert.equal(values.enter,item.enter);
    assert.equal(new URL(p.url()).searchParams.get('view'),item.key);
  };
  const shot=async state=>{
    if(dir)await p.screenshot({path:join(dir,(touch?'touch':'desk')+'-compare-'+state+'.jpg'),quality:94});
  };
  await ready(first);
  await shot('start');
  assert.equal(await p.locator('canvas').count(),0);
  for(const pos of [0,100,50]){
    await click('.mode [data-pos="'+pos+'"]');
    assert.equal(await p.inputValue('#split'),String(pos));
    assert.equal(await p.isVisible('#seam'),pos===50);
    assert.equal(await p.isVisible('.old'),pos>0);
    assert.equal(await p.isVisible('.current'),pos<100);
  }
  const box=await p.locator('#split').boundingBox();
  const center=box.y+box.height*.5;
  const point=f=>({x:box.x+box.width*f,y:center});
  if(touch){
    const c=await p.context().newCDPSession(p);
    const drag=(event,f)=>c.send('Input.dispatchTouchEvent',{type:'touch'+event,
      touchPoints:event==='End'?[]:[{...point(f),id:1}]});
    await drag('Start',.5);
    for(let i=1;i<=9;i++)await drag('Move',.5+.026*i);
    await drag('End');
  }else{
    await p.mouse.move(point(.5).x,center);await p.mouse.down();
    await p.mouse.move(point(.735).x,center,{steps:12});await p.mouse.up();
  }
  const moved=Number(await p.inputValue('#split'));
  assert(moved>=70&&moved<=77,'split moved to '+moved);
  await shot('move');
  if(!touch){
    await p.focus('#split');
    await p.keyboard.press('ArrowLeft');
    assert.equal(Number(await p.inputValue('#split')),moved-1);
    await p.focus('#list [aria-current]');
    await p.keyboard.press('End');await ready(-1);
    await p.keyboard.press('ArrowRight');await ready(0);
  }
  if(!live){
    await click('#list a[href="?view=hinge"]');
    await p.waitForSelector('#retryPair:visible');
    assert(await p.isDisabled('#split'));assert.equal(await p.locator('#pair img').count(),0);
    await click('#retryPair');
    await ready(fixture);
  }
  for(let i=0;i<plates.length;i++){
    await click('#list a[href="?view='+plates[i][0]+'"]');await ready(i);
  }
  await click('#next');await ready(0);
  await click('#prev');await ready(-1);
  // Deliberately allow many pairs to remain in flight.
  await p.evaluate(()=>{
    for(let i=0;i<7;i++)document.getElementById('next').click();
  });
  await ready(6);
  assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(r=>
    /\/light\/|\/vendor\/|\/engine\.js/.test(r.name))),false);
  const widths=touch?[[320,568],[375,812],[430,932],[844,390]]:[[960,600],[1060,670],[1920,1080]];
  for(const [w,h] of widths){
    await p.setViewportSize({width:w,height:h});
    await ready(6);
    const bad=await p.evaluate(()=>{
      const names=['.brand','#enter','#prev','#next','#title','.mode','#picture'];
      const b=names.map(k=>document.querySelector(k).getBoundingClientRect());
      const fails=[];
      for(const [i,a] of b.entries()){
        if(!a.width||a.left<-.5||a.right>innerWidth+.5)fails.push([names[i],'offscreen']);
        for(let j=i+1;j<b.length;j++){
          const c=b[j];
          if(Math.min(c.bottom,a.bottom)>Math.max(c.top,a.top)+1&&
             Math.min(c.right,a.right)>Math.max(c.left,a.left)+1)fails.push([names[i],names[j]]);
        }
      }
      return fails;
    });
    assert.deepEqual(bad,[],w+'px');
  }
  console.log({origin,touch,moved,pairs:plates.length,retryTested:!live,widths});
},width,height,{touch,dpr:touch?2:1,live,prepare,ready:'#list a[aria-current]',route:'/03/compare.html?view=cup'});
