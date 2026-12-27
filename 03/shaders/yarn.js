// Response of a three-ply wool yarn. wind.x is arc length in turns of
// one stitch. wind.yz is circumferential phase without a seam at 2 pi.
// Normal and tangent are expressed in the same space as the loop frame.
export const plies=`
  uniform sampler2D napField;
  void plyLight(vec3 wind,vec3 along,inout vec3 N,out float factor){
    const float tau=6.28318530718;
    float az=atan(wind.z,wind.y);
    float phase=3.*az-9.*tau*wind.x;
    float circum=az/tau;
    float ds=length(fwidth(wind));
    float fine=1.-smoothstep(.018,.121,ds);
    float med=1.-smoothstep(.11,.52,ds);
    // A shallow irregular winding within each of the three plies.
    vec4 hair=texture2D(napField,vec2(cos(az)*.177+wind.x,sin(az)*.251-wind.x*2.));
    phase+=.341*(hair.a-.5)+.032*sin(13.*phase);
    float cut=.5-.5*cos(phase);
    float tilt=sin(phase)*(.21+.342*cut*cut);
    float capillary=cos(az*39.-wind.x*tau*99.+.874*sin(phase)+hair.r*2.83);
    float fly=.33*capillary*hair.g+.996*(hair.b-.5);
    float groove=mix(.304,cut*cut*cut,med);
    vec3 slope=normalize(cross(along,N));
    N=normalize(N+
        (slope-.583*along)*tilt*med+
        (slope*.769-along*.52)*fly*fine);
    factor=(1.-.361*groove)*(1.+.674*(hair.r-.485)+.213*(hair.a-.507)+fine*.122*capillary);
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
  vec3 colours(float loc,float total){
    float k=floor(loc);
    float a=fract(loc);
    float overlap=.32*clamp(1.-abs(a-.5)*3.17,0.,1.);
    vec3 first=stripe(k,total),second=stripe(k+1.,total);
    float aa=clamp(.39*fwidth(loc),.019,1.066);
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
      vec3 dye=colours(weftST.y,${rows-1}.)*(1.+detail*grist);
      float visibleYarn=mix(.19,1.,1.-level);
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
