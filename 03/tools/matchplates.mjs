// Check the two full capture logs and their files without launching a browser.
// node 03/tools/matchplates.mjs <capture-folder> > <verified.csv>
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {plates} from '../plates.js';

const close=(a,b,key)=>assert.ok(Math.abs(a-b)<1e-8,key+' '+a+' != '+b);
function dimensions(data){
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.readUInt32LE(4)+8,data.length);
  assert.equal(data.toString('ascii',8,12),'WEBP');
  switch(data.toString('ascii',12,16)){
    case 'VP8X':
      assert.equal(data[20]&2,0,'unexpected animation');
      return [data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1];
    case 'VP8L':{
      assert.equal(data[20],47);
      const n=data.readUInt32LE(21);
      return [(n&16383)+1,((n>>>14)&16383)+1];
    }
    case 'VP8 ':
      assert.equal(data.toString('hex',23,26),'9d012a');
      return [data.readUInt16LE(26)&16383,data.readUInt16LE(28)&16383];
    default:throw Error('Unknown WebP header');
  }
}
function validateShot(row,key,version){
  assert.equal(row.version,version);
  assert.equal(row.key,key);
  assert.deepEqual([row.w,row.h,row.dpr,row.quality],[1440,900,1,'high'],key);
  assert.equal(row.samples,key==='attic'?24:48,key);
  assert.ok(row.calls>0&&row.triangles>0&&row.focus>0,key);
  assert.equal(row.camera.length,9);
  assert.equal(row.matrix.length,16);
  assert.ok([...row.camera,...row.matrix,...row.pose.slice(0,7)].every(Number.isFinite),key);
  const [x,y,z,tx,ty,tz,fov]=row.pose;
  const distance=Math.hypot(tx-x,ty-y,tz-z);
  for(let i=0;i<3;i++){
    close(row.pose[i],row.camera[i],key);
    close(row.pose[i],row.matrix[12+i],key);
    close((row.pose[i]-row.pose[3+i])/distance,row.matrix[8+i],key);
  }
  close(row.camera[7],fov,key);
  close(row.camera[8],row.w/row.h,key);
  assert.deepEqual(row.focusPoint,row.pose[7]??null);
}
export function validatePair(a,b,key){
  validateShot(a,key,'02');
  validateShot(b,key,'03');
  assert.deepEqual(a.pose,b.pose,key);
  for(const field of ['matrix','camera'])a[field].forEach((n,i)=>close(n,b[field][i],key));
  assert.notEqual(a.sha256,b.sha256,key+' duplicated file');
  // Focus distance may vary when the surface under the centre ray changes.
  // The near clipping planes intentionally differ in these two experiments.
}
export function report(directory){
  const logs=['02','03'].map(v=>JSON.parse(readFileSync(join(directory,'capture-'+v+'.json'),'utf8')));
  for(const log of logs)assert.equal(log.length,plates.length);
  const rows=['view,version,width,height,dpr,samples,fov_deg,focus_m,near_m,aperture,bytes,sha256'];
  for(const [i,[key]] of plates.entries()){
    const items=logs.map(log=>log[i]);
    validatePair(...items,key);
    for(const shot of items){
      const data=readFileSync(join(directory,shot.version,key+'.webp'));
      assert.equal(data.length,shot.bytes,key);
      assert.deepEqual(dimensions(data),[shot.w,shot.h],key);
      assert.equal(createHash('sha256').update(data).digest('hex'),shot.sha256,key);
      rows.push([key,shot.version,shot.w,shot.h,shot.dpr,shot.samples,shot.camera[7],
                 shot.focus,shot.frustum[0],shot.aperture,shot.bytes,shot.sha256].join(','));
    }
  }
  return rows.join('\n');
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  assert.ok(process.argv[2],'Specify an existing capture directory');
  console.log(report(process.argv[2]));
}
