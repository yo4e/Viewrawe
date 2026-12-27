// Cache just two original authored colour layers from 01. No image,
// font, site or account outside the checkout is needed.
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--mute-audio']});
try{
  const page=await browser.newPage();
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='http://artwork.localhost')return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8">'});
    if(!/^\/(src|vendor|03)\/[A-Za-z0-9_./-]+\.js$/.test(url.pathname))return route.abort();
    const body=await readFile('.'+url.pathname);
    return route.fulfill({contentType:'text/javascript',body});
  });
  await page.goto('http://artwork.localhost/');
  const drawings=await page.evaluate(async()=>{
    const T=await import('/vendor/three.module.js');
    const {study}=await import('/src/study.js');
    const {chart}=await import('/03/objects/medallion.js');
    const root=study((kind,color,options)=>new T.MeshStandardMaterial({color,...options}));
    let image;
    root.getObjectByName('Lakeshore').traverse(o=>{
      if(o.isMesh&&o.material.emissiveMap)image=o.material.emissiveMap.image;
    });
    const {data,width,height}=chart(root.getObjectByName('Woven medallion').material.map).image;
    const dye=document.createElement('canvas');
    dye.width=width;dye.height=height;
    dye.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer),width,height),0,0);
    return {lakeshore:image.toDataURL(),dyestuff:dye.toDataURL()};
  });
  for(const [key,url] of Object.entries(drawings)){
    if(!url.startsWith('data:image/png;base64,'))throw Error('Artwork export');
    const result=spawnSync('python3',['-c',`
from PIL import Image
import sys,io
a=Image.open(io.BytesIO(sys.stdin.buffer.read()))
assert a.getextrema()[3]==(255,255)
a.convert('RGB').save(sys.argv[1],method=6,lossless=True)
print(sys.argv[1],a.size)
`,'03/'+key+'.webp'],{input:Buffer.from(url.split(',')[1],'base64')});
    if(result.status!==0)throw Error(result.stderr.toString());
    console.log(result.stdout.toString().trim());
  }
}finally{await browser.close()}
