// Exercise the actual links and browser controls with no lab parameter.
// node 03/tools/journey.mjs [--touch] [--live] [--images=work]
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
const touch=process.argv.includes('--touch'),live=process.argv.includes('--live');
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
  assert.equal(await p.locator('nav [aria-pressed=true]').count(),0);
  await click('#view-tip');view('tip');
  await settle('tip');
  await click('#clean');
  await settle('clean');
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
},width,height,{touch,dpr:touch?2:1,live,route:touch?'/03/?view=bureau':'/03/'});
