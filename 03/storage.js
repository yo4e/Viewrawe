// The camera hierarchy keeps the immutable positions and uncut indices.
// Dynamic index buffers, fuzz carriers and tables referenced by later CPU
// work are excluded. The browser reloads on context restore (main.js).
// A new scene must be built before reusing these objects in a new context.
export function storage(groups,state,active){
  const stats={images:0,imageBytes:0,streams:0,streamBytes:0};
  if(!active)return stats;
  function uploaded(){
    if(!this.array)return;
    stats.streams++;stats.streamBytes+=this.array.byteLength;
    this.array=null;
  }
  const textures=new Set();
  for(const {geometry:g,material:m} of groups){
    if(!m.userData.fuzz){
      for(const key of ['normal','color','uv','pithCentre','insideFlux','opposite','fingertip','bladeMM','cane']){
        const attr=g.attributes[key];
        if(attr&&!attr.isInterleavedBufferAttribute)attr.onUpload(uploaded);
      }
    }
    for(const t of [m.map,m.normalMap,m.roughnessMap,m.bumpMap,m.alphaMap])if(t?.isDataTexture)textures.add(t);
  }
  for(const u of Object.values(state))if(u?.value?.isDataTexture)textures.add(u.value);
  for(const t of textures){
    if(t.userData.mutable||t.onUpdate||!t.image?.data)continue;
    t.onUpdate=()=>{
      if(!t.image.data)return;
      stats.images++;stats.imageBytes+=t.image.data.byteLength;
      t.image.data=null;
    };
  }
  return stats;
}
