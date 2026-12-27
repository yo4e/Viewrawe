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
  return root;
}
