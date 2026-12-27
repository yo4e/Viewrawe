import * as T from '../../vendor/three.module.js';
import {material,mesh,turn} from '../forms.js';
import {soften} from '../mill.js';
import {circle,stock,workshop} from './bent.js';
import {fair} from './turning.js';
import {pressed,disc,spun} from './load.js';
import {cushions} from './cushions.js';
const {cos,sin}=Math;

export function upholstery(mat){
  function nap(key,hex,rough,vertexColors=false){
    const m=material(mat,key,'velvet',hex,{roughness:rough,vertexColors});
    delete m.userData.project;
    m.userData.kind='nap';
    m.userData.fuzz={hue:m.color.toArray(),length:key==='piping'?.000383:.000534,amp:.57,
      density:key==='upholstered'?1.35:1,tilt:.674,thickness:.000021};
    return m;
  }
  return {
    face:nap('velour',0x758056,.729,true),side:nap('velour',0x697249,.744,true),
    cord:nap('piping',0x505c34,.689),button:nap('upholstered',0x697144,.76)
  };
}

function support(g,mat){
  const bronze=spun(mat);
  const wood=material(mat,'bent','wood',0x5b3018,{roughness:.326,vertexColors:true});
  delete wood.userData.project;
  const shade=pressed(mat);
  const billet=workshop(g,wood,-.62);
  const radial=(r,y,a,rub=0)=>[r*cos(a),y,r*sin(a),rub,y];
  for(const a of [-1,1])for(const b of [-1,1]){
    const foot=(x,y,z)=>{
      const t=y/148;
      return [a*(351-22*t)+x,y,b*(333-31*t)-9+z];
    };
    const ground=a===1&&b===-1;
    const bottom=ground?0:3.212;
    // One rear foot rests on oak. Three sit on the compressed wool.
    const pad=disc(bottom,5.604,21.5,17.2*a+b,ground);
    function shape(obj){
      const p=obj.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const [x,y,z]=foot(p.getX(i)*1000,p.getY(i)*1000,p.getZ(i)*1000);
        p.setXYZ(i,x*.001,y*.001,z*.001);
      }
      soften(obj.geometry);
    }
    const stop=mesh(g,shade,pad);stop.name='Glide';shape(stop);
    const tip=mesh(g,bronze,turn([[0,5.61],[22.046,5.61,.674],[23.78,6.344,.314],[24.56,7.31],
      [24.96,8.55],[25.11,9.2],[25.11,9.68],[24.78,10.429,.71],[24.91,11.281,.35],
      [26.848,22.98],[27.11,23.591],[27.476,24.043,.096],[27.521,24.883],
      [27.343,25.61],[27.11,26.12],[26.658,26.475,.51],[26.391,26.511,.61],
      [26.164,26.48,.81],[26.03,26.28,.893],[26.019,25.67,.92],[25.831,22.225,.96],
      [25.779,21.994,.991],[0,21.994,1]],92,radial));
    tip.name='Skirted brass toe';shape(tip);
    const rows=[[22,0],[22,25.429],[27.118,25.773],[29.419,25.9],[30.412,26.37],
      [32.103,26.519],[33.57,26.41],[34.722,26.81],[43.411,28.134],[54.86,30.83],
      [69.18,33.367],[84.91,35.228],[93.76,35.937],[100.01,36.18],[101.61,36.006],
      [103.811,34.433],[106.435,33.34],[108.94,33.673],[111.52,35.1],
      [113.92,38.381],[115.26,39.792],[116.723,40.31],[118.832,40.56],[119.765,40.515],
      [120.44,40.392],[120.636,39.91],[121.144,39.43],[121.651,39.757],[122.197,40.361],
      [123.71,40.91],[125.13,41.15],[131.87,41.44],[131.87,0]];
    billet(fair(rows,.029).map(([y,r])=>[y,r?circle(r,90):null]),foot,wood,'Tulip foot');
  }
  // Timber rails and a slightly recessed dust board. The feet meet the
  // rails inside their broad upper shoulders.
  for(const side of [-1,1]){
    billet(stock(785,35,53,6.12,26,4.613),(x,y,z)=>[y,143-x,side*360-12+z]);
    billet(stock(674,53,35,6.12,29,4.613),(x,y,z)=>[side*366+x,143-z,y-12]);
  }
  const scrim=material(mat,'plain','plain',0x241810,{roughness:.86});
  const lining=mesh(g,scrim,new T.BoxGeometry(.757,.024,.713),0,149,-12);
  lining.name='Dust cover';
}

export function salon(g,mat){
  const kit=upholstery(mat);
  support(g,mat);
  cushions(g,kit);
}
