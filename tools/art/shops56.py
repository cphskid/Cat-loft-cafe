# usage: shops56.py <workdir> [names...]
# 海邊小屋 (shop 5) and 山上茶屋 (shop 6), 2026-12-26: paints the crews' uniforms (s5<role>_0/1/2, s6<role>_0/1/2) from the
# 街坊秘密基地 crew on white, and each shop's four local regulars (c46-c53, stand/walk/chair-sit) with the people2.py prompt
# and c9 as the reference. Sheets are cut with cut.py (threshold 235) and scaled like the sprites they copy.
# Their kneeling pose c<N>_3 comes from seatpose.py afterwards.
import subprocess, sys, os, concurrent.futures as cf
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', 'web', 'assets')
WD = sys.argv[1]; os.makedirs(WD, exist_ok=True)
STYLE = ("Draw in exactly the same hand-drawn watercolor storybook illustration style as the reference picture: soft pencil outlines, gentle watercolor washes, "
         "muted warm colors, natural realistic body proportions (about 7 heads tall), small simple face. NOT anime, NOT chibi, no big shiny eyes. ")
POSES = ("Show the SAME single person three times, side by side from left to right, full body, evenly spaced, on a plain pure white background: "
         "(1) standing still facing the viewer, body turned slightly to the right; (2) walking to the right in side view, mid-stride; "
         "(3) sitting on an invisible chair in side view facing right, knees bent, hands resting on the lap. "
         "No chair, no floor, no shadows, no scenery, no text, no frames, no extra people.")
CREW = ("Same person, same face, hair and the same three poses as in the reference, in the same order. Change ONLY the clothes to this shop uniform: ")
UNIFORM = {5: "a light aqua short-sleeve shirt, a white cafe apron with thin navy stripes, beige shorts or trousers, white canvas shoes (a seaside beach cafe).",
           6: "a dark indigo Japanese samue work jacket and trousers, a plain cream cloth apron, a white tenugui headband, dark tabi-style shoes (a mountain tea house)."}
ROLES = ['cook', 'server', 'cashier', 'feeder', 'sitter']
GUESTS = {
  'c46': "a tanned young surfer man, wet-look short hair, a teal rash guard t-shirt, colourful board shorts, flip-flops, a towel around his neck.",
  'c47': "a cheerful tourist woman, a wide straw sun hat, sunglasses pushed up on her head, a loose floral shirt, white shorts, a camera on a strap.",
  'c48': "a sporty young woman lifeguard, a high ponytail, a red t-shirt with a white cross, black sports shorts, a whistle on a cord, sandals.",
  'c49': "a little girl about 7 years old in a sun hat and a yellow summer dress, holding a small toy bucket (child proportions).",
  'c50': "a middle-aged man hiker, a khaki bucket hat, a green outdoor jacket, a small backpack, hiking boots, holding a folding trekking pole.",
  'c51': "an elegant middle-aged woman tea lover, short grey-streaked hair, a loose beige linen dress, a small cloth tea pouch in her hand.",
  'c52': "a gentle elderly grandpa, a flat cap, a knitted brown vest over a white shirt, grey trousers, a wooden walking stick.",
  'c53': "a friendly tea-picking auntie, a wide straw conical hat, a floral head scarf, arm sleeves, a woven bamboo basket on her back.",
}
CHILD = {'c49'}
def sheet(names, out):
    ims = [Image.open(os.path.join(A, n + '.webp')).convert('RGBA') for n in names]
    H = max(i.height for i in ims); W = sum(i.width for i in ims) + 60 * (len(ims) + 1)
    s = Image.new('RGB', (W, H + 80), 'white'); x = 60
    for i in ims: s.paste(i, (x, 40 + H - i.height), i); x += i.width + 60
    s.save(out)
def scale(cut, target_h, out):
    im = Image.open(cut); im = im.resize((round(im.width * target_h / im.height), target_h), Image.LANCZOS); im.save(out, quality=90)
def run(job):
    name, prompt, refs, sizes = job
    raw = os.path.join(WD, name + '.png')
    if not os.path.exists(raw):
        r = subprocess.run(['python3', os.path.join(HERE, 'gen2.py'), raw, '16:9', prompt, *refs], capture_output=True, text=True)
        if not os.path.exists(raw): return name, 'FAIL ' + r.stdout[-200:]
    subprocess.run(['python3', os.path.join(HERE, 'cut.py'), raw, '3', os.path.join(WD, name + '_cut'), '235'], capture_output=True)
    for i, h in enumerate(sizes):
        c = os.path.join(WD, f'{name}_cut_{i}.png')
        if not os.path.exists(c): return name, 'CUTFAIL'
        scale(c, h, os.path.join(A, f'{name}_{i}.webp'))
    return name, 'ok'
jobs = []
for shop in (5, 6):
    for r in ROLES:
        ref = os.path.join(WD, f's4{r}_ref.png'); sheet([f's4{r}_0', f's4{r}_1', f's4{r}_2'], ref)
        sz = [Image.open(os.path.join(A, f's4{r}_{i}.webp')).height for i in range(3)]
        jobs.append((f's{shop}{r}', STYLE + CREW + UNIFORM[shop] + ' ' + POSES, [ref], sz))
gref = os.path.join(WD, 'c9_ref.png'); sheet(['c9_0', 'c9_1', 'c9_2'], gref)
for g, d in GUESTS.items():
    sz = [225, 222, 187] if g in CHILD else [300, 296, 244]
    jobs.append((g, STYLE + POSES + ' The person: ' + d, [gref], sz))
want = sys.argv[2:]
jobs = [j for j in jobs if not want or j[0] in want]
with cf.ThreadPoolExecutor(6) as ex:
    for res in ex.map(run, jobs): print(*res, flush=True)
