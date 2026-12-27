# потёртость букв и упаковка кадров меню
import os, numpy as np, sys; from PIL import Image, ImageFilter, ImageDraw, ImageEnhance; import random
G=os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/'; r=np.random.default_rng(4); R=random.Random(4); w,h=840,420
def n(k): return np.asarray(Image.fromarray((r.random((h//k+2,w//k+2))*255).astype(np.uint8)).resize((w,h),3),np.float32)/255
m=n(1)*.3+n(2)*.3+n(5)*.25+n(22)*.35; a=np.clip((m-.40)*5.2,0,1); im=Image.fromarray((a*255).astype(np.uint8)); d=ImageDraw.Draw(im)
for _ in range(60): x,y=R.uniform(0,w),R.uniform(0,h); L=R.uniform(12,90); d.line((x,y,x+L*R.uniform(-.2,1),y+L*R.uniform(-.35,.35)),fill=R.choice((0,40,90)),width=1)
o=Image.new('RGBA',(w,h),(255,255,255,0)); o.putalpha(im.point(lambda v:int(70+v*.725))); o.resize((420,210),1).save(G+'ui/worn.webp',quality=40,alpha_quality=40,method=6)
import os
for i in range(3):
    p=f'clip/menu_{i}.png'
    if Image.open(p).size[0]!=864: print(i,'ещё нет'); continue
    m=ImageEnhance.Color(Image.open(p).convert('RGB')).enhance(.72); a=np.asarray(m,np.float32)/255; yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]; v=1-.55*np.clip((((xx/a.shape[1]-.55)/.75)**2+((yy/a.shape[0]-.42)/.78)**2),0,1); a=np.clip(a*v[...,None]*(.98,1.0,.97),0,1)**1.06; Image.fromarray((a*255).astype(np.uint8)).save(G+f'set/front_{i}.webp',quality=74,method=6); print(i,os.path.getsize(G+f'set/front_{i}.webp'))
print('worn',os.path.getsize(G+'ui/worn.webp'))
