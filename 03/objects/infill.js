// The posts bear on the subfloor. Only the two planks nearest either
// long wall need a cut-out. Return coordinates on the individual board.
import {roof} from './timber.js';

const {abs,sign,max,min}=Math;
const outside=1909.866,inside=1762.134,extent=68.866;
export function cutout({x,z,width:w,length:d}){
  const mid=abs(x+w/2);
  if(mid<1600)return;
  const cuts=roof.bents.map(c=>c-z).filter(v=>v>-extent&&v<d+extent);
  if(!cuts.length)return;
  const outer=mid>1783;
  const cross=sign(x)*(outer?outside:inside)-x;
  const run=cuts.flatMap(v=>[v-extent,v+extent]);
  if(cross<9||cross>w-9||run.some(v=>v<6||v>d-6))throw Error('Notch crosses plank end');
  function distance(a,b){
    const u=abs(x+a),ex=max(inside-u,u-outside);
    let v=Infinity;
    for(const c of cuts)v=min(v,abs(c-b)-extent);
    return max(ex,v);
  }
  // Leave an intact cell around each forged head and avoid driving a
  // nail through a fragile lip at a new edge. A cut can remove it fully.
  const move=(pins,edges)=>pins.map(pin=>{
    for(const edge of edges)if(abs(pin-edge)<15.35)pin=edge+15.35*sign(pin-edge);
    return pin;
  });
  return {x:[cross],z:run,distance,move};
}

// Trace the directed perimeter of the remaining grid. We build the back
// from the same cells, since a fan can cross the re-entrant corners.
export function backing(s,makeBase){
  const outline=new Map(),lower=new Map();
  function edge(a,b){
    if(outline.delete(b+':'+a))return;
    outline.set(a+':'+b,[a,b]);
  }
  const base=i=>{
    if(!lower.has(i))lower.set(i,makeBase(i));
    return lower.get(i);
  };
  return {
    cell(a,b,c,d){
      for(const [u,v] of [[a,b],[b,c],[c,d],[d,a]])edge(u,v);
      s.quad(base(a),base(b),base(c),base(d));
    },
    close(){
      for(const [a,b] of outline.values())s.quad(base(a),a,b,base(b));
    }
  };
}
