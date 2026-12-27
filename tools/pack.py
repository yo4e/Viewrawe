"""Run from a scratch folder containing the CC0 source files. See SOURCES.md."""
import numpy as np
from pathlib import Path
from PIL import Image
out=Path(__file__).resolve().parents[1]/'assets'
for name,key,contrast in [('american_walnut_veneer','grain',2.0),('old_wooden_floor_01','boards',1.05),('plastered_wall_02','lime',1.2),('wood_table','timber',.8)]:
 def load(s,n):
  return np.asarray(Image.open(name+'-'+s+'.jpg').convert('RGB').resize((n,n),Image.Resampling.LANCZOS),dtype=np.float32)
 n=1024 if key=='lime' else 2048
 a=load('Diffuse',n)
 m=a.mean(axis=(0,1))
 a=(a/m-1)*contrast*185+195
 Image.fromarray(np.clip(a,0,255).astype('uint8')).save(out/(key+'.webp'),quality=88,method=4)
 n=1536 if key=='grain' else 1024
 h=load('nor_gl',n)
 r=load('Rough',n)[:,:,0]
 h[:,:,2]=np.clip(190+(r-r.mean())*1.45,0,255)
 Image.fromarray(h.astype('uint8')).save(out/(key+'-nr.webp'),quality=90,method=4)
a=Image.open('alps_field.jpg')
a.resize((4096,2048),Image.Resampling.LANCZOS).save(out/'alps.webp',quality=90)
# Tileable dyed yarn, nap and leather pore fields.
rng=np.random.default_rng(711)
N=512
y,x=np.indices((N,N))
def field(w,h):
 a=rng.normal(size=(h,w))
 from PIL import Image
 return np.asarray(Image.fromarray(a.astype('f')).resize((N,N),Image.Resampling.BICUBIC))
for key in ['cloth','velvet','paper','leather']:
 h=field(512,512)*.14
 broad=field(7,7)*4+field(64,64)*5
 if key=='cloth':
  s=np.sin(np.pi*x/4)
  t=np.sin(np.pi*y/4)
  h+=(s*s+t*t)*.48+s*t*.6
 if key=='velvet':h+=field(256,256)*.2+field(120,400)*.16
 if key=='paper':h+=field(90,512)*.16+field(512,70)*.05
 if key=='leather':
  cells=52
  dx,dy=rng.uniform(.08,.92,(2,cells,cells))
  u,v=x*cells/N,y*cells/N
  d=[]
  for i in (-1,0,1):
   for j in (-1,0,1):
    a,b=u.astype(int)+i,v.astype(int)+j
    d.append(np.hypot(u-a-dx[a%cells,b%cells],v-b-dy[a%cells,b%cells]))
  a,b=np.sort(d,axis=0)[:2]
  h+=.95*np.tanh((b-a)*4)+.38*field(48,48)
 c=np.clip(207+h*29+broad,0,255).astype('uint8')
 Image.fromarray(c).save(out/(key+'.webp'),quality=91)
 dy,dx=np.gradient(h)
 Image.fromarray(np.clip(np.dstack((128-126*dx,128+126*dy,194+37*h+broad)),0,255).astype('uint8')).save(out/(key+'-nr.webp'),quality=95)
