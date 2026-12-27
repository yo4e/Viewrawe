// Grain seeds are unique per cutting list, and unchanged by refinement
// in the shared compiler. Carry the world-space centres independently
// of the lighting and of the material's two texture coordinates.
import * as T from '../vendor/three.module.js';
export function flitches(model,groups){
  const stock=new Map();
  model.traverse(o=>{
    const m=o.material;
    if(!m||!['walnut','entry'].includes(m.userData.finish))return;
    const seed=o.geometry.attributes.uv?.getX(0);
    const key=m.id+'-'+Math.round(seed*16384);
    if(!Number.isFinite(seed))throw Error('Missing stock tag '+o.name);
    if(stock.has(key))throw Error('Repeated stock tag '+o.name);
    // Cover only this piece even if pegs and handles are parented to it.
    const g=o.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const v=g.boundingBox.getCenter(new T.Vector3()).applyMatrix4(o.matrixWorld);
    stock.set(key,v);
  });
  const origins=[];
  for(const {geometry:g,material:m} of groups){
    if(!['walnut','entry'].includes(m.userData.finish))continue;
    const id=g.attributes.uv;
    const a=new Float32Array(id.count*3);
    for(let i=0;i<id.count;i++){
      const key=m.id+'-'+Math.round(id.getX(i)*16384);
      const v=stock.get(key);
      if(!v)throw Error('Unidentified billet '+key);
      v.toArray(a,i*3);
    }
    g.setAttribute('pithCentre',new T.BufferAttribute(a,3));
    origins.push(a);
  }
  return {count:stock.size,bytes:origins.reduce((a,v)=>a+v.byteLength,0)};
}
