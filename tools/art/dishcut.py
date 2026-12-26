import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
src,n,rows,pre=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
im=Image.open(src).convert('RGB'); a=np.asarray(im).astype(int); H,W=a.shape[:2]
light=a.min(axis=2)>232
lab,k=nd.label(light)
border=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
fg=~np.isin(lab,list(border))
fg=nd.binary_opening(fg,iterations=1); fg=nd.binary_fill_holes(fg)
grp,m=nd.label(nd.binary_dilation(fg,iterations=14))
areas=nd.sum(fg,grp,range(1,m+1)); order=np.argsort(areas)[::-1][:n]
boxes=[]
for i in order:
    ys,xs=np.where((grp==i+1)&fg)
    boxes.append((int((ys.min()+ys.max())/2/(H/rows)),xs.min(),ys.min(),xs.max(),ys.max(),i))
boxes.sort()
alpha=Image.fromarray((fg*255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
rgba=im.copy(); rgba.putalpha(alpha)
mask=np.zeros_like(fg)
for j,(r,x0,y0,x1,y1,i) in enumerate(boxes):
    sel=Image.fromarray((((grp==i+1)&fg)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
    t=im.copy(); t.putalpha(sel)
    t.crop((x0-4,y0-4,x1+5,y1+5)).save(f'{pre}_{j}.png'); print(j,r,x1-x0,y1-y0)
