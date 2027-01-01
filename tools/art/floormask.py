# usage: floormask.py [names...]   e.g. floormask.py s3eu1d s2bg1d      (writes web/assets/<name>m.webp)
# 地板換色遮罩 (2026-12-28): which pixels of a deep background (<bg>d.webp, world 960|1440 × 920) are the floor, so 🎨 地板顏色
# recolours the whole floor up to the wall line and nothing else (index.html floorTint). Before this the game guessed the floor
# from colour alone and faded in under the wall, so the strip along the wall, the floor past the pillars and the gold
# reflections kept the old colour (Chuck 2026-12-28).
# A pixel is floor when it is below the wall line, near the floor's own main colour (rugs, stone, grass are other colours),
# connected to the floor at the bottom of the picture, and not inside one of the cut-outs below (side walls, the courtyard).
# The mask is grey 0-255 at half size; the game scales it up.
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', 'web', 'assets')
WALL = 476 # world y of the wall line (deepfloor.py pastes the original wall back above 478)
# cut-outs in world units: polygons [(x, y), ...] that are not floor even if they look like it
CUT = {
  's2bg1d': [[(700, 470), (1440, 470), (1440, 920), (700, 920)]],                  # the stone courtyard
  'bg2d': [[(0, 470), (150, 470), (0, 810)]],                                        # the stair rail down to 1F (same wood as the floor)
  's2bg2d': [[(0, 470), (155, 470), (0, 725)], [(1285, 470), (1440, 470), (1440, 730), (1415, 730)]],
  # the rugs (deepfloor.py RUG): same wood hue as the planks, so they are cut out by shape; ('e', cx, cy, rx, ry) is an ellipse
  's3eu2d': [('e', 720, 650, 410, 100)],
  's3bg2d': [[(490, 574), (930, 574), (1048, 720), (406, 720)]],
  's3eu5d': [[(380, 508), (1070, 508), (1148, 722), (284, 722)]],
  's3bg5d': [[(444, 576), (996, 576), (1088, 714), (346, 714)], [(1310, 470), (1440, 470), (1440, 780), (1310, 780)]], # + the red stair rail

  's3eu6d': [[(432, 486), (1010, 486), (1150, 610), (336, 610)]],
  's3bg6d': [[(474, 498), (966, 498), (986, 604), (432, 604)], [(0, 470), (150, 470), (150, 800), (0, 800)], [(1310, 470), (1440, 470), (1440, 800), (1310, 800)]],
  's3bg3d': [[(0, 470), (200, 470), (0, 560)], [(700, 450), (960, 450), (960, 590)]], # the staff room's side walls
  's3eu3d': [[(0, 470), (195, 470), (0, 535)], [(700, 450), (960, 450), (960, 580)]],
}
NONE = {'s2bg4d', 's1bg4d', 's3bg4d', 's4bg4d', 's5bg4d', 's6bg4d'}
ALL = {'s5bg1d'} # the beach house's sun-bleached grey planks have almost no colour: the whole floor below the wall line # the rooftop garden: terrace tiles, not a wooden floor
def hsv(im):
  r, g, b = im[..., 0], im[..., 1], im[..., 2]; mx = im.max(2); mn = im.min(2); d = mx - mn
  hue = np.zeros_like(mx); m = d > 0
  rr = (mx == r) & m; gg = (mx == g) & m & ~rr; bb = m & ~rr & ~gg
  hue[rr] = ((g - b)[rr] / d[rr]) % 6; hue[gg] = (b - r)[gg] / d[gg] + 2; hue[bb] = (r - g)[bb] / d[bb] + 4
  return hue * 60, np.where(mx > 0, d / np.maximum(mx, 1), 0), mx
def mask(name):
  src = Image.open(os.path.join(A, name + '.webp')).convert('RGB'); w, h = src.size
  if name in NONE: return Image.new('L', (w // 2, h // 2), 0)
  im = np.asarray(src.resize((w // 2, h // 2), Image.LANCZOS)).astype(np.float32); h, w = im.shape[:2]; s = h / 920
  hue, sat, val = hsv(im)
  reg = np.broadcast_to(np.arange(h)[:, None] >= WALL * s, (h, w))
  hist, _ = np.histogram(hue[reg & (sat > .15)], bins=72, range=(0, 360)); hist = hist + .5 * (np.roll(hist, 1) + np.roll(hist, -1))
  mode = hist.argmax() * 5 + 2.5
  dh = np.abs(hue - mode); dh = np.minimum(dh, 360 - dh)
  near = np.clip(1 - np.maximum(0, dh - 22) / 14, 0, 1) # same wood: within ~22° of the main colour, fading out by 36°
  # how colourful this floor's planks are: the rug, railings and stair rails in a paler shade of the same hue stay as painted
  med = np.median(sat[reg & (near > .9) & (sat > .1)]) if (reg & (near > .9) & (sat > .1)).any() else .3
  lo = np.where(val < 110, .3, .4) * med # dark planks have less colour
  m = near * np.clip((sat - lo) / (.1 * med), 0, 1) * reg
  P = 8; solid = ndimage.binary_closing(np.pad(m > .5, P, mode='edge'), structure=np.ones((9, 9)))[P:-P, P:-P] # padded: no closing loss at the picture's edges
  solid = ndimage.binary_fill_holes(solid | ~reg) & reg
  lab, n = ndimage.label(solid); keep = np.unique(lab[-3:, :]); keep = keep[keep > 0]
  floor = np.isin(lab, keep)
  if name in ALL: m = reg.astype(np.float32)
  else: m = np.where(floor, m, 0) # pale gloss stays a gloss; rugs and railings in other colours stay as painted
  if name in CUT:
    from PIL import ImageDraw
    cut = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(cut); ws = w / (960 if w * 2 <= 1920 else 1440)
    for poly in CUT[name]:
      if poly[0] == 'e': _, cx, cy, rx, ry = poly; dr.ellipse([(cx - rx) * ws, (cy - ry) * s, (cx + rx) * ws, (cy + ry) * s], fill=255)
      else: dr.polygon([(x * ws, y * s) for x, y in poly], fill=255)
    m = m * (np.asarray(cut) < 128)
  out = Image.fromarray(np.clip(m * 255, 0, 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(1))
  return out
if __name__ == '__main__':
  names = sys.argv[1:] or sorted(f[:-5] for f in os.listdir(A) if f.endswith('d.webp') and (f.startswith('bg') or f.startswith('s')) and f[:-6].replace('bg', '').replace('eu', '').replace('s', '').isdigit())
  for n in names:
    mask(n).save(os.path.join(A, n + 'm.webp'), lossless=True, quality=100); print(n)
