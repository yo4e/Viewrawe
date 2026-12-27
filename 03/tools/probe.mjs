// Run from the repository root. Requires playwright-core and local Chrome.
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {once} from 'node:events';
const {chromium}=createRequire(import.meta.url)('playwright-core');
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
  const page=await browser.newPage({viewport:{width:800,height:500}});
  const errors=[];
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)});
  page.on('console',e=>{
    if(e.type()==='error'){console.error(e.text().slice(0,800));errors.push(e.text().slice(0,240))}
  });
  await page.goto('http://127.0.0.1:'+server.address().port+'/03/?bake',{timeout:120000});
  await page.waitForFunction(()=>!!window.encodeProbe,null,{timeout:60000});
  const data=await page.evaluate(()=>window.encodeProbe());
  if(errors.length)throw Error(errors[0]);
  console.log(JSON.stringify(await page.evaluate(()=>window.probeMetrics)));
  for(const [key,url] of Object.entries(data)){
    if(!url.startsWith('data:image/webp;base64,')||!/^[a-z]+$/.test(key))throw Error('Probe encoding failed');
    const bytes=Buffer.from(url.split(',')[1],'base64');
    await writeFile('03/light/'+key+'.webp',bytes);console.log(key,bytes.length);
  }
}finally{await browser.close();server.close()}
