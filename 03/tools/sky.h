// Scene-linear daylight. The same panorama is developed in environment.py
// for diffuse light and in a higher resolution for the visible landscape.
// This is a weather model with a user-selected transmission, not a fitted
// radiometric calibration of the room.
struct Weather {
    float slope, gain, transmission, diffusion, radius;
    float neutralAir=0,neutralGround=0,groundLift=0;
    V balance={1,1,1};
};
constexpr Weather thinCloud={-.68f,6.5f,.052f,.263f,.027f};

constexpr Weather afternoon={-.694f,7.1f,.039f,.267f,.032f,
                             .23f,.68f,.43f,{1.052f,1.003f,.921f}};

struct Sky {
    static constexpr int W=128,H=64;
    bool enabled=false;
    V table[W*H],sun,energy,right,up;
    float rotation,radius;
    void load(Weather w=afternoon,const char *filename="03/tools/alps.bin"){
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
        energy=w.balance*integral*(w.gain*w.transmission/pi);
        V haze=integral*(sun.y*w.diffusion/pi);
        for(int y=0;y<H;y++){
            float h=cosf((y+.5f)*pi/H);
            float rim=clamp(5.f*h+.44f,0.f,1.f);
            V bounce={.183f,.203f,.145f};
            bounce=bounce+V{1.f,1.f,1.12f}*w.groundLift;
            V fill=haze*(bounce*(1.f-rim)+V{1,1,1}*(rim*(.86667f+.2f*max(h,0.f))));
            for(int x=0;x<W;x++){
                V &c=table[y*W+x];
                float L=dot(c,{.2126f,.7152f,.0722f});
                float white=w.neutralAir*rim+w.neutralGround*(1.f-rim);
                c=(c*(1.f-white)+V{L,L,L}*white+fill)*w.balance*w.gain;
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
    V beam(V p,V n,int S,int id,float *coverage)const{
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
        if(coverage)*coverage=sum/K;
        return energy*(sum/K);
    }
} sky;

// Most vertices never see the sun. Store the camera/lighting transform
// and run-length encoded cosine integrals in a single sidecar. The colour
// cache still uses one aligned RGBA byte group per vertex.
void saveSky(string vertices,const vector<float>& solar){
    auto p=vertices.find_last_of("/\\");
    string path=vertices.substr(0,p+1)+"sun.bin";
    FILE *dst=fopen(path.c_str(),"wb");
    if(!dst)exit(4);
    uint32_t count=solar.size();
    fwrite(&count,4,1,dst);
    fwrite(&sky.rotation,4,1,dst);
    fwrite(&sky.sun,12,1,dst);
    fwrite(&sky.energy,12,1,dst);
    fwrite(&sky.radius,4,1,dst);
    vector<unsigned char> v(count);
    for(size_t i=0;i<v.size();i++)v[i]=clamp(int(solar[i]*255.f+.5f),0,255);
    size_t j=0;
    while(j<count){
        size_t a=j;
        while(j<count&&v[j]==0&&j-a<65535)j++;
        uint16_t black=j-a;
        a=j;
        while(j<count&&v[j]!=0&&j-a<65535)j++;
        uint16_t raw=j-a;
        fwrite(&black,sizeof black,1,dst);
        fwrite(&raw,sizeof raw,1,dst);
        if(raw)fwrite(&v[a],1,raw,dst);
    }
    // The same diffuse radiance is used when looking out through glass
    // from a reflection or probe. 8-bit log encoding covers [0,64).
    for(auto c:sky.table)for(int k=0;k<3;k++)
        fputc(clamp(int(.5f+255.f/11.f*log2f(1.f+32.f*c[k])),0,255),dst);
    if(ferror(dst)||fclose(dst))exit(4);
}
