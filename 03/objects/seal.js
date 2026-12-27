// Tools press down the field, leaving patterned ribs and a rim of displaced
// wax. Widths and depths are in mm. The top and the flowing edge share one
// skin, with a separate sampling pitch underneath for the step at the flap.
import {smooth,turn} from '../forms.js';
import {soften} from '../mill.js';
const {sin,cos,PI,max,hypot,abs,pow}=Math;
const leaves=[];
const stem=z=>-.27-.215*z+.047*sin(z*1.08);
for(let j=0;j<4;j++)for(const sign of [-1,1]){
  const z=-2.58+1.773*j+.176*sign;
  const a=sign*(1.041-.061*j)+.163;
  leaves.push([stem(z),z,sin(a),-cos(a),[1.98,2.717,3.12,2.713][j]*(1+.062*sign),.512+.026*j,sign]);
}
leaves.push([stem(-2.84),-2.84,.264,-.9645,2.005,.418,1]);
function relief(x,z,r,a){
  if(r>6.315)return 0;
  // A beaded rim and a turned rule, pressed by a single stamp.
  if(r>5.068){
    const band=.137*smooth((.244-abs(r-5.99))/.202);
    const wire=.094*smooth((.144-abs(r-5.525+.084*cos(a*31)))/.143);
    const h=sin(43*a)*.287;
    const bead=.128*smooth((.154-hypot(r-5.226,h))/.139);
    return max(band,wire,bead);
  }
  const q=x-stem(z);
  let height=(.093+.046*smooth((z+3)/7))*smooth((.21-hypot(q,max(z-4.39,-3.61-z,0)))/.179);
  for(const [X,Z,u,v,w,b,sign] of leaves){
    const t=((x-X)*u+(z-Z)*v)/w;
    if(t<=0||t>=1)continue;
    const ridge=sin(PI*t),y=(z-Z)*u-(x-X)*v-.159*ridge*sign;
    const cut=b*pow(ridge,.865)*(1.16-.366*t);
    const m=abs(y)/(cut+.029);
    if(m>=1.08)continue;
    const vein=smooth((.079-abs(y))/.058)*smooth((.85-t)/.19);
    const cap=.214*pow(ridge,.45)*smooth((1.08-m)/.51);
    const trace=sin(24.22*t-4.02*abs(y)+sign);
    height=max(height,cap*(1.-.309*vein-.105*m+.051*trace));
  }
  return height;
}
export function spill(a){
  return .36*sin(5*a+.4)+.73*sin(3*a)+.29*sin(8*a)+.13*sin(14*a);
}
export function wax(){
  const rows=[[0,0]];
  for(let i=1;i<=23;i++)rows.push([9.755*i/23,0]);
  rows.push([10.008,.016],[10.18,.057],[10.366,.129],[10.572,.257],[10.718,.423],
    [10.789,.626],[10.798,.806],[10.731,.998],[10.601,1.209],[10.454,1.441],
    [10.267,1.753],[10.126,1.925],[9.883,2.086],[9.56,2.192],[9.228,2.238],
    [8.973,2.26],[8.746,2.235],[8.552,2.164],[8.344,2.028],[8.156,1.889],
    [8.032,1.677],[7.984,1.515],[7.942,1.297],[7.904,1.135],[7.841,1.013],
    [7.721,.958],[7.529,.946],[7.397,.983],[7.303,1.045],[7.236,1.17],
    [7.182,1.298],[7.08,1.357],[6.988,1.347],[6.852,1.264],[6.762,1.181],[6.65,1.119]);
  for(let i=120;i>=0;i--)rows.push([6.5*i/120,1.11]);
  const g=turn(rows,376,(radius,height,a)=>{
    const k=smooth((radius-7.63)/2.61);
    const r=radius+k*spill(a);
    const x=r*cos(a),z=r*sin(a);
    const reliefMM=height>1.1?relief(x,z,r,a):0;
    const lip=.314*sin(3*a+.52)+.211*sin(7*a)+.118*cos(13*a)+.074*sin(19*a+.31*height);
    const wave=.013*sin(x*1.539+z*.531)+.009*sin(x*.884-z*1.25)+.003*cos(x*4.37+z);
    const h=height+reliefMM+smooth(height/1.8)*k*lip+smooth(height/.6)*wave;
    return [x,h,z,reliefMM,height];
  });
  return soften(g);
}
