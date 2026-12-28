// One periodic coordinate around a petiole, the other measured along
// its bent centre line. Differentiate the interpolated unit circle to
// filter a growth mark even where the longitude wraps.
export const growth=`
      float stalkKind=floor(craftUV.y);
      vec2 ringVec=vCane.xy;
      float hMM=vCane.z;
      float phi=atan(ringVec.y,ringVec.x+.000001)*.159154943;
      vec2 ortho=vec2(-ringVec.y,ringVec.x)*(.159154943/max(.008,dot(ringVec,ringVec)));
      vec2 dtheta=vec2(dot(ortho,dFdx(ringVec)),dot(ortho,dFdy(ringVec)));
      vec2 dz=vec2(dFdx(hMM),dFdy(hMM));
      float spin=.0018*hMM+.0037*sin(hMM*.48+serial*4.93);
      vec2 stemUV=vec2(phi+spin,.0091*hMM)+vec2(.631,.473)*serial;
      vec2 dx=vec2(dtheta.x+.0018*dz.x,.0091*dz.x);
      vec2 dy=vec2(dtheta.y+.0018*dz.y,.0091*dz.y);
      vec4 pulpB=textureGrad(areoleField,stemUV,dx,dy);
      vec2 twisted=vec2(phi+.004*sin(.278*hMM+serial*7.93)+.0052*pulpB.a,.00318*hMM)+.67*serial;
      vec4 streak=textureGrad(patinaField,twisted,dx*vec2(1.,.351),dy*vec2(1.,.351));
      vec4 blisters=textureGrad(glazeField,vec2(phi+.002*hMM,hMM*.079)+serial,dx*vec2(1.,8.7),dy*vec2(1.,8.7));
      float stalkWidth=length(ringVec);
      float aroundFade=smoothstep(.16,.72,stalkWidth);
      float longWave=sin(6.283185*phi*7.+.179*hMM+27.*serial+1.35*(pulpB.a-.5));
      float cords=.186*longWave+.513*(pulpB.a-.491)+.931*(streak.r-.5);
      cords*=aroundFade*(1.-smoothstep(.021,.117,length(dtheta)));
      float annual=stalkKind==0.?1.-smoothstep(.051,.56,stroke):float(stalkKind==4.||stalkKind==6.);
      float flake=smoothstep(.102,.366,.5-blisters.r)*aroundFade;
      float stripe=smoothstep(.516,.821,streak.b+.42*(streak.r-.5))*aroundFade;
      float ringH=fract(craftUV.y*16.+.106*(pulpB.a-.5)+.019*longWave+.004*sin(69.115*phi));
      float collar=stalkKind==5.?1.-smoothstep(.006,.046,min(ringH,1.-ringH)):0.;
      float basal=(1.-smoothstep(.0,.122,stroke))*float(stalkKind==1.||stalkKind==2.);
      float hard=clamp(.466*annual+.55*collar+.692*flake+.242*basal,0.,1.);
      vec3 outer=stalk*max(.32,1.+.719*cords+.172*stripe+.684*(blisters.a-.497));
      // Woody surface on older sections. Small islands of cork around
      // old scars break into the green, with a pale seam at a fresh node.
      vec3 woody=mix(vec3(.079,.041,.016),vec3(.397,.226,.081),
        smoothstep(.247,.747,.49+.73*cords+.548*(sap.a-.503)+.651*(streak.a-.486)));
      float scaly=smoothstep(.141,.63,.411+1.74*(sap.a-.5)+.726*cords+.461*(blisters.a-.5));
      outer=mix(outer,woody,clamp(hard*(.249+.94*scaly),.0,1.));
      outer=mix(outer,vec3(.492,.349,.156),.637*collar*scaly);
      float scarMask=0.;
      if(stalkKind==4.||stalkKind==6.){
        float cap=stroke+.092*(sap.a-.5)+.089*cords;
        float pad=smoothstep(.625,.893,cap);
        float ring=1.-smoothstep(.006,.066,abs(cap-.79));
        scarMask=pad+.31*ring;
        vec3 sapwood=mix(vec3(.169,.077,.021),vec3(.657,.429,.195),
          .17+.431*pad+.23*scaly+.18*(sap.a-.487));
        outer=mix(outer,sapwood*(1.-.55*ring-.532*flake),.14+.74*pad);
      }
      if(stalkKind==0.||stalkKind==5.){
        vec3 potMM=stalkKind==0.?1000.*(vRoom-vec3(-1.592,.8255,-.117))/1.294:
          1000.*(vRoom-vec3(.376,1.155,-1.809));
        float x=potMM.x,z=potMM.z;
        float soilTop=101.43+.87*sin(.112*x+.29*z)+.56*cos(.22*x-.351*z)
          +.711*cos(.072*x+.131*z)+.36*cos(.84*x+.67*z)+.74*sin(.0865*length(potMM.xz));
        float damp=potMM.y-soilTop+1.39*cords+.463*(blisters.r-.5);
        float dirt=(1.-smoothstep(.064,2.937,damp))*(.566+.254*scaly);
        outer=mix(outer,vec3(.042,.019,.007)*(1.+cords),dirt);
        hard=max(hard,dirt);
      }
      stalk=mix(stalk,outer,bark);
      // Differentiate the height signal in millimetres on the actual
      // deformed stem. This works on the narrow groove as well as on caps.
      vec3 vs=dFdx(vRoom)*1.e3,vt=dFdy(vRoom)*1.e3;
      vec3 is=cross(vt,geoWorld),it=cross(geoWorld,vs);
      float vol=dot(vs,is);
      float layer=aroundFade*(.056*cords+.013*stripe-.026*flake+.031*collar+.134*scarMask+.067*scaly*hard);
      vec3 gr=(dFdx(layer)*is+dFdy(layer)*it)*sign(vol)/max(.000001,abs(vol));
      ribsBump-=bark*clamp(gr,-.83,.83)*3.17;
      roughnessFactor=mix(roughnessFactor,clamp(.367+.141*hard+.132*(sap.a-.5)+.046*stripe+.211*annual,.31,.83),bark);
`;
