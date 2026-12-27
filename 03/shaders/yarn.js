import {brdf,finish,craft} from './shared.js';
// Response of a three-ply wool yarn. wind.x is arc length in turns of
// one stitch. wind.yz is circumferential phase without a seam at 2 pi.
// Normal and tangent are expressed in the same space as the loop frame.
export const plies=`
  uniform sampler2D napField,woolField;
  void plyLight(vec3 wind,vec3 along,inout vec3 N,out float factor,vec2 st){
    const float tau=6.28318530718;
    float az=atan(wind.z,wind.y);
    float phase=3.*az-9.*tau*wind.x;
    float circum=az/tau;
    float ds=length(fwidth(wind))*.57;
    float fine=1.-smoothstep(.018,.121,ds);
    float med=1.-smoothstep(.11,.52,ds);
    // A shallow irregular winding within each of the three plies.
    vec4 hair=texture2D(napField,vec2(cos(az)*.177+wind.x,sin(az)*.251-wind.x*2.));
    phase+=.341*(hair.a-.5)+.032*sin(13.*phase);
    float cut=.5-.5*cos(phase);
    float tilt=sin(phase)*(.21+.342*cut*cut);
    float angle=circum-2.*wind.x+.013*sin(phase)+.119*(hair.a-.49);
    vec2 u=vec2(angle,wind.x*3.)+vec2(.141*st.x+.186*st.y,.269*st.y+.231*st.x);
    // Avoid a derivative spike across atan's branch cut. The field wraps.
    vec2 dx=dFdx(u),dy=dFdy(u);
    dx.x-=round(dx.x);dy.x-=round(dy.x);
    vec4 fluff=textureGrad(woolField,u,dx,dy);
    float fly=1.146*(fluff.g-.502)+.451*(hair.b-.5);
    float groove=mix(.304,cut*cut*cut,med);
    vec3 slope=normalize(cross(along,N));
    N=normalize(N+
        (slope-.583*along)*tilt*med+
        (slope*.769-along*.52)*fly*fine);
    factor=(1.-.43*groove)*max(.249,1.+.56*(hair.r-.485)+.229*(hair.a-.507)+
      .617*(fluff.r-.498)+.189*(fluff.a-.498));
  }
`;

export const yarnLight=`
  // Irradiance under the yarn is sampled at the curved support. Resolve
  // the local tilt and shadow between plies without a fixed screen texture.
  vec3 filament(vec3 view,vec3 ng,vec3 along,vec3 normal,vec3 L,vec3 dye,vec3 key,float ao,float tone){
    float arch=dot(normal,key)-dot(ng,key);
    float edge=1.-clamp(dot(view,normal),0.,1.);
    float fuzz=pow(edge,2.19);
    float face=max(.0,dot(view,key));
    float angle=dot(normalize(key+view),along);
    float axis=smoothstep(-.6,.3,dot(normal,key));
    float scatter=exp(-angle*angle*5.01)*(.12+.45*axis);
    vec3 fibre=mix(dye,sqrt(dye),scatter*.386+.195*fuzz);
    vec3 light=L*mix(1.,1.+clamp(.422*arch,-.37,.388),.809);
    return light*fibre*ao*tone*(.919+.124*scatter+.341*fuzz+.071*face);
  }
`;

