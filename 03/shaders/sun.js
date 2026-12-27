// A solar cone is filtered separately from the low-dynamic-range room
// probes. Indirect light and the diffuse response are already in the
// baked RGB. Here we add only the view-dependent GGX lobe.
const code=`
varying float vSolar;
uniform vec3 sunAxis,sunPower;
uniform float sunRadius,sunGloss;
float sunField(sampler2D t,vec2 uv){
  return clamp((255.*texture2D(t,uv+.5).a-128.)/127.,0.,1.);
}
vec3 solarGGX(vec3 n,vec3 v,vec3 ng,float rough,vec3 f0,float incidence){
  float nl=dot(n,sunAxis);
  float nv=dot(n,v);
  if(incidence<.0001||nl<=0.||nv<=0.)return vec3(0.);
  vec3 h=normalize(sunAxis+v);
  float nh=max(dot(n,h),0.);
  float vh=clamp(dot(v,h),0.,1.);
  float a=rough*rough;
  // Approximate convolution of GGX with the finite disk. The centre of
  // the half-vector distribution sweeps about half the angular radius.
  float a2=clamp(a*a+.19*sunRadius*sunRadius,.000042,1.);
  float den=max(.00001,1.+nh*nh*(a2-1.));
  float D=a2/(den*den);
  float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
  float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
  float G=.5/max(.0001,gv+gl);
  vec3 F=mix(f0,vec3(1.),pow(1.-vh,5.));
  // The saved incident cosine includes both geometric cosine and
  // occlusion. Correct for the short scale slope at the shading point.
  float visible=clamp(incidence/max(.021,dot(ng,sunAxis)),0.,1.);
  return sunPower*F*(D*G*nl*visible);
}
`;

export function solar(s,u){
  s.vertexShader='attribute float sunlit; varying float vSolar;\n'+s.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSolar=sunlit;');
  const onGround=u.pileBed;
  const insert=(needle,text)=>{
    if(!s.fragmentShader.includes(needle))throw Error('Solar surface missing '+needle);
    s.fragmentShader=s.fragmentShader.replace(needle,needle+'\n'+text);
  };
  s.fragmentShader=code+s.fragmentShader;
  if(u.nib){
    // 02 filled the clipped reflected highlights analytically. The
    // log-encoded environment and direct sunlight now carry both.
    const start=s.fragmentShader.indexOf('vec3 mirror=inverseTransformDirection');
    const end=s.fragmentShader.indexOf('vec3 Nlamp=inverseTransformDirection');
    if(start<0||end<=start)throw Error('Pencil optics changed');
    s.fragmentShader=s.fragmentShader.slice(0,start)+s.fragmentShader.slice(end);
  }
  // The following masks use the exact footprints of their RGB fields.
  insert('void main() {','  float solarHit=vSolar;');
  if(u.writingSurface)insert('received=mix(received,mix(wide,local,fade(along)),receiver);',`
      float capPaper=mix(sunField(bookLight,leaf/vec2(.30,.225)),sunField(pointLight,along),fade(along));
      solarHit=mix(solarHit,capPaper,receiver);
  `);
  if(u.desk)insert('received=mix(received,topLight,receiver*flatTop);',`
      float capDesk=mix(sunField(wideLight,deskSpace),sunField(deskLight,q),fade(q));
      solarHit=mix(solarHit,capDesk,receiver*flatTop);
  `);
  if(u.receive){
    const needle='received=mix(received,4.*incident*incident,receiver*onPanel);';
    if(!s.fragmentShader.includes(needle))throw Error('Solar panel missing');
    s.fragmentShader=s.fragmentShader.replaceAll(needle,needle+`
        solarHit=mix(solarHit,sunField(cabinetLight,target-.5),receiver*onPanel);`);
  }
  if(u.finish==='under')insert('float solarHit=vSolar;','solarHit*=1.-slots;');
  if(u.finish==='oak')insert('received=mix(received,atGround,receiver*openBoard*(1.-pin));',
    'solarHit=mix(solarHit,sunField(boardsLight,plane),receiver*openBoard*(1.-pin));');
  if(onGround)insert('vec3 received=mix(vBounce,floorIrradiance(vRoom),receiver);',`
      solarHit=mix(solarHit,sunField(rugLight,(vRoom.xz-vec2(.04,.22))/vec2(2.524,2.184)),receiver);`);
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 unperturbed=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
      outgoingLight+=sunGloss*finish*solarGGX(Nlamp,Vlamp,unperturbed,material.roughness,material.specularColor,solarHit);
      #include <opaque_fragment>
  `);
}
