// Run from the repository root. Requires playwright-core and local Chrome.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {once} from 'node:events';
const {chromium}=createRequire(import.meta.url)('playwright-core');
export async function studio(task,width=832,height=520,options={}){
  const root=resolve('.');
  const server=createServer(async(req,res)=>{
   try{
     const path=new URL(req.url,'http://127.0.0.1').pathname;
     const file=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
     if(!file.startsWith(root+'/')||req.method!=='GET')throw Error('wrong path');
     const t={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.bin':'application/octet-stream','.png':'image/png'}[extname(file)];
     if(!t)throw Error('unexpected extension '+path);
     const b=await readFile(file);res.writeHead(200,{'Content-Type':t,'Content-Length':b.length});res.end(b);
   }catch(e){console.error(e.message);res.writeHead(500).end()}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width,height},hasTouch:!!options.touch,isMobile:!!options.touch,deviceScaleFactor:options.dpr||1});
    if(options.prepare)await options.prepare(page);
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    page.on('console',e=>{
      if(e.type()==='error'){console.error(e.text().slice(0,800));errors.push(e.text().slice(0,240))}
    });
    const origin=options.live?'https://yo4e.github.io/Viewrawe':'http://127.0.0.1:'+server.address().port;
    const route=options.route??'/03/?lab';
    page.on('response',r=>{if(!r.ok()&&r.status()>=400)errors.push([r.status(),r.url()].join(' '))});
    await page.goto(origin+route,{timeout:90000,waitUntil:'domcontentloaded'});
    if(options.ready)await page.locator(options.ready).first().waitFor({state:'attached',timeout:70000});
    else if(route.includes('lab'))await page.waitForFunction(()=>window.lab?.stats.done,null,{timeout:70000});
    else await page.locator('#loading.done').waitFor({state:'attached',timeout:70000});
    await task(page,origin);
    if(errors.length)throw Error(errors[0]);
    await page.close();
  }finally{
    // Do not keep the read-only preview or its idle HTTP sockets alive
    // while waiting for the browser process to leave.
    server.close();server.closeAllConnections();
    await browser.close();
  }
}
