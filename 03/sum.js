import * as T from '../vendor/three.module.js';

// Some platforms blend FP16 into an FP16 target with a systematic
// downward bias. Prefer an additive FP32 target when available. For
// others carry the residual of a half sum into the next exposure.
// Base 31 needs 29791 codes. The half patterns 1024..30814 are all
// finite and normal, so the fourth component can store all three codes.
const rounding=`
  uniform bool feedback;
  uniform sampler2D lastPlate;
  uniform bool carryIn;
  vec3 spacingRGB(vec3 x){
    return exp2(floor(log2(max(abs(x),vec3(.00006103515625))))-10.);
  }
  vec3 energyAt(ivec2 xy){
    vec4 p=texelFetch(lastPlate,xy,0);
    int i=clamp(int(packHalf2x16(vec2(p.w,0.))&65535u)-1024,0,29790);
    vec3 e=vec3(i%31,(i/31)%31,i/961)-15.;
    return p.xyz+spacingRGB(p.xyz)*e/30.;
  }
  vec4 quantizeRGB(vec3 x){
    vec3 h=spacingRGB(x);
    vec3 a=roundEven(x/h)*h;
    ivec3 e=ivec3(clamp(roundEven((x-a)*30./spacingRGB(a)),-15.,15.))+15;
    uint code=uint(1024+e.x+31*e.y+961*e.z);
    return vec4(a,unpackHalf2x16(code).x);
  }
`;

function typeFor(t,type){
  if(t.texture.type===type)return;
  t.dispose();
  t.texture.type=type;
}

export function summation(film){
  const {r,U}=film;
  const shader=film.integrate.material;
  const capable=film.hdr&&r.extensions.has('EXT_color_buffer_float')&&
    r.extensions.has('EXT_float_blend')&&r.extensions.has('OES_texture_float_linear');
  film.floatBlend=capable;
  film.precision=film.hdr?(capable?1:2):0;
  const other=film.sum.clone();
  U.feedback={value:false};U.carryIn={value:false};U.lastPlate={value:null};
  shader.fragmentShader=shader.fragmentShader.replace('void main(){',rounding+'\nvoid main(){')
    .replace('gl_FragColor=vec4(min(L,vec3(14.))*weight,weight);',`
      vec3 irradiance=min(L,vec3(14.));
      if(feedback){
        if(carryIn)irradiance+=energyAt(ivec2(gl_FragCoord.xy));
        gl_FragColor=quantizeRGB(irradiance);
      }else gl_FragColor=vec4(irradiance*weight,weight);
    `);
  let spare=other;
  return function prepare(w,h,i,still){
    const mode=!film.hdr||!still?0:film.precision===1&&!capable?2:film.precision;
    const carry=mode===2;
    U.feedback.value=carry;U.carryIn.value=carry&&i!==0&&!film.zeroSum;
    const previous=film.sum;
    if(carry||U.walking.value){
      film.sum=spare;spare=previous;
    }else if(still)spare.setSize(1,1);
    U.lastPlate.value=U.carryIn.value||U.continuous.value?previous.texture:null;
    typeFor(film.sum,mode===1?T.FloatType:film.world.type);
    film.sum.setSize(w,h);
    U.source.value=film.sum.texture;
    return film.sum;
  };
}
