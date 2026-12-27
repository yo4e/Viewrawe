#pragma once
// Indirect paths only. On the desk a small fraction of the hemisphere
// sees the bright inner wall of the enamelled shade. Allocate part of the
// existing paths to a rectangle over the tilted mouth of the actual shade.
// It is a probability distribution, NOT a light source or a visibility test.
struct Mouth {
    static constexpr float w=.248f,h=.134f;
    const V axis={0.f,cosf(.143f),-sinf(.143f)},across={0.f,-axis.z,axis.y};
    V d;
    float projected=0;
    int count=0;
    Mouth(V p,V n,int total,float mode):d(tube::centre-axis*.047f-p){
        if(mode==0||total<6)return;
        float gap=dot(d,axis),cosine=dot(d,n),rr=dot(d,d);
        if(gap<.027f||cosine<=0||rr>4.f)return;
        projected=w*h*gap;
        float omega=cosine*projected/(pi*rr*rr);
        float share=min(.36f,mode*omega/(1.f+mode*omega));
        count=min(total-2,int(total*share+.5f));
    }
    float density(V direction)const{
        float height=dot(direction,axis);
        if(height<=1.e-7f)return 0;
        float r=dot(d,axis)/height;
        V hit=direction*r-d;
        if(fabsf(hit.x)>.5f*w||fabsf(dot(hit,across))>.5f*h)return 0;
        return pi*r*r*r/projected;
    }
    V aim(float u,float v)const{
        return unit(d+V{w*(u-.5f),0,0}+across*(h*(v-.5f)));
    }
};
