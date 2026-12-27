import {brdf,craft,finish} from './shared.js';

// Transform the local slope of a 3D field to a screen-space surface
// gradient. No per-object basis changes when the mesh is batched.
export const slopeTools=`
  vec3 slopeInRoom(vec3 local,vec3 delta,vec3 geo,vec3 pointWorld){
    vec3 p=dFdx(pointWorld),q=dFdy(pointWorld);
    vec3 a=cross(q,geo),b=cross(geo,p);
    float det=dot(p,a);
    float dx=dot(delta,dFdx(local)),dy=dot(delta,dFdy(local));
    return (dx*a+dy*b)*sign(det)/max(1.e-15,abs(det));
  }
  vec3 localWeights(vec3 p){
    vec3 a=cross(dFdx(p)*1024.,dFdy(p)*1024.);
    a*=a;a*=a;
    return a/max(1.e-25,a.x+a.y+a.z);
  }
`;

// Y offsets delimit uninterrupted strips in Wood Table. All samples in
// the cross grain direction lie inside one strip even at the bevels.
const common=slopeTools+`
  uniform sampler2D rayField,patinaField,satinField,xylem;
  const float starts[10]=float[](111.,342.,558.,775.,982.,1208.,1420.,1632.,1848.,2159.);
  vec2 billet(float seed, float run, float crosscut){
    float f=fract(seed*11.391);
    int i=min(8,int(f*9.));
    float coord=clamp(.5+crosscut*3.9382,.07,.93);
    float y=mix(starts[i]+6.,starts[i+1]-6.,coord);
    return vec2(run*(.458+.174*f)+seed*1.438,1.-y/2048.);
  }
`;

