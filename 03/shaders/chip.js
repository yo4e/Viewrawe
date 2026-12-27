// A power cell, cut in local 3D. Use integer lookups so moving to a
// different face or changing the pixel footprint cannot reseed a chip.
export const bark=`
uniform sampler2D granules;
uniform float aggregate;
void corkSample(vec3 mm,vec3 ng,vec2 grit,vec3 pore,out vec3 wood,out vec3 bump,out float rough){
  vec3 p=mm/vec3(1.47,1.131,1.47);
  vec3 a=vec3(2.31*p.z+.91*p.y,1.71*p.x+1.75*p.z,1.92*p.x-1.44*p.y);
  vec3 b=vec3(4.53*p.y-3.08*p.z,3.38*p.x-3.13*p.z,3.34*p.y+4.14*p.x);
  vec3 warped=p+vec3(.173*sin(a.x)+.081*sin(b.x),.149*sin(a.y)+.104*cos(b.y),.167*cos(a.z)+.088*sin(b.z));
  // The cut across real fragments frays below the resolution of the
  // silhouette mesh. A second, tightly bounded distortion roughens the edge.
  warped+=.127*vec3(grit.r-.5,grit.g-.5,grit.r-grit.g)+.113*pore;
  ivec3 base=ivec3(floor(warped));
  vec4 seed=vec4(0.);
  vec3 u=vec3(0.),v=vec3(0.);
  float first=100.,second=100.;
  for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++)for(int i=-1;i<=1;i++){
    ivec3 cell=base+ivec3(i,j,k);
    vec4 value=texelFetch(granules,ivec2(cell.x&127,(cell.z&127)+128*(cell.y&7)),0);
    vec3 d=warped-vec3(cell)-.5-.727*(value.xyz-.5);
    float t=dot(d,d)-.272*(value.w-.5);
    if(t<first){
      second=first;first=t;v=u;u=d;seed=value;
    }else if(t<second){second=t;v=d;}
  }
  float gap=second-first;
  float cut=1.-smoothstep(.001,.158,gap);
  vec3 toothAxis=normalize(vec3(seed.y-.502,seed.x-.46,seed.w-.511));
  float veining=dot(u,toothAxis)+.049*(grit.r-.5);
  float lens=abs(sin(veining*(6.4+11.6*seed.g)+seed.b*8.));
  float fissure=(1.-smoothstep(.02,.32,lens))*smoothstep(.55,.84,seed.b)*smoothstep(.38,.56,grit.g);
  float poreGap=smoothstep(.736,.98,seed.b);
  float stain=clamp(.76*seed.a+.24*seed.g-.072+grit.r*.13,.0,1.);
  vec3 tawny=mix(vec3(.155,.068,.021),vec3(.571,.337,.156),stain);
  tawny=mix(tawny,vec3(.047,.014,.005),.648*(1.-smoothstep(.089,.239,seed.a)));
  tawny.g*=.884+.194*seed.b;
  tawny*=max(.14,1.+.17*(lens-.5)+.999*(grit.r-.46)+.623*(grit.g-.47));
  float dark=clamp(cut*(.13+.46*poreGap)+.755*fissure,0.,.912);
  wood=tawny*(1.-dark);
  // d(gap)/d(warped) = 2(v-u). Height changes at edges and lenticels.
  // Convert the direction back to the room and reject the normal part.
  vec3 edge=u-v;
  edge.xz=localXZ(edge.xz,.53);
  vec3 slope=normalize(edge)*(.19+.42*poreGap)*cut;
  toothAxis.xz=localXZ(toothAxis.xz,.53);
  slope+=.17*toothAxis*fissure+(.92+.38*seed.r)*pore;
  bump=slope-ng*dot(ng,slope);
  rough=.817+.117*(grit.g-.5)+.14*(seed.r-.5)+.05*cut;
}
`;
