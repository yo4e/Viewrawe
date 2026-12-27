// Axisymmetric Young–Laplace equation. Lengths in mm. Treat the taper as
// constant, apply the solved rise to the actual irregular line of contact.
// h is measured from the flat hydrostatic datum, s = sin(surface angle).
export function capillary(R=40.55,tension=.048,density=1000,contact=48,taper=.069,n=1024){
  const L2=1e6*tension/(9.80665*density),dr=R/n;
  const target=Math.cos(contact*Math.PI/180-Math.atan(taper));
  if(!(L2>0&&target>0&&target<1&&dr>0))throw Error('Expected a wetting wall');
  const heights=new Float64Array(n+1),sines=heights.slice();
  function integrate(h,store=false){
    let s=0;
    if(store)heights[0]=h;
    for(let i=0;i<n;i++){
      const r=i*dr;
      const a=s/Math.sqrt(1-s*s),b=i?h/L2-s/r:h/(2*L2);
      const s1=s+b*dr/2;
      if(s1>=1)return 1;
      const c=s1/Math.sqrt(1-s1*s1),d=(h+a*dr/2)/L2-s1/(r+dr/2);
      const s2=s+d*dr/2;
      if(s2>=1)return 1;
      const e=s2/Math.sqrt(1-s2*s2),f=(h+c*dr/2)/L2-s2/(r+dr/2);
      const s3=s+f*dr;
      if(s3>=1)return 1;
      const g=s3/Math.sqrt(1-s3*s3),j=(h+e*dr)/L2-s3/(r+dr);
      h+=dr/6*(a+2*c+2*e+g);
      s+=dr/6*(b+2*d+2*f+j);
      if(s>=1)return 1;
      if(store){heights[i+1]=h;sines[i+1]=s}
    }
    return s;
  }
  // Shoot from the symmetry axis. An excess centre height is exponentially
  // amplified over the radius, so search within a factor of two first.
  let hi=Math.sqrt(L2);
  while(integrate(hi)<target)hi*=2;
  while(integrate(hi/2)>=target)hi/=2;
  let lo=hi/2;
  for(let k=0;k<48;k++){
    const m=(lo+hi)*.5;
    if(integrate(m)<target)lo=m;else hi=m;
  }
  integrate(.5*(lo+hi),true);
  function at(v,d){
    const i=Math.min(n,Math.max(0,n-d/dr)),k=Math.min(n-1,Math.floor(i));
    return v[k]+(v[k+1]-v[k])*(i-k);
  }
  return {R,L2,dr,target,heights,sines,rise:d=>at(heights,d),sine:d=>at(sines,d)};
}
