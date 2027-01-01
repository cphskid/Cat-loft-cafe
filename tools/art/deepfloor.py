# usage: deepfloor.py <workdir> [names...]   e.g. deepfloor.py /tmp/deep s2bg1 s3eu2
# 加深地板 (2026-12-26): repaints the floor of each painted background as a deep floor that comes toward the viewer.
# The game draws a floor's logic band (y 478-600 of 600) from the back line down to y 920 (index.html DEEP_H), so the deep
# background is the same width and 920/600 as tall: <name>d.webp. The wall (everything above the floor line, y < 478) is the
# original painting pasted back on top, so doors, stairs and counters stay exactly where the game expects them.
import subprocess, sys, os, concurrent.futures as cf
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', 'web', 'assets')
WD = sys.argv[1]; os.makedirs(WD, exist_ok=True)
NAMES = sys.argv[2:] or ['bg1', 'bg2', 'bg3', 's2bg1', 's2bg2', 's2bg4', 's3bg1', 's3bg2', 's3bg3', 's3bg5', 's3bg6', 's3eu1', 's3eu2', 's3eu3', 's3eu5', 's3eu6', 's4bg1']
FLOOR, DEEP_H, H = 478, 920, 600
BASE = ("This is a background painting of a 2D side-view cafe game (hand-drawn watercolor, soft warm light, thin brown ink outlines). The bottom part is blank. "
        "Repaint the WHOLE floor, including the floor already shown under the wall, as ONE continuous deep floor seen from slightly above: the far edge meets the base "
        "of the wall exactly where it is now, the near edge is the bottom of the image. Same floor material and colour as now ({mat}), the planks or tiles running from the wall "
        "toward the viewer in gentle one-point perspective (narrow near the wall, wider near the bottom), soft light patches from the windows, light watercolor texture. "
        "Keep the wall and everything standing against it (stairs, doors, elevator, counters, cabinets, sofas, plants, windows, lanterns, pillars) exactly as it is, same position and size. "
        "{stairs}"
        "{extra}No people, cats, tables, floor cushions, poufs, text or other new furniture on the floor.")
RUG = "Keep the rug: one similar rug lying flat in the middle of the new floor, seen in perspective. "
CFG = {
  'bg1': ('warm honey wood planks', ''), 'bg2': ('warm honey wood planks', 'Remove the round rug and its cushions. '), 'bg3': ('warm honey wood planks', 'Remove the two round floor poufs. '),
  's2bg1': ('warm honey wood planks on the left, grey stone paving in the open courtyard on the right',
            'On the right, the open courtyard keeps its stone paving: the border between the wooden floor and the courtyard paving stays at the same left-right position and runs straight toward the viewer; the low picket fence with flowers stays along the back of the courtyard. '),
  's2bg2': ('warm honey wood planks', 'Remove the round rug and its cushions. '),
  's2bg4': ('pale beige square terrace tiles of a rooftop garden', 'This is an open rooftop under the sky; keep the tap and watering can, the wooden pergola and the small door. '),
  's3bg1': ('dark polished wood planks', ''), 's3bg2': ('dark red-brown polished wood planks', RUG), 's3bg3': ('dark polished wood planks', 'Remove the two red floor poufs. '),
  's3bg5': ('dark polished wood planks', RUG), 's3bg6': ('dark polished wood planks', RUG),
  's3eu1': ('polished wood parquet', ''), 's3eu2': ('polished wood parquet', RUG), 's3eu3': ('polished wood parquet', 'Remove any floor cushions or poufs. '),
  's3eu5': ('polished wood parquet', RUG), 's3eu6': ('polished wood parquet', RUG), 's4bg1': ('light honey wood planks', 'This shop has only one floor: there is NO staircase, no stairwell and no railing anywhere; the right side of the floor is just plain floor in front of the wood-panelled wall. '),
  # 海邊小屋 / 山上茶屋 (2026-12-26): one-floor shops repainted from s4bg1
  's5bg1': ('pale whitewashed driftwood planks', 'This shop has only one floor: there is NO staircase, no stairwell and no railing anywhere; the right side of the floor is just plain floor in front of the wood-panelled wall. '),
  's6bg1': ('warm honey wood planks', 'This shop has only one floor: there is NO staircase, no stairwell and no railing anywhere; the right side of the floor is just plain floor in front of the wood-panelled wall. '),
  # 每家店的菜園 (2027-01-01): gardens repainted from s2bg4
  's1bg4': ('warm wooden deck boards of a rooftop', 'This is an open-air garden under the sky; keep the tap and watering can, the wooden pergola and the small door. '),
  's3bg4': ('grey stone paving of a palace rooftop terrace', 'This is an open-air garden under the sky; keep the tap and watering can, the wooden pergola and the small door. '),
  's4bg4': ('grey cement ground of a back-alley yard with a few loose red bricks', 'This is an open-air garden under the sky; keep the tap and watering can, the wooden pergola and the small door. '),
  's5bg4': ('pale sun-bleached wooden boardwalk planks', 'This is an open-air garden under the sky; keep the tap and watering can, the wooden pergola and the small door. '),
  's6bg4': ('flat packed earth with stone slabs', 'This is an open-air garden under the sky; keep the tap and watering can, the wooden pergola and the small door. '),
}
ONE_FLOOR = {'s4bg1', 's5bg1', 's6bg1', 's1bg4', 's3bg4', 's4bg4', 's5bg4', 's6bg4'}
def run(n):
    out = os.path.join(A, n + 'd.webp'); raw = os.path.join(WD, n + '_raw.png')
    bg = Image.open(os.path.join(A, n + '.webp')).convert('RGB'); w, h = bg.size; k = h / H  # px per world unit
    full = round(DEEP_H * k)
    wide = w / h > 2
    aspect, ar = ('21:9', 21 / 9) if wide else ('4:3', 4 / 3)
    ih = round(w / ar); top = full - ih  # the part of the deep picture the model sees: from `top` down to the bottom
    if not os.path.exists(raw):
        src = Image.new('RGB', (w, ih), (236, 226, 210)); src.paste(bg.crop((0, top, w, round(FLOOR * k))), (0, 0)); inp = os.path.join(WD, n + '_in.png'); src.save(inp)
        mat, extra = CFG[n]
        subprocess.run(['python3', os.path.join(HERE, 'gen2.py'), raw, aspect, BASE.format(mat=mat, extra=extra, stairs='' if n in ONE_FLOOR else 'Any staircase opening or railing at the sides of the floor continues straight down along that side to the bottom edge. '), inp], capture_output=True, text=True)
        if not os.path.exists(raw): return n, 'FAIL'
    gen = Image.open(raw).convert('RGB').resize((w, ih), Image.LANCZOS)
    pic = Image.new('RGB', (w, full)); pic.paste(gen, (0, top)); pic.paste(bg.crop((0, 0, w, round(FLOOR * k))), (0, 0))
    pic.save(out, quality=84); return n, f'ok {pic.size}'
with cf.ThreadPoolExecutor(5) as ex:
    for res in ex.map(run, NAMES): print(*res, flush=True)
