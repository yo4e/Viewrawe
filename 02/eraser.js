// A single closed exterior. Both ends of the folded card terminate on
// the very same rings as the gum. All layout and profile values are mm.
import * as THREE from '../vendor/three.module.js';

const {PI,cos,sin,exp,abs,max,min,sqrt}=Math;
const W=10.5,H=5.5,R=2.05,thickness=.285,A=W-R,B=H-R;
const back=-19,front=11,perimeter=4*(A+B)+2*PI*(R+thickness);
const sequence=s=>()=> (s=Math.imul(1664525,s)+1013904223>>>0)/4294967296;
const clamp=x=>min(1,max(0,x));
const sq=x=>x*x;
const blend=(a,b,t)=>a+(b-a)*t;
function texture(data,w,h,srgb=false){
  const t=new THREE.DataTexture(data,w,h);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.generateMipmaps=true;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  if(srgb)t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=8;t.needsUpdate=true;
  return t;
}
// A paper die in physical units. Red is hot foil, green is ivory ink,
// blue marks skips in the print. The seam runs under the eraser.
function die(w,h,rnd){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.scale(w/perimeter,h/(front-back));ctx.translate(perimeter*.5,0);
  const gold='#f00',ivory='#0f0',cut='#00f';
  ctx.fillStyle='#000';
  ctx.fillRect(-perimeter*.5,0,perimeter,30);
  ctx.fillStyle=gold;
  for(const [y,d] of [[1.05,.35],[1.82,.103],[28.18,.103],[28.95,.35]])
    ctx.fillRect(-perimeter*.5,y-d/2,perimeter,d);
  ctx.textBaseline='middle';ctx.textAlign='center';
  function print(text,y,size,tracking,face,colour){
    // Work at a useful font size even on devices that clamp small fonts.
    ctx.save();ctx.translate(0,y);ctx.scale(.01,.01);
    ctx.font=100*size+'px '+face;
    const advance=Array.from(text,ch=>ctx.measureText(ch).width+tracking*100);
    let x=(tracking*100-advance.reduce((a,b)=>a+b,0))*.5;
    ctx.fillStyle=colour;
    Array.from(text,(ch,i)=>{
      ctx.fillText(ch,x+(advance[i]-tracking*100)*.5,0);
      x+=advance[i];
    });
    ctx.restore();
  }
  ctx.fillStyle=gold;
  ctx.save();ctx.translate(0,5.15);
  ctx.beginPath();
  for(let i=0;i<16;i++){
    const r=i%2?.39:i%4?.92:1.5;
    ctx.lineTo(r*cos(i*PI/8),r*sin(i*PI/8));
  }
  ctx.fill();ctx.restore();
  for (const s of [-1,1]) ctx.fillRect(s*3.38-1.6,5.08,3.2,.112);
  print('VIEWRAWE',8.03,1.33,.32,'Georgia,serif',gold);
  print('Nº 20',13.31,5.13,.03,'Georgia,serif',ivory);
  print('PLASTIC',19.26,1.87,.48,'sans-serif',ivory);
  print('ERASER',21.98,1.87,.54,'sans-serif',ivory);
  ctx.fillStyle=gold;ctx.fillRect(-2.35,24.84,4.7,.135);
  for (const s of [-1,1]){
    ctx.save();ctx.translate(s*perimeter*.25,15);ctx.rotate(s*PI/2);
    print('Nº 20     •     SOFT',.02,1.5,.17,'Georgia,serif',gold);
    ctx.restore();
  }
  ctx.lineCap='round';ctx.strokeStyle=cut;
  for(let i=0;i<520;i++){
    const x=(rnd()-.5)*perimeter;
    const y=i%3 ? (i%2===0?0:30)+(rnd()-.5)*1.28 : rnd()*30;
    ctx.lineWidth=.013+.057*rnd()**2;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+.54*rnd()**3,y+.19*rnd()-.09);ctx.stroke();
  }
  return ctx.getImageData(0,0,w,h).data;
}

