# рельеф всех рисунков одним маленьким листом: светлое ближе, тёмное дальше
import os, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
S=os.path.dirname(os.path.abspath(__file__)) + '/'; R=os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/'
src={'L':(S+'rig/L.png',(90,135)),'K':(S+'rig/K.png',(135,90)),'Z':(S+'rig/Z.png',(68,130)),'s_lunokhod_on':(None,(72,128)),'s_kometa_1':(None,(72,128)),'s_zatmenie_1':(None,(72,128))}
W=Image.new('L',(sum(v[1][0] for v in src.values()),135)); x=0
for n,(p,(w,h)) in src.items():
    d=np.load(f'{S}depth/{n}.npy')
    if p:
        m=np.asarray(Image.open(p).convert('RGBA').getchannel('A'))>110; i=distance_transform_edt(~m,return_distances=False,return_indices=True); d=d[i[0],i[1]]
    H0,W0=d.shape
    if n=='s_zatmenie_1':  # внутри лица провал: звёзды далеко, края близко
        yy,xx=np.mgrid[0:H0,0:W0]; xx=xx*720/W0; yy=yy*1280/H0; r=np.hypot((xx-405+(yy-600)*.12)/215,(yy-590)/345); d=d*np.clip((r-.8)/.25,0,1)+0.0*(r<1)
    d=gaussian_filter(d,max(W0/w,1)*0.8); im=Image.fromarray((np.clip(d,0,1)*255).astype(np.uint8)).resize((w,h),Image.BOX); W.paste(im,(x,0)); print(n,x,w,h); x+=w
W.save(R+'relief.webp',lossless=True,quality=100,method=6); import os; print(W.size,os.path.getsize(R+'relief.webp')); W.resize((W.width*3,W.height*3)).save(S+'depth/relief.png')
