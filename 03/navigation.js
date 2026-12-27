import * as T from '../vendor/three.module.js';
import {Navigation as Inspect,views as library} from '../02/navigation.js';
export const views={
  cup:['珈琲',[.222,1.034,-1.261,.162,.827,-1.39,35,[.171,.85,-1.366]],
    [.222,1.034,-1.261,.162,.827,-1.39,55,[.171,.85,-1.366]]],
  coffee:['水面',[.176,.965,-1.289,.15,.85,-1.39,32],[.176,.965,-1.289,.15,.85,-1.39,57]],
  ear:['釉薬',[.208,.894,-1.272,.191,.843,-1.364,23],[.208,.894,-1.272,.191,.843,-1.364,41]],
  ...library
};
export class Navigation extends Inspect {
  constructor(...args){
    super(...args);
    this.select('cup');
  }
  aim(x,y){
    const ray=new T.Raycaster();
    ray.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},this.c);
    return this.world.guide.hit(ray.ray.origin,ray.ray.direction,this.c.near,this.c.far);
  }
  select(key) {
    const view=views[key];if(!view)return;
    this.apply(view[innerWidth/innerHeight<.88?2:1],key);
  }
}
