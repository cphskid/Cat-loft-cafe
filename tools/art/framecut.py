# usage: python3 tools/art/framecut.py leaf bean ... — cuts raw_<id>.png (Gemini, white background) into frame_<id>.png: inside and outside of the ring made transparent,
# scaled so the hole matches frame_cny, with 70 px of room on every side (CSS .avatar .frm.big). Then resize to 372x346 webp.
import numpy as np, sys
from PIL import Image
from scipy import ndimage as nd
def hole(a, thr):  # a: alpha-ish bool background mask; return inner component through center
    lab,_=nd.label(a); h,w=a.shape; c=lab[h//2,w//2]; return lab==c, lab
cny=np.array(Image.open('web/assets/frame_cny.webp').convert('RGBA'))
bg=cny[...,3]<40; inn,_=hole(bg,0); ys,xs=np.where(inn)
H0,W0=cny.shape[:2]; ref=((xs.min()+xs.max())/2/W0,(ys.min()+ys.max())/2/H0,(xs.max()-xs.min())/W0,(ys.max()-ys.min())/W0)
print('cny',W0,H0,ref)
OW,OH=480,438; P=70
for k in sys.argv[1:]:
    im=np.array(Image.open(f'raw_{k}.png').convert('RGB')).astype(np.int16)
    mn=im.min(2); white=mn>232
    lab,_=nd.label(white); h,w=white.shape
    inner=lab==lab[h//2,w//2]
    outer=np.isin(lab,np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]]))) & white
    bgm=inner|outer
    ys,xs=np.where(inner); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; d=(xs.max()-xs.min()+ys.max()-ys.min())/2
    dist=nd.distance_transform_edt(~bgm)
    soft=np.clip((255-mn)/(255-200),0,1)*255
    alpha=np.where(bgm,0,np.where(dist<5,np.maximum(soft,dist/5*255*0),255)).astype(np.uint8)
    alpha=np.where((~bgm)&(dist<5),np.clip(soft,0,255),alpha).astype(np.uint8)
    rgba=np.dstack([im.astype(np.uint8),alpha])
    s=(ref[2]*OW)/d  # scale so hole width matches
    img=Image.fromarray(rgba,'RGBA').resize((round(w*s),round(h*s)),Image.LANCZOS)
    ox=ref[0]*OW-cx*s; oy=ref[1]*OH-cy*s
    out=Image.new("RGBA",(OW+2*P,OH+2*P)); out.paste(img,(round(ox)+P,round(oy)+P),img)
    # how much got cut
    A=np.array(img)[...,3]>20; yy,xx=np.where(A); print(k,'content bbox in out', xx.min()+ox, yy.min()+oy, xx.max()+ox, yy.max()+oy)
    out.save(f'frame_{k}.png')
