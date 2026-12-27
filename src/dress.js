import * as T from '../vendor/three.module.js';

// Cartographer's shelf, botanical prints and a live cutting on the sill.
export function dress({block,stick,V,root,add,mat,oak,patina,dark,rand}) {
  const pages=mat('paper',0xe1d2b0);
  const books=[0x294440,0x723f32,0x9a6c36,0x414336,0x3f5260,0x3a2825,0xa58a65,0x959174]
    .map((c,i)=>mat(i%3===0?'leather':'cloth',c));
  const gilt=mat('metal',0xd8ad5d,{metalness:.55});
  const shadow=mat('plain',0x241611);
  const print=mat('paper',0xebe1c9);
  const burnt=mat('plaster',0xbb6844);
  const foliage=[0x516432,0x75813b,0x314c22,0x94a54b].map(c=>mat('plain',c,{side:T.DoubleSide,roughness:.48}));
  const V2=(a,b)=>new T.Vector2(a,b);
  function group(x,y,z,angle=0){
    const o=new T.Group();o.position.set(x,y,z);o.rotation.y=angle;root.add(o);return o;
  }
  function lathe(p,m,profile){
    return add(m,new T.LatheGeometry(profile.map(a=>V2(...a)),40),0,0,0,p);
  }
  function pile(x,y,z,n,angle=0){
    const p=group(x,y,z,angle);
    for(let i=0;i<n;i++){
      const h=.023+rand()*.027,w=.26+rand()*.06,d=.162+rand()*.06;
      const book=new T.Group();book.rotation.y=rand()*.3-.15;book.position.y=y-p.position.y;p.add(book);
      const m=books[Math.floor(rand()*books.length)];
      block(pages,0,h/2,0,w-.012,h-.007,d-.009,0,book);
      for(const yy of [.002,h-.002])block(m,0,yy,0,w,.004,d,.001,book);
      block(m,0,h/2,d/2-.004,w,h,.014,.004,book);
      for(const flip of [-1,1])for(const k of [.397,.423])
        block(gilt,w*k*flip,h/2,d/2+.0035,.0017,h-.004,.001,0,book);
      y+=h+.0004;
    }
    return y;
  }
  const unit=group(-1.676,0,.34,Math.PI/2);
  for(const y of [.092,.445,.806])
    block(oak,0,y,0,1.35,.039,.322,.005,unit);
  for(const x of [-.64,0,.64])
    block(dark,x,.408,0,.039,.805,.31,.003,unit);
  block(shadow,0,.424,-.149,1.31,.77,.022,0,unit);
  for(const y of [.112,.465])for(const end of [-.64,0]){
    let x=end+.022;
    while(x<end+.536){
      const w=.019+rand()*.054,h=.194+rand()*.116;
      const z=.137-rand()*.043,m=books[Math.floor(rand()*books.length)];
      block(m,x+w/2,y+h/2,z-.104,w,h,.207,0,unit);
      block(m,x+w/2,y+h/2,z,w+.0001,h,.017,.004,unit);
      block(pages,x+w/2,y+h-.0025,z-.102,w-.005,.003,.174,0,unit);
      if(rand()>.35)for(const f of [.15,.19,.85])
        block(gilt,x+w/2,y+h*f,z+.009,w-.006,.0018,.001,0,unit);
      if(rand()>.39)block(books[5],x+w/2,y+h*.65,z+.009,w-.005,h*.23,.001,0,unit);
      x+=w+.003;
    }
  }
  pile(-1.659,.826,.17,3,1.55);pile(-1.672,.826,.711,2,1.41);
  pile(-1.34,.002,-1.58,5,-.22);
  pile(1.016,.002,-1.35,7,.32);
  pile(1.303,.002,-1.46,4,.12);

  // Two tinted engraved fern studies, down to the paired pinnae.
  function botanical(index) {
    if(typeof document==='undefined')return new T.Texture();
    const can=document.createElement('canvas');can.width=600;can.height=840;
    const c=can.getContext('2d');c.fillStyle='#e7d7ac';c.fillRect(0,0,600,840);
    let sd=213+index;
    const r=()=>((sd=Math.imul(sd,1664525)+1013904223>>>0)/4294967296);
    c.strokeStyle='#917143';c.strokeRect(25,25,550,790);
    for(let j=0;j<5;j++){
      c.save();c.translate(305,688);c.rotate((j-2)*.264+index*.05);
      const h=(j===2?557:315+r()*140);
      c.beginPath();c.moveTo(0,28);c.lineTo(0,-h);c.strokeStyle='#67502f';c.lineWidth=2.4;c.stroke();
      const N=index?11:32;
      for(let i=0;i<N;i++)for(const side of [-1,1]){
        c.save();c.translate(0,-(i*.82/N+.17)*h);c.scale(side,1);c.rotate(-.4-.35*i/N);
        const w=Math.pow(Math.sin(i/N*Math.PI+.08),.65)*67+13;
        const a=index?21:6;
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(w*.48,-a,w*.7,-a,w,-6);
        c.bezierCurveTo(w*.7,a*.49,w*.41,a,0,0);c.fillStyle=`hsl(${index?35+r()*10:62+r()*25} 34% ${23+r()*17}%)`;c.fill();
        c.beginPath();c.moveTo(0,0);c.lineTo(w*.92,-4);c.lineWidth=.9;c.strokeStyle='#c8ac62';c.stroke();
        c.restore();
      }
      c.restore();
    }
    c.fillStyle='#4b422b';c.font='italic 24px Georgia, serif';c.textAlign='center';
    c.fillText(index?'II.   Laurus nobilis':'I.   Polypodium vulgare',300,771);
    const pixels=c.getImageData(0,0,600,840);
    for(let i=0;i<pixels.data.length;i+=4){const a=21*r()-12;for(let k=0;k<3;k++)pixels.data[i+k]+=a}
    c.putImageData(pixels,0,0);
    const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  for(const [i,x,y,z,angle] of [[0,.865,1.34,-1.901,0],[1,-1.009,1.313,-1.901,0],[1,-.971,1.285,2.125,Math.PI]]){
    const frame=group(x,y,z,angle);
    block(dark,0,0,0,.335,.45,.045,.004,frame);
    block(patina,0,0,.023,.306,.422,.006,.002,frame);
    block(print,0,0,.026,.3,.416,.002,0,frame);
    const m=mat('paper',0xffffff,{map:botanical(i)});
    add(m,new T.PlaneGeometry(.251,.352,8,10),0,0,.0276,frame);
  }
  function plant(x,y,z,scale,fall){
    const p=group(x,y,z);
    p.scale.setScalar(scale);
    lathe(p,burnt,[[0,0],[.048,0],[.055,.006],[.069,.107],[.074,.109],[.074,.124],[.068,.129],[.061,.125],[.056,.094],[0,.094]]);
    lathe(p,shadow,[[.061,.116],[0,.115]]);
    for(let j=0;j<14;j++){
      const angle=j*2.4, length=.107+rand()*.154;
      const a=V(Math.cos(angle),0,Math.sin(angle));
      const b=V(-a.z,0,a.x);
      const pt=t=>V(0,.115+(fall&&j%3===0?.15*t-.35*t*t:.185*t-.09*t*t+j*.008*t),0).addScaledVector(a,length*t);
      let prev=pt(0);
      for(let i=1;i<=6;i++){
        const mid=pt(i/6);stick(foliage[0],prev,mid,.00145,.0012,5,p);prev=mid;
        if(i<3)continue;
        const dir=a.clone().multiplyScalar(.67).addScaledVector(b,(i%2?1:-1)*(.42+rand()*.65));dir.y=.8*rand()-.25;
        const size=.046+.052*rand(),pos=[],uv=[],ix=[];
        for(let r=0;r<=7;r++){
          const t=r/7,w=.365*Math.sin(Math.pow(t,.68)*Math.PI);
          const point=mid.clone().addScaledVector(dir,t*size);
          point.y+=size*(.19*Math.sin(Math.PI*t)-t*t*.31);
          for(let k=-1;k<=1;k++){
            const q=point.clone().addScaledVector(V(-dir.z,0,dir.x),k*w*size);
            q.y+=Math.abs(k)*.31*w*size;pos.push(...q.toArray());uv.push((k+1)/2,t);
            const f=r*3+k+1;
            if(r<7&&k<1)ix.push(f,f+3,f+1,f+1,f+3,f+4);
          }
        }
        const leaf=new T.BufferGeometry();
        leaf.setAttribute('position',new T.Float32BufferAttribute(pos,3));leaf.setAttribute('uv',new T.Float32BufferAttribute(uv,2));leaf.setIndex(ix);leaf.computeVertexNormals();
        add(foliage[Math.floor(rand()*4)],leaf,0,0,0,p);
      }
    }
  }
  plant(.381,1.155,-1.808,.8,true);
  plant(-1.64,.826,-.069,1.18,false);
  const vase=group(-.671,1.155,-1.806);
  lathe(vase,mat('ceramic',0x4a736d,{roughness:.26}),[[0,0],[.039,0],[.046,.005],[.054,.051],[.048,.091],[.03,.112],[.018,.13],[.018,.169],[.022,.171],[.02,.178],[.015,.177],[.014,.14]]);
  const straw=mat('cloth',0xc39a5a),ear=mat('cloth',0xe6bc78);
  for(let i=0;i<9;i++){
    const a=V(0,.12,0),b=V((rand()-.5)*.208,.31+rand()*.16,(rand()-.5)*.08);
    stick(straw,a,b,.0012,.0008,5,vase);
    for(let j=0;j<12;j++){
      const u=a.clone().lerp(b,.72+j*.022);
      stick(ear,u,u.clone().add(V(.009*(j%2?1:-1)+b.x*.12,.028,0)),.0032,.0004,5,vase);
    }
  }
}
