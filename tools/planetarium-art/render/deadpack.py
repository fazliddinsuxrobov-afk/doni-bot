import os; from PIL import Image, ImageFilter
G=os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/set/'; tot=0
for k,w in {'L':'lunokhod','K':'comet','Z':'eclipse'}.items():
    for i in range(3):
        im=Image.open(f'clip/dead_{k}_{i}.png').convert('RGB'); 
        if im.width<700: print('нет чистового',k,i); im=im.resize((720,1280),1)
        im=im.filter(ImageFilter.UnsharpMask(1.4,60,2)); p=f'{G}dead_{w}_{i}.webp'; im.save(p,quality=66,method=6); tot+=os.path.getsize(p)
print(tot//1024,'КБ')
