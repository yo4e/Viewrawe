// Exercise the actual links and browser controls with no lab parameter.
// node 03/tools/journey.mjs [--touch] [--live] [--preview|--home] [--images=work]
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
const touch=process.argv.includes('--touch'),live=process.argv.includes('--live');
const route=process.argv.includes('--home')?'/':process.argv.includes('--preview')?'/03-preview/':'/03/';
const folder=process.argv.find(a=>a.startsWith('--images='))?.slice(9);
const [width,height]=touch?[390,844]:[1200,750];
await studio(async(p,origin)=>{
  const click=selector=>touch?p.tap(selector):p.click(selector);
  const settle=async label=>{
    await p.evaluate(async()=>{
      for(let i=0;i<55;i++)await new Promise(requestAnimationFrame);
    });
    if(folder)await p.screenshot({path:folder+'/'+(touch?'phone':'desk')+'-'+label+'.jpg',quality:95});
  };
  const view=key=>{
    assert.equal(new URL(p.url()).searchParams.get('view'),key);
  };
  const assets=()=>p.evaluate(()=>performance.getEntriesByType('resource').some(r=>new URL(r.name).pathname.endsWith('/03/views.webp')));
  assert.equal(await assets(),false);
  await settle('first');
  assert.equal(await p.evaluate(()=>typeof window.lab),'undefined');
  assert(await p.locator('#meter').isHidden());
  await click('#fps');assert(await p.locator('#meter').isVisible());
  assert.equal(await p.getAttribute('#fps','aria-pressed'),'true');
  await click('#fps');assert(await p.locator('#meter').isHidden());
  await click('#gallery');
  assert.equal(await p.locator('#atlas a').count(),42);
  await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>new URL(r.name).pathname.endsWith('/03/views.webp')));
  await settle('picker');
  await click('[data-view="loops"]');view('loops');
  await settle('threads');
  await click('#view-cup');view('cup');
  await click('#closer');assert.notEqual(await p.textContent('#times'),'1×');
  await settle('zoom');
  await click('#times');assert.equal(await p.textContent('#times'),'1×');
  const cx=width/2,cy=height/2;
  let event;
  if(touch){
    const session=await p.context().newCDPSession(p);
    event=(type,...points)=>session.send('Input.dispatchTouchEvent',{
      type:'touch'+type,touchPoints:points.map(([x,y],i)=>({x,y,id:i}))});
    await event('Start',[cx-34,cy],[cx+34,cy]);
    for(let i=1;i<=5;i++)await event('Move',[cx-34-9*i,cy],[cx+34+9*i,cy]);
    await event('End');
    assert.ok(parseFloat(await p.textContent('#times'))>1.9);
    await click('#times');
  }
  await click('#orbit');
  assert.equal(await p.getAttribute('#orbit','aria-pressed'),'true');
  const drag=async(x,y,dx,dy)=>{
    if(touch){
      await event('Start',[x,y]);
      for(let i=1;i<=8;i++)await event('Move',[x+dx*i/8,y+dy*i/8]);
      await event('End');
    }else{
      await p.mouse.move(x,y);await p.mouse.down();
      await p.mouse.move(x+dx,y+dy,{steps:8});await p.mouse.up();
    }
  };
  await drag(cx,cy,width*.15,height*.05);
  await settle('orbit');
  await click('#orbit');
  if(touch){
    await p.touchscreen.tap(cx,cy);await p.touchscreen.tap(cx,cy);
  }else await p.mouse.dblclick(cx,cy);
  await settle('detail');
  await click('#info');
  await p.check('#measure');
  await settle('help');
  const rect=await p.locator('#close').boundingBox();
  assert.ok(rect.y>=0&&rect.y+rect.height<=height);
  await click('#close');
  await click('#info');
  await click('[data-pose="folded"]');view('folded');
  await settle('folded');
  await click('#view-attic');view('attic');
  await settle('room');
  if(touch){
    const r=await p.locator('#pad').boundingBox();
    await drag(r.x+r.width/2,r.y+16,0,-12);
    await drag(cx,cy,width*.16,-21);
  }else{
    await p.keyboard.down('w');
    await p.evaluate(async()=>{for(let i=0;i<18;i++)await new Promise(requestAnimationFrame)});
    await p.keyboard.up('w');
    await p.mouse.move(cx,cy);await p.mouse.wheel(66,-34);
  }
  await settle('walk');
  assert(await p.locator('#meter').isVisible());
  if(!touch)assert(Number(await p.textContent('#rate'))>0);
  await click('#meter');
  await p.waitForSelector('#readings[open]');
  assert.match(await p.textContent('#transfer'),/[0-9] B$/);
  assert.match(await p.textContent('#triangles'),/△/);
  assert.match(await p.textContent('#still-samples'),/回/);
  assert.match(await p.textContent('#settled'),/ms|秒/);
  assert.equal(await p.locator('#readings .explain').evaluate(el=>el.scrollWidth-el.clientWidth),0);
  await settle('metrics');
  const scroller=p.locator('#readings .explain');
  const panelBox=await scroller.boundingBox();
  if(touch){
    const x=panelBox.x+panelBox.width/2,y=panelBox.y+panelBox.height*.84;
    await event('Start',[x,y]);
    for(let i=1;i<=12;i++)await event('Move',[x,y-panelBox.height*.7*i/12]);
    await event('End');
  }else{
    await p.mouse.move(panelBox.x+panelBox.width/2,panelBox.y+panelBox.height*.5);
    await p.mouse.wheel(0,1540);
  }
  await p.waitForFunction(()=>{
    const box=document.querySelector('#readings .explain'),last=document.querySelector('#data-tiles');
    return last.getBoundingClientRect().bottom<=box.getBoundingClientRect().bottom+1;
  },null,{timeout:6000});
  assert.match(await p.textContent('#data-light td:nth-child(3)'),/MB|kB/);
  if(folder)await p.screenshot({path:folder+'/'+(touch?'phone':'desk')+'-bytes.jpg',quality:95});
  await click('#dismiss');await p.waitForSelector('#readings',{state:'hidden'});
  if(!touch){
    await p.keyboard.press('m');assert(await p.locator('#meter').isHidden());
    await p.keyboard.press('m');assert(await p.locator('#meter').isVisible());
  }
  assert.equal(await p.locator('nav [aria-pressed=true]').count(),0);
  await click('#view-tip');view('tip');
  await settle('tip');
  await click('#clean');
  await settle('clean');
  assert(await p.locator('#meter').isHidden());
  assert(await p.locator('#fps').isHidden());
  await click('#clean');
  assert.equal(await p.locator('nav').isVisible(),true);
  if(!touch){
    await p.keyboard.press('1');view('attic');
    await settle('reset');
    await p.keyboard.press('v');
    await p.waitForSelector('#atlas[open]');
    await p.keyboard.press('Escape');
    await p.waitForSelector('#atlas',{state:'hidden'});
  }
  console.log(origin,width,height,'42 views, walk, zoom, orbit, visibility',await p.textContent('#meter'));
},width,height,{touch,dpr:touch?2:1,live,route:route+(touch?'?view=bureau':'')});
