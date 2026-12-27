// Run from the project root with playwright-core and Google Chrome.
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const destination='work/02/browser';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const local=process.argv.includes('--local'),base=local?'http://127.0.0.1:8022/':'https://yo4e.github.io/Viewrawe/';
const url=base+'02/',prefix=local?'test':'live';
await fs.mkdir(destination,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
const errors=[],matched=new Set(),requests=[];
const wait=t=>new Promise(r=>setTimeout(r,t));
async function make(mobile){
 const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:mobile?3:2,isMobile:mobile,hasTouch:mobile});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,500))});
 page.on('requestfailed',r=>errors.push([r.url(),r.failure()]));
 page.on('response',r=>{
  if(!r.url().startsWith(base))return;
  let path=r.url().split('?')[0].slice(base.length);
  if(!path||path.endsWith('/'))path+='index.html';
  if(!r.ok())errors.push('HTTP '+r.status()+' '+path);
  if(!matched.has(path))requests.push((async()=>{
    try{
      const b=await r.body(),expected=await fs.readFile(path);
      if(b.equals(expected))matched.add(path);else errors.push(path+' mismatch');
    }catch(e){errors.push('read '+path+' '+e.message.slice(0,100))}
  })());
 });
 return page;
}
async function shot(page,name){await page.screenshot({path:destination+'/'+prefix+'-'+name+'.png',scale:'css'})}
try{
 for(const mobile of local?[true]:[false,true]){
  const page=await make(mobile);
  const response=await page.goto(url,{waitUntil:'domcontentloaded'});
  console.log('open',url,response.status(),mobile,await page.title());
  await page.waitForSelector('#loading.done',{state:'attached',timeout:90000});
  await wait(2650);
  const ready=await page.evaluate(()=>{const g=document.querySelector('canvas').getContext('webgl2');const buttons=[...document.querySelectorAll('nav button')];return {gl:g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),start:performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)]),res:[g.drawingBufferWidth,g.drawingBufferHeight],nav:buttons.map(b=>[b.textContent,b.offsetWidth,b.scrollWidth])}});
  console.log('Draw',ready);
  await shot(page,mobile?'phone':'start');
  if(!mobile){
   await page.mouse.click(761,451);await wait(350);
   await page.click('#view-tip');await page.click('#info');
   await page.selectOption('#quality','high');await page.check('#measure');await page.click('#close');
   await page.waitForFunction(()=>document.querySelector('#meter').textContent.includes('48 / 48'),null,{timeout:60000});
   console.log('high',await page.locator('#meter').innerText());
   await shot(page,'high');
   await page.click('#info');await page.uncheck('#measure');await page.selectOption('#quality','auto');await page.click('#close');
   await page.click('#closer');await wait(1700);
   assert.equal(await page.locator('#times').innerText(),'1.4×');
   await shot(page,'zoom');
   await page.click('#view-pages');await page.click('#orbit');await page.mouse.move(690,425);
   await page.mouse.down();await page.mouse.move(544,486,{steps:12});await page.mouse.up();
   await wait(1900);await shot(page,'turn');await page.click('#orbit');
   await page.keyboard.press('Escape');await page.keyboard.down('w');await wait(960);await page.keyboard.up('w');
   await page.mouse.move(660,490);await page.mouse.wheel(-110,-90);
   await wait(2000);await shot(page,'walking');
   await page.keyboard.press('h');await wait(500);await page.keyboard.press('h');
   await page.click('#info');await page.check('#axisX');await page.check('#axisY');await page.click('#close');
   await page.goto(url+'?view=tip');
   await page.waitForSelector('#loading.done',{state:'attached',timeout:90000});
   assert.equal(await page.locator('#view-tip').getAttribute('aria-pressed'),'true');
   assert(await page.isChecked('#axisX')&&await page.isChecked('#axisY'));
   console.log('Direct link tip and two saved toggles OK');
  }else{
   const c=await page.context().newCDPSession(page);
   const evt=(type,touchPoints)=>c.send('Input.dispatchTouchEvent',{type,touchPoints});
   await page.locator('#view-tip').tap();await wait(1200);await shot(page,'phone-tip');
   await evt('touchStart',[{x:136,y:359},{x:240,y:360}]);await evt('touchMove',[{x:82,y:359},{x:320,y:366}]);await evt('touchEnd',[]);
   await wait(1150);
   console.log('pinch',await page.locator('#times').innerText());
   assert.equal(await page.locator('#times').innerText(),'2.3×');
   await shot(page,'phone-zoom');
   await page.locator('#view-attic').tap();await wait(550);
   await evt('touchStart',[{x:55,y:720}]);await evt('touchMove',[{x:54,y:672}]);await wait(500);await evt('touchEnd',[]);
   await evt('touchStart',[{x:171,y:330}]);await evt('touchMove',[{x:122,y:378}]);await evt('touchEnd',[]);
   await wait(950);await shot(page,'phone-step');
   await page.locator('#info').tap();await shot(page,'phone-settings');await page.locator('#close').tap();
  }
  await Promise.all(requests);await page.close();
 }
 if(!local){
 const page=await make(false);
 await page.goto(url+'compare.html');
 for(let i=0;i<11;i++){
   await page.locator('nav button').nth(i).click();
   await page.waitForFunction(()=>[...document.querySelectorAll('figure img')].every(im=>im.complete&&im.naturalWidth===1600));
   await page.locator('input').press('ArrowRight');
   assert.equal(await page.locator('input').inputValue(),'51');
   if(i===0)await shot(page,'compare');
   for(const n of [100,0,50]){
     await page.locator('[data-p="'+n+'"]').click();
     assert.equal(await page.locator('input').inputValue(),String(n));
   }
 }
 await Promise.all(requests);
 console.log('Matched',matched.size,'including main',matched.has('02/main.js'));
 assert.ok(matched.has('02/light/vertices.bin'));assert.ok(matched.has('02/light/desk-probe.webp'));
 }
 assert.equal(errors.length,0);
}finally{console.log('issues',errors);await browser.close()}