export const palette=`
  vec3 stripe(float row,float total){
    float index=floor(min(row,total-row)+.5);
    vec3 cream=vec3(.854,.716,.501);
    vec3 copper=vec3(.436,.071,.029);
    vec3 russet=vec3(.208,.047,.021);
    if(index==3.||index==16.)return russet;
    if(index==5.||index==7.||index==18.)return copper;
    if(index>8.&&index<14.)return copper;
    return cream;
  }
  vec3 colours(float loc,float total,float width){
    float k=floor(loc);
    float a=fract(loc);
    float overlap=.32*clamp(1.-abs(a-.5)*3.17,0.,1.);
    vec3 first=stripe(k,total),second=stripe(k+1.,total);
    float aa=clamp(.39*width,.019,1.066);
    float m=smoothstep(.5-aa,.5+aa,a);
    return mix(first,second,mix(m,.5,overlap));
  }
`;
export function stitchSurfaces(s,u){
  if(!u.knit)return;
  const {cols,rows,sign}=u.knit;
  s.vertexShader=`
    varying vec2 weftST;
    varying float level;
    uniform float focalThread,threadDetail;
  `+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float rangeZ=max(.008,-(modelViewMatrix*vec4(position,1.)).z);
    level=threadDetail*smoothstep(13.2,22.,.00616*focalThread/rangeZ);
    transformed-=normal*(.001991*level);
    weftST=uv;
  `);
  s.fragmentShader=palette+`
    varying vec2 weftST;
    varying float level;
    uniform sampler2D napField;
    vec3 axisOfThread(vec3 room,vec2 basis){
      vec3 a=dFdx(room),b=dFdy(room);
      vec2 x=dFdx(basis),y=dFdy(basis);
      float d=x.x*y.y-x.y*y.x;
      return normalize((a*y.y-b*x.y)*sign(d));
    }
  `+s.fragmentShader
    .replace('#include <map_fragment>','')
    .replace('#include <lights_physical_fragment>',`
      vec3 ng=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      vec3 warpDir=axisOfThread(vRoom,weftST);
      vec3 courseDir=normalize(cross(ng,warpDir))*${sign}.;
      vec4 thread=texture2D(map,weftST);
      vec2 o=thread.rg-.502;
      vec3 yarn=warpDir*o.x+courseDir*o.y;
      vec2 p=weftST*vec2(.39,.285);
      vec4 felt=texture2D(napField,p);
      vec4 wideWool=texture2D(napField,p*.128);
      vec3 fuzz=warpDir*(felt.g-.502)+courseDir*(felt.b-.502);
      float grist=(felt.r-.486)*.774+(wideWool.a-.482)*.432;
      float row=weftST.y+(thread.a*255.-128.)/122.;
      vec3 dye=colours(row,${rows-1}.,fwidth(weftST.y))*(1.+detail*grist);
      float visibleYarn=mix(.287,.833,1.-smoothstep(.233,.974,level));
      diffuseColor.rgb=dye*mix(.623,max(.174,thread.b*1.065),detail)*visibleYarn;
      normal=normalize(normal+detail*mat3(viewMatrix)*(1.876*yarn+.372*fuzz));
      #include <lights_physical_fragment>
    `)
    .replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.);
      outgoingLight+=pow(rim,2.477)*(.573*totalDiffuse+.087*received)*visibleYarn;
      #include <opaque_fragment>
    `);
}

export function trimSurface(s,name){
  if(!['fringe','ribbing'].includes(name))return;
  craft(s);
  s.fragmentShader='uniform sampler2D napField,woolField;\n'+s.fragmentShader;
  brdf(s,`
    vec3 d0,d1;
    vec2 field=mineral(napField,vRoom*69.1,geoWorld,d0);
    vec2 wool=mineral(woolField,vRoom*17.3,geoWorld,d1);
    float f=craftUV.x;
    float t=craftUV.y+.517*f;
    float ly=1.-smoothstep(.391,2.46,fwidth(f));
    float turn=sin(6.283*(.416*t+.075*sin(f*2.48)+.04*field.r));
    float groove=ly*pow(max(0.,turn),3.);
    vec4 tufts=texture2D(woolField,vec2(.111*t+.046*field.x,.162*f));
    float bundle=1.+.47*(tufts.r-.5)+.579*(field.r-.5)+.491*(wool.y-.5);
    normal=normalize(normal+detail*mat3(viewMatrix)*(.538*d0+.46*d1));
    diffuseColor.rgb*=mix(1.,bundle*(1.-.256*groove),detail);
  `);
  finish(s,`
    outgoingLight+=pow(1.-facing,2.268)*(.446*totalDiffuse+.069*received);
  `);
}
