// Transport at the visible slits instead of an area atlas for a hidden
// surface. Projected sample lines follow the 26 courses and nine bays.
// Field is evaluated from the exported scene, with actual pins and gaps.
#define TRIAL_HELPERS
#include "retake.cpp"
const int W=512,cols=26,rows=9,H=cols+1+rows+1;
const float width=3.864f,length=4.14f,y=-.019734f,dx=width/cols,dz=length/rows;
const V start={-width*.5f,y,-1.96f};
V track(int k,float u){
    return start+V{k<=cols?k*dx:width*u,.000014f,k<=cols?length*u:(k-cols-1)*dz};
}
V solve(const vector<V>& field,V p,int i,int n){
    Surface s={p,{0,1,0}};
    return integrate(s,field,i,3,n,false,0).rgb;
}
V sampleTrack(const vector<V>& data,int row,float t){
    float f=clamp(t*W-.5f,0.f,W-1.f);
    int k=min(W-2,int(f));
    return data[row*W+k]*(1-(f-k))+data[row*W+k+1]*(f-k);
}
void verify(const vector<V>& field,const vector<V>& data){
    // Disjoint positions. Test both the joint centre and transverse
    // positions, keeping points visible from above through a real gap.
    struct Trial {V prediction,target;int kind=-1;};
    vector<Trial> points(7*W);
    parallel(points.size(),[&](int i){
        int row=i%H;
        float u=frac(.6180339887f*i+.438f);
        V p=track(row,u);
        float offset=(scramble(71173+i)-.5f)*.00135f;
        if(row<=cols)p.x+=offset;
        else p.z+=offset;
        if(ray<true>(p,{0,1,0},.026f).i>=0)return;
        auto &trial=points[i];
        trial.kind=int(row>cols);
        trial.target=solve(field,p,i+174391,3072);
        V uv=p-start;
        float x=uv.x/dx,z=uv.z/dz;
        V a=sampleTrack(data,int(round(x)),uv.z/length);
        V b=sampleTrack(data,cols+1+int(round(z)),uv.x/width);
        trial.prediction=fabsf(x-round(x))*dx<fabsf(z-round(z))*dz?a:b;
    });
    for(int axis=0;axis<2;axis++){
        Score stat;double energy=0,found=0;
        for(auto &p:points)if(p.kind==axis){
            stat.add(p.prediction,p.target);
            energy+=p.target.y;found+=p.prediction.y;
        }
        printf("axis %d n %d G mean %.8f estimate %.8f errors",axis,stat.n,energy/stat.n,found/stat.n);
        stat.print();puts("");
    }
}
int main(int argc,char**argv){
    if(argc<4)return 1;
    const int S=argc>4?atoi(argv[4]):512;
    auto field=loadField(argv[1],argv[2]);
    vector<V> data(W*H);
    parallel(W*H,[&](int i){
        data[i]=solve(field,track(i/W,(i%W+.5f)/W),i+76241,S);
    });
    int high=0;
    FILE *f=fopen(argv[3],"wb");if(!f)return 3;
    fprintf(f,"P6\n%d %d\n255\n",W,H);
    for(auto &p:data){
        const auto quant=[&](float v){
            const int q=lroundf(sqrtf(v)*510);
            high+=q>255;
            int n=clamp(q,0,255);
            fputc(n,f);
            return n*n/(510.f*510.f);
        };
        p={quant(p.x),quant(p.y),quant(p.z)};
    }
    fclose(f);printf("%d tracks %d samples, %d clipped channels\n",H,S,high);
    if(argc>5)verify(field,data);
}
