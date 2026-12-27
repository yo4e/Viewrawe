import * as T from '../../vendor/three.module.js';
import {group,material,mesh,tau,mix,turn,smooth} from '../forms.js';
import {soften} from '../mill.js';
const {sin,cos,abs,max,pow,exp}=Math;

// Cross section from the recessed foot, over the lip and into the well.
// The first channel tracks a glaze run. The second tracks local thickness.
function profile(){
  const rows=[
    [0,3.1,1,.4],[14,3.1,1,.4],[23,3.08,1,.4],[27,2.889,1,.3],
    [28.57,2.787,.97,.15],[29.16,2.624,.31,.22],[29.449,2.261,.0,.3],
    [29.63,1.05,0],[29.71,.421,0],[30.04,.199,0],[30.431,.0,0],
    [33.161,0,0],[33.485,.109,0],[33.793,.347,0],[34.02,.78,0],
    [34.255,1.94,0],[34.463,2.239,.239,.48],[34.627,2.456,.934,.739],
    [34.685,2.743,1,.82],[34.688,3.494,1,.827],[34.658,4.043,1,.811],
    [34.682,4.639,1,.751],[34.878,4.994,1,.633],[35.347,5.377,1,.582]
  ];
  const add=(n,r0,y0,r1,y1,r2,y2,end=.48,face=1)=>{
    const [r,y,,base]=rows.at(-1);
    for(let i=1;i<=n;i++){
      const t=i/n,s=1-t;
      const c=(a,b,d,e)=>s*s*s*a+3*t*s*s*b+3*t*t*s*d+t*t*t*e;
      rows.push([c(r,r0,r1,r2),c(y,y0,y1,y2),1,mix(base,end,smooth(t)),face]);
    }
  };
  add(10,38.451,7.81,40.973,10.056,43.209,12.91,.473);
  add(30,51.37,23.33,55.947,40.38,55.947,56.127);
  add(32,55.947,82.354,42.61,97.018,29.797,109.83,.552);
  add(16,22.248,117.379,18.553,124.821,18.022,131.032,.619);
  add(23,17.217,140.44,16.876,157.55,17.891,166.431,.424);
  add(6,18.08,168.088,18.77,169.111,20.291,169.84,.76);
  add(8,21.923,170.622,22.589,171.81,22.494,173.643,.279);
  add(7,22.344,176.552,21.17,177.971,19.828,178.117,.111);
  add(5,18.789,178.231,16.66,178.245,15.968,178.103,.094);
  add(5,14.571,177.816,14.148,176.677,14.076,175.392,.29,-1);
  add(9,13.901,172.265,13.338,167.823,13.172,164.185,.49,-1);
  add(15,12.936,158.993,12.962,139.388,14.249,130.797,.6,-1);
  add(12,15.598,121.791,19.219,114.487,26.442,106.711,.51,-1);
  add(17,38.692,93.524,51.129,80.463,51.129,56.091,.42,-1);
  add(13,51.129,37.448,44.082,18.438,33.611,11.331,.57,-1);
  add(7,30.776,9.407,27.696,8.784,22.21,8.784,.64,-1);
  rows.push([0,8.784,1,.64,-1]);
  return rows;
}

function wheel(r,y,a,coat,pool=.5,face=1){
  if(r===0)return [0,y,0,coat,pool];
  const upper=smooth((y-145)/29);
  const potter=smooth((y-3.3)/6.2);
  const foot=smooth((y-.8)/1.62)*(1.-smooth((y-3.)/2.91));
  const drip=.33*sin(3*a)+.194*sin(8*a)+.072*cos(16*a+.99)
    -.478*pow(.5+.5*cos(7*a+.281),14)-.227*pow(.5+.5*cos(17*a),6);
  const lip=cos(a+.723)*.327+sin(3*a)*.121+sin(7*a)*.041;
  const h=y+upper*lip+foot*drip;
  const breath=(.22*sin(3*a+.059*y)+.394*cos(2*a+.023*y)+.06*sin(8*a+.062*y));
  const rings=(.056*sin(1.221*y+.33*sin(3*a))+.031*sin(y*.747-a));
  const clay=(.067+.933*potter)*breath*(1.-.486*upper)+potter*rings;
  // Raised ribs fade into the shoulder. Each has a small difference
  // in height and lean. The cut clay shows pale under a thinner coat.
  const phase=16*a+.24*sin(4*a)+.167*cos(7*a)+.117*potter*sin(3*a+y*.045);
  const crest=pow(.5+.5*cos(phase),2.1);
  const bank=pow(.5-.5*cos(phase),.727);
  const reach=9.42+1.44*sin(4*a);
  const top=118.+3.82*sin(5*a)+1.392*cos(9*a);
  const bloom=face>0?smooth((y-reach)/18.228)*(1.-smooth((y-top+34.)/34.)):0.;
  const groove=(.982*crest-.972*bank)*(1.+.127*sin(3*a))*bloom;
  const rad=r+clay+groove;
  const tide=pool+bloom*(.263*bank-.372*crest)+.056*potter*sin(.723*y+cos(2*a));
  return [rad*cos(a),h,rad*sin(a),coat,tide];
}

export function vessel(root,mat){
  const g=group(root,'Harvest',-671,1155,-1806);
  const glaze=material(mat,'fluted','plain',0x699c8e,{roughness:.204,vertexColors:true});
  Object.assign(glaze.userData,{probe:'fluted',exclude:'vessel'});
  const rows=profile(),geometry=soften(turn(rows,192,wheel));
  // Arc length continues over the rolled lip. Mapping by height alone
  // makes a line double back on itself at the top and bottom.
  let length=0;
  const distance=[];
  for(const [i,[r,y]] of rows.entries()){
    if(i>0)length+=Math.hypot(rows[i-1][0]-r,rows[i-1][1]-y);
    for(let j=0;j<(r===0?1:192);j++)distance.push(length,r,1);
  }
  const station=new T.Float32BufferAttribute(distance,3);
  if(station.count!==geometry.attributes.position.count)throw Error('Bottle profile');
  geometry.setAttribute('color',station);
  const bottle=mesh(g,glaze,geometry,0,.054,0);
  bottle.name='Pear vase';
  return {bottle,g};
}
