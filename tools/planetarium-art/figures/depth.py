# карта глубины рисунков персонажей: где рисунок выпуклый, где уходит вглубь
import os, numpy as np, onnxruntime as ort, sys
from PIL import Image
from scipy.ndimage import gaussian_filter
R=os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/'; S=os.path.dirname(os.path.abspath(__file__)) + '/'
o=ort.SessionOptions(); o.intra_op_num_threads=2; o.inter_op_num_threads=1
s=ort.InferenceSession(S+'depth/da2s.onnx',o,providers=['CPUExecutionProvider']); inp=s.get_inputs()[0].name
def run(im):
    w,h=im.size; k=700/max(w,h); W=max(14,round(w*k/14)*14); H=max(14,round(h*k/14)*14)
    a=np.asarray(im.convert('RGB').resize((W,H),Image.LANCZOS),np.float32)/255; a=(a-[.485,.456,.406])/[.229,.224,.225]
    d=s.run(None,{inp:a.transpose(2,0,1)[None].astype(np.float32)})[0][0]; return np.asarray(Image.fromarray(d).resize((w,h),Image.BICUBIC))
def bright(im,bg,gain):
    b=Image.new('RGBA',im.size,bg); a=np.asarray(im,np.float32).copy(); a[...,:3]=np.minimum(255,(a[...,:3]/255)**.62*255*gain); b.alpha_composite(Image.fromarray(a.astype(np.uint8))); return b
jobs={'L':(S+'rig/L.png',(96,104,116,255),1.1),'K':(S+'rig/K.png',(96,104,116,255),1.1),'Z':(S+'rig/Z.png',(96,104,116,255),1.4)}
for n in ('lunokhod_on','kometa_1','zatmenie_1'): jobs['s_'+n]=(R+f'scare_{n}.webp',(0,0,0,255),1.5)
row=[]
for n,(p,bg,g) in jobs.items():
    im=Image.open(p).convert('RGBA'); al=np.asarray(im.getchannel('A'),np.float32)/255; d=run(bright(im,bg,g)); m=al>.5; lo,hi=np.percentile(d[m],[2,99]); d=np.clip((d-lo)/(hi-lo),0,1); np.save(f'{S}depth/{n}.npy',d.astype(np.float32)); print(n,im.size,lo,hi)
    v=Image.fromarray((np.where(m,d,0)*255).astype(np.uint8)); row.append(v.resize((int(v.width*560/v.height),560)))
W=Image.new('L',(sum(i.width+10 for i in row),560)); x=0
for i in row: W.paste(i,(x,0)); x+=i.width+10
W.save(S+'depth/sheet.png'); print(W.size)
