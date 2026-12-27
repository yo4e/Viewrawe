import {illuminateAt} from './shaders/radiator.js';
import {horizons} from './shaders/contact.js';
import * as T from '../vendor/three.module.js';
import {Film as Optics} from '../02/film.js';

// A 1px GPU exposure meter. The sample set covers the current field of
// view with a soft centre weight. No CPU readback and no flickering between
// the lens samples of one exposure. A fixed EV comparison is available.
export class Film extends Optics {
  constructor(r,world){
    super(r,world);
    horizons(this);
    const U=this.U;
    const meter=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    U.autoEV={value:1};
    U.reading={value:meter.texture};
    const valve=new T.Mesh(this.present.geometry,new T.ShaderMaterial({
      uniforms:{image:U.image},depthTest:false,depthWrite:false,
      vertexShader:this.present.material.vertexShader,
      fragmentShader:`
        uniform sampler2D image;
        void main(){
          float total=0.,w=0.;
          for(int j=0;j<19;j++)for(int i=0;i<29;i++){
            vec2 st=(vec2(float(i),float(j))+.5)/vec2(29.,19.);
            vec2 uv=st-.5;
            float weight=.43+exp(-dot(uv,uv)*10.);
            vec3 rgb=texture2D(image,st).rgb;
            float L=dot(rgb,vec3(.2126,.7152,.0722));
            total+=weight*log(.018+clamp(L,0.,2.25));
            w+=weight;
          }
          float adaptation=clamp(pow(.223/exp(total/w),.648),.845,2.685);
          gl_FragColor=vec4(adaptation/3.,0.,0.,1.);
        }
      `
    }));
    const screen=this.present.material;
    screen.fragmentShader='uniform sampler2D reading; uniform float autoEV;\n'+screen.fragmentShader
      .replace('*compensation*gain;', '*compensation*gain*mix(1.,3.*texture2D(reading,vec2(.5)).r,autoEV);');
    this.present.onBeforeRender=()=>{
      if(!this.measure)return;
      const saved=r.getRenderTarget();
      r.setRenderTarget(meter);r.render(valve,this.eye);r.setRenderTarget(saved);
    };
  }
  expose(w,h,i=0,still=false,count=24){
    this.measure=i===0;
    this.world.state.areaShift.value.set(...illuminateAt(i,!still));
    return super.expose(w,h,i,still,count);
  }
}
