// Homogeneous finite Kubelka-Munk layer. Parameterise the coefficients
// by artist-defined reflectance and transmittance at one known thickness.
// Recover the semi-infinite reflectance with the stable quadratic root.
// exp(-b*S*h) never requires evaluating a large hyperbolic function.
export const slab=`
void twoFlux(vec3 r,vec3 t,float ratio,out vec3 up,out vec3 down){
  vec3 a=(1.+r*r-t*t)/(2.*r);
  vec3 rInf=1./(a+sqrt(max(vec3(0.),a*a-1.)));
  vec3 h=pow(t/(1.-r*rInf),vec3(ratio));
  vec3 k=1./(1.-rInf*rInf*h*h);
  up=rInf*(1.-h*h)*k;
  down=h*(1.-rInf*rInf)*k;
}
`;
