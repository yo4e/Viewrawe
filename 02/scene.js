// Keep the original scene and its published code immutable. Replace only
// the contents of the journal transform, before flattening desktop batches.
import {study} from '../src/study.js';
import {book} from './book.js';
import {eraser} from './eraser.js';
import {pencil} from './pencil.js';

export function room(mat){
  const root=study(mat);
  const g=root.getObjectByName('Field journal');
  g.clear();
  const height=book(g,mat);
  pencil(g,mat,height);
  const gum=root.getObjectByName('Rubber');
  gum.clear();
  eraser(gum,mat);
  // Isolate the tabletop for its denser field of incident light.
  const top=root.getObjectByName('Bureau').children[0].children[0];
  if(top.position.y!==.756)throw Error('Tabletop transform changed');
  const material=top.material.clone();
  material.userData={...top.material.userData,desk:true};
  top.material=material;
  return root;
}
