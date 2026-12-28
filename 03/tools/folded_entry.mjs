// Check the literal share link without enabling the lab. Wait for the
// visible display to settle, not for a fixed number of browser callbacks.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {studio} from './studio.mjs';

const route=(process.argv.includes('--home')?'/':'/03-preview/')+'?view=folded&meter=1';
const options=process.argv.slice(2);
const live=options.includes('--live'),touch=options.includes('--touch');
const out=options.find(q=>q.startsWith('--out='))?.slice(6);
if(out)mkdirSync(out);
const [width,height,dpr]=touch?[390,844,3]:[1280,800,2];

await studio(async(p,origin)=>{
  assert.equal(p.url(),origin+route);
  assert.equal(await p.evaluate(()=>typeof window.lab),'undefined');
  assert.equal(await p.locator('#meter').isVisible(),true);
  assert.equal(await p.getAttribute('#fps','aria-pressed'),'true');
  const click=s=>touch?p.tap(s):p.click(s);
  const settle=async()=>{
    await p.waitForFunction(()=>document.querySelector('#phase').textContent.startsWith('完了'),
                            null,{timeout:90000});
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  };
  const shot=async name=>{
    if(out)await p.screenshot({path:join(out,name+'.jpg'),quality:96,scale:'css'});
  };
  await settle();
  await shot('opened');
  assert.equal(await p.textContent('#rate'),'—');
  await click('#meter');
  const opened=await p.evaluate(()=>{
    const read=id=>document.getElementById(id).textContent;
    const size=id=>Number(read(id).match(/([\d,]+) B$/)[1].replaceAll(',',''));
    const files=['navigation','resource'].flatMap(t=>performance.getEntriesByType(t))
      .filter(r=>new URL(r.name).origin===location.origin);
    const timeline=['transferSize','encodedBodySize','decodedBodySize']
      .map(k=>files.reduce((sum,r)=>sum+(r[k]||0),0));
    const context=document.querySelector('canvas').getContext('webgl2');
    return {environment:read('environment'),mode:read('render-mode'),viewport:read('viewport'),
      pixels:read('pixels'),size:[context.drawingBufferWidth,context.drawingBufferHeight],
      samples:read('still-samples'),primary:read('triangles'),secondary:read('secondary'),
      submitted:read('submitted'),bytes:['transfer','encoded','decoded'].map(size),
      timeline,problem:context.getError(),lost:context.isContextLost()};
  });
  assert(!opened.problem&&!opened.lost);
  assert.equal(opened.pixels,opened.size.join(' × ')+' px');
  assert.equal(opened.mode,'自動');assert.match(opened.environment,/Chrome \d+/);
  assert.deepEqual(opened.bytes,opened.timeline);
  assert(opened.bytes[2]>1e6);
  await click('#dismiss');
  await click('#clean');await shot('still');await click('#clean');
  // Anchor a zoom on one arm and rotate around the book. The normal
  // touch and wheel paths are also covered in journey.mjs.
  const x=Math.round(width*.64),y=Math.round(height*.56);
  const wheel=[];
  if(touch)await click('#closer');
  else{
    await p.mouse.move(x,y);
    await p.keyboard.down('Alt');
    // Chromium can scale wheel deltas by the device scale factor. Count
    // the deltas actually delivered to the canvas and check the zoom.
    for(let i=0;i<3;i++){
      const received=p.evaluate(()=>new Promise(resolve=>{
        setTimeout(()=>resolve(null),5000);
        window.addEventListener('wheel',e=>resolve({delta:e.deltaY,mode:e.deltaMode,
          alt:e.altKey,target:e.target.tagName}),{once:true,capture:true});
      }));
      await p.mouse.wheel(0,-84);
      const event=await received;
      assert(event&&event.alt&&event.target==='CANVAS'&&event.mode===0&&event.delta<0);
      await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const shown=await p.textContent('#times');
      wheel.push({...event,shown});
      console.log('Wheel',event,shown);
      if(parseFloat(shown)>1.25)break;
    }
    await p.keyboard.up('Alt');
    const predicted=wheel.reduce((m,w)=>m*Math.exp(-Math.max(w.delta,-95)*.0038),1);
    assert.ok(Math.abs(parseFloat(wheel.at(-1).shown)-predicted)<=.051);
  }
  await p.waitForFunction(()=>parseFloat(document.querySelector('#times').textContent)>1.25);
  const zoom=await p.textContent('#times');
  await settle();
  await shot('zoom');
  await click('#orbit');assert.equal(await p.getAttribute('#orbit','aria-pressed'),'true');
  if(touch){
    const session=await p.context().newCDPSession(p);
    const send=(type,point)=>session.send('Input.dispatchTouchEvent',
      {type:'touch'+type,touchPoints:point?[{x:point[0],y:point[1],id:0}]:[]});
    await send('Start',[x,y]);
    for(let i=1;i<=17;i++)await send('Move',[x-i*4,y-i*2]);
    await send('End');await session.detach();
  }else{
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x-112,y-64,{steps:25});await p.mouse.up();
  }
  await settle();
  await shot('rotated');
  await click('#meter');
  const moved=await p.evaluate(()=>['measured-fps','range','settled','triangles','submitted'].map(
    id=>document.getElementById(id).textContent));
  assert.match(moved[0],/[\d.]+ FPS/);assert.match(moved[2],/ms|秒/);
  await shot('detail');
  await click('#dismiss');
  const report={route,live,touchEmulation:touch,width,height,dpr,opened,zoom,wheel,moved};
  if(out)writeFileSync(join(out,'entry.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report));
},width,height,{live,touch,dpr,route});
