// Lens and pixel form a 4D quadrature rule. The previous method is kept
// for paired tests; long reference renders can request an independent
// scrambled-offset rule instead of repeating a short exposure.
import * as T from '../vendor/three.module.js';
import {halton} from '../src/film.js';
import {pattern} from './pattern.js';

export function ray(i,count,method=1){
  if(method===1&&count<=pattern.length)return pattern[i];
  if(method===2){
    const u=base=>(halton(i+13,base)+Math.sqrt(base))%1;
    const r=Math.sqrt(u(5)),a=2*Math.PI*u(11);
    return [u(2)-.5,u(3)-.5,r*Math.cos(a),r*Math.sin(a)];
  }
  const r=Math.sqrt((i+.5)/count),a=(i+1)*2.399963;
  return [halton(i+1,2)-.5,halton(i+1,3)-.5,r*Math.cos(a),r*Math.sin(a)];
}

export function apertureRadius(d,angle,stop){
  if(d>=1.55)return 0;
  const allowed=Math.min(1,Math.tan(angle*Math.PI/360)*3.72);
  return stop*Math.min(.0029,d*.016)*Math.min(1,(1.55-d)*1.8)*allowed;
}

export function shoot(film,w,h,i,still,count,elapsed){
  const {r,image,world,U}=film,{scene,camera:c,state}=world;
  if(r.domElement.width!==w||r.domElement.height!==h)r.setSize(w,h,false);
  image.setSize(w,h);
  c.aspect=w/h;c.updateProjectionMatrix();c.updateMatrixWorld();
  film.track(c,w,h,still?0:elapsed);
  const sum=film.prepare(w,h,i,still);
  const p=c.position.clone();
  const m=c.projectionMatrix.elements;
  if(still){
    if(!i)film.distance=film.focus();
    const d=film.distance;
    const [dx,dy,u,v]=ray(i,count,film.quadrature);
    m[8]+=dx*2/w;m[9]+=dy*2/h;
    const radius=film.lens?apertureRadius(d,c.fov,film.aperture):0;
    if(radius>0){
      c.translateX(u*radius);c.translateY(v*radius);
      m[8]-=u*radius*m[0]/d;
      m[9]-=v*radius*m[5]/d;
    }
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  state.firstRay.value=still&&!i;
  state.travel.value=!still;state.phase.value=halton(i+1,7);
  const pile=world.visibility(film.cull);
  r.setRenderTarget(image);r.render(scene,c);
  const {triangles,calls}=r.info.render;
  // Invert the actual asymmetric frustum in the contact pass. Do this
  // before restoring the eye, especially when inspecting at high zoom.
  U.span.value.set(1/m[0],1/m[5]);U.rayShift.value.set(m[8],m[9]);
  U.pixel.value.set(1/w,1/h);U.clip.value.set(c.near,c.far);
  U.phase.value=state.phase.value;
  const mat=film.integrate.material;
  mat.blendDst=U.feedback.value||U.walking.value?T.ZeroFactor:film.hdr?T.OneFactor:T.OneMinusSrcAlphaFactor;
  U.weight.value=film.hdr?1:1/(i+1);
  U.compensation.value=film.hdr?1/(i+1):1;
  r.setRenderTarget(sum);r.autoClear=i===0||!!film.zeroSum;film.zeroSum=false;
  r.render(film.integrate,film.eye);
  c.position.copy(p);c.updateProjectionMatrix();c.updateMatrixWorld();
  r.autoClear=true;r.setRenderTarget(null);r.render(film.present,film.eye);
  return {w,h,triangles,calls,pile,samples:i+1,still};
}
