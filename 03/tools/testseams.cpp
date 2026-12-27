// Compile at repository root with clang++ -O3 -std=c++17 -pthread.
// Arguments: scene.dat then one or more matching vertices.bin captures.
#define VIEWRAWE_MEASURE
#include "light.cpp"
#include <cassert>
struct Metrics{
    int count=0,fail=0;double peak=0,total=0;V at;
    void add(V p,double error){
        if(error>peak){peak=error;at=p;}
        total+=error*error;
        count++;
        fail+=error>0.;
    }
    void print(const char* where)const{
        printf("%9s %6d pairs %6d jumps RMS %.6f max %.6f at %.5f %.5f %.5f\n",
            where,count,fail,sqrt(total/max(1,count)),peak,at.x,at.y,at.z);
    }
};
int main(int argc,char **argv){
    if(argc<3)return 1;
    readScene(argv[1]);
    printf("%zu vertices in %zu sets\n",seams.indices.size(),seams.spans.size());
    for(int file=2;file<argc;file++){
        FILE *f=fopen(argv[file],"rb");if(!f)return 1;
        vector<unsigned char> b(P.size()*4);
        size_t n=fread(b.data(),1,b.size(),f);
        assert(n==b.size()&&fgetc(f)==EOF);fclose(f);
        printf("%s\n",argv[file]);
        Metrics all,harp,visibility;
        auto decode=[&](int i){
            double v=b[4*i+1]/255.;
            return tag[i]==Lamp?(exp2(7*v*v)-1)*.5:4*v*v;
        };
        for(Seam c:seams.spans){
            int i=seams.indices[c.start];
            for(int k=1;k<c.count;k++){
                int j=seams.indices[c.start+k];
                V p=P[i],d=p-P[j],m=N[i]-N[j];
                assert(dot(d,d)<1.e-12f&&dot(m,m)<1.e-9f&&tag[i]==tag[j]);
                double e=abs(decode(i)-decode(j));
                all.add(p,e);
                visibility.add(p,abs(int(b[4*i+3])-int(b[4*j+3]))/255.);
                if(p.y>.985&&p.y<1.008&&abs(p.z+1.42)<.012&&abs(p.x+.83)<.132)
                    harp.add(p,e);
            }
        }
        all.print("G");harp.print("harp G");visibility.print("lamp vis.");
    }
}
