"""Normalised linear G at concentric rings on two differently sampled receivers."""
from PIL import Image
from pathlib import Path
import math, statistics
base=Path(__file__).resolve().parents[1]/'light'
top=Image.open(base/'wide.webp')
atlas=Image.open(base/'cabinet.webp')
def lookup(tex,x,y):
    i,j=math.floor(x),math.floor(y)
    return sum((1-abs(i+a-x))*(1-abs(j+b-y))*tex.getpixel((i+a,j+b))[1]/255
               for a in (0,1) for b in (0,1))**2*4
def compare(x,z,spacing,offset,radii):
    for r in radii:
        a,b=[],[]
        for d in range(360):
            t=math.radians(d)
            u,v=r*math.cos(t),r*math.sin(t)
            a.append(lookup(top,(u+x+1020)/1460*top.width-.5,(v+z+1740)/800*top.height-.5))
            b.append(lookup(atlas,u/spacing+319.5+offset,v/spacing+1856+319.5))
        print(r,round(statistics.mean(a),6),round(statistics.mean(b),6))
compare(150,-1390,.196,0,[54.5,55,55.5,56,56.5,57,58,59,61])
compare(-830,-1420,.272,640,[74,75,76,77,78,79,80,81,83])
