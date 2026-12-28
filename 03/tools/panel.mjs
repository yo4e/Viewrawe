// Layout-only regression. Replace the main module, so no scene, remotely
// hosted assets or GPU timings are involved. Use deliberately long labels.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
const dir=process.argv.find(a=>a.startsWith('--images='))?.slice(9);
const sizes=[[320,568],[360,740],[375,812],[390,844],[412,915],[450,828],[568,320],[633,355],[710,390],[844,390],[768,1024],[1280,800]];
const mock=`
  import {readings} from './readings.js';
  const counters=readings(panel=>panel.showModal());
  const f={w:1920,h:1080,triangles:1234567,calls:177,secondary:{triangles:435678,passes:3,calls:124},samples:1};
  for(let i=1;i<=36;i++){
    counters.frame(i*35,i*35+9,{...f,w:i<16?1920:1440,h:i<16?1080:810},'auto');
  }
  for(let i=1;i<=48;i++){
    counters.frame(1260+i*35,1260+i*35+9,{...f,still:true,target:48,samples:i,done:i===48,accumulationMs:35*i},'auto');
  }
  for(const id of ['全景','机上','ノート','鉛筆','珈琲','眼鏡','灯り','ソファ']){
    const b=document.createElement('button');b.textContent=id;document.querySelector('nav').append(b);
  }
  counters.toggle();
  document.getElementById('loading').classList.add('done');
  export const started=Promise.resolve();
`;
const prepare=async p=>{
  await p.route('**/03/main.js*',r=>r.fulfill({status:200,body:mock,contentType:'text/javascript'}));
  await p.route('**/03/engine.js*',()=>{throw Error('Layout test may not instantiate WebGL')});
};
await studio(async page=>{
  await page.waitForFunction(()=>document.querySelector('#rate').textContent==='28.6');
  await page.waitForTimeout(450);
  const failures=[];
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    const result=await page.evaluate(()=>{
      const visible=[];
      const issues=[];
      for(const el of document.querySelectorAll('.word,.tools button,#meter,nav,#pad,#magnify')){
        const a=el.getBoundingClientRect();
        if(!a.width)continue;
        const id=el.id||el.className||el.tagName;
        if(a.left<-.1||a.right>innerWidth+.1||a.top<-.1||a.bottom>innerHeight+.1||
           el.scrollWidth>el.clientWidth+1)issues.push(id+' clipped');
        for(const [other,b] of visible)if(a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)
          issues.push(id+' overlaps '+other);
        visible.push([id,a]);
      }
      return issues;
    });
    if(dir&&[320,390,568,710,1280].includes(width))await page.screenshot({path:dir+'/panel-'+width+'.png'});
    await page.click('#meter');
    const overflow=await page.evaluate(()=>{
      const panel=document.querySelector('#readings'),body=panel.querySelector('.explain');
      const a=panel.getBoundingClientRect(),b=panel.querySelector('#dismiss').getBoundingClientRect();
      return a.left<0||b.right>a.right||a.right>innerWidth||a.bottom>innerHeight||
             body.scrollWidth>body.clientWidth||body.clientHeight<100;
    });
    if(overflow)result.push('dialog clipped');
    assert((await page.textContent('#environment')).includes('·'));
    if(dir&&[320,390,568,1280].includes(width))await page.screenshot({path:dir+'/details-'+width+'.png'});
    await page.click('#dismiss');
    if(result.length)failures.push([width,height,result]);
  }
  assert.deepEqual(failures,[]);
  console.log('No overlap in '+sizes.length+' layout fixtures');
},390,844,{prepare,route:'/03-preview/'});
