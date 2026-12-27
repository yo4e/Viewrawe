// Original dies for this room, drawn as monochrome line work. No font
// files are shipped. The browser supplies its local serif typeface.
import * as T from '../../vendor/three.module.js';
const {cos,sin,PI}=Math,turn=2*PI;
export const ornament=[
  0,1,2,3,4,5,6,7, 8,9,10,11,12,13,14,15,
  9,13,14,2,7,9,4,13, 15,1,11,10,3,13,15,8,
  10,15,4,9,9,14,11,0, 8,7,13,0,8,7,14,7,
  11,15,5,4,15,12,1,12, 4,9,13,5,12,4,1,14
];

function instruments(c){
  function pen(shape,width=2.4){
    const path=new Path2D(shape);
    if(!width)c.fill(path);
    else{c.lineWidth=width;c.stroke(path)}
  }
  function line(points,width=2.2){
    c.lineWidth=width;c.beginPath();
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  function ellipse(x,y,r,h=r,width=0,angle=0){
    c.beginPath();c.ellipse(x,y,r,h,angle,0,turn);
    if(width){c.lineWidth=width;c.stroke()}else c.fill();
  }
  function around(n,fn){
    for(let i=0;i<n;i++){c.save();c.rotate(i*turn/n);fn(i);c.restore()}
  }
  function both(fn){
    for(const k of [-1,1]){c.save();c.scale(k,1);fn();c.restore()}
  }
  function floret(x,y,r,n){
    c.save();c.translate(x,y);c.scale(r,r);
    around(n,()=>pen('M0 -.13 Q-.39 -.58 0 -1 Q.39 -.58 0 -.13Z',0));
    c.restore();
  }
  return {pen,line,ellipse,around,both,floret};
}

function ornamentDie(c,k){
  const {pen,line,ellipse,around,both,floret}=instruments(c);
  c.save();c.translate(128,128);
  const ring=(r,n)=>{
    ellipse(0,0,r,r,2);
    if(n)around(n,()=>ellipse(0,r+6,1.7));
  };
  if(k===0){
    // A stand of larches.
    ellipse(43,-54,13,13,2);
    for(const [x,y,s] of [[-32,64,.72],[34,77,.58],[0,85,1]]){
      c.save();c.translate(x,y);c.scale(s,s);
      line([0,0,0,-171],4);
      both(()=>{for(let j=0;j<12;j++){
        const a=j*10.9-164,b=5+2.56*j;
        pen('M0 '+a+' q'+b*.43+' 15 '+b+' 18 q-9 1 -'+b+' -7Z',0);
      }});
      c.restore();
    }
    pen('M-88 67 Q-61 69 -22 86 Q-4 89 8 86 T89 69');
    pen('M-48 86 Q3 110 47 87',1.6);
  }else if(k===1||k===14){
    ring(94,42);
    pen('M-77 -21 L-58 -39 L-23 -16 L11 -49 L48 -31 L68 -41 L83 -21 M-84 -13 H84');
    ellipse(-24,-54,16,16,1.5);
    if(k===1){
      for(let j=0;j<7;j++){
        const y=-5+11.4*j,w=Math.sqrt(84**2-y*y);
        for(let i=0;i<4;i++){
          const x=w*(i*.5-1)+4;
          line([x,y+sin(i+j)*1.93,x+w*.5-8,y],j%2?1.85:3);
        }
      }
    }else{
      pen('M-85 4 Q-25 -10 83 4 M-83 17 Q-2 0 83 12 M-65 24 Q-18 8 83 22 M-56 38 Q-34 21 76 30');
      pen('M-4 -13 Q-76 15 -9 17 C85 20 -67 27 12 40 Q70 49 -27 80 L-56 65 Q67 44 -14 44 C-95 25 51 24 -18 22 Q-94 19 -4 -13Z',0);
    }
  }else if(k===2||k===4||k===12){
    c.rotate(k===2?.24:k===4?-.27:.04);
    pen('M-5 101 C17 57 -16 -38 1 -84',3.2);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);
      const n=k===4?11:5;
      for(let j=0;j<n;j++){
        c.save();
        const y=66-j*124/n+(sign>0?2:-3);
        const r=(.68+.36*sin((j+.2)*turn/(n*2)))*(sign>0?1:.94);
        c.translate(sign*(1.56+.048*y),y);c.scale(r,r);
        c.rotate(.19*cos(j*1.714));
        if(k===4)pen('M0 0C19 -29 41 -19 66 -39Q58 -20 38 -19Q19 -5 0 0Z',0);
        else if(k===12){
          pen('M0 0Q34 -8 51 -30M18 -7Q37 -7 39 -18');
          ellipse(53,-31,6.7,14.6,2.3,.52);ellipse(39,-21,3.1,9,0,.81);
        }else{
          pen('M0 0 Q43 1 61 -45Q16 -40 0 0Z',2.6);
          line([3,-1,52,-38],2.1);
          for(let i=0;i<5;i++)line([15+i*6,-9-i*4.5,14+i*6,-17-i*5.6],1.7);
        }
        c.restore();
      }
      c.restore();
    }
    ellipse(1,-87,4.9,18,0,.19);
  }else if(k===3){
    both(()=>{
      pen('M5 -22C44 -96 102 -81 99 -42C96 -20 54 0 12 3Z');
      pen('M12 6C75 -6 82 37 55 67C26 91 5 36 12 6Z');
      for(let i=0;i<6;i++){
        c.save();c.translate(8,-7);c.rotate(-.222*i);
        pen('M0 0 Q36 3 61 -8Q29 -5 0 0Z',0);c.restore();
      }
      ellipse(49,31,8,14,3,.38);ellipse(49,31,3,6);
      pen('M1 -26Q2 -57 24 -75',1.8);ellipse(24,-75,3);
    });
    ellipse(0,2,6,43);ellipse(0,-41,6);
  }else if(k===5){
    // Engraved swallow and a broken arc of sky.
    pen('M-86 29 A92 92 0 0 1 43 -81 M62 -68 A92 92 0 0 1 83 -40 M88 -14 A92 92 0 0 1 -53 76',2.2);
    pen('M-8 13 C-18 -16 -66 -43 -107 -53 Q-50 -58 -14 -32 L-32 -53 Q-8 -43 14 -23 C36 -21 40 -37 63 -40 Q81 -41 87 -29 L107 -27 L89 -21 Q62 -1 43 5 L30 17 L8 21 Q-46 57 -77 92 L-48 39 L-101 50Z',3.1);
    ellipse(69,-29,3.8);
    pen('M-94 -50 Q-36 -35 8 6 L-7 -19Z M-74 81 Q-18 23 18 15 L-19 24 L-46 39Z M10 -11Q-50 -33 -68 -48Q-45 -54 10 -11Z M52 -7Q71 -23 90 -23Q63 -7 52 -7Z',0);
    for(let i=0;i<8;i++)line([19+4*i,-2,8+5*i,10-i*.82],1.7);
    floret(27,56,7,4);floret(51,43,5,4);
  }else if(k===6){
    for(const [x,y,s] of [[-8,81,1],[48,94,.49]]){
      c.save();c.translate(x,y);c.scale(s,s);
      pen('M-84 -100Q-22 -239 81 -116 Q60 -82 35 -91C-42 -82 -74 -69 -84 -100Z',4);
      pen('M-84 -100Q-43 -117 81 -116 M-12 -104Q7 -50 -28 -8 Q-19 1 16 -5 Q3 -59 6 -104',3);
      for(let j=-6;j<=6;j++)if(j)line([j*11,-109-1.12*j,j*7,-90-j],2.2);
      for(const a of [-.75,-.5,-.25,0,.25,.5,.75])ellipse(a*61,-125-27*(1-a*a),2.5);
      c.restore();
    }
  }else if(k===7||k===9){
    ring(95,k===9?28:0);
    if(k===7){
      around(11,()=>{pen('M0 15 Q-45 42 -9 83 Q-2 91 0 79 Q17 88 17 52 Q15 31 0 15Z',2.6);line([0,23,1,62],1.8)});
      ellipse(0,0,14);around(15,()=>ellipse(0,22,2.1));
    }else{
      around(16,i=>{const z=i%4===0?86:i%2===0?72:57;
        line([0,29,-5,30,0,z,6,31,0,29],1.7);line([0,29,0,z],2.3)});
      ellipse(0,0,24,24,2);ellipse(0,0,17,17,1.6);floret(0,0,15,10);
    }
  }else if(k===8){
    pen('M-99 54 L-48 -32 L-28 -21 L9 -87 L59 6 L68 -5 L100 54Z',3.7);
    pen('M9 -81L3 -48L19 -27L9 -37L44 43L36 38L11 -20L0 -29L-21 -16Z M-48 -27L-12 45L-52 7Z',0);
    for(let j=0;j<12;j++)line([-28-3*j,-11+j*5,-26-j*2,-8+j*5],2);
    line([-81,64,81,64]);line([-34,71,34,71],1.6);floret(-69,-51,11,6);
  }else if(k===10){
    pen('M-82 40 Q-11 66 77 35 L51 58 H-55Z',0);
    pen('M0 -87V41 M6 -67 Q59 -54 65 26Q20 20 6 33Z M-8 -78L-75 25 Q-52 15 -8 30Z',3.5);
    for(let k=0;k<6;k++)pen('M'+(12+4*k)+' '+(-53+k*7)+' q'+(23-3*k)+' 37 '+(19-k*3)+' '+(65-8*k),1.6);
    for(let j=0;j<3;j++)pen('M-86 '+(65+j*9)+' q17 -8 34 0t34 0t34 0t34 0t34 0',2.4);
  }else if(k===11){
    pen('M-75 85 C-28 -4 19 -88 89 -94 Q78 -63 77 -54L52 -34L75 -44 L61 -20L30 1L52 -10Q-9 54 -54 55',3.8);
    for(let i=0;i<11;i++){
      const u=i/10;
      line([-51+u*115,51-u*130,-44+u*111,39-u*103],2.7);
    }
    pen('M-81 96 C24 59 74 99 31 99 Q-45 99 69 60',2);
  }else if(k===13){
    ring(86,64);ring(70,0);
    around(8,j=>{
      const y=j%2?56:108;
      line([0,0,14,19,0,y,-14,19,0,0],2.9);
      pen('M0 0 L14 19 L0 '+y+'Z',0);
    });
    ellipse(0,0,11,11,2);
  }else{
    pen('M-79 -33L-27 -74 H37 L79 -21 L12 91H-27Z M-79 -33L-22 -27L79 -21 M-25 -73L-22 -27L-28 91 M39 -72L17 -26L12 91',2.9);
    for(let k=0;k<12;k++)line([22+k*4,-17,21+k*2,62-k*4],1.95);
    line([-75,-33,-36,11,-23,-26,-4,43,17,-22],1.9);
  }
  c.restore();
}


