// Follow the public entry points with a clean browser profile. The
// 3D scenes replace each other in one tab. No lab API, cookies or login.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
const live=process.argv.includes('--live'),touch=process.argv.includes('--touch');
const folder=process.argv.find(a=>a.startsWith('--images='))?.slice(9);
const [width,height]=touch?[390,844]:[1440,930];
const which=touch?'phone':'desktop';
const chapter='https://github.com/yo4e/Viewrawe';
await studio(async(p,origin)=>{
  const click=selector=>touch?p.tap(selector):p.click(selector);
  const snap=async name=>{
    if(!folder)return;
    await p.screenshot({path:folder+'/'+which+'-'+name+'.jpg',quality:95,scale:'css'});
  };
  const ready=async()=>{
    await p.waitForSelector('#loading.done',{state:'attached',timeout:80000});
    await p.waitForFunction(()=>document.querySelector('canvas')?.width>200);
    await p.evaluate(async()=>{for(let k=0;k<52;k++)await new Promise(requestAnimationFrame)});
    assert(await p.evaluate(()=>!document.querySelector('canvas').getContext('webgl2').isContextLost()));
  };
  const menu=async()=>{
    if(!await p.isVisible('#help'))await click('#info');
    if(!await p.isVisible('#guide-research'))await click('#tab-research');
    await p.waitForSelector('#guide-research');
  };
  const urlOf=sel=>p.locator(sel).evaluate(a=>a.href);
  await ready();
  assert.equal(p.url(),origin+'/?view=cup');
  assert.equal(await p.getAttribute('#view-cup','aria-pressed'),'true');
  const received=()=>p.evaluate(()=>performance.getEntriesByType('resource').filter(
    r=>new URL(r.name).pathname.includes('/docs/plates')).length);
  assert.equal(await received(),0,'The guide should not prefetch chapter pictures');
  await click('#info');
  assert.equal(await urlOf('#repository'),chapter);
  assert.equal(await p.getAttribute('#repository','rel'),'noopener');
  if(touch){
    assert.equal(await received(),0);
    await snap('settings');
    await click('#tab-research');
  }else{
    assert(await p.isVisible('#guide-controls')&&await p.isVisible('#guide-research'));
  }
  await p.waitForFunction(()=>performance.getEntriesByType('resource').filter(r=>
    new URL(r.name).pathname.includes('/docs/plates')).length===3,null,{timeout:10000});
  await p.evaluate(async()=>{for(let k=0;k<5;k++)await new Promise(requestAnimationFrame)});
  await snap('guide');
  assert.equal(await urlOf('#visit-01'),origin+'/01/');
  assert.equal(await urlOf('#visit-02'),origin+'/02/');
  assert.equal(await urlOf('#compare'),origin+'/03/compare.html?view=cup');
  const links=await p.locator('#help a').evaluateAll(arr=>arr.map(a=>a.href));
  assert.equal(new Set(links).size,links.length);
  assert(links.every(href=>href.startsWith(origin+'/')||href.startsWith(chapter)));
  const widths=touch?[[320,568],[390,844],[844,390],[568,320]]:[[1024,768],[880,600],[851,555],[850,555],[1440,930]];
  for(const [w,h] of widths){
    await p.setViewportSize({width:w,height:h});
    await p.waitForFunction(compact=>document.getElementById('guide-tabs').hidden!==compact,w<=850);
    await menu();
    const geometry=await p.evaluate(()=>{
      const root=document.querySelector('#help');
      const issues=[];
      for(const el of root.querySelectorAll('.guide-head,.guide-body,section,button,a,select,label')){
        if(!el.clientWidth)continue;
        if(el.scrollWidth>el.clientWidth+1)issues.push(el.id||el.textContent.slice(0,25));
      }
      for(const key of ['#close','#repository','#help']){
        const r=document.querySelector(key).getBoundingClientRect();
        if(r.x<0||r.y<0||r.right>innerWidth+1||r.bottom>innerHeight+1)issues.push(key);
      }
      return issues;
    });
    assert.deepEqual(geometry,[],w+'×'+h);
    if(w===850){
      await p.focus('#tab-research');await p.keyboard.press('ArrowLeft');
      assert(await p.isVisible('#guide-controls')&&!await p.isVisible('#guide-research'));
      await p.keyboard.press('End');
      assert(await p.isVisible('#guide-research')&&!await p.isVisible('#guide-controls'));
    }
    if(w===320||w===851)await snap('guide-'+w);
  }
  console.log(which,'links',links.length,'checked widths',widths,'chapter images',await received());
  await p.setViewportSize({width,height});
  for(const id of ['01','02']){
    await menu();
    await click('#visit-'+id);
    await p.waitForURL(origin+'/'+id+'/');
    await ready();
    const selector=id==='01'?'#view-attic':'#view-pages';
    assert.equal(await p.getAttribute(selector,'aria-pressed'),'true');
    await click('#closer');
    assert.notEqual(await p.innerText('#times'),'1×');
    await snap('archive-'+id);
    await p.goBack({waitUntil:'domcontentloaded',timeout:80000});
    await ready();
    assert.equal(p.url(),origin+'/?view=cup');
    console.log('Entered',id,'zoom, back to cup');
  }
  await menu();
  await click('#compare');
  await p.waitForURL(origin+'/03/compare.html?view=cup');
  await p.waitForFunction(()=>document.getElementById('enter').href.endsWith('?view=cup'));
  await click('#enter');
  await ready();
  assert.equal(await p.getAttribute('#view-cup','aria-pressed'),'true');
  console.log('Current view preserved through 02/03 comparison',p.url());
},width,height,{live,touch,dpr:touch?2:1,route:'/?view=cup'});
