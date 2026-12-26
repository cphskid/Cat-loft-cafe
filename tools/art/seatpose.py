# usage: seatpose.py <workdir> [ids...]
# Paints the second sitting pose of every guest (c<N>_3): guests c1-c8 were painted kneeling on the floor (seiza) and the others
# sitting on an invisible chair, so each look gets the pose it lacks. The game uses kneeling on floor cushions and low tables,
# and the chair pose on sofas, beanbags and the hanging chair (index.html KNEEL_LOOKS / seatPose).
import subprocess, sys, os, concurrent.futures as cf
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', 'web', 'assets')
WD = sys.argv[1]; os.makedirs(WD, exist_ok=True)
IDS = sys.argv[2:] or [f'c{i}' for i in range(1, 34)]
KNEEL = {f'c{i}' for i in range(1, 9)}
STYLE = ("Draw in exactly the same hand-drawn watercolor storybook illustration style as the reference pictures: soft pencil outlines, gentle watercolor washes, "
         "muted warm colors, natural realistic body proportions, small simple face. NOT anime, NOT chibi. ")
CHAIR = ("Show the SAME single person as in the first reference (same face, hair, clothes, colours and any item they carry) ONCE, full body, sitting on an invisible chair "
         "in side view facing right: back upright, thighs level, knees bent at a right angle, lower legs straight down, both feet flat on the ground, hands resting on the lap, "
         "exactly like the sitting pose in the second reference. ")
KNEELP = ("Show the SAME single person as in the first reference (same face, hair, clothes, colours and any item they carry) ONCE, full body, kneeling Japanese-style (seiza) "
          "on the floor: sitting back on the heels, knees and shins on the ground, back upright, hands resting on the thighs, body turned slightly to the right, "
          "exactly like the kneeling pose in the second reference. ")
TAIL = "Plain pure white background. No chair, no cushion, no floor, no shadows, no scenery, no text, no frames, no extra people."
def sheet(ims, out):
    ims = [Image.open(os.path.join(A, n + '.webp')).convert('RGBA') for n in ims]
    H = max(i.height for i in ims); W = sum(i.width for i in ims) + 40 * (len(ims) + 1)
    s = Image.new('RGB', (W, H + 80), 'white'); x = 40
    for i in ims: s.paste(i, (x, 40 + H - i.height), i); x += i.width + 40
    s.save(out)
def run(pid):
    out = os.path.join(WD, pid + '_3.png')
    if os.path.exists(out): return pid, 'have'
    ref1 = os.path.join(WD, pid + '_ref.png'); sheet([pid + '_0', pid + '_1', pid + '_2'], ref1)
    ref2 = os.path.join(WD, pid + '_pose.png'); sheet(['c9_2'] if pid in KNEEL else ['c5_2'], ref2)
    prompt = STYLE + (CHAIR if pid in KNEEL else KNEELP) + TAIL
    raw = os.path.join(WD, pid + '_raw.png')
    r = subprocess.run(['python3', os.path.join(HERE, 'gen2.py'), raw, '1:1', prompt, ref1, ref2], capture_output=True, text=True)
    if not os.path.exists(raw): return pid, 'FAIL ' + r.stdout[-200:]
    subprocess.run(['python3', os.path.join(HERE, 'cut.py'), raw, '1', os.path.join(WD, pid + '_cut'), '235'], capture_output=True)
    cut = os.path.join(WD, pid + '_cut_0.png')
    if not os.path.exists(cut): return pid, 'CUTFAIL'
    st = Image.open(os.path.join(A, pid + '_0.webp')).height  # standing height in the game's art (300 adults, 225 children)
    im = Image.open(cut); th = round(st * (.81 if pid in KNEEL else .68))
    im = im.resize((round(im.width * th / im.height), th), Image.LANCZOS); im.save(out)
    return pid, f'ok {im.size}'
with cf.ThreadPoolExecutor(5) as ex:
    for res in ex.map(run, IDS): print(*res, flush=True)