function finish(card){
  if(typeof document==='undefined')return {};
  const w=card?1536:512,h=card?768:512,n=w*h;
  const colour=new Uint8ClampedArray(n*4),rm=new Uint8ClampedArray(n*4);
  const normal=new Uint8ClampedArray(n*4),height=new Float32Array(n);
  const rng=sequence(card?229:7145);
  const ink=card?die(w,h,rng):null;
  // A few scattered pinholes in the gum, or broken fibres in the paper.
  for (let i=0;i<(card?21300:2140);i++){
    const k=Math.floor(rng()*n);
    const val=(card?1:-1)*(.08+rng()**2*.5);
    const len=card?2+Math.floor(8*rng()**3):1+Math.floor(3*rng()**4);
    const step=rng()<.5?1:w;
    for(let j=0;j<len;j++){
      const a=(k+step*j)%n;
      height[a]+=val;
      height[(a+w+1)%n]+=val*.35;
    }
  }
  const fold=new Float32Array(w);
  for(let x=0;x<w;x++){
    const d=abs((x+.5)*perimeter/w-perimeter*.5);
    fold[x]=exp(-sq((min(d,perimeter*.5-d)-A-1.67)/.67));
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=x+y*w,j=k*4;
    const grain=rng()-.5,groove=height[k];
    const scatter=grain*.30+groove;
    if(card){
      const f=(x+(h-1-y)*w)*4;
      const foil=ink[f]/255,white=ink[f+1]/255;
      const eroded=ink[f+2]/255;
      const wear=clamp(eroded+.15*fold[x]*(.6+scatter)+max(0,1-min(y,h-y)/4)*.3);
      const dye=1-foil-white;
      const speck=grain*12+groove*11;
      colour[j]=blend(22*dye+225*foil+250*white,207,wear)+speck;
      colour[j+1]=blend(44*dye+167*foil+235*white,178,wear)+speck;
      colour[j+2]=blend(65*dye+85*foil+204*white,142,wear)+speck;
      rm[j+1]=163+32*scatter-80*foil+22*wear;
      rm[j+2]=168*foil*(1-wear);
      height[k]=scatter*.47-.38*foil+.17*white-.44*eroded;
    }else{
      const crumb=grain*8+groove*39;
      colour[j]=239+crumb;colour[j+1]=232+crumb;colour[j+2]=214+crumb;
      rm[j+1]=201+grain*22-groove*16;
      height[k]=scatter*.61;
    }
    colour[j+3]=rm[j+3]=255;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=y*w+x,j=k*4;
    const dx=height[y*w+(x+w-1)%w]-height[y*w+(x+1)%w];
    const dy=height[((y+h-1)%h)*w+x]-height[((y+1)%h)*w+x];
    const d=127/sqrt(1+dx*dx+dy*dy);
    normal[j]=128+d*dx;normal[j+1]=128+d*dy;
    normal[j+2]=128+d;normal[j+3]=255;
  }
  const packed=texture(new Uint8Array(rm.buffer),w,h);
  return {map:texture(new Uint8Array(colour.buffer),w,h,true),
    normalMap:texture(new Uint8Array(normal.buffer),w,h),
    normalScale:new THREE.Vector2(.59,.59),roughnessMap:packed,metalnessMap:packed};
}

// Clockwise when viewed from the worn end, starting on the underside.
// The flat lengths remain unchanged through all concentric offsets.
function outline(){
  const points=[];
  let distance=0;
  function run(n,length,point){
    for(let i=0;i<n;i++)points.push([...point(i/n),(distance+i*length/n)/perimeter]);
    distance+=length;
  }
  function bend(s,t,angle){
    run(10,PI*(R+thickness)/2,k=>[s*A,t*B,cos(angle-k*PI/2),sin(angle-k*PI/2)]);
  }
  run(16,A,t=>[-A*t,-B,0,-1]);
  bend(-1,-1,-PI/2);
  run(12,2*B,t=>[-A,blend(-B,B,t),-1,0]);
  bend(-1,1,PI);
  run(32,2*A,t=>[blend(-A,A,t),B,0,1]);
  bend(1,1,PI/2);
  run(12,2*B,t=>[A,blend(B,-B,t),1,0]);
  bend(1,-1,0);
  run(16,A,t=>[A*(1-t),-B,0,-1]);
  return points;
}

// The slant and the graphite build-up follow one abraded upper corner.
function end(x,y){
  const wear=max(0,.39-.046*x+.063*y);
  return 23.91-3.28*wear**2-.086*cos(x*.92-y*.24)-.037*sin(x*1.88+y*.58);
}
function shadow(x,y,z){
  const d=end(x,y)-z;
  const a=(x+7.8)+.42*(y-4.2);
  const wash=exp(-sq(a/3.5)-sq((y-4.5)/3.12)-sq(d/2.48));
  const rub=exp(-sq(a/2.94)-sq((y-4.4)/1.9)-sq((d-.3)/.97));
  const stripe=.5+.24*sin(4.3*y+1.2*x+3*d)+.18*cos(11*d+.76*x)+.08*sin(17*y);
  const mark=.15*wash+rub*(.24+.46*stripe);
  const edge=.21*exp(-sq((z-front)/.36))+.18*exp(-sq((z-back)/.35));
  return 1-clamp(mark+edge);
}

