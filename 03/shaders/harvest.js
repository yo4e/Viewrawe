import {craft,brdf,finish} from './shared.js';
const sheath=`
    float seed=craftUV.y<1.9?vColor.z:fract(vColor.z);
    float t=craftUV.y;
    float pale=step(1.92,t);
    float floret=(t-2.)/.878;
    vec2 arc=vColor.xy;
    float axisR=atan(arc.y,arc.x+.00001);
    vec2 along=vec2(axisR*.139,craftUV.x*.0146)+seed;
    vec2 dx=vec2(dot(dFdx(arc),vec2(-arc.y,arc.x))*.139,dFdx(craftUV.x)*.0146);
    vec2 dy=vec2(dot(dFdy(arc),vec2(-arc.y,arc.x))*.139,dFdy(craftUV.x)*.0146);
    vec4 flute=textureGrad(glazeField,along,dx,dy);
    vec4 bundle=textureGrad(satinField,along*vec2(1.,.26),dx*vec2(1.,.26),dy*vec2(1.,.26));
    vec3 strand;
    vec2 freckles=mineral(patinaField,vRoom*59.11,geoWorld,strand);
    float ribF=sin(13.*axisR+.169*craftUV.x+seed*4.1);
    float shadowV=smoothstep(.318,.963,sin(7.*axisR-.134*craftUV.x+seed*3.97));
    float fleck=(.126+.031*shadowV)*(freckles.g-.5)+.226*(flute.a-.51)+.21*(bundle.r-.51);
    float gateF=1.-smoothstep(.351,1.75,max(length(dx),length(dy))*19.);
    float toned=1.621*fleck+.162*(shadowV-.492)*gateF+.117*gateF*ribF;
    vec3 culm=mix(vec3(.294,.159,.047),vec3(.675,.491,.217),.28+.662*seed);
    float darkLip=smoothstep(.211,.95,t)*(1.-pale);
    float shadeMask=smoothstep(-.79,.0,t);
    culm=mix(culm,vec3(.213,.106,.038),.788*darkLip)*(.41+.59*shadeMask);
    vec3 wheat=mix(vec3(.299,.137,.036),vec3(.63,.379,.111),.251+.511*seed+.256*floret);
    wheat=mix(wheat,vec3(.132,.056,.013),.76*smoothstep(.713,.962,floret+.089*(freckles.g-.5)));
    wheat=mix(wheat,vec3(.786,.531,.274),.331*smoothstep(.943,.997,arc.x));
    float crease=1.-smoothstep(.022,.141,abs(arc.y+.067*sin(11.*floret+seed)));
    float grainLine=smoothstep(.14,.411,floret)*(1.-smoothstep(.74,.89,floret));
    wheat*=1.-.526*crease*grainLine*detail;
    float blot=smoothstep(.615,.833,freckles.g+.161*(bundle.r-.5));
    vec3 strawColour=mix(culm,wheat,pale)*(1.-.34*blot*detail);
    float ring=abs(sin(craftUV.x*.477+seed+arc.x*.021));
    strawColour*=1.-.216*darkLip*ring;
    diffuseColor.rgb=mix(diffuseColor.rgb,strawColour*(1.+toned*detail),surface);
    vec3 fibreT=normalize(cross(geoWorld,vec3(.001,1.,.003))+.000001);
    vec3 ridge=fibreT*(.114*(bundle.g-.5)+.159*(flute.b-.5)+.048*gateF*ribF);
    normal=normalize(normal+mat3(viewMatrix)*(ridge+.146*strand)*detail);
    roughnessFactor=clamp(.539+.19*(bundle.r-.5)-.038*shadowV,.263,.733);
`;
const bract=`
    float seed=fract(vColor.x);
    float age=vColor.y;
    float side=vColor.z;
    float x=craftUV.x,t=craftUV.y;
    vec2 drift=vec2(.261*x+.0026*sin(9.*t+seed),.116*t)+vec2(seed,age);
    vec4 fibre=texture2D(satinField,drift);
    vec4 pit=texture2D(glazeField,drift*vec2(1.131,.614));
    vec4 stain=texture2D(patinaField,drift*.651);
    float mask=1.-smoothstep(.091,.346,fwidth(x));
    float vein=pow(max(.0,cos(x*21.991+.069*t+stain.g*.149)),8.);
    float keel=1.-smoothstep(.037,.173,abs(x+.074));
    float rim=smoothstep(.794,.984,abs(x));
    float peak=smoothstep(.693,.991,t);
    float fleck=.309*(pit.a-.511)+.218*(fibre.r-.5)+.216*(stain.g-.5);
    vec3 base=mix(vec3(.299,.137,.031),vec3(.716,.457,.195),.109+.491*seed+.416*t);
    vec3 husk=mix(base,vec3(.864,.654,.379),.641*rim+.512*keel);
    husk=mix(husk,vec3(.166,.063,.017),peak*(seed*.694+.139));
    float hullRib=mask*pow(max(.0,cos(x*54.+.315*sin(7.*t+seed))),6.);
    float grey=smoothstep(.153,.893,age+stain.a-.306);
    float groove=smoothstep(.194,.773,t)*mask*pow(max(.0,sin(19.*x+seed*.161+.229*t)),6.);
    husk*=1.-.139*grey;
    husk*=1.-detail*(.276*groove+.166*hullRib+.217*smoothstep(.66,.853,pit.a+.238*(stain.a-.5)));
    husk*=1.+(1.4*fleck+mask*.262*vein)*detail;
    diffuseColor.rgb=mix(diffuseColor.rgb,husk,surface);
    roughnessFactor=clamp(.552+.267*(fibre.r-.5)-.066*keel,.273,.751);
    vec3 tilt=vec3(pit.g-.5,pit.b-.5,fibre.g-.5);
    tilt-=geoWorld*dot(tilt,geoWorld);
    normal=normalize(normal+mat3(viewMatrix)*.373*tilt*detail);
`;
export function harvest(s,key){
  if(!['straw','glume','awn','dryLeaf'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D glazeField,patinaField,satinField;\n'+s.fragmentShader.replace('#include <color_fragment>','');
  if(key!=='awn'&&key!=='dryLeaf'){
    s.vertexShader='attribute vec3 insideFlux; varying vec3 scattered;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n scattered=insideFlux*insideFlux*4.;');
    s.fragmentShader='varying vec3 scattered;uniform float kernels;\n'+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float factor=.495-.371*smoothstep(.061,.541,received.r);
      vec3 strawGlow=scattered*diffuseColor.rgb*vec3(.856,.682,.387);
      outgoingLight+=gi*kernels*factor*strawGlow;
      #include <opaque_fragment>
    `);
  }
  if(key==='glume'||key==='dryLeaf'){
    s.vertexShader='attribute vec3 opposite; varying vec3 reverseSide;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n reverseSide=opposite*opposite*4.;');
    s.fragmentShader='varying vec3 reverseSide;uniform float translucent;\n'+s.fragmentShader;
    brdf(s,bract+(key==='dryLeaf'?`
      float peel=smoothstep(.274,.668,pit.a+.196*stain.r+seed*.134-.163);
      float wet=smoothstep(.0,.168,t);
      float torn=smoothstep(.666,.991,t+.194*stain.g-.081);
      vec3 coat=mix(vec3(.281,.127,.039),vec3(.691,.46,.166),.643*peel+.19*seed+.161*rim);
      coat*=.684+.343*wet-.348*torn;
      coat*=1.+detail*(fleck-.294*groove-.274*hullRib+.119*vein);
      diffuseColor.rgb=mix(vec3(.516,.281,.074),coat,surface);
      roughnessFactor=.652+.251*(pit.a-.5);
    `:''));
    finish(s,`
      float through=.413+.151*rim-.181*keel-.142*vein*mask;
      outgoingLight+=translucent*mix(vec3(.21),reverseSide,gi)*diffuseColor.rgb*through*vec3(.981,.732,.382);
      float exposureW=smoothstep(.002,.157,received.r);
      outgoingLight-=(1.-finish*exposureW)*totalSpecular;
    `);
  }else{
    brdf(s,key==='straw'?sheath:`
      vec3 tone=mix(vec3(.319,.123,.049),vec3(.831,.614,.283),.27+craftUV.y*.44+craftUV.x*.168);
      diffuseColor.rgb=mix(diffuseColor.rgb,tone,surface);
      roughnessFactor=.651;
    `);
    finish(s,`
      float exposureW=smoothstep(.002,.157,received.r);
      outgoingLight-=(1.-finish*exposureW)*totalSpecular;
    `);
  }
}
