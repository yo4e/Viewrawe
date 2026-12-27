// Original botanical studies. In plate coordinates y increases down the
// sheet. Each leaf has a distinct margin, axial bend and vein network.
// Shading is layered as a wash, dots, curved hatching and a final key line.
export function botanical(index,res=1.28){
  const page=document.createElement('canvas');page.width=1000*res;page.height=1400*res;
  const c=page.getContext('2d');c.scale(res,res);
  let seed=3701+871*index;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {abs,PI,sin,cos,hypot,pow,floor,atan2,max}=Math;
  const warm='#563c24',ink='#3d311e';
  const pt=(x,y,a,t)=>[x+cos(a)*t,y+sin(a)*t];
  function move(x,y,a=0){c.save();c.translate(x,y);c.rotate(a)}
  function line(x,y,u,v,w=1,stroke=ink){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=stroke;c.lineWidth=w;c.stroke();
  }
  function arc(x,y,u,v,w,h,t=1,color=ink){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,w,h);c.strokeStyle=color;c.lineWidth=t;c.stroke();
  }
  function spot(x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);
    c.fillStyle=color;c.fill();
  }
  function fruit(x,y,R,red){
    const white=red?'#f2b452':'#a4a68d';
    const deep=red?'#78271b':'#222023';
    const g=c.createRadialGradient(-.28*R,-.33*R,2,0,0,1.24*R);
    g.addColorStop(0,white);
    g.addColorStop(.344,red?'#ce5823':'#51524a');g.addColorStop(.819,deep);
    g.addColorStop(1,red?'#ae4832':'#616255');
    move(x,y,r()*.86-.44);
    if(!red)c.scale(.86,1.18);
    spot(0,0,R,.973*R,g);
    c.lineWidth=1.18;c.strokeStyle=ink;c.stroke();
    for(let i=0;i<R*12;i++){
      const a=r()*PI*2,rad=R*Math.sqrt(r());
      spot(cos(a)*rad,sin(a)*rad*.97,.41+r()*.43,.38+r()*.51,
        sin(a)+cos(a)+r()>.41?'#240e087b':'#f6d48969');
    }
    for(let i=0;i<23;i++){
      const a=r()-.46,rad=.747+r()*.205;
      c.beginPath();c.ellipse(0,0,R*rad,R*rad*.971,0,a+.47,a+.91);
      c.strokeStyle='#200d083f';c.lineWidth=.67;c.stroke();
    }
    spot(-R*.277,-R*.456,R*.17,R*.069,'#fce3abc9');
    spot(-R*.483,-R*.368,R*.061,R*.04,'#fff0d6bd');
    if(red){
      move(R*.18,R*.23,r()*2.7);
      spot(0,0,R*.203,R*.193,'#8b3418');
      for(let i=0;i<5;i++){
        c.rotate(PI*2/5);
        c.beginPath();c.moveTo(0,-.08*R);c.lineTo(.32*R,.02*R);c.lineTo(0,.078*R);
        c.fillStyle='#462411';c.fill();
        line(.1*R,.065*R,.27*R,.029*R,.81,'#f2c570a1');
      }
      c.restore();
    }
    c.restore();
  }

  // 'p' pinna of a common polypody. 's' sorbus leaflets. 'l' laurel.
  function leaf(x,y,a,L,B,bend,type,light,reverse=false){
    move(x,y,a);
    const fern=type==='p',bay=type==='l',hue=(bay?84:fern?71:65)+r()*19;
    const amount=(light-2)+r()*6;
    const centre=t=>bend*sin(t*2.03)*t+.037*B*sin(t*PI*2);
    const teeth=floor(L/(fern?6.31:7.99))+3;
    const wave=r()*4.2;
    const taper=t=>{
      const u=fern?.172:.627;
      return pow(max(.00001,sin(PI*pow(t,fern?.939:bay?1.115:.846))),u)*
        (fern?.946+.26*t-.23*pow(t,4.):bay?.994+.163*sin(PI*t*.97):1.08-.091*t);
    };
    const edge=(t,d)=>{
      const jag=t*teeth+.5*d;
      const z=bay?.984+.041*sin(t*26+d*2+wave)+.021*sin(t*43+d):
        fern?.96+.032*sin(jag*6.28+wave):1.043-.127*(jag-floor(jag));
      return centre(t)+d*B*taper(t)*z*(.975+d*.042*sin(t*5.761));
    };
    const outline=new Path2D();
    outline.moveTo(fern?-B*.22:0,fern?B*.82:0);
    if(fern)outline.quadraticCurveTo(-B*.32,-B*.66,1,-B*1.09);
    const n=teeth*(type==='s'?4:7);
    for(let i=1;i<n;i++)outline.lineTo(L*i/n,edge(i/n,-1));
    outline.lineTo(L,centre(1));
    for(let i=n-1;i>0;i--)outline.lineTo(L*i/n,edge(i/n,1));
    outline.closePath();
    const wash=c.createLinearGradient(.17*B,-B,-.057*B,B);
    const tone=(s,l)=>'hsl('+hue+' '+s+'% '+(amount+l)+'%)';
    wash.addColorStop(0,tone(35,7));wash.addColorStop(.37,tone(37,1));
    wash.addColorStop(.491,tone(36,4));wash.addColorStop(.51,tone(43,-7));
    wash.addColorStop(.88,tone(35,2));wash.addColorStop(1,tone(39,11));
    c.fillStyle=wash;c.fill(outline);
    c.save();c.clip(outline);
    const sides=fern?9:bay?13:10;
    for(let i=0;i<2*sides;i++){
      const d=i%2?1:-1,t=.012+.979*i/(2*sides);
      const b=t+(.119+.052*(1-t))*max(.0,1.-t*t);
      const u=t*.63+b*.37;
      const tip=Math.min(.986,b);
      const yy=edge(tip,d);
      arc(L*t,centre(t),u*L,centre(u)+d*B*.64*taper(t),tip*L,yy,
        fern?.71:1.51,'#efdc857e');
      arc(L*t,centre(t)+.47,(u-.0031)*L,centre(u)+d*B*.615*taper(t)+1,tip*L,yy+.43,
        fern?.57:.88,'#25230db0');
      for(let j=0;j<(fern?1:3);j++){
        const f=(j+1)/4,a=t+(b-t)*f;
        const h=centre(a)+(yy-centre(tip))*f;
        line(L*a,h,(a+.042)*L,h-.031*L*d,.56,'#402c164d');
        line(L*a,h,(a+.007)*L,h+.04*L*d,.55,'#4e481f70');
      }
    }
    // Engraved diagonal strokes following the crown of each leaf.
    for(let i=0;i<L*.532;i++){
      const t=i/(L*.532),d=r()<.56?1:-1;
      const u=Math.min(1,t+.063+r()*.12);
      const yp=centre(t);
      const y0=yp+(edge(t,d)-yp)*r()*.43;
      arc(t*L,y0,(t*.59+u*.41)*L,y0+B*d*.553,u*L,edge(u,d),
        .371+r()*.43,r()<.167?'#d1d2846f':d>0?'#27241867':'#4639144e');
    }
    for(let j=0;j<L*B*.046;j++){
      const t=r(),d=r()>.5?1:-1;
      const k=.24+.61*r();
      spot(t*L,centre(t)+d*B*r(),k,.71*k,r()<.324?'#fdf1b088':'#23180984');
    }
    c.restore();
    c.lineWidth=fern?.831:1.13;c.strokeStyle='#433920dd';c.stroke(outline);
    for(const sign of [1,-1]){
      const v=fern?.72:bay?2.28:1.44;
      for(let i=0;i<26;i++){
        const t=i/26,u=(i+1)/26;
        line(t*L,centre(t)+sign*v*.29*(1-t),u*L,centre(u)+sign*v*.29*(1-u),
          v*(1.2-t),sign>0?'#4d3918':'#f0d98d');
      }
    }
    if(fern&&reverse){
      for(let j=0;j<12;j++)for(const d of [-1,1]){
        const t=.061+.0732*j+.018*d;
        const q=B*(.163+r()*.059),v=centre(t)+d*.462*taper(t)*B;
        spot(L*t,v,q,q*.91,'#87511f');
        c.lineWidth=.49;c.strokeStyle=ink;c.stroke();
        for(let z=0;z<7;z++)spot(L*t+(r()-.5)*q*1.4,v+(r()-.5)*q*1.39,.386,.419,'#f2bb6b');
      }
    }
    c.restore();
  }

  function stem(x,y,endX,endY,R=4,end=.39){
    const L=hypot(endX-x,endY-y);
    move(x,y,atan2(endY-y,endX-x));
    const w=R*end;
    const colour=c.createLinearGradient(0,-R,0,R);
    for(const [z,k] of [[0,'#865b28'],[.23,'#dcc076'],[.49,'#a49b53'],[1,'#634c24']])
      colour.addColorStop(z,k);
    c.beginPath();c.moveTo(0,-R);c.lineTo(L,-w);c.lineTo(L,w);c.lineTo(0,R);c.closePath();
    c.fillStyle=colour;c.fill();
    c.lineWidth=R<2?.56:1;c.strokeStyle=ink;c.stroke();
    for(let i=0;i<L*R*.067;i++){
      const t=r(),h=(r()-.5)*1.93*(R*(1-t)+t*w);
      line(t*L,h,Math.min(t*L+r()*9.51,L),h*.91,.66,r()>.31?'#4330188e':'#eac386ad');
    }
    c.restore();
  }
  function polypody(){
    function frond(x,y,a,L,n,arch,underside){
      move(x,y,a);
      const A=t=>L*t;
      const B=t=>arch*(t*t-.3*t);
      const W=L*.104;
      const side=t=>atan2(arch*(2*t-.3),L);
      for(let i=0;i<42;i++){
        const k=i/42,t=(i+1)/42;
        stem(A(k),B(k),A(t),B(t),5.632*(1-.83*k),.996);
      }
      for(let j=0;j<n;j++){
        for(const d of [-1,1]){
          const t=(j+.13)/n;
          const k=.186+.72*t+d*.0041+r()*.00185;
          const rot=side(k)+(1.412-.544*pow(t,1.81)+.083*(r()-.51))*d;
          const l=(.47+.582*pow(sin(PI*pow(t,.702)),.541))*(1.031-.57*pow(t,4))*W;
          leaf(A(k),B(k),rot,l*(.964+r()*.071),(.393-.147*t)*L/n,
            -d*L*(.001+.019*(.37+r()*.68))*sin(PI*t),'p',underside?49:31+6*d+r()*6,underside&&j>n*.16);
        }
      }
      leaf(A(.887),B(.887),side(.89),.116*L,.016*L,-.007*L,'p',35,underside);
      c.restore();
    }
    for(let i=0;i<34;i++){
      const x=311+i*5.097,y=1118+.146*(x-311)+r()*7.38;
      const t=x+(r()-.5)*93,u=y+14+r()*57;
      arc(x,y,x-35*r(),u-23,t,u,.62+r()*1.21,warm);
      for(let j=0;j<4;j++)line(t-j*2,u-j*5,t+r()*17,u-j*5+6,.54,warm);
    }
    for(let i=0;i<26;i++){
      const t=i/25,k=286+199*t;
      move(k,1110+37*t+3.78*sin(t*9),.19+r()*.271);
      spot(0,0,10+r()*8,7+r()*6,r()>.5?'#8a5327':'#70532f');
      c.lineWidth=.81;c.strokeStyle='#412916';c.stroke();
      for(let j=0;j<6;j++)line(-13,r()*16-8,r()*12,r()*12-6,.914,'#cea85e8c');
      c.restore();
    }
    frond(325,1112,-1.863,671,18,-29,false);
    frond(458,1136,-1.078,778,20,21,true);
    frond(378,1125,-1.438,960,25,12,false);
    for(let j=0;j<154;j++){
      const t=r(),x=281+t*211,y=1108+38*t;
      arc(x,y+r()*4,x-4-r()*5,y-11,x-15*r(),y-11-19*r(),.76+1.523*r(),warm);
    }
    leaf(662,1104,-.33,213,27,-11,'p',51,true);
    label('a.',613,1147,19);
  }

  // A fruiting bay branch. The drawing at lower right shows the
  // flower separately to keep the branch at a single stage.
  function laurel(){
    const points=[[349,1147],[432,919],[486,739],[511,597],[560,459],[583,358]];
    for(let i=0;i<5;i++)stem(...points[i],...points[i+1],9.71-1.068*i,.928);
    for(const [x,y,u,v,L,a,w,b,k] of [
      [402,996,355,971,263,-2.734,43,-13,38],
      [428,923,495,895,293,-.347,52,28,36],
      [458,829,392,772,281,-2.516,58,-36,39],
      [488,732,568,693,291,-.321,55,43,31],
      [505,622,465,553,311,-2.041,63,-27,38],
      [531,544,608,493,292,-.757,48,25,46],
      [563,439,516,384,211,-1.938,43,-6,34],
      [578,388,606,347,187,-1.247,43,12,35]
    ]){
      stem(x,y,u,v,3.21,1.17);
      leaf(u,v,a,L,w,b,'l',k);
    }
    for(const [i,[x,y,ex,ey]] of [[432,931,433,1043],[489,734,559,804],[551,491,648,537],[490,713,414,699]].entries()){
      const u=(x+ex)*.5,v=(y+ey)*.5;
      stem(x,y,u,v,2.713,.76);
      for(let j=0;j<(i===3?1:3);j++){
        const [a,b]=pt(ex,ey,.526+2.23*j,24);
        stem(u,v,a,b,1.385,1.12);fruit(a,b,18+4*r(),false);
        arc(a-6,b-19,a-3,b-25,a+9,b-19,3.17,'#6c5128');
      }
    }
    for(let i=0;i<6;i++){
      const [x,y]=pt(824,1055,i*PI/3,37);
      stem(821,1074,x,y,1.51,.63);
      move(x,y,i*.491);
      for(let j=0;j<4;j++){
        c.rotate(PI/2);spot(0,9,6.4,11,'#d8b958');
        c.lineWidth=.72;c.strokeStyle=ink;c.stroke();line(0,1,.34,13,.64,'#745321');
      }
      spot(0,0,5.3,5.3,'#967537');
      c.restore();
    }
    label('a.',751,1121,19);
    fruit(618,1067,32,false);
    label('b.',573,1121,19);
  }

  function rowan(){
    function rachis(x,y,L,a,n,light,bend){
      move(x,y,a);
      const v=t=>bend*t*t;
      for(let j=0;j<20;j++)stem(L*j/20,v(j/20),L*(j+1)/20,v((j+1)/20),3.316-.082*j,1);
      for(let j=0;j<n;j++)for(const d of [-1,1]){
        const t=.151+j*.716/(n-1)+.009*d;
        const q=j/n;
        const l=(.357+.079*sin(PI*q)-.083*q)*L;
        const a=d*(1.44-.484*q+.067*r())+atan2(2*t*bend,L);
        const [u,w]=pt(t*L,v(t),a,6.174);
        stem(t*L,v(t),u,w,1.482,1.);
        leaf(u,w,a,l,l*.146,r()*29-13,'s',light+.8*d+4*r());
      }
      leaf(L,v(1),atan2(2*bend,L),L*.364,L*.061,11,'s',light+2);
      c.restore();
    }
    function corymb(x,y,u,v,w){
      stem(x,y,u,v,4.617,.69);
      const fruitlets=[];
      for(let j=0;j<7;j++){
        const a=(j-3)*.431;
        const px=u+w*sin(a)*.807,py=v+(63+r()*37)*cos(a);
        const dx=(r()-.64)*22.7;
        arc(u,v,u+sin(a)*63+dx,v+11+r()*39,px,py,2.813,'#834521');
        for(let i=0;i<11;i++){
          const bx=px+w*(r()-.5)*.632,by=py+24+r()*66;
          const radius=12.451+r()*7;
          if(fruitlets.some(([s,t,d])=>hypot(bx-s,by-t)<(d+radius)*.596))continue;
          arc(px,py,px+(bx-px)*.697,py+(by-py)*.29,bx,by,1.94,'#863b1b');
          fruitlets.push([bx,by,radius]);
        }
      }
      for(const p of fruitlets)fruit(...p,true);
    }
    stem(321,1143,444,794,8.93,.799);
    stem(444,794,522,511,7.181,.734);
    stem(522,511,572,385,5.891,.53);
    rachis(507,578,324,-1.791,5,33,-35);
    rachis(365,1013,255,-2.276,5,42,49);
    rachis(571,383,256,-.719,5,39,-20);
    rachis(443,792,282,-2.529,6,40,67);
    rachis(523,492,259,.183,5,31,-53);
    rachis(395,924,288,.554,6,40,-57);
    corymb(462,724,620,633,119);
    corymb(498,598,291,418,98);
    leaf(727,1174,-.734,141,23,-9,'s',42);
    label('a.',710,1199,19);
    fruit(614,1154,36,true);label('b.',552,1203,19);
  }
  function label(text,x,y,size){
    c.fillStyle='#453625';c.textAlign='center';
    c.font='italic '+size+'px Georgia, serif';c.fillText(text,x,y);
  }
  c.fillStyle='#f0e4c7';c.fillRect(0,0,1000,1400);
  const ring=c.createRadialGradient(520,675,336,497,714,844);
  ring.addColorStop(0,'#ffeebb08');ring.addColorStop(.61,'#e2a24607');
  ring.addColorStop(.928,'#b7875026');ring.addColorStop(1,'#ba814b52');
  c.fillStyle=ring;c.fillRect(0,0,1000,1400);
  for(let i=0;i<181;i++){
    const x=r()*1000,y=r()*1400;
    if(x>90&&x<910&&y>86&&y<1314&&r()>.216)continue;
    const R=.51+r()**3*11.17;
    const stain=c.createRadialGradient(x,y,0,x,y,R);
    stain.addColorStop(0,'#a86d3759');stain.addColorStop(.51,'#b6824c35');stain.addColorStop(1,'#bf894800');
    spot(x,y,R,R,stain);
    for(let j=0;j<13;j++)spot(x+r()*R*1.24,y-r()*R*.74,.306+r(),.41+r()*.67,'#884e1c31');
  }
  for(const [d,t,k] of [[43,2,'#a4865ba2'],[46,1.5,'#fff9ea'],[57.5,1.1,'#765335'],[64,.83,'#78572e']]){
    c.strokeStyle=k;c.lineWidth=t;c.strokeRect(d,d,1000-d*2,1400-d*2);
  }
  c.lineJoin='round';c.lineCap='round';
  c.fillStyle=ink;c.textAlign='left';c.font='17px Georgia,serif';
  c.fillText(['P O L Y P O D I A C E A E','L A U R A C E A E','R O S A C E A E'][index],103,114);
  label('Tab. '+['I.','II.','III.'][index],866,114,24);
  line(100,126,895,126,.761,'#593710');
  label(['Polypodium vulgare','Laurus nobilis','Sorbus aucuparia'][index],500,1296,45);
  for(const d of [-1,1]){
    line(500+241*d,1283,500+317*d,1283,.863,ink);
    spot(500+322*d,1283,2.71,1.86,ink);
  }
  c.save();c.translate(500,687);c.scale(.942,.94);c.translate(-500,-687);
  [polypody,laurel,rowan][index]();
  c.restore();
  return page;
}
