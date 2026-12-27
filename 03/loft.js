// Shared rail and face samples on a rounded rectangle.
const {sin,cos,PI}=Math;
export function framePath(a,b,rad,nx,nz,nr){
  const bounds=[];
  for(let i=0;i<4;i++){
    const cx=i===1||i===2?-a:a,cz=i<2?b:-b;
    for(let j=0;j<=nr;j++){
      const t=(i+j/nr)*.5*PI;
      bounds.push([cx,cz,cos(t),sin(t)]);
    }
    const count=i%2?nz:nx;
    for(let k=1;k<count;k++)bounds.push(i%2?[cx,cz*(1-2*k/count),Math.sign(cx),0]:
      [cx*(1-2*k/count),cz,0,Math.sign(cz)]);
  }
  return amount=>bounds.map(([x,z,u,v])=>[x+(rad-amount)*u,z+(rad-amount)*v]);
}

// Stitch the square grid through the straight runs only. At a corner the
// arc contracts to one grid vertex. The repeated index forms a clean fan.
export function fill(s,a,b,nx,nz,nr,surface,top){
  const grid=Array.from({length:nz+1},(_,j)=>Array.from({length:nx+1},(_,i)=>
    s.add(...surface((2*i/nx-1)*a,(2*j/nz-1)*b))));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=grid[j][i],y=grid[j][i+1],z=grid[j+1][i+1],w=grid[j+1][i];
    if(top)s.quad(x,w,z,y);else s.quad(x,y,z,w);
  }
  const ids=[];
  for(let k=0;k<4;k++){
    const a=k===0||k===3?nx:0,b=k<2?nz:0;
    for(let j=0;j<=nr;j++)ids.push(grid[b][a]);
    for(let i=1;i<(k%2?nz:nx);i++)ids.push(k%2?grid[b?nz-i:i][a]:grid[b][a?nx-i:i]);
  }
  return ids;
}
