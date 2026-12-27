#pragma once
// Joint spatial filtering for static receivers. Two independent scrambled
// estimates at the same location give a noisy estimate of variance at
// that pixel. Pool the variance, not the radiance, across abrupt transitions.
inline float signalPower(V v){return dot(v,v)*(1.f/3);}
template<class F>
inline void neighbours(int W,int H,int i,int k,F fn){
    const int y=i/W,x=i%W;
    for(int b=-2;b<=2;b++){
        const int Y=y+b*k;
        if(Y<0||Y>=H)continue;
        for(int a=-2;a<=2;a++){
            const int X=x+a*k;
            if(X>=0&&X<W)fn(Y*W+X,a,b);
        }
    }
}

void filterReceiver(int W,int H,int level,int S,const vector<float>& depth,
                    const vector<float>& variance,vector<V>& data,vector<float>& attribute){
    int size=W*H;
    vector<V> tmp(size),guide(size);
    vector<float> source(size),blurred(size);
    parallel(size,[&](int i){
        if(depth[i]<0)return;
        float v=0,total=0;
        neighbours(W,H,i,1,[&](int j,int a,int b){
            if(depth[j]<0)return;
            float dz=(depth[i]-depth[j])/.001f;
            float w=expf(-.12f*(a*a+b*b)-dz*dz);
            v+=variance[j]*w;total+=w;
        });
        source[i]=v/total+2.e-8f;
    });
    // Compare a soft guide and the original signal. Both are needed:
    // using the raw samples alone tends to preserve bright singletons.
    auto pass=[&](int k,float attenuation){
        parallel(size,[&](int i){
            if(depth[i]<0)return;
            float total=0;
            V sum{};
            neighbours(W,H,i,1,[&](int j,int a,int b){
                if(abs(a)+abs(b)>1||depth[j]<0)return;
                float dz=(depth[i]-depth[j])/.0007f;
                float q=signalPower(data[i]-data[j])/(1.e-6f+source[i]+source[j]);
                float w=expf(-.26f*(a*a+b*b)-dz*dz-.14f*q);
                total+=w;sum=sum+data[j]*w;
            });
            guide[i]=sum*(1.f/total);
        });
        const float scale=clamp(1.12f+24.f/S,1.f,3.f);
        parallel(size,[&](int i){
            if(depth[i]<0)return;
            const int x=i%W,y=i/W;
            V sum{};
            float total=0,linear=0;
            neighbours(W,H,i,k,[&](int j,int a,int b){
                if(depth[j]<0)return;
                float dz=(depth[i]-depth[j])/(.0007f*k);
                if(fabsf(dz)>4.f)return;
                float v=source[i]+source[j];
                float threshold=scale*attenuation*(1.f*min(source[i],source[j])+.50f*v)+5.4e-7f;
                float d=signalPower(data[i]-data[j]);
                float g=signalPower(guide[i]-guide[j]);
                float q=max(0.f,(.13f*d+.41f*g)/threshold-.28f);
                // Look a little further along the direction of the tap.
                // Thin strips such as the pencil shadow have small local
                // differences but a strong, aligned change of irradiance.
                float slope=0;
                for(int step:{-2,2}){
                    int X=x+step*a,Y=y+step*b;
                    if(X<0||X>=W||Y<0||Y>=H)continue;
                    int at=Y*W+X;
                    if(depth[at]<0||fabsf(depth[i]-depth[at])>.0021f)continue;
                    slope=max(slope,.25f*signalPower(guide[i]-guide[at]));
                }
                q=max(q,.16f*max(0.f,slope-v*attenuation)/threshold);
                float L=.5f*(data[i].y+data[j].y);
                float limit=(S<64?.071f:.022f)*powf(L+.018f,1.42f);
                q=max(q,d/(scale*limit));
                float w=expf(-.31f*(a*a+b*b)-dz*dz-q);
                sum=sum+data[j]*w;total+=w;linear+=attribute[j]*w;
            });
            tmp[i]=sum*(1.f/total);
            blurred[i]=linear/total;
        });
        data.swap(tmp);attribute.swap(blurred);
    };
    pass(1,1.f);pass(1,.30f);if(level!=0)pass(2,.124f);
}
