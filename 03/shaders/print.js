import {grade} from '../adapt.js';
const plate=grade+`
  uniform float stock,autoEV;
  uniform sampler2D reading;
  float scalePrint(){
    vec3 m=texture2D(reading,vec2(.5)).rgb;
    float ev=m.x+m.y/255.;
    return mix(1.,stock<.5?3.*m.z:exp2(6.*ev-1.)/1.22,autoEV);
  }
  vec3 compress(vec3 E){
    // Match value and slope at the start of the shoulder. The high
    // branch is monotone and tends to 1 without clipping any channel.
    const float knee=.413;
    vec3 x=1.024*E;
    vec3 b=max(vec3(0.),(x-knee)/(1.-knee));
    return min(x,vec3(knee))+(1.-knee)*b*inversesqrt(1.+b*(1.175+b));
  }
  vec3 printLight(vec3 E){
    E*=vec3(.95142,1.00097,1.078119);
    float peak=max(E.r,max(E.g,E.b));
    vec3 rgb=compress(E);
    float hi=max(rgb.r,max(rgb.g,rgb.b));
    float spread=clamp((peak-hi)/(peak+1.),0.,1.);
    vec3 mapped=mix(E*(hi/max(peak,.000001)),rgb,.724);
    float Y=dot(mapped,vec3(.2126,.7152,.0722));
    return mix(mix(mapped,vec3(Y),.067),vec3(mix(Y,hi,.57)),.843*spread);
  }
`;
export function display(shader){
  return shader.replace('void main(){',plate+'\nvoid main(){')
    .replace('E*=vec3(.969','E*=scalePrint();vec3 linear=max(E,0.); E*=vec3(.969')
    .replace('c=srgb(clamp(mix(old,c,curve)',`
      if(stock>.5)c=printLight(localPrint(linear,scalePrint()*gain*(1.-.29*dot(uv,uv))));
      c=srgb(clamp(mix(old,c,curve)`);
}
