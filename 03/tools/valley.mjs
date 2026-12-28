// Exercise streaming in the player, including requests that finish out
// of order and an unavailable server. No mock geometry or mock shader.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';
const phone=process.argv.includes('--touch');
const sites={
  valley:[-.047,1.788,-1.05,.207,1.824,-1.978,9],
  village:[.811,1.386,1.287,.994,1.412,2.198,12],
  crown:[-.431,1.762,-1.277,-.63,1.91,-1.978,19],
  south:[-.442,1.824,-1.181,-.355,1.815,-1.978,12],
  distant:[.924,1.315,1.505,.996,1.424,2.198,7],
  wide:[-.121,1.609,-1.651,-.21,1.69,-1.978,37]
};
await studio(async page=>{
  const result=await page.evaluate(async sites=>{
    const {nav,world,film}=lab,{landscape,state}=world;
    const {stats}=landscape;
    const g=film.r.getContext();
    const records=[];
    async function wait(check){
      const now=performance.now();
      while(!check()){
        if(performance.now()-now>45000)throw Error('Tile timeout');
        await new Promise(requestAnimationFrame);
      }
    }
    const move=key=>sites[key]?nav.apply(sites[key],key):nav.select(key);
    function sample(key){
      const {active,wanted,cancelled,failed,updates,received,requested,bytes,view}=stats;
      const dims=state.valleyData.value.image;
      if(g.isContextLost()||g.getError())throw Error('GL '+key);
      records.push({key,active:[...active],wanted:[...wanted],cancelled,failed,updates,
        received,requested,bytes,rays:view?.rays,hits:view?.visible,ms:view?.ms,depth:dims.depth});
    }
    const settled=()=>lab.stats.done;
    sample('entry');
    // Hold *one* batch until looking away. It must neither advance the
    // cache nor wake or invalidate a completely different view.
    const native=window.fetch.bind(window);
    window.fetch=(url,options={})=>String(url).includes('/valley/')?
      new Promise((_,reject)=>options.signal.addEventListener('abort',()=>{
        reject(new DOMException('Aborted','AbortError'));
      },{once:true})):native(url,options);
    move('village');await wait(()=>landscape.pending);
    sample('waiting');
    move('pages');await wait(settled);
    sample('away');
    window.fetch=native;
    for(const key of ['valley','pages','valley','village','crown','south','distant','wide','window']){
      move(key);await wait(settled);sample(key);
    }
    lab.configure({valleyDetail:0});move('valley');await wait(settled);sample('coarse');
    lab.configure({valleyDetail:1});move('valley');await wait(settled);sample('back');
    // While offline, deliberately point outside the resident area.
    // Assert the actual film resolves before restoring the network.
    window.fetch=(url,options)=>String(url).includes('/valley/')?
      Promise.reject(new TypeError('Synthetic offline')):native(url,options);
    const corners=[
      [.043,1.75,-1.766,-.62,1.80,-1.978,10],
      [.881,1.397,2.083,.673,1.461,2.198,12],
      [.745,1.41,2.071,1.002,1.447,2.198,10]
    ];
    let chosen;
    for(const pose of corners){
      nav.apply(pose);await wait(settled);
      if(stats.failed>0&&!stats.active.length){chosen=pose;break}
    }
    const offline={failed:stats.failed,active:[...stats.active],pending:landscape.pending,
      settled:lab.stats.done,shots:lab.stats.samples,ok:g.getError()===g.NO_ERROR};
    window.fetch=native;
    if(chosen){
      window.dispatchEvent(new Event('online'));await wait(settled);
      offline.restored=[...stats.active];
    }
    return {records,offline};
  },sites);
  for(const row of result.records)console.log(JSON.stringify(row));
  console.log(JSON.stringify(result.offline));
  const [entry,waiting,away,a,pages,b]=result.records;
  assert.ok(waiting.requested>entry.requested);
  assert.ok(away.cancelled>entry.cancelled&&away.updates===entry.updates);
  assert.ok(!away.active.length&&!pages.active.length&&a.active.length);
  assert.equal(a.requested,b.requested);
  assert.deepEqual(a.active,b.active);
  assert.equal(result.records.at(-2).active.length,0);
  assert.deepEqual(result.records.at(-1).active,b.active);
  for(const q of result.records){
    assert.equal(q.failed,0);
    assert.ok(q.active.length<=(phone?6:10));
    if(q!==waiting)assert.deepEqual(q.active,[...q.wanted].sort((a,b)=>a-b));
  }
  const {offline}=result;
  assert.ok(offline.failed>0&&!offline.active.length&&!offline.pending);
  assert.ok(offline.settled&&offline.shots>0&&offline.ok&&offline.restored?.length);
},phone?390:832,phone?844:520,{touch:phone,dpr:phone?2:1,live:process.argv.includes('--live')});
