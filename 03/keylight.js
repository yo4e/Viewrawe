// One atlas, separate charts for the rolled edges of each milled part.
// 2D texels map onto the *actual* upper surface in the CPU ray tracer.
// Coordinates in mm, origin at the centre of the laptop footprint.
export const grid=[1024,1536];
export const charts={
  chassis: {tag:9,rect:[0,0,1024,704],w:328,d:226,z:0,min:11.91},
  keytop: {tag:16,rect:[0,704,1024,416],w:287,d:117,z:-32.5,min:12.55},
  well: {tag:17,rect:[0,1120,808,416],w:288,d:117,z:-32.5,min:11.59},
  touchpad: {tag:18,rect:[808,1120,216,416],w:140,d:82,z:64.1,min:11.8,transpose:true}
};
export function writeCharts(put){
  put(new Uint32Array([...grid,Object.keys(charts).length]));
  for(const {tag,rect,w,d,z,min,transpose} of Object.values(charts)){
    put(new Uint32Array([tag,...rect,Number(!!transpose)]));
    put(new Float32Array([w*.001,d*.001,z*.001,.77+min*.001]));
  }
}
function vec(x,y){return 'vec2('+x.toFixed(8)+','+y.toFixed(8)+')'}
export function coordinates(name){
  const {rect:[x,y,W,H],w,d,z,transpose}=charts[name];
  const [pw,ph]=grid;
  const uv='((computerLocal-'+vec(0,.001*z)+')/'+vec(.001*w,.001*d)+')';
  return vec((x+W/2)/pw,(y+H/2)/ph)+'+'+uv+(transpose?'.yx':'')+'*'+vec(W/pw,H/ph);
}
