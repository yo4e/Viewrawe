// Draw from the same hierarchy used for picking. A node wholly inside
// the viewing volume is accepted as a single index interval, unless it
// overlaps an active occlusion cone. Children inherit only undecided
// tests. Retain original index order including transparent triangles.
import {leaf,fan} from './survey.js';
import {shadows,budget} from './shadows.js';
const padding=.000035;
export function screening(guide,bytes){
  const shield=shadows(bytes),planes=new Float64Array(24+20*budget);
  const stats={candidates:0,examined:0,occluded:0,skipped:0,submitted:0,copies:0,segments:0};
  const sets=guide.bvh.map(entry=>{
    const {mesh,ids,levels}=entry,g=mesh.geometry;
    if(g.drawRange.start!==0||g.drawRange.count<ids.length||g.groups.length)
      throw Error('Static full batches required');
    mesh.frustumCulled=false;
    // Uncut storage remains shared with the picker and the strand builders.
    const src=g.userData.fullIndex=ids===g.index.array?ids.slice():ids;
    entry.ids=src;
    const ranges=levels.map((_,j)=>leaf*fan**j);
    return {mesh,src,levels,ranges,old:[0,ids.length],work:[]};
  });
  let current,next,end;
  function include(start,stop){
    if(start===end)next[next.length-1]=stop;
    else next.push(start,stop);
    end=stop;
  }
  function visit(level,start,fringe,test){
    const bounds=current.levels[level];
    const count=Math.min(bounds.length/6,start+fan);
    const stride=current.ranges[level];
    node:for(let id=start;id<count;id++){
      stats.examined++;
      let k=id*6;
      const x=bounds[k],y=bounds[k+1],z=bounds[k+2];
      const X=bounds[k+3],Y=bounds[k+4],Z=bounds[k+5];
      let f=fringe,cones=test;
      for(let todo=fringe;todo;todo&=todo-1){
        const j=31-Math.clz32(todo&-todo);
        k=j*4;
        const u=planes[k],v=planes[k+1],w=planes[k+2],d=planes[k+3];
        if((u<0?x:X)*u+(v<0?y:Y)*v+(w<0?z:Z)*w+d< -padding)continue node;
        if((u<0?X:x)*u+(v<0?Y:y)*v+(w<0?Z:z)*w+d>=padding)f^=1<<j;
      }
      const from=id*stride,to=Math.min(from+stride,current.src.length);
      for(let todo=test;todo;todo&=todo-1){
        const j=31-Math.clz32(todo&-todo);
        let covered=true;
        const s=24+20*j,stop=s+20;
        for(k=s;k<stop;k+=4){
          const u=planes[k],v=planes[k+1],w=planes[k+2],d=planes[k+3];
          if((u<0?x:X)*u+(v<0?y:Y)*v+(w<0?z:Z)*w+d< -padding){
            cones^=1<<j;covered=false;break;
          }
          if((u<0?X:x)*u+(v<0?Y:y)*v+(w<0?Z:z)*w+d<padding)covered=false;
        }
        if(covered){stats.occluded+=(to-from)/3;continue node}
      }
      if(level&&(f||cones))visit(level-1,id*fan,f,cones);
      else include(from,to);
    }
  }
  function commit(){
    const {old,src,mesh}=current;
    mesh.visible=next.length>0;
    if(!mesh.visible){stats.skipped++;return}
    const g=mesh.geometry,idx=g.index;
    stats.segments+=next.length/2;
    let changed=next.length!==old.length;
    if(!changed)for(let k=0;k<next.length;k++)if(next[k]!==old[k]){changed=true;break}
    if(changed){
      // A single continuous range can be selected directly from a
      // pristine index buffer. Otherwise copy only retained intervals.
      let size=0;
      if(next.length===2&&!current.edited){
        g.setDrawRange(next[0],next[1]-next[0]);
      }else{
        for(let k=0;k<next.length;k+=2){
          idx.array.set(src.subarray(next[k],next[k+1]),size);
          size+=next[k+1]-next[k];
        }
        g.setDrawRange(0,size);
        current.edited=size!==src.length;
        idx.clearUpdateRanges();idx.addUpdateRange(0,size);idx.needsUpdate=true;
        stats.copies+=size*idx.array.BYTES_PER_ELEMENT;
      }
      current.old=next;current.work=old;
    }
    stats.submitted+=Math.min(src.length,g.drawRange.count)/3;
  }
  function cut(frustum,enabled=true,eye,limit=budget){
    stats.candidates=stats.examined=stats.occluded=stats.skipped=stats.submitted=stats.copies=stats.segments=0;
    if(enabled)for(let j=0;j<6;j++){
      const {normal,constant}=frustum.planes[j],t=4*j;
      planes[t]=normal.x;planes[t+1]=normal.y;planes[t+2]=normal.z;planes[t+3]=constant;
    }
    const mask=enabled&&eye&&limit>0?shield.choose(frustum,eye,planes,Math.min(limit,budget)):0;
    stats.candidates=mask?32-Math.clz32(mask):0;
    for(current of sets){
      next=current.work;next.length=0;end=-1;
      if(!enabled)include(0,current.src.length);
      else visit(current.levels.length-1,0,63,mask);
      commit();
    }
  }
  cut.stats=stats;cut.shield=shield;
  return cut;
}