export function eraser(g,mat){
  const section=outline(),N=section.length;
  function make(albedo,params) {
    const m=mat('plain',0xffffff,params);
    Object.assign(m.userData,{journal:true,albedo});
    return m;
  }
  const gum=make(0xe6dece,{vertexColors:true,roughness:1,...finish(false)});
  const print=make(0x1e364a,{roughness:1,metalness:1,...finish(true)});
  const edge=make(0xbfa47d,{roughness:.86,vertexColors:true});
  const paper=new THREE.Color(0xcbb28e);
  function add(name,material,p,uv,idx,col){
    const b=new THREE.BufferGeometry();
    b.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    b.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    if(material.vertexColors)b.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
    b.setIndex(idx);b.computeVertexNormals();
    const m=new THREE.Mesh(b,material);m.name=name;g.add(m);
    return b;
  }
  function ring(dr,z){
    return section.map(([a,b,nx,ny,u])=>{
      const x=a+nx*(R+dr),y=b+ny*(R+dr);
      return [x,y,typeof z==='function'?z(x,y):z,u];
    });
  }
  function vertex(p,colour,m,x,y,z){
    p.push(x*.001,(H+thickness+y)*.001,z*.001);
    if(m===gum){
      const light=shadow(x,y,z);
      colour.push(light,light,light);
    } else if(m===edge){
      const dust=.83+.13*sin(x*21+y*16+z*8);
      colour.push(dust*paper.r,dust*paper.g,dust*paper.b);
    }
  }
  function wall(name,m,rows){
    const p=[],uv=[],idx=[],col=[];
    for(let j=0;j<rows.length;j++)for(let i=0;i<=N;i++){
      const [x,y,z,s]=rows[j][i%N],u=i===N?1:s;
      vertex(p,col,m,x,y,z);
      if(m===print)uv.push(u,(front-z)/(front-back));
      else uv.push(u*3,1-(z+24)/20-j*.018);
      if(i&&j){
        const d=j*(N+1)+i,a=d-N-2;
        idx.push(a,d-1,a+1,a+1,d-1,d);
      }
    }
    const geometry=add(name,m,p,uv,idx,col);
    const n=geometry.attributes.normal;
    for(let j=0;j<rows.length;j++){
      const a=j*(N+1),b=a+N;
      const v=new THREE.Vector3().fromBufferAttribute(n,a).add(new THREE.Vector3().fromBufferAttribute(n,b)).normalize();
      n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);
    }
  }
  function cap(points,sign,steps) {
    const p=[],uv=[],idx=[],col=[];
    function addPoint(x,y){
      vertex(p,col,gum,x,y,sign===1?end(x,y):-24);
      uv.push(.5+x/20,.5+sign*y/20);
    }
    function face(a,b,c){if(sign===1)idx.push(a,c,b);else idx.push(a,b,c)}
    addPoint(0,0);
    for(let j=1;j<=steps;j++){
      const t=j/steps;
      for(let i=0;i<N;i++){
        const [x,y]=points[i];
        addPoint(x*t,y*t);
        const a=1+N*(j-1)+i,b=1+N*(j-1)+(i+1)%N;
        if(j===1)face(0,a,b);
        else {face(a-N,a,b);face(a-N,b,b-N)}
      }
    }
    add(sign===1?'Graphite rub':'Factory end',gum,p,uv,idx,col);
  }
  const head=[],tail=[];
  for(let j=0;j<=12;j++){
    const a=j*PI/24;
    head.push(ring(1.69*(cos(a)-1),(x,y)=>end(x,y)-1.69*(1-sin(a))));
    tail.unshift(ring(.97*(cos(a)-1),-24+.97*(1-sin(a))));
  }
  const rear=ring(0,back),nose=ring(0,front);
  tail.push(ring(0,-22),ring(0,-20.2),ring(0,-19.22),rear);
  head.unshift(nose,ring(0,11.22),ring(0,12.4),ring(0,14.2),ring(0,15.8),
    ring(0,(x,y)=>blend(15.8,end(x,y)-1.69,.48)));
  const wrap=[];
  for(let j=0;j<=22;j++)wrap.push(ring(thickness,blend(back+.063,front-.063,j/22)));
  cap(tail[0],-1,6);
  wall('Clean rubber',gum,tail);
  wall('Card • rear cut',edge,[rear,ring(.067,back-.005),ring(thickness-.062,back),
    ring(thickness-.021,back+.014),ring(thickness-.005,back+.038),wrap[0]]);
  wall('No. 20 • folded sleeve',print,wrap);
  wall('Card • front cut',edge,[wrap.at(-1),ring(thickness-.005,front-.038),
    ring(thickness-.021,front-.014),ring(thickness-.062,front),ring(.067,front+.005),nose]);
  wall('Worn rubber',gum,head);
  cap(head.at(-1),1,15);
  return g;
}
