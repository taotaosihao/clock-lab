"""Fade the soft shadow out towards the picture edge and save WebP for the page: finish.py render.png out.webp"""
import sys,numpy as np
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float); h,w=a.shape[:2]; y,x=np.mgrid[0:h,0:w]; u=np.minimum(x,w-1-x)/w; v=np.minimum(y,h-1-y)/h
m=np.clip(u/.05,0,1)*np.clip(v/.09,0,1); m=m*m*(3-2*m); al=a[...,3]/255; soft=np.clip((.985-al)/.03,0,1); al=al*(1-soft)+soft*np.clip(al-.05,0,1)*m # only half-transparent shadow is faded, solid parts stay
a[...,3]=al*255; Image.fromarray(a.round().astype('uint8')).save(sys.argv[2],quality=86,alpha_quality=90,method=6)
