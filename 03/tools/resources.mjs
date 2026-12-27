import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {sections} from '../views.js';

const phone=process.argv.includes('--touch');
const keys=process.argv.includes('--all')?Object.values(sections).flat():
  ['attic','bureau','reading','pages','eye','pc','cup','brass','throw','fray','window','shelf','door'];
await studio(async page=>{
  const stats=await page.evaluate(async keys=>{
    const {r}=lab.film,g=r.getContext(),mem=[];
    const lim=name=>g.getParameter(g[name]);
    const limit=lim('MAX_TEXTURE_IMAGE_UNITS');
    const points=['MAX_TEXTURE_SIZE','MAX_CUBE_MAP_TEXTURE_SIZE','MAX_TEXTURE_IMAGE_UNITS',
      'MAX_VERTEX_TEXTURE_IMAGE_UNITS','MAX_VARYING_VECTORS','MAX_COMBINED_TEXTURE_IMAGE_UNITS'];
    const limits=Object.fromEntries(points.map(k=>[k,lim(k)]));
    const samplers=['SAMPLER_2D','SAMPLER_3D','SAMPLER_CUBE','SAMPLER_2D_SHADOW',
      'SAMPLER_2D_ARRAY','SAMPLER_2D_ARRAY_SHADOW','SAMPLER_CUBE_SHADOW','INT_SAMPLER_2D',
      'INT_SAMPLER_3D','INT_SAMPLER_CUBE','INT_SAMPLER_2D_ARRAY','UNSIGNED_INT_SAMPLER_2D',
      'UNSIGNED_INT_SAMPLER_3D','UNSIGNED_INT_SAMPLER_CUBE','UNSIGNED_INT_SAMPLER_2D_ARRAY'].map(k=>g[k]);
    const tally=new Map();
    for(const key of keys){
      lab.nav.select(key);
      const now=performance.now();
      while(!lab.stats.done){
        if(performance.now()-now>45000)throw Error(key);
        await new Promise(requestAnimationFrame);
      }
      if(g.isContextLost()||g.getError()!==g.NO_ERROR)throw Error('WebGL at '+key);
      mem.push({key,...r.info.memory,programs:r.info.programs.length});
      for(const p of r.info.programs){
        if(tally.has(p.id))continue;
        const a=p.program,slots=[];
        let count=0;
        if(!g.getProgramParameter(a,g.LINK_STATUS))throw Error('link failed');
        for(let j=0;j<g.getProgramParameter(a,g.ACTIVE_UNIFORMS);j++){
          const {name,type,size}=g.getActiveUniform(a,j);
          if(!samplers.includes(type))continue;
          count+=size;slots.push(name);
        }
        tally.set(p.id,{count,slots});
      }
    }
    const entries=Array.from(tally.values()).sort((a,b)=>b.count-a.count);
    const distinct=[...new Map(entries.map(e=>[e.slots.join(' '),e])).values()];
    return {limits,peak:entries[0].count,active:tally.size,sets:distinct.slice(0,8),mem};
  },keys);
  for(const {count,slots} of stats.sets)console.log(count,slots.join(' '));
  console.log(stats.mem);
  console.log({limits:stats.limits,peak:stats.peak,programs:stats.active});
  assert.ok(stats.peak<=stats.limits.MAX_TEXTURE_IMAGE_UNITS);
},phone?390:864,phone?844:540,{touch:phone,dpr:phone?2:1,live:process.argv.includes('--live')});
