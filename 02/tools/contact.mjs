import * as T from '../../vendor/three.module.js'
import {pencil} from '../pencil.js'
import {book} from '../book.js'
import {compile} from '../../src/cluster.js'
import assert from 'node:assert/strict'
const root=new T.Group(),mat=(kind,color,opt)=>new T.MeshStandardMaterial({color,...opt})
root.position.set(-.069,.770,-1.15)
root.rotation.y=-.135
const height=book(root,mat)
pencil(root,mat,height)
const groups=compile(root)
const grid=new Map()
let tested=0,overlaps=0,vertices=0,total=0,uncovered=0
const sample=[{gap:Infinity},{gap:Infinity}]
const cell=x=>Math.floor(x/4)
function cover(tri,f){
 const x=tri.map(p=>p.x),z=tri.map(p=>p.z)
 for(let i=cell(Math.min(...x));i<=cell(Math.max(...x));i++)
  for(let j=cell(Math.min(...z));j<=cell(Math.max(...z));j++)f(i*4000+j)
}
function draw(batch,f){
 const {position:p}=batch.geometry.attributes
 const index=batch.geometry.index.array
 const point=i=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000)
 for(let i=0;i<index.length;i+=3)f([point(index[i]),point(index[i+1]),point(index[i+2])])
}
const cross=(p,a,b)=>(p.x-a.x)*(b.z-a.z)-(p.z-a.z)*(b.x-a.x)
for(const g of groups)if(g.material.userData.writingSurface)draw(g,tri=>{
 const area=cross(tri[2],tri[0],tri[1])
 if(area<=0)throw Error(area)
 cover(tri,key=>{
  if(!grid.has(key))grid.set(key,[])
  grid.get(key).push(tri)
 })
})
function clip(points,a,b){
 if(!points.length)return []
 const out=[]
 let q=points.at(-1),u=cross(q,a,b)
 for(const p of points){
  const t=cross(p,a,b)
  if((t<0)!==(u<0))out.push(q.clone().lerp(p,u/(u-t)))
  if(t>=0)out.push(p)
  q=p;u=t
 }
 return out
}
for(const g of groups)if(g.material.userData.nib)draw(g,tri=>{
 total++
 const candidates=new Set()
 cover(tri,key=>{for(const paper of grid.get(key)||[])candidates.add(paper)})
 let touched=false
 for(const [a,b,c] of candidates){
  tested++
  const cropped=clip(clip(clip(tri,a,b),b,c),c,a)
  if(!cropped.length)continue
  overlaps++
  touched=true
  for(const p of cropped){
   vertices++
   const t=cross(c,a,b),u=cross(p,b,c)/t,v=cross(p,c,a)/t
   const y=a.y*u+b.y*v+c.y*(1-u-v)
   const d=p.y-y
   const rec=sample[p.z>-1138?1:0]
   if(d<rec.gap){rec.gap=d;rec.world=p.toArray()}
  }
 }
 if(!touched)uncovered++
})
console.log({total,tested,overlaps,vertices,uncovered})
console.log(JSON.stringify(sample))
assert.equal(uncovered,0)
assert.ok(sample.every(s=>s.gap>=0&&s.gap<.001))
