// At the reader the opaque depth is the straight ray, while the colour
// may already belong entirely to another optical path. Verify that the
// correction neither changes the source colour nor edits uncovered pixels.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {studio} from './studio.mjs';
import {views} from '../views.js';

const args=process.argv.slice(2);
const mobile=args.includes('--touch'),live=args.includes('--live');
const W=mobile?234:512,H=mobile?506:320;
// Select the actual lower-precision player path for one test tab. This
// simulates missing renderable float textures, not a particular device.
const bytes=args.includes('--rgba8');
const prepare=bytes?p=>p.addInitScript(()=>{
  const proto=WebGL2RenderingContext.prototype;
  const get=proto.getExtension;
  proto.getExtension=function(name){
    return /^EXT_color_buffer_(?:half_)?float$/i.test(name)?null:get.call(this,name);
  };
}):null;
const dest=args.find(a=>a.startsWith('--csv='))?.slice(6);
const poses={
  across:[-.856,.835,-1.035,-.866,.805,-1.129,24],
  lower:[-.859,.827,-1.035,-.866,.805,-1.129,24],
  upper:[-.853,.844,-1.035,-.866,.805,-1.129,24],
  ferrule:[-.768,.848,-1.062,-.785,.803,-1.114,24],
  reverse:[-.891,.833,-1.195,-.834,.808,-1.133,28],
  behind:[-.826,.8072,-1.156,-.815,.8022,-1.126,24]
};
for(const k of ['folded','eye','flora','attic','bureau','keys','tip','coffee','loops','window'])
  poses[k]=views[k][mobile?2:1];
const rows=[];
await studio(async page=>{
  for(const [name,pose] of Object.entries(poses)){
    const data=await page.evaluate(async({pose,W,H,bytes})=>{
      const T=await import('./vendor/three.module.js');
      const {world,film}=lab,{r,U}=film,c=world.camera,gl=r.getContext();
      const lenses=[...new Set(world.scene.children.map(o=>o.material).filter(m=>m?.userData.finish==='reader'))];
      if(lenses.length!==2||lenses.some(m=>m.premultipliedAlpha||m.depthWrite||m.blending!==T.CustomBlending))
        throw Error('Unexpected lens construction');
      if(film.hdr===bytes)throw Error('Unexpected render precision');
      c.position.fromArray(pose);
      c.lookAt(...pose.slice(3,6));c.fov=pose[6];c.updateMatrixWorld();
      world.focusPoint=null;
      film.present.visible=false;
      film.precision=0;  // one exposure, no history or residual
      film.motion=3;     // in motion, allow MSAA but never use the previous image
      const read=target=>{
        if(target.texture.type!==(bytes?T.UnsignedByteType:T.HalfFloatType))throw Error('Storage type');
        const BufferType=bytes?Uint8Array:Uint16Array;
        const buffer=new BufferType(W*H*4);
        r.readRenderTargetPixels(target,0,0,W,H,buffer);
        if(gl.isContextLost()||gl.getError())throw Error('Invalid read');
        return buffer;
      };
      const results=[];
      for(const still of [true,false]){
        function draw(mode){
          for(const m of lenses)m.blending=mode===0?T.NormalBlending:T.CustomBlending;
          U.pathContact.value=mode===0?0:1;
          U.contact.value=mode===2?0:1;
          film.expose(W,H,0,still,24,still?0:16.67);
          return {input:read(film.image),output:read(film.sum)};
        }
        // Prime secondary views at this pose before comparing the controls.
        draw(1);
        const old=draw(0),now=draw(1),off=draw(2);
        const one=bytes?255:0x3c00;
        let unmasked=0,masked=0,mixed=0,rgb=0,outside=0,inside=0,
          changed=0,lost=0,active=0,unexpected=0,background=0;
        for(let i=0;i<now.input.length;i+=4){
          const a=now.input[i+3];
          if(a>one||a>old.input[i+3])unexpected++;
          if(a===one)unmasked++;
          else if(a===0)masked++;
          else mixed++;
          if(old.input[i+3]!==one)background++;
          let source=false,correction=false,contact=false;
          for(let j=i;j<i+3;j++){
            if(old.input[j]!==now.input[j]||now.input[j]!==off.input[j])source=true;
            if(old.output[j]!==now.output[j])correction=true;
            if(now.output[j]!==off.output[j])contact=true;
          }
          if(source)rgb++;
          if(correction)changed++;
          if(a===one&&correction)outside++;
          if(a===0&&contact)inside++;
          if(a===one&&contact)active++;
          if(a===one&&!contact&&correction)lost++;
        }
        results.push({phase:still?'still':'moving',width:W,height:H,samples:film.image.samples,
          unmasked,masked,mixed,rgb,outside,inside,changed,lost,active,unexpected,background});
      }
      return results;
    },{pose,W,H,bytes});
    for(const r of data){
      console.log(name,r.phase,'opaque',r.unmasked,'lens',r.masked,'partial',r.mixed,'corrected',r.changed,
        'errors',r.rgb,r.outside,r.inside,r.unexpected,'old alpha below one',r.background);
      rows.push({name,...r});
    }
  }
},W,H,{touch:mobile,dpr:1,live,prepare});
if(dest){
  const list=[Object.keys(rows[0]),...rows.map(Object.values)];
  writeFileSync(dest,list.map(row=>row.join(',')).join('\n')+'\n',{flag:'wx'});
}
for(const r of rows){
  assert.equal(r.unmasked+r.masked+r.mixed,W*H);
  assert.equal(r.rgb+r.outside+r.inside+r.lost+r.unexpected+r.background,0,r.name+' '+r.phase);
  if(['across','folded','eye','ferrule'].includes(r.name))assert(r.masked>100&&r.changed>10,r.name);
  if(['keys','tip','coffee','loops','window'].includes(r.name))assert.equal(r.changed,0,r.name);
}
