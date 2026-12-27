import {computer} from './objects/computer.js';
// Keep earlier experiments independently reproducible. New models live
// under the original measured transforms until the static batches are built.
import {room as study} from '../02/scene.js';
import {kiln} from './objects/kiln.js';

export function room(mat){
  const root=study(mat);
  function replace(label,make){
    const group=root.getObjectByName(label);
    if(!group)throw Error('Unknown fixture '+label);
    group.clear();
    make(group,mat);
  }
  replace('Kiln • celadon',kiln);
  let landscape;
  root.getObjectByName('Lakeshore').traverse(o=>{
    if(o.isMesh&&o.material.emissiveMap)landscape=o.material.emissiveMap;
  });
  if(!landscape)throw Error('Missing lake artwork');
  replace('Lakeshore',(g,m)=>computer(g,m,landscape));
  root.getObjectByName('Alpine flora').children[2].material.userData.cover=true;
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(m.emissiveIntensity>5)m.userData.bulb=true;
    if(m.emissiveIntensity===1.04)m.userData.screen=true;
  });
  return root;
}
