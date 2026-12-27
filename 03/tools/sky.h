// Scene-linear daylight. The same panorama is developed in environment.py
// for diffuse light and in a higher resolution for the visible landscape.
// This is a weather model with a user-selected transmission, not a fitted
// radiometric calibration of the room.
struct Weather {
    float slope, gain, transmission, diffusion, radius;
};
constexpr Weather thinCloud={-.68f,6.5f,.052f,.263f,.027f};

struct Sky {
    static constexpr int W=128,H=64;
    bool enabled=false;
    V table[W*H],sun,energy,right,up;
    float rotation,radius;
    void load(Weather w=thinCloud,const char *filename="03/tools/alps.bin"){
        FILE *src=fopen(filename,"rb");
        if(!src){fprintf(stderr,"Cannot find %s\n",filename);exit(4);}
        float source[5];
        if(fread(source,sizeof(float),5,src)!=5||
           fread(table,sizeof(V),W*H,src)!=W*H||fgetc(src)!=EOF)exit(4);
        fclose(src);
        float lon=source[0],lat=source[1];
        rotation=atan2f(-1.f,w.slope)-lon;
        radius=w.radius;
        sun=unit(V{w.slope,tanf(lat)*sqrtf(1.f+w.slope*w.slope),-1.f});
        right=unit(cross(sun,{0,1,0}));up=cross(right,sun);
        V integral={source[2],source[3],source[4]};
        // Portion that travels in a small cone. Scatter another
        // fraction into the upper hemisphere and absorb the rest.
        energy=integral*(w.gain*w.transmission/pi);
        V haze=integral*(sun.y*w.diffusion/pi);
        for(int y=0;y<H;y++){
            float h=cosf((y+.5f)*pi/H);
            float rim=clamp(5.f*h+.44f,0.f,1.f);
            V bounce={.183f,.203f,.145f};
            V fill=haze*(bounce*(1.f-rim)+V{1,1,1}*(rim*(.86667f+.2f*max(h,0.f))));
            for(int x=0;x<W;x++){
                V &c=table[y*W+x];
                c=(c+fill)*w.gain;
            }
        }
        enabled=true;
    }
    V light(V d)const{
        const float x=((atan2f(d.z,d.x)-rotation)*(.5f/pi)+1.5f)*W-.5f;
        const float y=clamp((.5f-atan2f(d.y,sqrtf(d.x*d.x+d.z*d.z))/pi)*H-.5f,0.f,H-1.001f);
        const int i=int(x)&(W-1),j=int(y)*W,k=(i+1)&(W-1);
        const float u=frac(x),v=frac(y);
        return (table[j+i]*(1.f-u)+table[j+k]*u)*(1.f-v)+
               (table[j+W+i]*(1.f-u)+table[j+W+k]*u)*v;
    }
    V beam(V p,V n,int S,int id)const{
        if(p.z<=-1.978f||dot(n,sun)<-radius||energy.y<=0)return {};
        const float z=p.z+2.082f;
        V q=p+sun*(z/-sun.z);
        const float padding=radius*z*(1.f+fabsf(sun.y/sun.z)+fabsf(sun.x/sun.z))/(-sun.z-radius);
        if(q.x<-.81f-padding||q.x>.51f+padding||q.y<1.15f-padding||q.y>2.14f+padding)return {};
        const int K=max(8,S/3);
        const float phase=scramble(id+43),e=scramble(id+58);
        float sum=0;
        for(int i=0;i<K;i++){
            float a=2*pi*frac(phase+.618034f*i);
            float r=radius*sqrtf((i+e)/K);
            V d=unit(sun+(right*cosf(a)+up*sinf(a))*r);
            const float t=z/-d.z;
            V b=p+d*t;
            if(b.x<-.81f||b.x>.51f||b.y<1.15f||b.y>2.14f)continue;
            float cosine=dot(n,d);
            if(cosine>0 && ray<true>(p,d,t).i<0)sum+=cosine;
        }
        return energy*(sum/K);
    }
} sky;
