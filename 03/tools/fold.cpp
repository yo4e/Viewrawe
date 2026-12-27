// Fixed virtual sensor at the horizontal letter. Compare the two light
// fields to independent longer estimates between texel centres.
#define TRIAL_HELPERS
#include "retake.cpp"
const int side=77;
struct Reading { int face=-1; float radius=0; V attr,proxy,chart,target; };
int main(int argc,char**argv){
    if(argc!=4)return 2;
    const auto field=loadField(argv[1],argv[2]);
    FILE *f=fopen(argv[3],"rb");if(!f)return 4;
    vector<unsigned char> a(4*deckW*deckH);
    if(fread(a.data(),1,a.size(),f)!=a.size()||fgetc(f)!=EOF)return 5;
    fclose(f);
    vector<Reading> observations(side*side);
    parallel(side*side,[&](int i){
        auto &r=observations[i];
        const V centre={-.798140336f,.996f,-1.600168f};
        const V p=centre+V{.000523f*(i%side-side/2),0,.000523f*(i/side-side/2)};
        auto hit=ray<false>(p,{0,-1,0},.025f);
        if(hit.i<0)return;
        const auto &t=tris[hit.i];
        int k=tag[t.a];if(k!=Envelope&&k!=Flap)return;
        float u=hit.u,v=hit.v,w=1-u-v;
        V n=unit(N[t.a]*w+N[t.b]*u+N[t.c]*v);
        if(n.y<.997f)return;
        r.face=k;
        Surface s={t.p+t.e*u+t.f*v+n*.000013f,n};
        r.attr=field[t.a]*w+field[t.b]*u+field[t.c]*v;
        V d=rotateXZ((p.x-centre.x)*1000,(p.z-centre.z)*1000,-.247f);
        float phi=atan2f(d.z,d.x);
        float rise=.36f*sinf(5*phi+.4f)+.73f*sinf(3*phi)+.29f*sinf(8*phi)+.13f*sinf(14*phi);
        r.radius=sqrtf(d.x*d.x+d.z*d.z);
        float h=clamp((r.radius-10.54f-rise+.36f)/2.54f,0.f,1.f);
        r.proxy=r.attr*(.282f+.718f*h*h*(3.f-2.f*h));
        for(auto& c:charts)if(c.kind==k){
            V b=rotateXZ(s.p.x-c.at.x,s.p.z-c.at.z,-c.yaw);
            float x=c.x-.5f+c.w*(.5f+b.x/c.width);
            float y=c.y-.5f+c.h*(.5f+(b.z-c.z)/c.depth);
            V rgb;
            for(int l=int(y);l<=int(y)+1;l++)for(int j=int(x);j<=int(x)+1;j++){
                int z=(l*deckW+j)*4;
                float weight=(1-fabsf(x-j))*(1-fabsf(y-l))/127.5f;
                rgb=rgb+V{float(a[z]),float(a[z+1]),float(a[z+2])}*weight;
            }
            r.chart=rgb*rgb;
        }
        r.target=integrate(s,field,i+4277239,5,2048,false,30).rgb;
    });
    for(int code:{0,Envelope+0,Flap+0,-1}){
        Score scores[3];
        for(auto& r:observations)if(r.face>0&&(!code||code==r.face||(code<0&&r.radius<14.5f))){
            scores[0].add(r.attr,r.target);
            scores[1].add(r.proxy,r.target);
            scores[2].add(r.chart,r.target);
        }
        printf("region %d n %d",code,scores[0].n);
        for(auto &q:scores){printf(" |");q.print();}puts("");
    }
}
