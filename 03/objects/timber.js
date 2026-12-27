import {group,rnd} from '../forms.js';
import {stockMaterials,stock} from './stock.js';
const {abs,sqrt,min,max}=Math;

export const roof={slope:1.1,ridge:3062,bearing:922,width:1920,front:-1940,back:2160,
  bents:[-1602,-553,723,1788],thickness:138,breadth:142};
export function timbers(root,mat){
  const oak=stockMaterials(mat),random=rnd(23674);
  const frame=group(root,'Trussed roof');
  const {slope:k,ridge,front,back,bents,thickness:T,breadth:w,bearing:rest}=roof;
  const c=1/sqrt(1+k*k),s=k*c;
  const top=ridge-.39;
  const soffit=top-T/c;
  const middle=(top+soffit)*.5;
  const x0=108.24,x1=1902,y0=middle-x0*k;
  const postTop=rest-146;
  const ridgeFloor=2772;
  const Z=[0,0,1],Y=[0,1,0],X=[1,0,0];
  const products=[];
  const beam=p=>{
    const stockItem=stock(frame,oak,{step:35,station:29,seed:random(),...p});
    products.push({...stockItem,expected:p.sockets?.length||0});
  };
  // The ridge piece and the wall plates run continuously. Secondary
  // purlins stop at each principal rafter. Their shoulder is visible.
  const holes=bents.map(d=>({face:3,d:d-front-.24,r:10.1}));
  const ridgeTop=2942.51;
  beam({name:'Ridge',o:[0,(ridgeTop+ridgeFloor)/2,front+.24],
    long:Z,up:Y,w:216,h:ridgeTop-ridgeFloor,r:10,end:back-front-.48,sockets:holes.slice(1,3)});
  for(const sign of [-1,1]){
    const out=[sign,0,0],N=[sign*s,c,0],D=[sign*c,-s,0];
    const stile=sign*1836;
    const side=sign<0?'West ':'East ';
    beam({name:side+'plate',o:[stile,rest-73,front+.24],long:Z,up:out,
      w:146,h:162,r:8,end:back-front-.48,sockets:holes});
    for(let j=0;j<bents.length;j++){
      const z=bents[j],name=side+(j+1);
      beam({name:name+' post',o:[stile,.42,z],long:Y,up:out,w:136,h:146,
        r:8.4,start:-20.14,end:postTop-.62,sockets:[{face:3,d:postTop-63},{face:3,d:88.2,r:8.7}]});
      const seat=rest+.213;
      const yPin=2399;
      const atGable=j===0||j===3;
      const socketFace=j<2?(sign<0?0:2):(sign<0?2:0);
      const sockets=[{d:151,face:socketFace},
        {d:(987-x0)/c,face:3,r:10.73},{d:2282,face:socketFace}];
      if(atGable)sockets.push({d:(y0-yPin)/s,face:socketFace});
      beam({name:name+' principal',o:[x0*sign,y0,z],
        long:D,up:N,w,h:T,r:8.7,start:(x,y)=>-k*y,
        end:(x,y)=>min((x1-x0-s*y)/c,(y0+c*y-seat)/s),crease:(seat-middle+k*x1)*c,sockets});
    }
    const x=987;
    for(let j=0;j<=bents.length;j++){
      const start=(j===0?front:bents[j-1]+w/2)+.236;
      const stop=(j===bents.length?back:bents[j]-w/2)-.236;
      beam({name:side+'purlin '+j,o:[sign*x,top-k*x-58.32/c,start],
        long:Z,up:N,w:123,h:116,r:7.6,end:stop-start});
    }
  }
  // Shoulder against the inclined underside, clear of the window heads.
  for(const k0 of [0,3]){
    const z=bents[k0],y=2399,h=127,l=(soffit-y)/k;
    beam({name:'Collar '+k0,o:[-l+.261,y,z],up:Y,long:X,w:127,h,r:7.7,
      start:(u,v)=>v/k,end:(u,v)=>2*l-.522-v/k,sockets:[{d:l,face:k0?0:2}]});
    beam({name:'King post '+k0,o:[0,y+h/2+.28,z],up:X,long:Y,w:111,h:123,r:7,
      end:ridgeFloor-(y+h/2)-.55});
  }
  return {frame,products};
}
