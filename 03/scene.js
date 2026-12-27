import {lamp} from './objects/lamp.js';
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
  replace('Banker',lamp);
  replace('Kiln • celadon',kiln);
  let landscape;
  root.getObjectByName('Lakeshore').traverse(o=>{
    if(o.isMesh&&o.material.emissiveMap)landscape=o.material.emissiveMap;
  });
  if(!landscape)throw Error('Missing lake artwork');
  replace('Lakeshore',(g,m)=>computer(g,m,landscape));
  root.getObjectByName('Alpine flora').children[2].material.userData.cover=true;
  function mark(label,probe,exclude){
    root.getObjectByName(label).traverse(o=>{
      if(o.isMesh)Object.assign(o.material.userData,{probe,exclude});
    });
  }
  mark('Kiln • celadon','ceramic','cup');
  mark('Banker','lamp');
  mark('Opaline','jade','shade');
  mark('Lakeshore','keyboard');
  mark('Alpine flora','flora');
  mark('Reading glasses','flora','spectacles');
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(m.userData.exclude==='shade'&&m.userData.finish!=='cased')m.userData.probe='lamp';
    if(m.emissiveIntensity>5)m.userData.bulb=true;
    if(m.emissiveIntensity===1.04)m.userData.screen=true;
  });
  return root;
}
