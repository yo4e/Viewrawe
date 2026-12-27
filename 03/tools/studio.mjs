// Run from the repository root. Requires playwright-core and local Chrome.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {once} from 'node:events';
const {chromium}=createRequire(import.meta.url)('playwright-core');
export async function studio(task,width=832,height=520){
  const root=resolve('.');
  const server=createServer(async(req,res)=>{
   try{
     const path=new URL(req.url,'http://127.0.0.1').pathname;
     const file=resolve(root,'.'+path+(path.endsWith('/')?'index.html':''));
     if(!file.startsWith(root+'/')||req.method!=='GET')throw Error('wrong path');
     const t={'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml','.bin':'application/octet-stream','.png':'image/png'}[extname(file)];
     if(!t)throw Error('unexpected extension '+path);
     const b=await readFile(file);res.writeHead(200,{'Content-Type':t,'Content-Length':b.length});res.end(b);
   }catch(e){console.error(e.message);res.writeHead(500).end()}
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
  try{
    const page=await browser.newPage({viewport:{width,height}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    page.on('console',e=>{
      if(e.type()==='error'){console.error(e.text().slice(0,800));errors.push(e.text().slice(0,240))}
    });
    await page.goto('http://127.0.0.1:'+server.address().port+'/03/?lab',{timeout:90000});
    await page.waitForFunction(()=>window.lab?.stats.done,null,{timeout:70000});
    await task(page);
    if(errors.length)throw Error(errors[0]);
  }finally{await browser.close();server.close();server.closeAllConnections()}
}
