import * as T from '../vendor/three.module.js';

// A bounded array of sRGB tiles. Consumers get a table of *active*
// pages, independent of cache history. A late request does not edit the
// current picture. Only a complete batch may replace the table.
export function tileStore({cols,rows,edge,limit,source}){
  const bytes=edge*edge*4;
  const table=new T.DataTexture(new Uint8Array(cols*rows*4),cols,rows);
  table.userData.mutable=true;
  table.needsUpdate=true;
  const blank=new T.DataArrayTexture(new Uint8Array(4),1,1,1);
  blank.needsUpdate=true;
  let texture=null,current=null,tick=0;
  const frames=Array.from({length:limit},()=>({id:-1,stamp:0}));
  const failed=new Map();
  const env={table:{value:table},data:{value:blank}};
  const stats={requested:0,received:0,cancelled:0,failed:0,bytes:0,updates:0,active:[],wanted:[]};

  function show(ids){
    const m=table.image.data;
    m.fill(0);
    const active=new Set();
    frames.forEach(({id},i)=>{
      if(id<0||!ids.includes(id))return;
      m[id*4]=i+1;active.add(id);
    });
    for(const id of active){
      const x=id%cols;
      const left=x?id-1:id+cols-1;
      const right=x===cols-1?id-cols+1:id+1;
      // Neighbours in order left, right, above, below. Feather to
      // the base pyramid where the requested level is unavailable.
      m[id*4+1]=(active.has(left)?1:0)+(active.has(right)?2:0)+
        (active.has(id-cols)?4:0)+(active.has(id+cols)?8:0);
    }
    table.needsUpdate=true;
    stats.active=[...active].sort((a,b)=>a-b);
  }
  function commit(ids,got){
    if(!got.size)return false;
    if(!texture){
      texture=new T.DataArrayTexture(new Uint8Array(bytes*limit),edge,edge,limit);
      texture.colorSpace=T.SRGBColorSpace;
      texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
      texture.generateMipmaps=true;
      env.data.value=texture;
    }
    for(const [id,pixels] of got){
      let i=-1;
      for(let j=0;j<frames.length;j++){
        const e=frames[j];
        if(ids.includes(e.id))continue;
        if(i===-1||e.stamp<frames[i].stamp)i=j;
      }
      if(i<0)throw Error('Tile cache exhausted');
      frames[i]={id,stamp:++tick};
      texture.image.data.set(pixels,i*bytes);
      texture.addLayerUpdate(i);
    }
    texture.needsUpdate=true;
    stats.updates++;
    show(ids);
    return true;
  }
  async function obtain(id,controller){
    const {signal}=controller;
    const reply=await fetch(source(id),{signal,priority:'low'});
    if(!reply.ok)throw Error('Tile response '+reply.status);
    const blob=await reply.blob();
    if(signal.aborted)return;
    stats.bytes+=blob.size;
    const image=await createImageBitmap(blob);
    try{
      if(image.width!==edge||image.height!==edge)throw Error('Tile dimensions');
      if(signal.aborted)return;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=edge;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(image,0,0);
      const data=ctx.getImageData(0,0,edge,edge).data;
      canvas.width=canvas.height=1;
      return data;
    }finally{image.close()}
  }
  function cancel(){
    if(!current)return;
    const stale=current;current=null;stale.abort();stats.cancelled++;
  }
  function request(ids,ready){
    cancel();
    ids=Array.from(new Set(ids)).slice(0,limit);
    stats.wanted=ids;
    show(ids);
    const now=performance.now();
    const queue=ids.filter(id=>!(failed.get(id)>now)&&!stats.active.includes(id));
    for(const f of frames)if(ids.includes(f.id))f.stamp=++tick;
    if(!queue.length||typeof createImageBitmap!=='function')return;
    const batch=current=new AbortController();
    const got=new Map();
    async function worker(){
      while(current===batch&&queue.length){
        const id=queue.shift();stats.requested++;
        try{
          const pixels=await obtain(id,batch);
          if(pixels&&current===batch){got.set(id,pixels);stats.received++}
        }catch{
          if(current!==batch||batch.signal.aborted)return;
          stats.failed++;failed.set(id,performance.now()+30000);
        }
      }
    }
    // The base image remains valid even if the user is offline. Finish
    // once per set, not once per HTTP response or progressive sub-ray.
    const finish=()=>{
      clearTimeout(timeout);
      if(current!==batch)return;
      current=null;
      ready(commit(ids,got));
    };
    // Stop waiting even for a decoder which did not observe abort.
    const timeout=setTimeout(()=>{batch.abort();finish()},4500);
    batch.signal.addEventListener('abort',()=>{
      queue.length=0;clearTimeout(timeout);
    },{once:true});
    Promise.all([worker(),worker(),worker()]).then(finish);
  }
  return {stats,env,cancel,request,retry:()=>failed.clear(),get pending(){return !!current}};
}
