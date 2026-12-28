// Held-out targets. The integral of an ideal straight edge behind a lens
// and a box filter can be computed without rasterizing a scene. This test
// covers a range of orientations and blur sizes omitted from the fit.
import assert from 'node:assert/strict';
import {ray} from '../shutter.js';
import {pattern} from '../pattern.js';
const {sin,cos,max,min,abs,sqrt,PI}=Math;
const modes=[[0,24],[1,24],[0,48],[1,48]];
const counts=[1,2,4,5,8,9,14,15,24,48];
const bin=128,scale=256;
const linear=(u,a,b)=>{
  if(u<=0)return 0;
  if(u>=a+b)return 1;
  if(u<b)return .5*u*u/(a*b);
  if(u<=a)return (u-.5*b)/a;
  return 1-.5*(a+b-u)**2/(a*b);
};
const density=Array.from({length:scale},(_,i)=>{
  const z=2*(i+.5)/scale-1;return [z,sqrt(1-z*z)];
});
const norm=density.reduce((s,[,w])=>s+w,0);
function ideal(a,b,p,r){
  const u=p+.5*(a+b);
  if(r===0)return linear(u,a,b);
  let mass=0;
  for(const [x,w] of density)mass+=linear(u-x*r,a,b)*w;
  return mass/norm;
}
function trials(points){
  return counts.filter(n=>n<=points.length).map(n=>({n,sum:0,worst:0,count:0,rays:points.slice(0,n)}));
}
const list=modes.map(([id,n])=>trials(Array.from({length:n},(_,i)=>ray(i,n,id))));
if(process.argv[2])for(const path of process.argv.slice(2)){
  const alt=(await import(path)).pattern;
  modes.push([path,48]);list.push(trials(alt));
}
for(const [a,b,u,v]of pattern)assert.ok(abs(a)<=.5&&abs(b)<=.5&&u*u+v*v<=1);
const truth=new Float64Array(bin);
for(const r of [0,.103,-.103,.286,-.286,.79,-.79,1.278,-1.278,2.51,-2.51,5.771,-5.771,13.6,-13.6]){
  for(let i=0;i<49;i++){
    const t=i/49*PI,x=cos(t),y=sin(t),a=max(abs(x),abs(y)),b=min(abs(x),abs(y));
    const width=a+b+2*abs(r);
    for(let j=0;j<bin;j++)truth[j]=ideal(a,b,((j+.5)/bin-.5)*width,r);
    for(const rows of list)for(const row of rows){
      const projected=row.rays.map(([a,b,u,v])=>
        ((x*(a+u*r)+y*(b+v*r))/width+.5)*bin).sort((a,b)=>a-b);
      let k=0;
      for(let j=0;j<bin;j++){
        while(k<row.n&&projected[k]<=j+.5)k++;
        const d=k/row.n-truth[j];
        row.worst=max(row.worst,abs(d));row.sum+=d*d;row.count++;
      }
    }
  }
}
console.log('method,maximum,at samples',counts);
for(const [i,rows]of list.entries()){
  const rms=rows.map(q=>+sqrt(q.sum/q.count).toFixed(5));
  console.log(...modes[i],...rms);
}
for(const [i,j] of [[0,1],[2,3]])for(const [k,q]of list[j].entries()){
  if(q.n>=8&&q.n<=modes[j][1])assert.ok(q.sum<list[i][k].sum,q.n+' rays');
}
