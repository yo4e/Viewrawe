import {printPanes} from '../objects/herbarium.js';
import {craft,brdf} from './shared.js';
const planes=printPanes();
// Two reflected images in the front and back of a thin pane. Sample a
// slightly broadened footprint in the mirror to mimic surface waviness.
export function gallery(s,key){
  const {origin,axis,normal,w,h}=planes.find(p=>p.key===key);
  s.uniforms.sheetOrigin={value:origin};
  s.uniforms.sheetAxis={value:axis};
  s.uniforms.sheetNormal={value:normal};
  s.uniforms.sheetUp={value:axis.clone().cross(normal)};
  s.uniforms.sheetSize={value:[w,h]};
  s.vertexShader=`
    varying vec3 locationP;
    void main(){
      locationP=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }
  `;
  s.fragmentShader=`
    varying vec3 locationP;
    uniform vec3 sheetOrigin,sheetAxis,sheetUp,sheetNormal;
    uniform vec2 sheetSize;
    uniform float detail,mirror,glazeArt;
    uniform sampler2D patinaField,satinField,${key}Image;
    uniform float ${key}Valid;
    void main(){
      vec3 p=locationP-sheetOrigin;
      vec2 coord=vec2(dot(p,sheetAxis),dot(p,sheetUp));
      vec2 d=sheetSize*.5-abs(coord);
      float edge=1.-smoothstep(.006,.019,min(d.x,d.y));
      vec3 r=locationP-cameraPosition;
      float dist=length(r);
      r/=max(.002,dist);
      vec2 q=.5+coord/sheetSize;
      vec4 bloom=texture2D(patinaField,.25+coord*2.48);
      vec4 fine=texture2D(satinField,coord*15.93);
      vec2 ripple=vec2(cos(coord.x*22.6+q.y*2.91),sin(coord.y*47.63+q.x*1.72));
      vec2 curve=.000327*ripple+.000693*(bloom.ga-.5)+.00165*edge*(q-.5);
      q+=2.*curve*detail*dist/sheetSize;
      float f0=.0306;
      float f=f0+(1.-f0)*pow(1.-clamp(-dot(r,sheetNormal),0.,1.),5.);
      vec2 t=vec2(dot(r,sheetAxis),dot(r,sheetUp))/1.512;
      vec2 shift=t*.004/sqrt(max(.05,1.-dot(t,t)))/sheetSize;
      vec3 front=texture2D(${key}Image,q).rgb;
      vec3 back=texture2D(${key}Image,q+shift).rgb;
      float grain=smoothstep(.738,.937,fine.r);
      float grit=detail*(.072*edge+.016*grain+.057*edge*grain+.021*(bloom.a-.5));
      vec3 radiance=mix(mix(front,back,.437),vec3(.261,.229,.158),clamp(grit,0.,.39));
      float alpha=mirror*${key}Valid*glazeArt*(f+f*(1.-f)*(1.-f));
      gl_FragColor=vec4(radiance,alpha);
      #include <colorspace_fragment>
    }
  `;
}

export function paper(s,key){
  if(key!=='matBoard'&&key!=='engraving')return;
  craft(s);
  s.fragmentShader='uniform sampler2D satinField,patinaField,rayField;\n'+s.fragmentShader;
  brdf(s,`
    vec3 sBoard;
    vec2 grainPaper=mineral(patinaField,vRoom*16.714,geoWorld,sBoard);
    vec4 paperBits=texture2D(satinField,vRoom.xy*vec2(22.61,16.763));
    vec4 filament=texture2D(rayField,vRoom.xy*vec2(41.21,60.13));
    float matte=.191*(grainPaper.x-.5)+.324*(paperBits.r-.5)+.32*(filament.r-.5);
    normal=normalize(normal+mat3(viewMatrix)*(sBoard*.348+vec3(filament.gb-.5,0.)*.123)*detail);
    diffuseColor.rgb*=1.+detail*matte;
    roughnessFactor=clamp(roughnessFactor+matte,.692,1.);
  `+(key==='engraving'?`
    // Shadow just below the bevel of the mount.
    vec2 distanceMM=vec2(115.,161.)-abs((craftUV-.5)*vec2(240.,336.));
    float gap=max(0.,min(distanceMM.x,distanceMM.y));
    diffuseColor.rgb*=1.-.361*exp(-gap*.554);
  `:''));
}
