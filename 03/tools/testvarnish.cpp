// Independent 3D visibility integral for testvarnish.mjs. Use projected
// GGX NDF samples instead of VNDF. Input and output are whitespace tables.
#define VIEWRAWE_MEASURE
#include "light.cpp"
struct TestVarnish{
  int group;
  V eye,table;
  float roughness,observed;
  double reference=0.;
};
double estimate(const TestVarnish& s,int count){
    V e=unit(s.eye-s.table);
    if(s.group>=10){
        V a=s.eye-s.table;
        if(ray<true>(s.table,e,sqrtf(dot(a,a))).i>=0)return -1.;
    }
    float nv=e.y,a=s.roughness*s.roughness;
    float view=0.5f*(1+sqrtf(1+a*a*(1/(nv*nv)-1)));
    double sum=0,near=0;
    for(int i=0;i<count;i++){
        float u=(i+.5f)/count,phi=2*pi*float(i*.6180339887498949-floor(i*.6180339887498949));
        float nh=sqrtf((1-u)/(1-u+a*a*u)),r=sqrtf(max(0.f,1-nh*nh));
        V halfVector={r*cosf(phi),nh,r*sinf(phi)};
        float vh=dot(e,halfVector);
        if(vh<=0)continue;
        V l=halfVector*(2*vh)-e;
        if(l.y<=0)continue;
        float side=.5f*(sqrtf(1+a*a*(1/(l.y*l.y)-1))-1);
        double weight=(.04+.96*pow(1.-vh,5))*vh/(nh*nv*(view+side));
        sum+=weight;
        auto h=ray<false>(s.table,l,.438f/l.y);
        if(h.i<0)continue;
        const auto& t=tris[h.i];
        V q=t.p+t.e*h.u+t.f*h.v;
        if(s.group>=10&&(q.x< -1.058f||q.x>.478f||q.z< -1.788f||q.z>-.892f))continue;
        float k=clamp((q.y-.77f-.267f)/.17f,0.f,1.f);
        near+=weight*(1-k*k*(3-2*k));
    }
    return near/max(1.e-20,sum);
}
int main(int argc,char**argv){
    if(argc<2)return 1;
    readScene(argv[1]);
    int count=argc<3?16384:atoi(argv[2]);
    vector<TestVarnish> rows;
    for(;;){
        TestVarnish s;
        if(scanf("%d %f %f %f %f %f %f %f",&s.group,&s.eye.x,&s.eye.y,&s.eye.z,&s.table.x,&s.table.z,&s.roughness,&s.observed)!=8)break;
        s.table.y=.770006f;
        rows.push_back(s);
    }
    if(rows.empty())return 2;
    parallel(rows.size(),[&](int i){rows[i].reference=estimate(rows[i],count);});
    for(const auto& s:rows)
        printf("%d %.6f %.6f %.4f %.7f %.7f\n",s.group,s.table.x,s.table.z,s.roughness,s.observed,s.reference);
}
