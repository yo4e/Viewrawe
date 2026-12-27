// One atlas, separate charts for the rolled edges of each milled part.
// 2D texels map onto the *actual* upper surface in the CPU ray tracer.
// Coordinates in mm. Each chart group has its own physical reference.
const laptop=[-.436,.797,-1.317,.073];
const letter=[-.79777,.996,-1.61294,-.029];
export const grid=[1024,2560];
export const charts={
  chassis: {tag:9,rect:[0,0,1024,704],w:328,d:226,z:0,min:11.91},
  keytop: {tag:16,rect:[0,704,1024,416],w:287,d:117,z:-32.5,min:12.55},
  well: {tag:17,rect:[0,1120,808,416],w:288,d:117,z:-32.5,min:11.59},
  touchpad: {tag:18,rect:[808,1120,216,416],w:140,d:82,z:64.1,min:11.8,transpose:true},
  envelope:{tag:20,rect:[0,1536,1024,608],w:194,d:112,z:0,min:206,frame:letter},
  flap:{tag:21,rect:[0,2144,1024,416],w:194,d:80,z:-16,min:206,frame:letter}
};
export function writeCharts(put){
  put(new Uint32Array([...grid,Object.keys(charts).length]));
  for(const {tag,rect,w,d,z,min,transpose,frame=laptop} of Object.values(charts)){
    put(new Uint32Array([tag,...rect,Number(!!transpose)]));
    put(new Float32Array([w*.001,d*.001,z*.001,.77+min*.001,...frame]));
  }
}
function vec(x,y){return 'vec2('+x.toFixed(8)+','+y.toFixed(8)+')'}
export function frameXZ(name){
  const [x,,z,yaw]=charts[name].frame||laptop;
  return 'localXZ(vRoom.xz-'+vec(x,z)+','+yaw.toFixed(7)+')';
}
export function coordinates(name){
  const {rect:[x,y,W,H],w,d,z,transpose}=charts[name];
  const [pw,ph]=grid;
  const uv='((computerLocal-'+vec(0,.001*z)+')/'+vec(.001*w,.001*d)+')';
  return vec((x+W/2)/pw,(y+H/2)/ph)+'+'+uv+(transpose?'.yx':'')+'*'+vec(W/pw,H/ph);
}
