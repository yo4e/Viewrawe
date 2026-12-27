// Inject errors only into this browser's requests to the local dev server.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
try{
  const base='http://127.0.0.1:8022/';
  for(const [asset,failures] of [['src/bureau.js',1],['src/bureau.js',2],['02/light/vertices.bin',1]]){
    const page=await browser.newPage({viewport:{width:890,height:640}});
    let attempts=0;
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(base+asset,async route=>{
      if(++attempts<=failures)await route.fulfill({status:503,body:'Simulated offline asset'});
      else await route.continue();
    });
    const url=base+'02/?view=tip';
    await page.goto(url,{waitUntil:'domcontentloaded'});
    if(failures===2){
      await page.locator('#retry').waitFor({state:'visible',timeout:12000});
      await page.waitForTimeout(1800);
      assert.equal(attempts,2);
      await page.locator('#retry').click();
    }
    await page.locator('#loading.done').waitFor({state:'attached',timeout:30000});
    assert.equal(await page.locator('#view-tip').getAttribute('aria-pressed'),'true');
    assert.equal(page.url(),url);
    assert.equal(attempts,failures+1);
    assert.equal(await page.evaluate(()=>!!history.state?.viewraweReload),false);
    assert.deepEqual(errors,[]);
    console.log(asset,{failures,attempts,restored:true});
    await page.close();
  }
}finally{await browser.close()}
