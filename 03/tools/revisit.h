#pragma once
// Local support is used only to *request new rays*, never to clamp a value.
// In particular a thin caster can legitimately have a different brightness
// from every point around it. Its new estimate stays at the original point.
struct Selection {
    int votes=1;float factor=.012f;
    bool operator()(int w,int h,int i,const vector<float>& depth,const vector<V>& image) const {
        if(depth[i]<0)return false;
        int q=i/w,p=i%w,similar=0,valid=0;
        V c=image[i];
        for(int y=max(0,q-1);y<=min(q+1,h-1);y++)for(int x=max(0,p-1);x<=min(p+1,w-1);x++){
            int j=y*w+x;
            if(i==j||depth[j]<0||fabsf(depth[j]-depth[i])>.00049f)continue;
            V a=image[j];
            float average=.5f*(c.y+a.y);
            float bound=factor*factor*(.035f+average)*(1.f+average);
            if(signalPower(a-c)<bound&&++similar>votes)return false;
            valid++;
        }
        return valid>=4;
    }
};
template<class F>
int revisit(int W,int H,int level,int S,const vector<float>& depth,vector<float>& variance,
            vector<V>& data,vector<float>& attribute,Selection choose,F more,bool twice=true){
    auto pilot=data;
    auto coverage=attribute;
    filterReceiver(W,H,level,S,depth,variance,pilot,coverage);
    atomic<int> count=0;
    parallel(W*H,[&](int i){
        if(!choose(W,H,i,depth,pilot))return;
        ++count;
        auto fresh=more(i);
        variance[i]=fresh.variance;
        data[i]=fresh.rgb;
        attribute[i]=fresh.auxiliary;
    });
    if(twice)filterReceiver(W,H,level,S,depth,variance,data,attribute);
    else {
        for(int i=0;i<W*H;i++)if(depth[i]>=0&&!choose(W,H,i,depth,pilot)){
            data[i]=pilot[i];attribute[i]=coverage[i];
        }
    }
    return count;
}
