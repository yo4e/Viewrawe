"""Compare high-pass luminance at points 47.3 mm apart. Uses PNG captures."""
import subprocess, sys, json, math
from PIL import Image, ImageFilter
points=json.loads(subprocess.check_output(['node','03/tools/repetition.mjs']))
for name in sys.argv[1:]:
    im=Image.open(name).convert('L')
    assert im.size==(1408,880)
    im2=im.filter(ImageFilter.GaussianBlur(radius=3))
    v,w=im.load(),im2.load()
    def detail(x,y):
        i,j=int(x),int(y)
        return sum((1-abs(i+a-x))*(1-abs(j+b-y))*(v[i+a,j+b]-w[i+a,j+b]) for a in (0,1) for b in (0,1))
    data=[(detail(x,y),detail(u,t)) for x,y,u,t in points]
    n=len(data)
    m=sum(t[0] for t in data)/n
    p=sum(t[1] for t in data)/n
    a=sum((x-m)**2 for x,y in data)
    b=sum((y-p)**2 for x,y in data)
    print(name,n,round(sum((x-m)*(y-p) for x,y in data)/math.sqrt(a*b),6))
