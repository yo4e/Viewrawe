import {journey} from './travel.js';
import {summation} from './sum.js';
import {shoot} from './shutter.js';
import {Vector3} from '../vendor/three.module.js';
import {illuminateAt} from './shaders/radiator.js';
import {horizons} from './shaders/contact.js';
import {display} from './shaders/print.js';
import {diffusion} from './scatter.js';
import {adaptation} from './adapt.js';
import {meter} from './meter.js';
import {Film as Optics} from '../02/film.js';

export class Film extends Optics {
  constructor(r,world){
    super(r,world);
    this.quadrature=1;
    horizons(this);
    this.prepare=summation(this);
    this.track=journey(this);
    this.meter=meter(this);
    const screen=this.present.material;
    screen.fragmentShader=display(screen.fragmentShader);
    const scatter=diffusion(this);
    const grade=adaptation(this);
    this.present.onBeforeRender=()=>{
      const saved=r.getRenderTarget();
      if(this.measure)this.meter.run();
      grade();scatter();
      r.setRenderTarget(saved);
    };
  }
  focus(){
    const {focusPoint,camera,guide}=this.world;
    if(focusPoint){
      const d=-focusPoint.clone().applyMatrix4(camera.matrixWorldInverse).z;
      if(d>.012)return d;
    }
    const v=camera.getWorldDirection(new Vector3());
    return guide.hit(camera.position,v,camera.near,camera.far)?.distance??6;
  }
  expose(w,h,i=0,still=false,count=24,elapsed=0){
    // Lock the exposure across all sub-rays and avoid CPU readbacks.
    this.measure=i===0;
    this.world.state.areaShift.value.set(...illuminateAt(i,!still));
    const {extras}=this.world;
    extras.passes=extras.calls=extras.triangles=0;
    const main=shoot(this,w,h,i,still,count,elapsed);
    if(!i)this.range={passes:0,calls:0,triangles:0};
    for(const k of ['passes','calls','triangles'])this.range[k]+=extras[k];
    return {...main,secondary:{...extras},sequence:{...this.range}};
  }
}
