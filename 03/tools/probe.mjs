// Optional offline tool. With a running dev server, pass an output WebP path.
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  page.on('console',e=>console.log(e.text().slice(0,500)));
  await page.goto('http://127.0.0.1:8022/03/?bake');
  await page.waitForFunction(()=>!!window.encodeProbe,null,{timeout:90000});
  const data=await page.evaluate(()=>window.encodeProbe());
  for(const [i,url] of data.entries()){
    if(!url.startsWith('data:image/webp;base64,'))throw Error('Missing WebP encoder');
    await writeFile(process.argv[2]+'/'+['room','desk-probe'][i]+'.webp',Buffer.from(url.split(',')[1],'base64'));
  }
}finally{await browser.close()}
