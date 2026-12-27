// Input: static, world-space indexed batches produced by compile(). Build
// after the light and reflection captures so they include off-camera objects.
// Each triangle belongs to one cell by centroid, but the test uses the full
// extent of every triangle in that cell, including long, crossing triangles.
const margin = .00002; // metres, covers float roundoff at the clipping planes

function partition(g, box) {
  const index = g.index;
  const src = g.userData.fullIndex = index.array.slice();
  const p = g.attributes.position.array;
  const {min, max} = box;
  const span = Math.max(max.x-min.x, max.y-min.y, max.z-min.z);
  const cell = Math.max(.015, Math.min(.18, span/8));
  const inv = 1/(3*cell);
  const cells = new Map(), boxes = [], runs = [];
  let previous = -1;
  for (let i=0; i<src.length; i+=3) {
    const a=3*src[i], b=3*src[i+1], c=3*src[i+2];
    const ax=p[a], ay=p[a+1], az=p[a+2];
    const bx=p[b], by=p[b+1], bz=p[b+2];
    const cx=p[c], cy=p[c+1], cz=p[c+2];
    const x=Math.floor((ax+bx+cx-3*min.x)*inv);
    const y=Math.floor((ay+by+cy-3*min.y)*inv);
    const z=Math.floor((az+bz+cz-3*min.z)*inv);
    const key=(x*1024+y)*1024+z;
    let id=cells.get(key);
    if (id===undefined) {
      id=cells.size;
      cells.set(key,id);
      boxes.push(ax,ay,az,ax,ay,az);
    }
    const k=id*6;
    boxes[k]  =Math.min(boxes[k],  ax,bx,cx);
    boxes[k+1]=Math.min(boxes[k+1],ay,by,cy);
    boxes[k+2]=Math.min(boxes[k+2],az,bz,cz);
    boxes[k+3]=Math.max(boxes[k+3],ax,bx,cx);
    boxes[k+4]=Math.max(boxes[k+4],ay,by,cy);
    boxes[k+5]=Math.max(boxes[k+5],az,bz,cz);
    // Runs retain source order even for transparent materials. A cell
    // can occupy multiple runs in a strip or a row-major grid.
    if (id!==previous) {
      runs.push(i,id);
      previous=id;
    }
  }
  const visible = new Uint8Array(cells.size).fill(1);
  return {src, bounds:new Float32Array(boxes), runs:new Uint32Array(runs),
    visible, active:cells.size, count:g.drawRange.count};
}

function intersects(bounds,k,planes) {
  for (let j=0;j<6;j++) {
    const plane=planes[j], n=plane.normal;
    if (n.x*bounds[n.x>=0?k+3:k] +
        n.y*bounds[n.y>=0?k+4:k+1] +
        n.z*bounds[n.z>=0?k+5:k+2] + plane.constant < -margin) return 0;
  }
  return 1;
}

function compact(g,batch,enabled,planes) {
  const {src,bounds,visible,runs} = batch;
  if (!enabled && batch.active===visible.length) return true;
  let changed=0, active=0;
  for (let i=0; i<visible.length; i++) {
    const bit=enabled ? intersects(bounds,6*i,planes) : 1;
    changed |= bit ^ visible[i];
    active += bit;
    visible[i]=bit;
  }
  if (!changed) return active>0;
  batch.active=active;

  // Preserve the original GPU attribute, full-scene bounds, vertex order
  // and bounce data. Adjacent surviving runs need only one typed-array copy.
  const index=g.index, dst=index.array;
  let size=0;
  if (active===visible.length) {
    dst.set(src);
    size=src.length;
  } else if (active) {
    let start=-1;
    for (let i=0;i<runs.length;i+=2) {
      if (visible[runs[i+1]]) {
        if (start<0) start=runs[i];
      } else if (start>=0) {
        dst.set(src.subarray(start,runs[i]),size);
        size+=runs[i]-start;
        start=-1;
      }
    }
    if (start>=0) {
      dst.set(src.subarray(start),size);
      size+=src.length-start;
    }
  }
  g.setDrawRange(0,size===src.length ? batch.count : size);
  if (size) {
    index.clearUpdateRanges();
    index.addUpdateRange(0,size);
    index.needsUpdate=true;
  }
  return size>0;
}

export function cutList(groups) {
  const entries=groups.map(mesh=>{
    mesh.frustumCulled=false;
    const g=mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const box=g.boundingBox.clone().expandByScalar(margin);
    const fine=g.index?.count>3000 && g.drawRange.start===0 &&
      g.drawRange.count>=g.index.count && !g.groups.length &&
      !g.attributes.position.isInterleavedBufferAttribute;
    return {mesh, box, batch:fine ? partition(g,box) : null};
  });

  // Call with the current camera before rendering or picking. Disabled
  // restores the original index contents, draw ranges and all batches.
  return function update(frustum,enabled=true) {
    for (const {mesh,box,batch} of entries) {
      mesh.visible=(!enabled || frustum.intersectsBox(box)) &&
        (!batch || compact(mesh.geometry,batch,enabled,frustum?.planes));
    }
  };
}
