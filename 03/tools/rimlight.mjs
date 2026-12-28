// A false seam on the window reflection at 1200 x 750. First trace the
// central rays through the actual geometry in double precision. Then
// compare the two contact policies on identical, finished HDR exposures.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import * as T from '../../vendor/three.module.js';
import {group} from '../forms.js';
import {spectacles} from '../objects/optic.js';
import {mat} from './model.mjs';
import {studio} from './studio.mjs';

const W=1200,H=750,pose=[-.856,.835,-1.035,-.866,.805,-1.129,24];
const V=(...a)=>new T.Vector3(...a);
const frame=new T.Group(),book=group(frame,'Book',-831,770,-1136,.158);
const assembled=group(book,'Reading glasses',3,29.2,12,-.264);
spectacles(assembled,mat,true);
frame.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(pose[6],W/H,.0055,32);
camera.position.fromArray(pose);camera.lookAt(...pose.slice(3,6));camera.updateMatrixWorld();
const objects=[];
frame.traverse(o=>{if(o.isMesh)objects.push(o)});
const solid=objects.filter(m=>m.name!=='reader');
function refract(dir,n,k){
  const cos=-dir.dot(n),z=1-k*k*(1-cos*cos);
  assert(z>0);
  return dir.clone().multiplyScalar(k).addScaledVector(n,k*cos-Math.sqrt(z));
}
function trace(x,y){
  const ray=new T.Raycaster();
  ray.setFromCamera(new T.Vector2(2*(x+.5)/W-1,1-2*(y+.5)/H),camera);
  const [first]=ray.intersectObjects(objects,false),[straight]=ray.intersectObjects(solid,false);
  const glass=first.object;
  assert.equal(glass.name,'reader');
  const ior=1.51872;
  const p=glass.worldToLocal(first.point.clone()).multiplyScalar(1000);
  const eye=glass.worldToLocal(camera.position.clone()).multiplyScalar(1000);
  const n=p.clone().sub(V(0,-97.05,0)).normalize();
  const dir=refract(p.clone().sub(eye).normalize(),n,1/ior);
  const back=new T.Sphere(V(0,-169.6,0),170);
  const q=new T.Ray(p,dir).intersectSphere(back,V());
  const out=refract(dir,q.clone().sub(back.center).normalize(),ior);
  ray.set(glass.localToWorld(q.multiplyScalar(.001)),out.transformDirection(glass.matrixWorld));
  const [bent]=ray.intersectObjects(solid,false);
  const mm=pt=>assembled.worldToLocal(pt.clone()).multiplyScalar(1000);
  return {x,y,straight:straight.object.name,bent:bent.object.name,triangle:bent.faceIndex,
          directX:mm(straight.point).x,throughX:mm(bent.point).x,separationMM:1000*straight.point.distanceTo(bent.point)};
}
const hits=[1073,1074].map(x=>trace(x,354));
console.log(hits);
assert.deepEqual(hits.map(q=>q.straight),['acetate','Ferrule']);
assert(hits.every(q=>q.bent==='acetate'&&q.triangle===hits[0].triangle&&q.separationMM>.9));
if(process.argv.includes('--geometry'))process.exit(0);

const csv=process.argv.find(x=>x.startsWith('--csv='))?.slice(6);
const trials=[['previous',{pathContact:0}],['corrected',{}],['noContact',{contact:0}]];
const report=[];
await studio(async page=>{
  for(const [name,settings] of trials){
    const result=await page.evaluate(async({pose,settings,W,H})=>{
      const {film,quality,nav}=lab;
      const before=lab.stats.run;
      quality.mode='high';
      lab.configure(settings);nav.apply(pose,'across');
      const start=performance.now();
      while(!lab.stats.done||lab.stats.run===before){
        if(performance.now()-start>90000)throw Error('Unfinished exposure');
        await new Promise(requestAnimationFrame);
      }
      if(lab.stats.samples!==48||lab.stats.w!==W||lab.stats.h!==H)throw Error('Capture size');
      const {r,eye,present}=film,gl=r.getContext();
      r.setRenderTarget(null);r.render(present,eye);
      const p=new Uint8Array(64*64*4);
      gl.readPixels(1040,H-320-64,64,64,gl.RGBA,gl.UNSIGNED_BYTE,p);
      const rows=[];
      for(let y=338;y<374;y++){
        const x=Math.round(1074.44-(y-338)*.082);
        const g=i=>p[((383-y)*64+x-1040+i)*4+1];
        const ink=Math.min(g(-1),g(0),g(1));
        const contrast=(g(-3)+g(3))/2-ink;
        rows.push({y,x,left:g(-3),centre:ink,right:g(3),contrast});
      }
      const data=r.domElement.toDataURL('image/webp',.965).split(',')[1];
      if(gl.getError()||gl.isContextLost())throw Error('GL error');
      return {rows,data,focus:film.distance};
    },{pose,settings,W,H});
    const sha=createHash('sha256').update(Buffer.from(result.data,'base64')).digest('hex');
    const mean=result.rows.reduce((a,b)=>a+b.contrast,0)/result.rows.length;
    console.log(name,mean.toFixed(5),'green codes',sha);
    report.push({name,...result,mean,sha});
  }
},W,H,{live:process.argv.includes('--live'),route:'/03-preview/?lab'});
const [a,b,c]=report;
assert(a.focus===b.focus&&b.focus===c.focus);
assert(a.mean>6&&Math.abs(b.mean)<2.5&&Math.abs(c.mean)<2.5);
if(csv){
  const data=report.flatMap(s=>s.rows.map(row=>[s.name,...Object.values(row)].join(',')));
  writeFileSync(csv,['variant,y,x,left,centre,right,contrast',...data,''].join('\n'),{flag:'wx'});
}
