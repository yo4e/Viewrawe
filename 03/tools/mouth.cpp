// Compare at equal ray budgets in the eight areas in retake.cpp.
// Long and short estimates share scene and vertex cache but not rays.
#define TRIAL_HELPERS
#include "retake.cpp"
struct Proposals {Pair b[4][3];};
const int rates[]={0,10,30,96};
void overlay(const vector<V>& f,const char* dst){
    FILE *out=fopen(dst,"wb");if(!out)exit(5);
    for(const auto& a:areas){
        vector<Proposals> samples(w*h);
        parallel(w*h,[&](int j){
            int i=pixel(a,j);
            Surface s;bool keyRim=false;float depth=-1;
            if(!receiver(a.level,a.W,a.H,i,s,depth,keyRim))return;
            for(int m=0;m<3;m++){
                int n=budget(a.level,a.W,i,counts[m]);
                int half=max(4,(n+1)/2),K=keyRim?max(112,half):half;
                V D[2];float gloss=0;
                for(int k:{0,1}){
                    float sun=0,bulb=0;int id=i+87251*k;
                    D[k]=windowLight(s.p,s.n,half,id+3371,Method::Production,&sun)+fixture(s.p,s.n,half,id+573,&bulb);
                    gloss+=.5f*(a.level==4||a.level==5?bulb:sun);
                }
                for(int g=0;g<4;g++){
                    V c=D[0]+transport(s,f,K,i+236,rates[g]);
                    V d=D[1]+transport(s,f,K,i+87251+236,rates[g]);
                    samples[j].b[g][m]={(c+d)*.5f,gloss,.25f*signalPower(c-d)};
                }
            }
        });
        if(fwrite(samples.data(),sizeof(Proposals),w*h,out)!=w*h)exit(5);
        fflush(out);fprintf(stderr,"sampled %s\n",a.name);
    }
    fclose(out);
}
int main(int argc,char**argv){
    if(argc==4){overlay(loadField(argv[1],argv[2]),argv[3]);return 0;}
    if(argc!=3)return 1;
    FILE* ref=fopen(argv[1],"rb"),*cases=fopen(argv[2],"rb");
    if(!ref||!cases)return 2;
    for(const auto& a:areas){
        vector<Trial> raw(w*h);vector<Proposals> samples(w*h);
        if(fread(raw.data(),sizeof(Trial),w*h,ref)!=w*h)break;
        if(fread(samples.data(),sizeof(Proposals),w*h,cases)!=w*h)break;
        for(int m:{0,1,2})for(int g:{0,1,2,3})for(int z:{0,1,2}){
            vector<V> data(w*h);
            vector<float> depth(w*h),variance(w*h),aux(w*h);
            int selected=0;
            for(int i=0;i<w*h;i++){
                auto q=samples[i].b[g][m];depth[i]=raw[i].depth;
                if(g==0&&signalPower(q.rgb-raw[i].take[m].rgb)>.0000001f)exit(6);
                data[i]=q.rgb;variance[i]=q.variance;aux[i]=q.auxiliary;
            }
            if(z==1)filterReceiver(w,h,a.level,counts[m],depth,variance,data,aux);
            if(z==2)selected=revisit(w,h,a.level,counts[m],depth,variance,data,aux,{1,.009f},[&](int i){return raw[i].take[3];});
            Score s,edge;
            for(int y=5;y<h-5;y++)for(int x=5;x<w-5;x++){
                int i=y*w+x;if(depth[i]<0)continue;
                V target=raw[i].take[4].rgb;
                s.add(data[i],target);
                float contrast=0;
                for(int k:{i-1,i+1,i-w,i+w})if(depth[k]>=0)
                    contrast=max(contrast,signalPower(target-raw[k].take[4].rgb));
                if(contrast>.00015f)edge.add(data[i],target);
            }
            printf("%s %d %d %d %d %d",a.name,counts[m],rates[g],z,selected,s.n);
            s.print();printf(" %d",edge.n);edge.print();printf("\n");
        }
    }
    fclose(ref);fclose(cases);return 0;
}
