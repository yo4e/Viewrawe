// Shallow contact marks change the reflected light more than the body
// colour. Two curved fields with incomplete transfer. The period in mm
// remains fixed when moving through the scene. No texture photographs.
export const film=`
  uniform float handling;
  uniform sampler2D satinField;
  vec2 touchFilm(vec2 mm,vec2 shift,float theta,float a){
    float ct=cos(theta),st=sin(theta);
    vec2 q=mat2(ct,st,-st,ct)*(mm-shift);
    vec4 coat=texture2D(satinField,q/48.+vec2(.6,.09)+a);
    vec4 grit=texture2D(satinField,q/16.+a+.337);
    // A partial whorl around a laterally displaced, bent axis.
    vec2 u=q+vec2(1.06+1.72*cos(3.7*a),4.82+4.03*cos(1.86*a));
    u.x+=.181*u.y+.014*u.y*u.y-.254*sin(.71*u.y+a)+.17*sin(.25*u.y-.64*u.x);
    u.y+=.17*sin(.53*u.x+.21*u.y+1.7*a);
    vec2 e=u*vec2(1.,.755);
    float turn=length(e)+.052*e.x+.011*e.y*sin(.67*e.x+.31*e.y)+.19*sin(.48*u.x+.268*u.y);
    float rad=turn*(14.12+.61*cos(1.4*a))+.184*u.x;
    float cover=1.-smoothstep(1.77,4.12,fwidth(rad));
    vec2 reach=q*vec2(.136,.092);
    float edge=smoothstep(.0,.86,1.-dot(reach,reach)+.65*(coat.a-.5));
    float ridge=smoothstep(-.43,.64,cos(rad+.51*(coat.a-.5)+.46*(grit.r-.5)));
    float gaps=.37*coat.a+.43*grit.a+.2*grit.r;
    float oily=edge*smoothstep(.299,.806,gaps)*smoothstep(.124,.58,coat.r)
      *smoothstep(.139,.486,grit.r)*smoothstep(1.163,3.62,length(e));
    return oily*vec2(.12+mix(.48,ridge,cover),cover*(ridge-.52));
  }
`;

export const keyfinish=`
  if(handling>.5){
    float id=keyFrame.z;
    vec2 localKey=xy-keyFrame.xy;
    vec2 scratch=texture2D(satinField,xy/17.3+vec2(.18,.7)).ra-.5;
    float thumb=1.-step(0.,keyFrame.w);
    float stroke=.247*sin(id*8.19)+.188*sign(xy.x);
    float ct=cos(stroke),st=sin(stroke);
    vec2 finger=mat2(ct,st,-st,ct)*localKey;
    vec2 ellipse=finger*vec2(.169,.137);
    vec2 underL=(xy-vec2(-26.84,13.1))*vec2(.089,.18);
    vec2 underR=(xy-vec2(18.6,12.82))*vec2(.073,.161);
    float taps=mix(exp(-dot(ellipse,ellipse)),
      .54*exp(-dot(underL,underL))+.97*exp(-dot(underR,underR)),thumb);
    float shield=smoothstep(.14,.88,geoWorld.y)*smoothstep(11.99,12.75,deckY);
    float rubbed=clamp(taps*abs(keyFrame.w)*(.978+.123*micro.g+.175*scratch.g),0.,1.)*shield;
    vec2 whorl=touchFilm(localKey,vec2(.52,.93),stroke-.23,id*.329);
    vec2 thumbs=touchFilm(xy,vec2(17.76,11.31),1.058,2.31)+.8*touchFilm(xy,vec2(-18.3,12.53),-1.49,.126);
    float fresh=.45+.55*cos(16.79*id);
    vec2 residue=mix(whorl,thumbs,thumb);
    residue*=mix(.032+.55*fresh*fresh,.87,thumb)*shield*detail;
    float powder=.31*tint.r+.152*scratch.r+.064*micro.y;
    float tooling=1.+detail*(powder*(1.-.38*rubbed)-.136*rubbed-.075*residue.x);
    vec3 graphite=vec3(.0187,.0196,.0218)*tooling;
    float age=.047*rubbed+.031*residue.x;
    vec3 inlay=vec3(.697,.682,.652)*(1.-age+.09*detail*tint.r);
    diffuseColor.rgb=mix(graphite*(1.-.72*line),inlay,ink);
    totalEmissiveRadiance=vec3(.056,.056,.061)*ink;
    float granularity=.117*tint.x+.036*micro.g+.067*scratch.r;
    float matte=.556-.172*rubbed-.05*ink-.127*line;
    roughnessFactor=clamp(matte+detail*granularity-.106*residue.x-.069*residue.y,.221,.691);
    normal=normalize(nonPerturbedNormal+mat3(viewMatrix)*scaleSlope*(.237-.113*rubbed)*detail);
  }
`;
export const trackfinish=`
  if(handling>.5){
    vec2 first=touchFilm(xy,vec2(18.41,67.26),.331,1.8);
    vec2 second=touchFilm(xy,vec2(17.825,68.19),.296,1.8);
    vec2 third=touchFilm(xy,vec2(-6.06,54.1),-.374,2.83);
    vec2 residue=1.14*first+.566*second+.708*third;
    vec2 sweep=xy-vec2(12.,65.);
    sweep.y+=2.53*sin(.169*sweep.x)+.31*sweep.x;
    float shine=exp(-dot(sweep,sweep*vec2(.00076,.00162)));
    diffuseColor.rgb*=1.+detail*(.044*polish-.027*shine-.081*residue.x-.06*tint.x);
    roughnessFactor=.461+detail*(.022*micro.y+.044*tint.r-.087*shine-.134*residue.x-.059*residue.y);
  }
`;

export function handle(s,key){
  if(key==='keytop'){
    s.vertexShader='attribute vec4 fingertip; varying vec4 keyFrame;\n'+s.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      keyFrame=fingertip*vec4(.01,.01,1.,.001);`);
    s.fragmentShader='varying vec4 keyFrame;\n'+s.fragmentShader;
  }
  if(key==='keytop'||key==='touchpad')s.fragmentShader=film+s.fragmentShader.replace('uniform sampler2D satinField, panelImage;','uniform sampler2D panelImage;');
}
