// Flyaway centres in the millimetre frame of the interlocking loops.
// The fibre never changes anchors when the eye moves. A prefix of the
// same seeded set is used at each distance. Only its thin edge faces us.
import * as T from '../../vendor/three.module.js';
import {tau,rnd} from '../forms.js';
import {strand,spanAt} from './stitch.js';

export function fluff(count){
  const rand=rnd(5127891),P=[],B=[],A=[],W=[],Q=[],I=[];
  for(let i=0;i<count;i++){
    // Jitter the root about the centre of a ply, away from its valley.
    const t=rand(),az=(Math.floor(3*rand())/3+3*spanAt(t)/spanAt(1)+.145*(rand()-.5))*tau;
    const {position,dir,along,s}=strand(t,az);
    // A few coarse fibres appear first, the soft undercoat later.
    const spread=rand(),len=(.703+1.063*spread*spread)*(1-.217*i/count);
    const twist=rand(),strength=.81+.56*rand();
    const base=P.length/3;
    for(let k=0;k<=7;k++){
      for(const side of [-1,1]){
        P.push(...position.toArray());
        B.push(...dir.toArray());
        A.push(...along.toArray());
        W.push(s/spanAt(1),len,strength);
        Q.push(k/7,side,twist,i);
      }
      if(k<7){
        const x=base+k*2;
        I.push(x,x+1,x+2,x+2,x+1,x+3);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,array] of [['position',P],['normal',B],['along',A],['wind',W],['silk',Q]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,name==='silk'?4:3));
  g.setIndex(I);
  return g;
}

export const ends=`
  attribute vec4 silk;
  varying vec4 tuft;
  vec3 motes(vec3 p){
    p=fract(p*vec3(.1289,.1571,.1337));
    p+=dot(p,p.yxz+39.37);
    return fract((p.xxy+p.yxx)*p.zyx);
  }
`;
export const billow=`
    vec3 rand=motes(vec3(cell,silk.w+391.2*silk.z));
    vec3 V=normalize(cameraPosition-p);
    vec3 W=normalize(cross(nWool,U));
    float f=silk.x;
    // Half of the flyaways turn back and re-enter the material.
    float closed=step(.485,rand.x);
    float slope=rand.y-.491;
    float height=wind.y*(.214+.69*rand.z);
    float turn=mix(-1.,1.,step(.5,rand.z));
    float wave=6.2831853*silk.z+f*3.14;
    vec3 alongF=U*turn*(.576+.842*rand.x)+W*(1.931*slope);
    vec3 curve=alongF*wind.y+height*nWool*(1.47+1.33*closed);
    vec3 arc=W*(.931*height*slope*cos(wave))-height*nWool*(.657+2.77*closed);
    vec3 P=p+.001*(f*(curve+f*arc)-.094*nWool+W*.17*sin(wave)*f);
    vec3 motion=curve+2.*f*arc;
    vec3 widthAxis=cross(motion,V);
    widthAxis*=inversesqrt(max(1.e-8,dot(widthAxis,widthAxis)));
    float metre=max(.0000002,dist/focalThread);
    float radius=.0000149*wind.z*(1.-.631*f*(1.-closed));
    float halfWidth=max(radius,.362*metre);
    P+=widthAxis*halfWidth*silk.y;
    float toward=mix(.076,.924,smoothstep(-.52,.52,dot(ngWool,V)));
    vec3 L=4.*mix(backL*backL,frontL*frontL,toward);
    vec3 normalKey=normalize(vec3(-.41,1.847,-2.)-P);
    float edge=pow(1.-clamp(dot(nWool,V),.0,1.),2.43);
    float intensity=wind.z*(.43+.371*f+.266*dot(normalKey,nWool)+.848*edge);
    float surface=clamp(.82+.117*position.z*sign(dot(ngWool,V)),.39,1.);
    vec3 colour=stripe(course,gridExtent.y-1.)*strandHue;
    // Ease in the new root set before advancing to the next level.
    float foot=.00616*focalThread/dist;
    float root=silk.w;
    float arrive=root<16.?18.+.51*root:(root<64.?29.+.461*(root-16.):58.+.392*(root-64.));
    float weight=smoothstep(arrive,arrive+5.5,foot);
    float cover=weight*radius/halfWidth;
    tuft=vec4(L*mix(colour,sqrt(colour),.328)*intensity*surface,.816*cover);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
`;
