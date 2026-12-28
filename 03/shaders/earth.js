import {craft,brdf,finish} from './shared.js';
const soil=`
    vec3 coarse,fineDirt,body;
    vec2 sand=mineral(corkField,vRoom*76.35,geoWorld,fineDirt);
    vec2 granite=mineral(patinaField,vRoom*49.12,geoWorld,coarse);
    vec2 bark=mineral(corkField,vRoom*23.83,geoWorld,body);
    float type=floor(craftUV.x+.5);
    float moss=smoothstep(.49,.869,granite.g+.37*sand.g-.116);
    float depth=clamp(.182*granite.g+.701*sand.r+.311*bark.r,.0,1.);
    float aa=smoothstep(.076,.473,depth);
    vec3 grit=mix(vec3(.017,.0063,.0025),vec3(.134,.062,.023),depth*depth);
    grit*=.61+.47*aa-.17*moss;
    if(type>.5){
      if(type<1.5)grit=mix(vec3(.229,.168,.106),vec3(.791,.691,.573),sand.g);
      else if(type<2.5)grit=mix(vec3(.044,.019,.005),vec3(.306,.142,.044),depth);
      grit*=.54+.81*craftUV.y;
    }
    vec3 pmm=1000.*vRoom;
    vec4 clump=texture2D(areoleField,pmm.xz/76.23);
    vec2 warpSoil=.83*vec2(bark.x-.533,granite.r-.495)+2.73*vec2(clump.b-.5,clump.a-.5);
    vec4 fines=texture2D(areoleField,(pmm.xz+warpSoil)/21.81);
    vec4 cells=texture2D(areoleField,(pmm.zx-.376*warpSoil)/48.93);
    vec3 chips;
    vec2 dust=mineral(corkField,pmm*.241,geoWorld,chips);
    float vein=smoothstep(.206,.761,fines.r+.183*(cells.a-.5)+.42*(dust.r-.5));
    float erosion=smoothstep(.31,.83,.69*clump.a+.411*cells.a+.31*(granite.g-.5));
    float cover=1.-smoothstep(.108,.697,max(length(dFdx(pmm)),length(dFdy(pmm))));
    vec3 crack=vec3(fines.g-.5,.0,fines.b-.5)+.59*vec3(cells.b-.5,0.,cells.g-.5);
    crack-=dot(crack,geoWorld)*geoWorld;
    if(type<.5){
      float occluded=clamp(.45*vein+.43*cells.r+.496*(dust.r-.5),0.,.791);
      grit*=1.-occluded*detail*erosion;
      float layer=.69+1.57*(cells.a-.5)+.918*(fines.a-.5)+.864*(dust.r-.5);
      grit*=max(.217,layer);
      body+=cover*(1.542*chips-1.29*crack*erosion);
    }else if(type>3.5){
      float hue=craftUV.y;
      float factor=clamp(.619*hue+.381*depth+.436*(fines.a-.5),.0,1.);
      if(type<4.5)grit=mix(vec3(.015,.005,.002),vec3(.152,.069,.028),factor*factor);
      else if(type<5.5)grit=mix(vec3(.077,.028,.01),vec3(.403,.203,.071),factor);
      else if(type<6.5)grit=mix(vec3(.146,.092,.052),vec3(.654,.611,.464),factor);
      else grit=mix(vec3(.046,.018,.005),vec3(.244,.098,.036),factor);
      grit*=clamp(.624+.74*granite.r+.576*(sand.r-.5),.39,1.57);
    }
    float white=step(.5,type)*(1.-step(1.5,type))+step(5.5,type)*(1.-step(6.5,type));
    float dry=clamp(.56+.81*(granite.g-.51)+.394*(dust.g-.52),.24,.931);
    float pockets=smoothstep(.314,.792,dust.r+.251*(granite.r-.518));
    grit*=mix(vec3(.879+.39*(dust.r-.5)),vec3(1.,.937,.836)*(.36+.93*dry-.42*pockets),white);
    body+=chips*(.47+1.392*white)*cover;
    diffuseColor.rgb=mix(diffuseColor.rgb,grit,surface);
    normal=normalize(normal+mat3(viewMatrix)*(body*.38+fineDirt*.694+coarse*.419)*detail);
    roughnessFactor=clamp(.909-.154*granite.g+.078*moss,.541,.986);
`;

