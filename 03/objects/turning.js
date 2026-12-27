// Monotone cubic in (axial coordinate, radius) space. Keep the exact
// stations of the original cutting list, including stops and flat ends.
// Insert only where the Bezier control hull is far enough from its chord.
const {abs,hypot,max}=Math;
const midpoint=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5];

export function fair(profile,tol=.022,log=null){
  const out=[profile[0]];
  const slope=profile.map(([x,y],i)=>{
    const a=profile[i-1],b=profile[i+1];
    if(!a||!b||a[0]>=x||x>=b[0])return 0;
    const p=x-a[0],q=b[0]-x,u=(y-a[1])/p,v=(b[1]-y)/q;
    if(u*v<=0)return 0;
    const m=p+2*q,n=q+2*p;
    return (m+n)/(m/u+n/v);
  });
  function visit(a,b,c,d,recurse){
    const dx=d[0]-a[0],dy=d[1]-a[1],dist=hypot(dx,dy);
    const perp=p=>abs(dx*(p[1]-a[1])-dy*(p[0]-a[0]))/dist;
    const bound=max(perp(b),perp(c));
    if(log&&!recurse)log.before=max(log.before,bound);
    if(bound<=tol){
      out.push(d);
      if(log)log.after=max(log.after,bound);
      return;
    }
    if(recurse>12)throw Error('Turning profile did not converge');
    const p=midpoint(a,b),q=midpoint(b,c),r=midpoint(c,d);
    const u=midpoint(p,q),v=midpoint(q,r),w=midpoint(u,v);
    visit(a,p,u,w,recurse+1);
    visit(w,v,r,d,recurse+1);
  }
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i],t=(b[0]-a[0])/3;
    if(t<0)throw Error('Reversed turning station');
    if(!t){out.push(b);continue}
    const p=[a[0]+t,a[1]+t*slope[i-1]];
    const q=[b[0]-t,b[1]-t*slope[i]];
    visit(a,p,q,b,0);
  }
  if(log){log.oldRows+=profile.length;log.rows+=out.length}
  return out;
}
