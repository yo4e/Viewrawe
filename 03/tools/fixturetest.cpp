#define VIEWRAWE_MEASURE
#include "light.cpp"
#include <cassert>

// Checkpoint 34, used only to measure changes to the old response.
// Sample the tubular light through the real opal shade and metal harp.
// The luminous envelope is represented analytically and omitted as a
// blocker, so other geometry inside the shade can still cast shadows.
V previous(V p,V n,int S,int id,float *visibility=nullptr){
    V centre={-.83f,1.103f,-1.417f},D=centre-p;
    if(D.y<-.022f||dot(D,D)>1.5f||dot(n,D)<-.12f)return {};
    int count=max(6,S/(dot(D,D)<.19f?2:5));
    float u=scramble(13*id+61),v=scramble(id*7+231);
    float sum=0,visible=0;
    for(int j=0;j<count;j++){
        float x=frac(u+(j+.5f)/count)-.5f;
        float a=pi*(frac(v+j*.61803399f)-.5f);
        V d=D+V{.161f*x,-.017f*cosf(a),.017f*sinf(a)};
        float cosine=dot(n,d);
        if(cosine<=0||ray<true>(p,d,.99998f).i>=0)continue;
        float r2=dot(d,d),inv=1.f/sqrtf(r2);
        float beam=max(.08f,min(1.f,(d.y-.115f*d.z)*inv+.14f));
        sum+=cosine*inv*beam/(r2+.0031f);
        visible+=beam;
    }
    if(visibility)*visibility=visible/count;
    return V{.171f,.102f,.046f}*(sum/count);
}

// Independent differential-area midpoint quadrature, not the inverse
// solid angle mapping used in production. Include optional real blockers.
template<bool trace> double area(V p,V n,int m){
    using namespace tube;
    double total=0;
    auto point=[&](V q,V facing,double weight){
        V v=centre+q-p;
        float r2=dot(v,v);
        double w=double(-dot(facing,v))*max(0.f,dot(n,v));
        if(w<=0)return;
        if(trace&&ray<true>(p,v,.999997f).i>=0)return;
        total+=weight*w/(pi*r2*r2);
    };
    float dx=(tube::right-tube::left)/m,da=2*pi/m;
    for(int j=0;j<m;j++){
        float t=(j+.5f)*da,c=cosf(t),s=sinf(t);
        for(int k=0;k<m;k++){
            float u=(k+.5f)/m;
            point({tube::left+dx*(k+.5f),R*c,R*s},{0,c,s},R*dx*da);
            float r=R*sqrtf(u);
            point({tube::left,r*c,r*s},{-1,0,0},capLeft*.5*da*R*R/m);
            point({tube::right,r*c,r*s},{1,0,0},capRight*.5*da*R*R/m);
        }
    }
    return total;
}
struct Trial{
    const char* name;
    V p,n;
};
struct Err{
    int count=0;
    double bias=0,var=0,peak=0;
    void add(double x){
        count++;bias+=x;var+=x*x;peak=max(peak,fabs(x));
    }
    double rms()const{return sqrt(var/count);}
};

int main(int argc,char **argv){
    if(argc<2)return 1;
    readScene(argv[1]);
    // Upper outside of the harp, edge of a bead, binding, desk and
    // front lip of the case. All test normals are explicitly unit length.
    const Trial rows[]={
        {"arm",     {-.774f,.9976f,-1.42f},{0,1,0}},
        {"grazing", {-.774f,.99201f,-1.41438f},{0,0,1}},
        {"cap",     {-.940f,1.103f,-1.417f},{1,0,0}},
        {"seal",    {-.765f,1.083f,-1.417f},unit({-1,1,0})},
        {"offaxis", {-.913f,1.074f,-1.459f},unit({1,1,1})},
        {"case",    {-.802f,.937f,-1.53f},{0,0,1}},
        {"book",    {-.806f,.7993f,-1.090f},{0,1,0}},
        {"desk",    {-.712f,.7701f,-1.421f},{0,1,0}},
        {"foot",    {-.888f,.7701f,-1.493f},{0,1,0}},
        {"paper",   {-.116f,.81f,-1.126f},{0,1,0}},
        {"base",    {-.871f,.796f,-1.411f},{0,1,0}}
    };
    printf("Green irradiance / pi, area reference. Error columns from 53 independent scrambles.\n");
    printf("    zone    clear  err(angle)     shade       old       new    rmse16   rmse128   rmse256   visible  rmseDisk256\n");
    for(auto r:rows){
        double G=tube::radiance.y;
        double reference=area<false>(r.p,r.n,640)*G;
        double trace=area<true>(r.p,r.n,384)*G;
        double angle=0;
        tube::Integral source(r.p,r.n);
        source.sample(65536,319,[&](V d,float limit,float w){
            angle+=w*max(0.f,dot(r.n,d))*G;
        });
        float f=0;
        double old=previous(r.p,r.n,12288,901).y;
        double now=fixture(r.p,r.n,12288,901,&f).y;
        printf("%8s %9.5f %+.10f %9.5f %9.5f %9.5f",r.name,reference,angle-reference,trace,old,now);
        for(int K:{16,128,256}){
            Err e;
            for(int j=0;j<53;j++)e.add(fixture(r.p,r.n,K,j*19873+112).y-trace);
            printf(" %9.5f",e.rms());
        }
        Err disk;
        for(int j=0;j<53;j++)disk.add(fixture<true>(r.p,r.n,256,j*19873+112).y-trace);
        printf(" %9.5f %9.5f\n",f,disk.rms());
        assert(abs(angle-reference)<.002*max(1.,reference));
    }
}