const silt=`
    vec3 lump,pit,textureF;
    vec2 pits=mineral(glazeField,vRoom*22.7,geoWorld,pit);
    vec2 flecks=mineral(patinaField,vRoom*41.927,geoWorld,textureF);
    vec2 tint=mineral(patinaField,vRoom*5.19,geoWorld,lump);
    vec3 up=vec3(0.,1.,0.);
    vec3 potV=up-geoWorld*dot(up,geoWorld);
    float tray=step(.5,craftUV.y);
    float h=craftUV.x;
    float broad=sin(1.509*h+.381*sin(.244*h)+tint.g*1.132)+.4*sin(.636*h+tint.r);
    float toothFade=1.-smoothstep(.461,1.706,fwidth(h));
    float spin=.68*broad+toothFade*(.311*sin(5.63*h+tint.g)+.27*sin(3.641*h+.814*tint.r));
    float fired=.314*(tint.g-.5)+.241*(pits.g-.5)+.036*spin;
    float sand=smoothstep(.672,.811,flecks.r-.029*tint.r);
    float iron=smoothstep(.048,.334,.5-pits.r);
    vec3 bisque=mix(vec3(.574,.187,.077),vec3(.386,.091,.033),.41+.61*(tint.r-.5));
    float dust=flecks.g-.5;
    bisque*=.978+fired+.427*dust;
    bisque=mix(bisque,vec3(.686,.459,.231),sand*.268*detail);
    float abraded=1.-smoothstep(-.86,-.26,craftUV.y);
    bisque=mix(bisque,vec3(.791,.331,.127),.764*abraded);
    float base=mix(22.39,12.854,tray);
    float areaSalt=smoothstep(.436,.779,tint.g*.866+tint.r*.313);
    float variation=(tint.g-.5)*2.74+(flecks.r-.5)*.681;
    float tide=h+variation;
    float waterline=1.-smoothstep(1.,6.87,abs(tide-base));
    float deposit=smoothstep(.533,.817,.51*tint.g+.44*pits.g+.274*flecks.g+.044*sin(.77*h));
    float scaleC=(waterline*.49+.62*(1.-smoothstep(base,base+16.,tide)))*deposit;
    float topCrust=smoothstep(90.,111.,h)*deposit*(.0123+.063*areaSalt);
    float loss=clamp((.322*scaleC*(.16+.831*areaSalt)+topCrust)*detail,.0,.73);
    bisque=mix(bisque,vec3(.836,.687,.508),loss);
    float grainSand=smoothstep(.601,.817,flecks.r)*smoothstep(.466,.743,flecks.g);
    bisque*=1.-.39*iron*detail+.418*grainSand*detail;
    bisque=mix(bisque,vec3(.742,.291,.131)*(.825+.396*flecks.g+.617*dust+1.893*(pits.r-.5)),abraded);
    vec3 grain=textureF*(.877+.61*abraded)+pit*.436+lump*.173+potV*(spin*.082);
    vec3 bodyColour=bisque;
    float applied=0.;
    roughnessFactor=clamp(.791+.253*dust-.073*loss,.482,.98);
`;

const colour=`
    vec3 cobalt=vec3(.032,.091,.136);
    vec3 slip=vec3(.716,.619,.443);
    vec3 celadon=mix(slip,vec3(.398,.351,.229),.287+.382*(tint.g-.517));
    applied=smoothstep(mix(12.961,3.9,tray),mix(14.131,5.688,tray),h+variation*.41);
    float shifted=h+.493*(tint.r-.5)+.009*spin;
    float topMark=abs(shifted-96.046);
    float hairline=min(abs(shifted-89.963),abs(shifted-91.89));
    float width=max(.166,fwidth(h)*.835);
    float fineLine=1.-smoothstep(.39-width,.52+width,hairline);
    float band=1.-smoothstep(2.11-width,2.41+width,topMark);
    float saucerBand=1.-smoothstep(1.333-width,1.486+width,abs(shifted-17.434));
    float line=mix(max(band,fineLine),saucerBand,tray);
    line=max(line,smoothstep(109.616-width,110.197+width,shifted));
    float bleed=smoothstep(.088,.981,line+.189*(pits.g-.5));
    vec3 glaze=mix(celadon,cobalt*(1.+.698*(tint.r-.5)),bleed);
    glaze*=1.+.246*fired+.113*dust;
    glaze=mix(glaze,vec3(.138,.058,.031),.847*iron);
    bodyColour=mix(bisque,glaze,applied);
    grain=mix(grain,pit*.147+lump*.131+potV*(.017*broad+.008*spin),applied);
    roughnessFactor=mix(roughnessFactor,.239+.086*dust+.104*iron+.071*loss,applied);
`;
// Upper and lower halves follow the original triangulation of the two
// beds. Only their exposed soil receives this light. The perlite and
// bark share this program but carry their own three-dimensional values.
function illuminateSoil(s){
  const spot='vec3 received=vBounce;';
  if(!s.fragmentShader.includes(spot))throw Error('Missing soil input');
  s.fragmentShader='uniform sampler2D bedLight;\nuniform float bedDetail;\n'+
    s.fragmentShader.replace(spot,`
      vec3 received=vBounce;
      float shelfPlant=step(vRoom.x,0.);
      vec3 plantOrigin=mix(vec3(.376,1.155,-1.809),vec3(-1.592,.8255,-.117),shelfPlant);
      vec3 planting=(vRoom-plantOrigin)/mix(1.,1.294,shelfPlant);
      vec2 bedUV=planting.xz/.104+.5;
      bedUV.y=(bedUV.y+shelfPlant)*.5;
      vec3 bedCode=texture2D(bedLight,bedUV).rgb;
      float bedPixel=max(length(dFdx(planting.xz)),length(dFdy(planting.xz)));
      float topSoil=step(.096,planting.y)*(1.-step(.5,craftUV.x));
      float innerSoil=1.-smoothstep(.0478,.0501,length(planting.xz));
      float localBed=(1.-smoothstep(.002,.006,bedPixel))*innerSoil*topSoil;
      received=mix(received,4.*bedCode*bedCode,receiver*bedDetail*localBed);
    `);
}
export function earth(s,key){
  if(!['clay','oxide','soil','loam'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D corkField,glazeField,patinaField,areoleField;\n'+s.fragmentShader;
  if(key==='soil'||key==='loam'){
    if(key==='soil')illuminateSoil(s);
    brdf(s,soil);
    finish(s,`outgoingLight-=.882*totalSpecular;`);
    return;
  }
  brdf(s,silt+(key==='oxide'?colour:'')+`
    diffuseColor.rgb=mix(diffuseColor.rgb,bodyColour,surface);
    normal=normalize(normal+mat3(viewMatrix)*grain*detail);
  `);
  finish(s,`
    float access=smoothstep(.004,.231,received.g);
    outgoingLight-=(1.-finish*mix(.141,1.,access))*totalSpecular;
    outgoingLight+=finish*fresnel*applied*gables(vRoom,R,material.roughness)*access*.318;
  `);
}