function titleDie(c,title,i){
  const {line,ellipse,floret}=instruments(c);
  const frame=(a,b,z)=>{c.lineWidth=z;c.strokeRect(a,b,256-2*a,256-2*b)};
  const style=i%5,classic=style===0||style===1;
  if(classic){frame(9,11,2.6);frame(15,17,1)}
  else if(style===2){
    frame(13,15,2.5);
    for(const x of [13,243])for(const y of [15,241]){
      c.save();c.translate(x,y);c.scale(x===13?1:-1,y===15?1:-1);
      c.beginPath();c.arc(0,0,23,0,.5*PI);c.lineWidth=2.4;c.stroke();c.restore();
    }
  }else if(style===4)for(const y of [20,236]){
    line([26,y,229,y],2.51);line([64,y+4,192,y+4],1.13);
    for(const x of [26,229])ellipse(x,y,3.11);
  }
  if(classic)for(const x of [24,232])for(const y of [28,228]){
    if(!style)floret(x,y,6,6);else ellipse(x,y,2.44);
  }
  c.textAlign='center';c.textBaseline='middle';
  const font=style===3?'Palatino, Georgia, serif':'Georgia, serif';
  c.font=(style===4?'bold 40px ':classic?'600 44px ':style===2?'normal 47px ':'normal 49px ')+font;
  c.fillText(title,128,style===2?104:89,style===4?198:206);
  if(style!==2){
    const length=[65,82,69,43,72][style];
    for(const sign of [1,-1])line([128+sign*length,131,128+sign*17,131],1.45);
    floret(128,131,11+style%3,style+4);
  }
  c.font=(style===2?'italic 22px ':'500 27px ')+font;
  c.fillText(['I','II','III','IV','V'][i%5],128,style===2?166:182);
}

