# грязь для персонажей, бесшовная плитка: красный — слизь (толщина), зелёный — ржавчина, синий — мелкая сыпь
import numpy as np, os
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt
N=512; r=np.random.default_rng(12)
def per(sig,p=1):
    o=0
    for s,a in sig: g=gaussian_filter(r.standard_normal((N,N)),s,mode='wrap'); o=o+a*g/g.std()
    return (o-o.min())/(o.max()-o.min())
a=per([((14,20),1),(7,.45),(3,.16)]); m=a>np.quantile(a,.70)
# от нижнего края каждого пятна вниз тянутся потёки разной длины и толщины
xs=np.arange(N); out=m.copy()
for _ in range(330):
    x=r.integers(N); col=np.where(m[:,x]&~np.roll(m[:,x],-1))[0]
    if not len(col): continue
    y=r.choice(col); L=int(r.gamma(2.0,24)); w=r.uniform(1.5,5.5)
    for i in range(-6,L):
        k=w*(1.0-.45*i/max(L,1)) if i<L-5 else w*1.05*np.sqrt(max(0,1-((i-L+5)/5)**2)); d=np.arange(-8,9); q=np.abs(d)<=k; out[(y+i)%N,(x+d[q]+int(1.4*np.sin(i*.12+x)))%N]=True
big=np.tile(out,(3,3)); h=distance_transform_edt(big)[N:2*N,N:2*N]; hh=np.clip(h/9,0,1)**.55; hh=gaussian_filter(hh,1.1,mode='wrap'); R=np.where(hh>.02,.25+.75*hh,hh*8*.25)
G=per([(26,1),(10,.6),(3,.4),(1,.2)]); G=np.clip((G-.42)/.28,0,1); B=per([(1.1,1),(3,.5)])
Image.fromarray((np.stack([R,G,B],-1)*255).clip(0,255).astype(np.uint8)).save('grime.png'); D=os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/grime.webp'; Image.open('grime.png').save(D,quality=82,method=6); print(os.path.getsize(D))
