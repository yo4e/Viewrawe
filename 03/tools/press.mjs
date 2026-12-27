// Drawn off-line, using Canvas paths. No image files or fonts are fetched.
// The compressed sheet is an ink/albedo layer. Relief and light are applied
// when the player looks at the print, before the glazing is blended.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e));
  await page.addScriptTag({type:'module',content:readFileSync(new URL('engrave.js',import.meta.url),'utf8')+
    '\nwindow.botanical=botanical;'});
  await page.waitForFunction(()=>!!window.botanical);
  for(const [index,name] of ['polypody','laurel','rowan'].entries()){
    const data=await page.evaluate(i=>window.botanical(i,1.28).toDataURL('image/webp',.948),index);
    if(!data.startsWith('data:image/webp;base64,'))throw Error('Sheet encoding failed');
    const bytes=Buffer.from(data.split(',')[1],'base64');
    writeFileSync(new URL('../'+name+'.webp',import.meta.url),bytes);
    console.log(name,bytes.length);
  }
}finally{await browser.close()}