export function beams(s,key){
  if(!['hewn','trenail'].includes(key))return;
  craft(s);
  s.fragmentShader=common+s.fragmentShader
    .replace('#include <map_fragment>','')
    .replace('#include <color_fragment>','')
    .replace('#include <normal_fragment_maps>','');
  brdf(s,`
    const float peg=${key==='trenail'?'1.':'0.'};
    vec3 local=vec3(vColor.xy,craftUV.x);
    vec3 w=localWeights(local);
    float seed=vColor.z,axial=local.z;
    float phase=seed*228.723;
    vec2 pith=vec2(.041*sin(phase)+.017*sin(5.321*axial+phase),
                   .025*cos(phase*2.13)+.023*cos(3.577*axial+phase));
    pith=mix(pith,vec2(cos(phase),sin(phase))*(.021+.034*seed),peg);
    vec3 logP=vec3(local.xy-pith,axial);
    float r=max(.000001,length(logP.xy));
    float theta=atan(logP.y,logP.x+.000001);
    float curl=sin(axial*32.177+r*48.36+phase);
    vec2 run=local.xy+.0013*curl;
    float adze=.53*sin(phase+39.*axial+run.x*42.1)+.28*cos(phase*.57+axial*162.51+37.*run.y);
    // A slanting branch cuts an ellipse and deflects the grain on
    // either side. Keep a clear border around the cell transitions.
    float trunk=dot(run,w.yx);
    float section=axial*.972+seed*3.641;
    float rank=floor(section);
    float kind=fract(phase+rank*.75417);
    float sideK=sin(seed*83.768+rank*213.452)*.049;
    float radiusK=mix(.004,.0146,kind);
    vec2 knotAt=vec2(fract(section)-.5+.38*(kind-.5),trunk-sideK);
    vec2 branch=vec2(knotAt.x*.632+knotAt.y*(kind-.5)*.83,knotAt.y);
    float reach=length(branch)/radiusK;
    float strength=(1.-peg)*(1.-w.z)*smoothstep(.123,.481,kind);
    float cambium=exp(-.268*reach*reach);
    float drift=clamp(branch.y/radiusK,-.86,.86)*radiusK*.772*cambium*strength;
    run-=drift*w.yx;
    vec2 x=billet(seed,axial,run.y),y=billet(seed+.176,axial,run.x);
    vec4 oakX=texture2D(map,x);
    vec4 oakY=texture2D(map,y);
    vec3 knots=oakX.rgb*w.x+oakY.rgb*w.y+vec3(.501,.478,.449)*w.z;
    vec3 cutX=texture2D(normalMap,x).rgb,cutY=texture2D(normalMap,y).rgb;
    float charge=dot(knots,vec3(.212,.715,.073));
    float across=dot(run,vec2(w.y,w.x));
    vec4 warp=texture2D(patinaField,vec2(axial*5.7+seed,across*14.57));
    vec4 stain=texture2D(patinaField,vec2(axial*1.33+phase,across*2.56));
    vec4 mottled=texture2D(satinField,vec2(axial*26.93,across*32.16+seed));
    vec4 stop=texture2D(patinaField,local.xy*vec2(19.42,18.32)+seed);

    vec2 endUV=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*local.xy;
    vec4 cutPores=texture2D(xylem,endUV/.02048+vec2(seed,0.));
    vec4 endScrape=texture2D(satinField,local.xy/.039);
    float pitch=r*(326.6+76.432*seed+49.*peg);
    float ray=sin(theta*5.+phase)+.416*sin(theta*13.-phase);
    pitch-=dot(logP.xy,w.yx)*drift*313./r;
    float q=pitch+.72*sin(phase+.75*pitch)+.086*ray+.087*curl+.103*(warp.r-.501)+.068*(cutPores.r-.483)*w.z;
    float index=6.283185*q;
    float level=1.-smoothstep(.22,.841,fwidth(q));
    float band=level*pow(.5+.5*cos(index),4.38);
    float density=1.+level*(1.07*pow(.5+.5*sin(index),3.)-.31);
    vec2 slice=vec2(axial,across+curl*.000219+.00061*ray+.000123*(warp.g-.5));
    vec3 vessel=texture2D(vessels,slice/vec2(.077,.036)).rgb-.501;
    vec4 fleck=texture2D(rayField,slice/vec2(.061,.038))-.501;
    vec4 shake=texture2D(satinField,slice/vec2(.49,.087)+phase);
    vec4 micro=texture2D(rayField,slice/vec2(.0289,.0158)+seed)-.502;
    vec4 scratch=texture2D(patinaField,slice/vec2(.0537,.0673)+phase)-.5;
    float rough=1.163*fleck.r+1.182*vessel.r*density+.169*(mottled.r-.51)
      +1.19*micro.r+.437*scratch.r;
    vec2 check=vec2(sin(phase*.71),cos(phase*.71));
    float crack=dot(logP.xy,check)+.000322*curl+.00053*(warp.r-.52)+.00024*(mottled.a-.47);
    float width=max(.00011,fwidth(crack));
    float tear=smoothstep(.024,.061,r)*smoothstep(.036,.46,sin(.19*phase+axial*6.62)+.56*curl);
    float line=1.-smoothstep(0.,width+.00013+.00051*tear,abs(crack));
    float fissure=line*.938*tear*(1.-peg);
    float coats=1.+(charge-.544)*1.31+.391*(warp.a-.496)+.259*(stain.a-.483)+.071*adze;
    coats+=.058*sin(q*1.43+phase)+.061*level-.195*band+.189*(seed-.491);
    coats+=.391*(shake.a-.472);
    float endGrain=.925+.347*(stop.r-.514)-.228*band+.029*sin(theta*159.);
    float vesselCut=(cutPores.a-.869)*(.227+.827*smoothstep(.573,1.472,density));
    endGrain+=.919*(cutPores.r-.505)+vesselCut+.481*(endScrape.a-.512);
    float lateWound=abs(dot(local.xy,vec2(-sin(phase),cos(phase)))+.00049+
                         .000181*stop.r+.00008*cutPores.r);
    float chip=1.-smoothstep(.00002,.000183+fwidth(lateWound),lateWound);
    chip*=smoothstep(.0024,.00871,dot(local.xy,vec2(cos(phase),sin(phase))));
    endGrain*=1.-.85*peg*chip*smoothstep(.261,.739,fract(phase));
    float lenK=reach+.147*(warp.r-.5)+.082*(mottled.r-.5);
    float eye=1.-smoothstep(.67,1.06,lenK);
    float peel=smoothstep(.65,.75,lenK)*(1.-smoothstep(.86,1.02,lenK));
    float whorl=sin(lenK*32.+phase)*.125*(1.-smoothstep(.079,.558,fwidth(lenK)));
    float branchEnd=.44-.297*peel+.32*lenK+whorl+.476*(mottled.r-.5);
    rough=mix(rough,.264*rough,eye*strength);
    coats=mix(coats,branchEnd,eye*strength);
    coats+=strength*.147*cambium;
    coats=mix(coats+rough,endGrain,w.z);
    float pale=clamp(.89*craftUV.y*(.281+.813*warp.a),0.,1.);
    vec3 stainRGB=mix(vec3(1.077,.944,.839),vec3(.964,1.021,1.071),stain.g);
    vec3 dye=diffuseColor.rgb*stainRGB;
    dye=mix(dye,vec3(.463,.292,.149),.248*pale);
    dye=mix(dye,vec3(.064,.036,.021),fissure);
    diffuseColor.rgb=mix(diffuseColor.rgb,dye*max(.049,coats),detail);
    vec3 nx=vec3(.0,cutX.g-.502,cutX.r-.502);
    vec3 ny=vec3(cutY.g-.502,0.,cutY.r-.502);
    float crosswise=.962*vessel.b+.697*fleck.b+.893*micro.b+.133*sin(index)*level+.171*(warp.b-.5);
    vec3 dS=.979*(nx*w.x+ny*w.y)+vec3(crosswise*w.y,crosswise*w.x,vessel.g*.613+micro.g*.583+.043*adze);
    dS+=vec3((stop.gb-.501+cutPores.gb-.501)*w.z*.933,0.);
    dS.xy+=w.yx*strength*(peel-.31*eye)*branch.y*.214/max(.0001,length(branch));
    dS.xy+=check*fissure*sign(crack)*.46;
    normal=normalize(normal+mat3(viewMatrix)*slopeInRoom(local,dS,geoWorld,vRoom)*detail);
    roughnessFactor=clamp(roughnessFactor+detail*(.193*(coats-.87)-.209*pale+.24*fissure+.041*w.z),.342,.955);
  `);
  finish(s,`
    float openBeam=smoothstep(.001,.128,received.g);
    outgoingLight+=totalSpecular*(openBeam*.752-1.);
    outgoingLight+=.337*finish*openBeam*fresnel*gables(vRoom,R,material.roughness);
  `);
}
