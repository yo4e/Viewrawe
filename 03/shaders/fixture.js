// Broad, finite highlights from the banker's lamp. Its diffuse irradiance
// is baked, including occlusion and indirect paths. Evaluate only the view-
// dependent lobe here. Alpha in the transport file is fractional visibility.
export function fixture(s,u){
  const keyboard=['chassis','well','keytop','touchpad'].includes(u.finish);
  s.vertexShader='attribute float glow; varying float vGlow;\n'+s.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow;');
  s.fragmentShader=`
    varying float vGlow;
    uniform sampler2D wideLight,coverLight,deckLight;
    uniform float sourceScale;
    vec3 lampGGX(vec3 p, vec3 n, vec3 v, float rough, vec3 f0,float visible){
      vec3 toLight=vec3(-.83,1.103,-1.417)-p;
      if(visible<.001||toLight.y<-.023||dot(toLight,toLight)>1.5)return vec3(0.);
      float nv=max(.018,dot(n,v));
      float a=rough*rough;
      vec3 sum=vec3(0.);
      // Six strata along the length; broaden in the transverse direction
      // by the apparent radius of the opal cylinder.
      for(int i=0;i<6;i++){
        vec3 d=toLight+vec3(.161*((float(i)+.5)/6.-.5),0.,0.);
        float dd=dot(d,d);
        vec3 l=d*inversesqrt(dd);
        float nl=dot(l,n);
        if(nl<=.0)continue;
        vec3 h=normalize(v+l);
        float nh=max(0.,dot(n,h));
        float a2=min(1.,a*a+.00031/(dd+.00017));
        float q=1.+nh*nh*(a2-1.);
        float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
        float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
        float G=.5/max(.0001,gv+gl);
        float D=a2/(q*q);
        vec3 F=mix(f0,vec3(1.),pow(1.-clamp(dot(v,h),0.,1.),5.));
        sum+=F*(D*G*nl/(dd+.0169));
      }
      return sum*(visible*sourceScale/6.)*vec3(.171,.102,.046);
    }
  `+s.fragmentShader;
  if(u.desk){
    s.fragmentShader=s.fragmentShader.replace('received=mix(received,field(deskLight,q),receiver*fade(q)*flatTop);',`
      vec2 deskSpace=(vRoom.xz-vec2(-.29,-1.34))/vec2(1.46,.8);
      vec3 topLight=mix(field(wideLight,deskSpace),field(deskLight,q),fade(q));
      received=mix(received,topLight,receiver*flatTop);
    `);
  }
  if(keyboard){
    s.fragmentShader=s.fragmentShader.replace('vec3 received=vBounce;',`
      vec3 received=vBounce;
      vec2 computerLocal=localXZ(vRoom.xz-vec2(-.436,-1.317),.073)/vec2(.321,.221);
      vec4 deckSample=texture2D(deckLight,computerLocal+.5);
      float deckAmount=receiver*smoothstep(.93,.997,geoWorld.y)*smoothstep(${u.finish==='well'?'.78141,.78171':u.finish==='chassis'?'.78177,.782':'.78146,.78206'},vRoom.y);
      received=mix(received,deckSample.rgb*deckSample.rgb*4.,deckAmount);
    `);
  }
  if(u.cover){
    s.fragmentShader=s.fragmentShader.replace('vec3 received=vBounce;',`
      vec3 received=vBounce;
      vec2 bookSpace=localXZ(vRoom.xz-vec2(-.831,-1.136),.158)/vec2(.166,.218);
      float bound=max(abs(bookSpace.x),abs(bookSpace.y));
      float onTop=smoothstep(.7989,.79918,vRoom.y)*(1.-smoothstep(.482,.498,bound));
      vec4 bindingSample=texture2D(coverLight,bookSpace+.5);
      received=mix(received,bindingSample.rgb*bindingSample.rgb*4.,receiver*onTop);
      float bindingGlow=mix(vGlow,clamp((255.*bindingSample.a-128.)/127.,0.,1.),receiver*onTop);
    `);
  }
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 Nlamp=inverseTransformDirection(normal,viewMatrix);
    vec3 Vlamp=inverseTransformDirection(geometryViewDir,viewMatrix);
    outgoingLight+=finish*lampGGX(vRoom,Nlamp,Vlamp,material.roughness,material.specularColor,
      ${u.cover?'bindingGlow':keyboard?'mix(vGlow,clamp((255.*deckSample.a-128.)/127.,0.,1.),deckAmount)':'vGlow'}
      ${u.finish==='chassis'?'*(1.-bore)*(1.-port)':''});
    #include <opaque_fragment>
  `);
}