// Work with one cell of Canvas RGBA at a time. The runtime texture
// needs only the coverage channel. The bottom two rows hold the tools.
export function punches(titles,cell){
  if(typeof document==='undefined')return new T.Texture();
  cell??=matchMedia('(pointer:coarse)').matches?192:352;
  const w=cell*8,h=cell*10;
  const board=document.createElement('canvas');
  board.width=board.height=cell;
  const c=board.getContext('2d',{willReadFrequently:true});
  c.scale(cell/256,cell/256);c.fillStyle=c.strokeStyle='#fff';
  c.lineJoin='round';c.lineCap='round';
  const field=new Uint8Array(w*h);
  for(let i=0;i<80;i++){
    c.clearRect(0,0,256,256);c.save();
    if(i<64)titleDie(c,titles[i],i);else ornamentDie(c,i-64);
    c.restore();
    const rgba=c.getImageData(0,0,cell,cell).data;
    const start=(Math.floor(i/8)*w+i%8)*cell;
    for(let j=0;j<cell;j++){
      const p=start+w*j,k=4*cell*j;
      for(let a=0;a<cell;a++)field[p+a]=rgba[k+4*a+3];
    }
  }
  board.width=board.height=1;
  const t=new T.DataTexture(field,w,h,T.RedFormat);
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
  return t;
}
