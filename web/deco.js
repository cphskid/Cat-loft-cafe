// 佈置（Chuck 2026-11-15）：左邊「佈置」按鈕打開佈置模式，任何時間都可以（開店中遊戲會先暫停）。
// 按住傢俱拖到想放的地方：綠色可以放，紅色不行（樓梯、門口、櫃台、烤箱、飯碗、貓砂這些店員要走的地方，或疊到別的傢俱）。
// 靠牆的傢俱（貓跳台、書櫃、燈…）可以左右移，也可以往前拉到地板上（座位和玩具除外）；不同深度的傢俱可以前後疊著擺（Chuck 2026-12-01）。
// 「換樓層」：新傢俱和舊的盆栽、燈、黑板、唱片機、貓跳台、書櫃、貓窩、步道、壁畫都能搬到同一家店的任何一層（記在 G.place[key].f）。
// 原本：桌子和坐墊可以前後左右移，牆上的掛飾可以上下左右移。
// 收起來的傢俱沒有效果，擺出來才有。每件傢俱也可以左右翻轉（座位不行）、收起來、放回原位、換顏色（原色免費，其他顏色每次 ¥100 或 ¥200）。
// 三家店各自記在 G.place（每家店的存檔欄位），格式 { 傢俱: { dx, dy, flip, col, hide } }，位置是跟原本擺法差多少。
// 客人坐著的位子、還沒收的桌子不能搬；貓咪正在爬的傢俱一搬，貓就跳下來。
// 商店買的新傢俱（DECOR）每件各自一筆 G.place[d_<款式>_<第幾件>] = { dx, dy, f }（dx/dy 就是位置），買了自動找空位，沒空位就先收起來；收起來再拿出來會放在正在看的樓層。
// 用到 index.html 的全域：G、S、W、V、CAM、DRAG、g、ctx、art、propArt、toast、sfx、yen、hasF、hid、flipped、plantSpot、seatSync、applyPlace、
// ownF、saveProgress、toCanvas、closeDrawer、setHudMore、floorsHere、fname、fw、PROP、SHOWCASE、MURAL、WALLWALK、BAR_SEATS、BEANBAG_SEATS、HAMMOCK_SEATS、
// CUSHION_EXTRA、CUSHION_POS、EXPANSIONS、TABLE_POS、TOYS、toysHere、LAYOUT、STAIRS、STAIR_BOTTOM、WELL_2F、QUEUE、COUNTER、MGR_COUNTER、
// CASHIER_SPOT、SERVER_PICK、OVEN_SPOT、KGATE、KGATE_L、WC、ROOM_DOOR2、ROOF_DOOR2、BOWL、LITTER、OUT_X、$。
(function () {
  const COLORS = {
    pink:    { name: '草莓粉',   rgb: [242, 156, 176] },
    mint:    { name: '薄荷綠',   rgb: [150, 208, 176] },
    sky:     { name: '天空藍',   rgb: [150, 192, 232] },
    lilac:   { name: '薰衣草紫', rgb: [192, 170, 228] },
    caramel: { name: '焦糖棕',   rgb: [176, 118, 70] },
  };
  const BIG = 200, SMALL = 100; // 換一次顏色的價錢（不分店）
  const FLOOR_Y = [502, 604], HANG_Y = [190, 470];

  // ---------- what can be moved in the shop you're in ----------
  // it: { key, f, name, ref (where it's drawn), refs (every position object that moves with it), calls() (its painted parts as propArt
  // would draw them), mode ('wall' = left/right only, 'floor', 'hang' = on the wall), seat, flip, price, bx/by (its spot before any move) }
  function items() {
    const L = [], add = o => L.push({ refs: [o.ref], seat: false, flip: true, price: SMALL, ...o, bx: o.bx ?? o.ref.bx, by: o.by ?? o.ref.by });
    const one = (key, f, name, n, w, price, more) => { const r = more && more.ref || (key === 'plant' ? plantSpot() : PROP[key]);
      add({ key, f: OLD_F[key] ? oldF(key) : r.ik ? r.f || f : f, name, ref: r, calls: () => [{ n, x: r.x, y: r.y, w }], mode: r.by > 500 ? 'floor' : 'wall', price, ...more }); };
    // 1F
    TABLE_POS.slice(0, G.tables).forEach((p, i) => add({ key: 't' + i, f: p.f || 1, name: '原木矮桌', ref: p, mode: 'floor', seat: true, flip: false, price: BIG,
      calls: () => [{ n: 'table', x: p.x + 6, y: p.y + 1, w: 72 }, { n: 'cushion', x: p.x - 44, y: p.y + 8, w: 62 }] }));
    if (ownF('bar')) { const b = BAR_SEATS, v = { get x() { return (b[0].x + b[1].x) / 2 - 11; }, get y() { return b[0].y + 2; } };
      add({ key: 'bar', f: b[0].f || 1, name: '窗邊吧檯椅', ref: v, refs: b, bx: (b[0].bx + b[1].bx) / 2 - 11, by: b[0].by + 2, mode: 'wall', seat: true, flip: false, price: BIG,
        calls: () => [{ n: 'winbar', x: v.x, y: v.y, w: 100 }, ...b.map(s => ({ n: 'cushion', x: s.x - 44, y: s.y + 9, w: 62 }))] }); }
    if (ownF('showcase')) one('showcase', 1, '甜點展示櫃', 'showcase', 70, BIG, { ref: SHOWCASE });
    if (ownF('plant')) one('plant', 1, '綠意盆栽', 'plant', 44, SMALL, { bx: PROP.plant.bx, by: PROP.plant.by });
    if (ownF('lamp')) one('lamp', 1, '暖光立燈', 'lamp', 40, SMALL);
    if (ownF('chalk')) one('chalk', 1, '今日推薦黑板', 'chalkboard', 50, SMALL);
    if (ownF('record')) one('record', 1, '復古唱片機', 'record', 64, BIG);
    // 2F (and 3F/4F of the third shop)
    if (ownF('cattree')) one('cattree', 2, '豪華貓跳台', 'cattree', 92, BIG, { fun: true });
    if (ownF('books')) one('books', 2, '貓咪漫畫書櫃', 'bookshelf', 90, BIG, { fun: true });
    if (ownF('bed')) one('bed', 2, '暖暖貓窩', 'petbed', 60, SMALL, { fun: true });
    if (ownF('wallwalk')) one('wallwalk', 2, '貓咪壁掛步道', 'wallwalk', 140, BIG, { ref: WALLWALK, mode: 'hang', fun: true });
    if (ownF('mural')) one('mural', 2, '貓咪主題壁畫', 'mural', 60, BIG, { ref: MURAL, mode: 'hang' });
    const seat = (p, key, name, n, oy, w, f = 2) => add({ key, f: p.f || f, name, ref: p, mode: 'floor', seat: true, flip: false, calls: () => [{ n, x: p.x, y: p.y + oy, w }] });
    if (ownF('beanbag')) BEANBAG_SEATS.forEach((p, i) => seat(p, 'bb' + i, '懶骨頭沙發', 'beanbag', 6, 62));
    if (ownF('hammock')) HAMMOCK_SEATS.forEach((p, i) => seat(p, 'hm' + i, '藤編吊椅', 'eggchair', 4, 54));
    if (ownF('cushion')) CUSHION_EXTRA.forEach((p, i) => seat(p, 'ce' + i, '貓咪坐墊', 'cushion', 7, 62));
    EXPANSIONS.slice(0, G.expand).forEach((e, i) => e.cushions.forEach((p, j) => seat(p, 'xc' + i + '_' + j, '坐墊', 'cushion', 7, 62, p.f || 2)));
    if (G.at >= 3 || deepLoft()) CUSHION_POS.forEach((p, i) => seat(p, 'c' + i, '坐墊', 'cushion', 7, 62, p.f || 2));
    // the cats' bowl and litter box move around their own floor (the feeder follows them); Chuck 2026-12-26
    if (BOWL.ik) add({ key: 'bowl', f: LOFT_F(), name: '貓碗', ref: BOWL, mode: 'floor', flip: false, stay: true, price: SMALL, calls: () => [{ n: 'bowl', x: BOWL.x, y: BOWL.y + 11, w: 48 }] });
    if (LITTER.ik) add({ key: 'litter', f: LOFT_F(), name: '貓砂盆', ref: LITTER, mode: 'floor', flip: false, stay: true, price: SMALL, calls: () => [{ n: 'litter', x: LITTER.x, y: LITTER.y + 4, w: 70 }] });
    for (const t of toysHere()) { const T = TOYS[t];
      add({ key: t, f: toyF(t), name: T.name, ref: T, refs: [T, T.seat], mode: T.by > 500 ? 'floor' : 'wall', price: BIG, fun: true, calls: () => [{ n: T.img, x: T.x, y: T.y, w: T.w }] }); }
    // the newer furniture (bought from the shop's categories): each piece on its own, any floor; never placed = put away
    for (const d of DECO_PIECES) { const { P, D, seats } = d;
      L.push({ key: d.key, get f() { return P.f; }, name: D.name, ref: P, refs: [P, ...seats], bx: 0, by: 0, deco: true, mode: D.mode, seat: !!seats.length, flip: !seats.length,
        price: (D.price0 || D.price) >= 200 ? BIG : SMALL, fun: !!D.perch, calls: () => [{ n: 'fx_' + d.id, x: P.x, y: P.y + (seats.length ? 6 : 0), w: D.w, h: D.h }] }); }
    return L;
  }
  let ITEMS = [];
  const rec = k => G.place[k] || {};
  const here = (f = S.view) => ITEMS.filter(it => it.f === f);
  const decoFloors = () => floorsHere().filter(f => f !== 4); // any floor but the rooftop garden
  const carry = it => !(it && it.stay); // every piece can go to any floor (Chuck 2026-12-03), but the cats' bowl and litter box stay on theirs
  const deepLoft = () => !!(LAYOUT.DEEP && LAYOUT.DEEP[LOFT_F()]); // deep floors draw the loft cushions, so they can be moved too
  const home = it => it.key === 'bar' ? 1 : it.ref && it.ref.ik ? HOME_F(it.ref) : OLD_F[it.key] || 2; // the floor an older piece starts on
  // 靠牆的傢俱 stand on the wall line; the ones that aren't seats or toys may also be pulled forward onto the floor
  const wallY = (it, f) => G.at === 3 && f >= 5 ? Math.max(494, it.deco ? 0 : it.by) : it.deco ? 480 : it.by;
  const forward = it => it.mode === 'wall' && !it.seat && !TOYS[it.key];
  // a depth gap measured on screen, in floor units: a deep floor draws each floor unit K times taller, so the same gap
  // is K times fewer floor units there (else pieces had to stand ~4× farther apart than they look, player report #181)
  const zd = (f, px) => px / deepK(f);

  // the painted box of a piece (from its images), for tapping and outlines
  function box(it, dx = 0, dy = 0) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const c of it.calls()) { const im = art(c.n), h = im ? c.w * im.naturalHeight / im.naturalWidth : c.h || c.w * .8;
      x0 = Math.min(x0, c.x - c.w / 2); x1 = Math.max(x1, c.x + c.w / 2); y0 = Math.min(y0, c.y - h); y1 = Math.max(y1, c.y); }
    return { x0: x0 + dx, x1: x1 + dx, y0: y0 + dy, y1: y1 + dy };
  }
  // the same box as drawn: on a deep floor a piece is drawn lower and bigger around where it stands
  function vbox(it, dx = 0, dy = 0) {
    const b = box(it, dx, dy), ax = it.ref.x + dx, ay = it.ref.y + dy, s = zs(ay), vy = zy(ay);
    return { x0: ax + (b.x0 - ax) * s, x1: ax + (b.x1 - ax) * s, y0: vy + (b.y0 - ay) * s, y1: vy + (b.y1 - ay) * s };
  }
  // ---------- 吸附: line a piece up with the others, keep even gaps along a row, else a light grid (Chuck 2026-12-26) ----------
  const snapOn = () => { try { return localStorage.getItem('catloft-snap') !== 'off'; } catch { return true; } };
  function snap(it, x, y, free) {
    const guides = [], os = here(it.f).filter(o => o !== it && !hid(o.refs[0]) && (o.mode === 'hang') === (it.mode === 'hang'));
    let bx = null, dbx = 10, by = null, dby = zd(it.f, 4);
    for (const o of os) {
      const ax = Math.abs(o.ref.x - x); if (ax < dbx) { dbx = ax; bx = o.ref.x; }
      const ay = Math.abs(o.ref.y - y); if (free && ay < dby) { dby = ay; by = o.ref.y; }
    }
    const rowY = by ?? y, row = os.filter(o => Math.abs(o.ref.y - rowY) < zd(it.f, 3)).map(o => o.ref.x).sort((a, b) => a - b);
    for (let i = 0; i + 1 < row.length; i++) { const d = row[i + 1] - row[i]; if (d < 40) continue;
      for (const c of [row[i + 1] + d, row[i] - d]) if (Math.abs(c - x) < 14 && Math.abs(c - x) <= dbx) { dbx = Math.abs(c - x); bx = c; guides.push({ even: [row[i], row[i + 1], c], y: rowY }); } }
    if (bx != null) { x = bx; guides.push({ x }); } else x = Math.round(x / 10) * 10;
    if (free) { if (by != null) { y = by; guides.push({ y }); } else { const st = zd(it.f, 6); y = Math.round(FLOOR_Y[0] + Math.round((y - FLOOR_Y[0]) / st) * st); } }
    return { x, y, guides };
  }

  // ---------- where things may not go ----------
  function blockers(f) {
    const P = [], pt = (p, r = 40, why = '店員要走的路') => p && P.push({ x: p.x, y: p.y, r, why, src: p });
    const links = (LAYOUT.LINKS || []).flatMap(L => L.pts.filter(p => p.f === f));
    links.forEach(p => pt(p, 50, '樓梯口'));
    if (LAYOUT.ELEV && LAYOUT.ELEV[f]) pt(LAYOUT.ELEV[f], 46, '電梯門口');
    if (f === 1) {
      if (!LAYOUT.LINKS) { pt(STAIRS[1], 60, '樓梯口'); pt(STAIR_BOTTOM, 60, '樓梯口'); }
      QUEUE.forEach(q => pt(q, 30, '排隊的地方'));
      [MGR_COUNTER, CASHIER_SPOT, SERVER_PICK, OVEN_SPOT, KGATE, KGATE_L].forEach(p => pt(p, 38, '櫃台和烤箱'));
      if (G.at !== 3) pt(WC.door, 40, '廁所門口');
      pt({ x: 30, y: 560 }, 60, '大門口');
      if (ONE()) [BOWL, BOWL.staff, LITTER, LITTER.staff].forEach(p => pt(p, 34, '飯碗和貓砂'));
    }
    if (f === 2) {
      if (!LAYOUT.LINKS) { pt(STAIRS[2], 70, '樓梯口'); pt({ x: 150, y: 560 }, 70, '樓梯口'); }
      if (G.at !== 3) pt(ROOM_DOOR2, 46, '休息室門口');
      if (G.at === 2) pt(ROOF_DOOR2, 50, '頂樓樓梯');
      [BOWL, BOWL.staff, LITTER, LITTER.staff].forEach(p => pt(p, 34, '飯碗和貓砂'));
    }
    return P;
  }
  // the stairs painted into each floor's background (x ranges, negative = counted from the floor's right end):
  // nothing stands or hangs on the 1F staircase; on the upper floors nothing stands by the stairwell (wall hangings are fine)
  const STAIR_ZONES = { 1: { 1: [[0, 262]], 2: [[0, 140]] }, 2: { 1: [[0, 255]], 2: [[0, 140], [-235, 0]] }, 3: { 1: [[0, 290]], 2: [[0, 80], [-180, 0]], 5: [[0, 190], [-100, 0]], 6: [[0, 100], [-170, 0]] }, 4: { 1: [[0, 205]] } }; STAIR_ZONES[5] = STAIR_ZONES[6] = STAIR_ZONES[4]; // 4: the alley doorway
  function onStairs(it, b, f) {
    if (it.mode === 'hang' && f !== 1) return false;
    return ((STAIR_ZONES[G.at] || {})[f] || []).some(([a, z]) => { const x0 = a < 0 ? fw(f) + a : a, x1 = z <= 0 && a < 0 ? fw(f) + z : z; return b.x0 < x1 && b.x1 > x0; });
  }
  // what is painted on the walls that nothing may stand in front of or hang over: the oven cabinet, doors, the elevator,
  // the cat tree painted on 2F and the second shop's open courtyard. Windows, menu boards and empty wall are free to use (Chuck 2026-12-01).
  const PAINTED = {
    1: { 1: [[296, 425], [765, 856]], 2: [[140, 270], [512, 602]] },
    2: { 1: [[296, 422], [762, 844], [1095, 1440]], 2: [[140, 270], [515, 598]] },
    3: { 1: [[296, 422], [460, 652], [763, 844]], 2: [[140, 270], [502, 594]] },
    4: { 1: [[222, 425], [765, 856]] }, // the staff-room back door and the oven cabinet, the restroom door
  };
  PAINTED[5] = PAINTED[6] = PAINTED[4]; // 海邊小屋 and 山上茶屋 share the alley shop's floor plan
  function onPaint(it, b, f) {
    const z = it.mode === 'floor' ? [] : (PAINTED[G.at] || {})[f] || [];
    if (it.mode === 'hang' && LAYOUT.ELEV && LAYOUT.ELEV[f] && b.x0 < LAYOUT.ELEV[f].x + 64 && b.x1 > LAYOUT.ELEV[f].x - 64) return true;
    return z.some(([a, c]) => b.x0 < c && b.x1 > a);
  }
  // can `it` stand at (x, y)? returns '' or why not
  function why(it, x, y, f = it.f) {
    const dx = x - it.ref.x, dy = y - it.ref.y, b = box(it, dx, dy);
    if (b.x0 < 4 || b.x1 > fw(f) - 4) return '超出店外了';
    if (onStairs(it, b, f)) return '這裡是樓梯，不能擋住';
    const away = it.mode === 'wall' && y > wallY(it, f) + zd(f, 40); // pulled out onto the floor, clear of the wall
    if ((it.deco || (carry(it) && f !== home(it))) && !away && onPaint(it, b, f)) return it.mode === 'hang' ? '這面牆已經有東西了' : '會擋到牆上的門窗或櫃子';
    if (it.mode !== 'hang') {
      for (const p of blockers(f)) { if (it.ref === p.src || it.ref.staff === p.src) continue; const ex = Math.max(0, b.x0 - p.x, p.x - b.x1); if (ex < p.r * .6 && Math.abs(p.y - y) < zd(f, it.mode === 'wall' ? 60 : 44)) return '這裡是' + p.why + '，不能擋住'; }
      if (f === 1 && y < COUNTER.front + zd(f, 30) && b.x1 > COUNTER.x - 10 && b.x0 < COUNTER.x + COUNTER.w + 10) return '這裡是櫃台，不能擋住';
    }
    for (const o of here(f)) {
      if (o === it || hid(o.refs[0]) || (o.mode === 'hang') !== (it.mode === 'hang')) continue;
      const ob = box(o), w = Math.min(b.x1 - b.x0, ob.x1 - ob.x0), over = Math.min(b.x1, ob.x1) - Math.max(b.x0, ob.x0);
      // pieces may stand one in front of the other (the front one is drawn over), just not at the same depth; seats keep more room for the guests
      const near = it.mode === 'hang' ? Math.min(b.y1, ob.y1) - Math.max(b.y0, ob.y0) > 10 : Math.abs(o.ref.y - y) < zd(f, it.seat || o.seat ? 26 : 10);
      if (near && over > w * .3) return '會疊到「' + o.name + '」';
    }
    return '';
  }
  function busy(it) {
    if (!it.seat) return '';
    const pk = new Set(it.refs.map(r => r.pk)), list = it.key.startsWith('t') || it.key === 'bar' ? S.tables : S.cushions;
    const s = list.find(t => pk.has(t.pk) && (t.cust || t.dirty || t.busy));
    return s ? (s.cust ? '有客人坐著，等客人離開再搬' : '桌子還沒收乾淨') : '';
  }
  // cats climbing a piece that moves hop down to the floor
  function catsOff(it) {
    if (!it.fun) return;
    for (const k of S.cats) if ((k.fun && k.fun.spot.id === it.key) || (k.state === 'funBack' && k.floor === it.f)) {
      k.fun = null; k.lift = null; k.hide = false; k.path = []; k.state = 'idle'; k.t = 1; if (k.y < 505) k.y = 520;
    }
  }
  // when it picks a spot by itself, keep a little gap from the other pieces (dragging by hand may go closer)
  function roomy(it, x, y, f) {
    const b = box(it, x - it.ref.x, y - it.ref.y);
    return !here(f).some(o => o !== it && !hid(o.refs[0]) && (o.mode === 'hang') === (it.mode === 'hang') && (() => { const ob = box(o);
      return b.x0 < ob.x1 + 8 && b.x1 > ob.x0 - 8 && (it.mode === 'hang' ? b.y0 < ob.y1 + 8 && b.y1 > ob.y0 - 8 : Math.abs(o.ref.y - y) < zd(f, 40)); })());
  }
  // a free spot for a newer piece on floor f (scans along the wall / floor), or null
  function spotOn(it, f) {
    if (!decoFloors(it).includes(f)) return null;
    // a standing piece looks along the wall first, then (when the wall is full) out on the floor in front of it
    const ys = it.mode === 'hang' ? [340, 400, 300] : it.mode === 'floor' ? [560, 590, 530, 604] : forward(it) ? [wallY(it, f), 530, 560, 590] : [wallY(it, f)];
    for (const y of ys) for (let x = 80; x <= fw(f) - 80; x += 16) if (!why(it, x, y, f) && roomy(it, x, y, f)) return { x, y };
    return null;
  }
  // a piece just bought: its own floor first, then the others; returns the floor it went to (or null = put away for now)
  function autoPlace(key) {
    if (!G.place) G.place = {};
    ITEMS = items(); const it = ITEMS.find(o => o.key === key); if (!it) return null;
    const D = DECOR[key.split('_')[1]] || {}, fl = decoFloors(it), order = [D.f, S && S.view, ...fl].filter((f, i, a) => fl.includes(f) && a.indexOf(f) === i);
    for (const f of order) { const sp = spotOn(it, f); if (sp) { G.place[key] = { dx: sp.x, dy: sp.y, f }; applyPlace(); return f; } }
    return null;
  }
  // where the next table bought would go on 1F: its layout spot when that is free, else the first free spot (null = 1F is full)
  function tableSpot() {
    if (!G || G.tables >= TABLE_POS.length) return null;
    G.tables++;
    try { ITEMS = items(); const it = ITEMS.find(o => o.key === 't' + (G.tables - 1)); if (!it) return null;
      const p = it.ref, home = p.bx || p.by ? { x: p.bx, y: p.by } : null;
      if (home) { const dx = home.x - p.x, dy = home.y - p.y; if (!why(it, home.x, home.y, 1) && (!dx && !dy || roomy(it, home.x, home.y, 1))) return home; }
      return spotOn(it, 1);
    } finally { G.tables--; ITEMS = items(); }
  }
  function moved(it) { applyPlace(); seatSync(); catsOff(it); }
  function clean(k) { const r = G.place[k]; if (r) { for (const f of ['dx', 'dy', 'f']) if (!r[f]) delete r[f]; if (!r.flip) delete r.flip; if (!r.hide) delete r.hide; if (!r.col) delete r.col; if (!Object.keys(r).length) delete G.place[k]; } }
  // 換樓層: carry a piece to floor f (it lands on a free spot there and the view follows it)
  function carryTo(it, f) {
    const b = busy(it) || (TOYS[it.key] && S.cushions.some(c => c.toy === it.key && c.cust) ? '有客人在玩，等客人離開再搬' : ''); if (b) return toast(b);
    const sp = spotOn(it, f);
    if (!sp) return toast(`${fname(f)} 沒有空位了，先挪開一點再搬過去`);
    const r = G.place[it.key] = G.place[it.key] || {};
    if (it.deco) Object.assign(r, { dx: sp.x, dy: sp.y, f });
    else { r.dx = Math.round(sp.x - it.bx); r.dy = Math.round(sp.y - it.by); r.f = f === home(it) ? 0 : f; }
    catsOff(it); clean(it.key); applyPlace(); seatSync();
    S.view = f; S.edit.sel = it.key; S.edit.fl = false; CAM.x = sp.x - cv.clientWidth / V.s / 2; CAM.hold = 0;
    sfx('build'); toast(`「${it.name}」搬到 ${fname(f)} 了`); render();
  }
  function place(it, x, y) { const r = G.place[it.key] = G.place[it.key] || {}; r.dx = Math.round(x - it.bx); r.dy = Math.round(y - it.by); clean(it.key); moved(it); }

  // ---------- recoloured images (pixel tint, so it works on every phone) ----------
  const TINT = {};
  function tinted(n, im, col) {
    const C = COLORS[col]; if (!C) return null;
    const k = n + ':' + col; if (TINT[k]) return TINT[k];
    try {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data, [tr, tg, tb] = C.rgb;
      for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue;
        const l = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) / 255, m = Math.min(1.16, l * 1.2 + .04), s = .8;
        a[i] = Math.min(255, a[i] * (1 - s) + tr * m * s); a[i + 1] = Math.min(255, a[i + 1] * (1 - s) + tg * m * s); a[i + 2] = Math.min(255, a[i + 2] * (1 - s) + tb * m * s); }
      x.putImageData(d, 0, 0); return (TINT[k] = c);
    } catch { return null; }
  }
  // propArt looks up fx[name@x,y] to know a piece is recoloured or flipped
  const fx = {};
  function refresh() {
    if (!G || !G.place) return;
    ITEMS = items();
    for (const k in fx) delete fx[k];
    for (const it of ITEMS) { const r = rec(it.key); if (!r.col && !r.flip) continue;
      for (const c of it.calls()) fx[c.n + '@' + Math.round(c.x) + ',' + Math.round(c.y)] = { col: r.col, flip: r.flip && it.flip }; }
  }

  // ---------- the mode ----------
  let D = null; // the piece being dragged: { it, ox, oy, x, y, id, moved, err }
  function open() {
    if (!S || !started) return;
    if (S.phase === 'settle' || S.cook || S.reg || S.mini || S.out) { toast('現在不能佈置，等一下再試'); return; }
    if (!floorsHere().filter(f => f !== 4).includes(S.view)) S.view = S.mgr.floor === 4 || S.mgr.floor === 3 ? 2 : S.mgr.floor;
    closeDrawer(); setHudMore(false);
    G.place = G.place || {};
    refresh(); S.edit = { sel: null, colors: false }; S.uiPause = true; CAM.hold = 0;
    $('game').classList.add('deco'); $('decoUi').hidden = false; sfx('ui_click'); render();
  }
  function close() {
    if (!S || !S.edit) return;
    S.edit = null; D = null; S.uiPause = false; $('game').classList.remove('deco'); $('decoUi').hidden = true; CAM.snap = true; saveProgress();
  }
  function down(e) {
    const p = toCanvas(e); zSet(S.view);
    const hit = here().filter(it => !hid(it.refs[0])).sort((a, b) => b.ref.y - a.ref.y).find(it => { const b = vbox(it); return p.x > b.x0 - 6 && p.x < b.x1 + 6 && p.y > b.y0 - 6 && p.y < b.y1 + 8; });
    if (!hit) { if (S.edit.sel) { S.edit.sel = null; S.edit.colors = false; S.edit.fl = false; render(); } return false; }
    // only the piece that is already picked can be dragged: a swipe that starts on any other piece picks it and pans the view,
    // so scrolling around a crowded floor on a phone doesn't drag furniture away by accident (Chuck 2026-12-25)
    if (S.edit.sel !== hit.key) { S.edit.sel = hit.key; S.edit.colors = false; S.edit.fl = false; render(); return false; }
    D = { it: hit, ox: p.x - hit.ref.x, oy: p.y - zy(hit.ref.y), x: hit.ref.x, y: hit.ref.y, id: e.pointerId, moved: false, err: '', x0: e.clientX, y0: e.clientY };
    cv.setPointerCapture(e.pointerId); return true;
  }
  function move(e) {
    if (!D || D.id !== e.pointerId) return false;
    if (!D.moved && Math.hypot(e.clientX - D.x0, e.clientY - D.y0) < 6) return true;
    if (!D.moved) { const b = busy(D.it); if (b) { toast(b); D = null; return true; } D.moved = true; }
    D.ev = { clientX: e.clientX, clientY: e.clientY };
    const p = toCanvas(e), it = D.it; zSet(S.view);
    let x = Math.round(p.x - D.ox), y = Math.round(zInv(p.y - D.oy)), free = true;
    if (it.mode === 'wall') { const wy = wallY(it, it.f); const fw14 = wy + zd(it.f, 14); free = forward(it) && y >= fw14; y = forward(it) ? (y < fw14 ? wy : Math.min(FLOOR_Y[1], y)) : it.ref.y; }
    else if (it.mode === 'floor') y = Math.max(FLOOR_Y[0], Math.min(FLOOR_Y[1], y));
    else y = Math.max(HANG_Y[0], Math.min(HANG_Y[1], y));
    D.guides = [];
    if (snapOn()) { const sn = snap(it, x, y, free && it.mode !== 'hang'); if (!why(it, sn.x, sn.y)) { x = sn.x; y = sn.y; D.guides = sn.guides; } }
    D.x = x; D.y = y; D.err = why(it, x, y); return true;
  }
  function up(e) {
    if (!D || D.id !== e.pointerId) return !!D;
    const d = D; D = null;
    if (!d.moved) return true;
    if (d.err) { toast(d.err); sfx('wrong'); return true; }
    place(d.it, d.x, d.y); sfx('build'); render(); return true;
  }
  // 佈置 zoom: phones can see the whole floor at once (small) or zoom in (big); landscape phones start on the whole floor
  const far = () => S.edit && (S.edit.far ?? (cv.clientWidth > cv.clientHeight));
  function scale(w, hv) {
    const all = Math.min(w / W, hv / (viewH() - viewTop()));
    return far() ? all : Math.max(all, h0(w, hv));
  }
  const h0 = (w, hv) => hv > w ? Math.min(w / PORTRAIT_VIEW, hv / (viewH() - viewTop())) : viewScale(w, hv);
  const sel = () => S.edit && ITEMS.find(it => it.key === S.edit.sel);
  function act(kind) {
    if (kind === 'zoom') { S.edit.far = !far(); render(); return; }
    if (kind === 'buy' || kind === 'light') { const on = !S.edit[kind]; S.edit.buy = S.edit.light = S.edit.colors = S.edit.fl = false; S.edit[kind] = on; S.edit.bcat = ''; sfx('ui_click'); render(); return; }
    if (kind === 'snap') { try { localStorage.setItem('catloft-snap', snapOn() ? 'off' : 'on'); } catch {} toast(snapOn() ? '吸附開了：會自動對齊旁邊的傢俱' : '吸附關了：可以一點一點挪'); render(); return; }
    const it = sel();
    if (kind === 'done') return close();
    if (kind === 'colors' && !it) { S.edit.colors = !S.edit.colors; S.edit.fl = S.edit.buy = S.edit.light = false; sfx('ui_click'); render(); return; } // nothing picked: the floor's colour
    if (kind === 'up' || kind === 'down') { const fl = floorsHere().filter(f => f !== 4), i = fl.indexOf(S.view); const n = fl[i + (kind === 'up' ? 1 : -1)]; if (n) { S.view = n; S.edit.sel = null; CAM.snap = true; render(); } return; }
    if (!it) return;
    const r = G.place[it.key] = G.place[it.key] || {};
    if (kind === 'flip') { if (!it.flip) { clean(it.key); return toast('座位不能翻轉'); } r.flip = !r.flip; clean(it.key); moved(it); }
    if (kind === 'hide' && it.stay) { clean(it.key); return toast('貓咪每天要用，不能收起來，可以搬到別的地方'); }
    if (kind === 'hide') { const b = busy(it); if (b) { clean(it.key); return toast(b); } r.hide = true; clean(it.key); moved(it); S.edit.sel = null; toast(`「${it.name}」收起來了，收著的時候沒有效果，下面點它可以再拿出來`); }
    if (kind === 'reset') {
      if (it.deco) return;
      const b = busy(it); if (b) { clean(it.key); return toast(b); }
      const old = { dx: r.dx, dy: r.dy, flip: r.flip, f: r.f }; delete r.dx; delete r.dy; delete r.flip; delete r.f; clean(it.key); applyPlace();
      const it2 = ITEMS.find(o => o.key === it.key), w = it2 && why(it2, it2.ref.x, it2.ref.y);
      if (w) { Object.assign(G.place[it.key] = G.place[it.key] || {}, old); clean(it.key); applyPlace(); return toast('原本的位置' + w.replace(/^這裡是/, '是') + '，先挪開旁邊的傢俱'); }
      moved(it2 || it);
      if (old.f && S.view !== home(it)) { S.view = home(it); S.edit.sel = null; CAM.snap = true; }
    }
    if (kind === 'colors') { S.edit.colors = !S.edit.colors; S.edit.fl = false; S.edit.buy = S.edit.light = false; }
    if (kind === 'floor') { S.edit.fl = !S.edit.fl; S.edit.colors = false; S.edit.buy = S.edit.light = false; }
    sfx('ui_click'); render();
  }
  function unhide(key) {
    const di = ITEMS.find(o => o.key === key);
    if (di && di.deco) { // newer pieces come out on the floor you're looking at
      const fl = decoFloors(di); if (!fl.includes(S.view)) return toast(`「${di.name}」只能擺在 ${fl.map(fname).join('、')}`);
      const r = G.place[key] || {}, keep = r.dx != null && (r.f || di.f) === S.view && !why(di, r.dx, r.dy, S.view);
      const sp = keep ? { x: r.dx, y: r.dy } : spotOn(di, S.view);
      if (!sp) return toast(`${fname(S.view)} 沒有空位了，先挪開一點再拿出來`);
      G.place[key] = { ...r, dx: sp.x, dy: sp.y, f: S.view }; delete G.place[key].hide; applyPlace();
      if (!keep) CAM.x = sp.x - cv.clientWidth / V.s / 2;
      moved(ITEMS.find(o => o.key === key) || di); S.edit.sel = key; sfx('build'); render(); return;
    }
    const r = G.place[key]; if (!r) return;
    // an older piece also comes out on the floor you're looking at, when it may go there (player report #186: it came back
    // on its old floor, out of sight, so it looked like it could only be on 2F)
    const old = ITEMS.find(o => o.key === key);
    if (old && carry(old) && old.f !== S.view && decoFloors(old).includes(S.view)) {
      if (!spotOn(old, S.view)) return toast(`${fname(S.view)} 沒有空位了，先挪開一點再拿出來`);
      delete r.hide; clean(key); applyPlace(); ITEMS = items();
      return carryTo(ITEMS.find(o => o.key === key), S.view);
    }
    delete r.hide; clean(key); applyPlace();
    const it = ITEMS.find(o => o.key === key);
    if (it && why(it, it.ref.x, it.ref.y)) { // its last spot is taken now: try where it started
      const keep = { dx: r.dx, dy: r.dy }; delete r.dx; delete r.dy; clean(key); applyPlace();
      const it2 = ITEMS.find(o => o.key === key);
      if (it2 && why(it2, it2.ref.x, it2.ref.y)) { Object.assign(G.place[key] = G.place[key] || {}, keep, { hide: true }); clean(key); applyPlace(); return toast('放它的地方被別的傢俱擋住了，先挪開一點再拿出來'); }
    }
    moved(ITEMS.find(o => o.key === key) || it); S.edit.sel = key; sfx('build'); render();
  }
  function paint(col) {
    const it = sel(); if (!it) return;
    const r = G.place[it.key] = G.place[it.key] || {};
    if ((r.col || '') === col) return;
    const price = col ? it.price : 0;
    if (G.cash < price) { clean(it.key); return toast(`錢不夠，換顏色要 ${yen(price)}`); }
    G.cash -= price; if (S.today) S.today.spent = (S.today.spent || 0) + price;
    r.col = col || undefined; clean(it.key); refresh(); sfx(col ? 'coins' : 'ui_click');
    toast(col ? `「${it.name}」換成${COLORS[col].name}（${yen(price)}）` : `「${it.name}」換回原色`);
    $('cash').textContent = yen(G.cash);
    saveProgress(); render();
  }

  // ---------- 🛒 買傢俱 right here in 佈置 (daughter's notes 2026-12-26): category → piece → buy, then it's picked up so you can drag it ----------
  const THUMB = { plant: 'plant', lamp: 'lamp', record: 'record', cushion: 'cushion', cattree: 'cattree', chalk: 'chalkboard', deodor: 'deodor', warmer: 'warmer', bed: 'petbed', sign: 'lightbox', books: 'bookshelf', bar: 'winbar', beanbag: 'beanbag', wallwalk: 'wallwalk', showcase: 'showcase', hammock: 'eggchair', mural: 'mural', table: 'table' };
  const CAT_ICON = { lamp: 'fx_lantern', tree: 'cattree', seat: 'fx_pawseat', table: 'table', cab: 'fx_dishcab', plant: 'fx_monstera', bed: 'fx_yarnbed', wall: 'fx_catclock', etc: 'deodor', toy: 'toy_ball' };
  const buyCats = () => ({ ...FURN_CATS, ...(G.at === 3 ? { toy: '貓咪玩具' } : {}) });
  function inCat(c) {
    if (c === 'toy') return G.at === 3 ? TOY_IDS.map(id => ({ key: id, name: TOYS[id].name, img: TOYS[id].img, price: TOYS[id].price, lv: TOYS[id].lv, full: toysHere().includes(id) ? '已經有了' : '' })) : [];
    const L = [];
    if (c === 'table') L.push({ key: 'table', name: '原木矮桌＋坐墊', img: 'table', price: tablePrice(), lv: 1, full: G.tables >= maxTables() ? '放不下了' : '', sub: `${G.tables}/${maxTables()} 張` });
    for (const id of Object.keys(FURN)) if (FURN_CAT_OF[id] === c) L.push({ key: id, name: FURN[id].name, img: THUMB[id], price: FURN[id].price, lv: FURN[id].lv, full: ownF(id) ? '已經有了' : '' });
    for (const d of Object.keys(DECOR)) if (DECOR[d].cat === c && !DECOR[d].cny) { const n = (G.decos || {})[d] || 0;
      L.push({ key: 'd:' + d, name: DECOR[d].name, img: 'fx_' + d, price: DECOR[d].price, lv: DECOR[d].lv, full: n >= decoMax(d) ? `買滿 ${decoMax(d)} 件了` : '', sub: decoMax(d) > DECO_MAX ? `${n} 件` : `${n}/${DECO_MAX} 件` }); }
    return L;
  }
  function buyHtml() {
    const cats = buyCats(), c = S.edit.bcat;
    if (!c || !cats[c]) return `<div class="dph"><b>🛒 買傢俱</b><small>先選種類・手上 ${yen(G.cash)}・買了會放在這層的空位，馬上可以拖</small></div><div class="dsw">` +
      Object.entries(cats).map(([k, nm]) => `<button data-bcat="${k}"><img src="assets/${CAT_ICON[k]}.webp" alt="" onerror="this.remove()">${nm}</button>`).join('') + '</div>';
    const lv = shopLv();
    return `<div class="dph"><button data-bcat="" class="dback">‹ 種類</button><b>${cats[c]}</b><small>手上 ${yen(G.cash)}</small></div><div class="dsw dbuy">` +
      inCat(c).map(o => { const p = cost(o.price), lock = o.lv > lv, can = !o.full && !lock;
        return `<div class="dbi"><img src="assets/${o.img}.webp" alt="" onerror="this.remove()"><b>${o.name}</b><small>${lock ? `店鋪 Lv.${o.lv} 解鎖` : o.full || o.sub || ''}</small>` +
          (can ? `<button data-bk="${o.key}" data-cr="${G.cash >= p ? 0 : 1}" class="${G.cash >= p ? 'buy' : ''}">${G.cash >= p ? yen(p) : `賒帳 ${yen(p)}`}</button>` : `<button disabled>${lock ? '🔒' : '✓'}</button>`) + '</div>'; }).join('') + '</div>';
  }
  function buyHere(key, credit) {
    const before = new Set(ITEMS.map(o => o.key)), at = S.view;
    buy(key, credit); refresh(); applyPlace(); seatSync();
    const neu = ITEMS.filter(o => !before.has(o.key) && !hid(o.refs[0]));
    const it = neu.find(o => o.f === at) || neu[0];
    $('cash').textContent = yen(G.cash);
    if (it) { if (it.f !== S.view) { S.view = it.f; CAM.snap = true; } S.edit.sel = it.key; S.edit.buy = false; CAM.x = it.ref.x - cv.clientWidth / V.s / 2; }
    saveProgress(); render();
  }

  // ---------- 💡 燈光：每家店自己的燈光顏色和亮度（G.light = { k, b }），佈置時調，免費 ----------
  const LIGHTS = {
    '':     { name: '原本',     sw: '#F4E9D8' },
    warm:   { name: '暖黃燈泡', sw: '#F6C98A', mul: [255, 200, 140, .32], scr: [255, 170, 80, .10] },
    sun:    { name: '午後陽光', sw: '#FBE3A6', mul: [255, 236, 200, .2], scr: [255, 225, 150, .18], ray: true },
    fresh:  { name: '清爽白光', sw: '#E4F0F6', mul: [205, 228, 255, .3], scr: [255, 255, 255, .12] },
    pink:   { name: '粉紅夢幻', sw: '#F6C6D2', mul: [255, 175, 200, .38], scr: [255, 170, 200, .12] },
    lilac:  { name: '薰衣草紫', sw: '#D8CBF0', mul: [200, 180, 250, .4], scr: [190, 160, 255, .08] },
    mint:   { name: '薄荷森林', sw: '#CFE6D2', mul: [180, 230, 195, .4], scr: [200, 255, 220, .06] },
    candle: { name: '燭光晚餐', sw: '#C98E62', mul: [95, 65, 70, .62], glow: true },
  };
  const BRIGHT = [['暗一點', -1], ['正常', 0], ['亮一點', 1]];
  const lightOf = () => { const l = (G && G.light) || {}; return { k: LIGHTS[l.k] ? l.k : '', b: [-1, 0, 1].includes(l.b) ? l.b : 0 }; };
  function lightHtml() {
    const l = lightOf();
    return `<div class="dph"><b>💡 燈光</b><small>整家店的燈光顏色和亮度，免費，隨時可以換</small></div><div class="dsw">` +
      Object.entries(LIGHTS).map(([k, L]) => `<button data-lt="${k}" class="${l.k === k ? 'on' : ''}"><span class="dlsw" style="background:${L.sw}"></span>${L.name}</button>`).join('') +
      `</div><div class="dsw dbr">${BRIGHT.map(([n, v]) => `<button data-lb="${v}" class="${l.b === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  }
  function setLight(k, b) {
    const l = lightOf(); if (k != null) l.k = k; if (b != null) l.b = b;
    G.light = l.k || l.b ? l : null; sfx('ui_click'); saveProgress(); render();
  }
  const rgba = (c, a = c[3]) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function light(f) {
    const l = lightOf(); if (!l.k && !l.b) return;
    const L = LIGHTS[l.k]; g.save();
    if (L.mul) { g.globalCompositeOperation = 'multiply'; g.fillStyle = rgba(L.mul); g.fillRect(-W, -H, W * 3, H * 4); }
    if (L.scr) { g.globalCompositeOperation = 'screen'; g.fillStyle = rgba(L.scr); g.fillRect(-W, -H, W * 3, H * 4); }
    if (L.ray) { g.globalCompositeOperation = 'screen'; const gr = g.createLinearGradient(0, 0, W * .6, H); gr.addColorStop(0, 'rgba(255,226,160,.22)'); gr.addColorStop(1, 'rgba(255,226,160,0)'); g.fillStyle = gr; g.fillRect(-W, -H, W * 3, H * 4); }
    if (L.glow) { g.globalCompositeOperation = 'screen';
      const glow = (x, y0, r, a) => { const y = zy(y0), gr = g.createRadialGradient(x, y, 6, x, y, r); gr.addColorStop(0, `rgba(255,190,110,${a})`); gr.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); };
      for (const t of S.tables) if ((t.f || 1) === f) glow(t.x, t.y - 30, 90, .45);
      for (const d of DECO_PIECES) if (d.P.f === f && d.D.cat === 'lamp' && !hid(d.P)) glow(d.P.x, d.P.y - (d.D.h || 80) * .8, 140, .55);
      if (f === 1 && ownF('lamp') && PROP.lamp && !hid(PROP.lamp)) glow(PROP.lamp.x, PROP.lamp.y - 80, 150, .55);
      if (S.mgr.floor === f) glow(S.mgr.x, S.mgr.y - 70, 120, .3); }
    if (l.b) { g.globalCompositeOperation = l.b > 0 ? 'screen' : 'multiply'; g.fillStyle = l.b > 0 ? 'rgba(255,250,240,.14)' : 'rgba(90,80,95,.18)'; g.fillRect(-W, -H, W * 3, H * 4); }
    g.restore();
  }
  // 地板顏色: the floor you're looking at, original free, others FLOOR_PRICE each time
  function paintFloor(col) {
    const f = S.view; G.floors = G.floors || {};
    if ((G.floors[f] || '') === col) return;
    const price = col ? FLOOR_PRICE : 0;
    if (G.cash < price) return toast(`錢不夠，換地板顏色要 ${yen(price)}`);
    G.cash -= price; if (S.today) S.today.spent = (S.today.spent || 0) + price;
    if (col) G.floors[f] = col; else delete G.floors[f];
    sfx(col ? 'coins' : 'ui_click'); toast(col ? `${fname(f)} 地板換成${FLOOR_COLS[col].name}（${yen(price)}）` : `${fname(f)} 地板換回原色`);
    $('cash').textContent = yen(G.cash); saveProgress(); render();
  }
  const chip = rgb => `<span class="dfloor" style="--c:rgb(${rgb.join(',')})"></span>`;

  // ---------- the bar at the bottom ----------
  const swatch = (it, col) => { const c = it.calls()[0], im = art(c.n); if (!im) return '';
    try { return (col ? tinted(c.n, im, col) : (() => { const k = document.createElement('canvas'); k.width = im.naturalWidth; k.height = im.naturalHeight; k.getContext('2d').drawImage(im, 0, 0); return k; })()).toDataURL(); } catch { return ''; } };
  function render() {
    const ui = $('decoUi'); if (!ui || !S.edit) return;
    const it = sel(), fl = floorsHere().filter(f => f !== 4), i = fl.indexOf(S.view), r = it ? rec(it.key) : {};
    const away = ITEMS.filter(o => hid(o.refs[0]) && (o.deco || o.f === S.view));
    $('decoTip').innerHTML = it ? `<b>${it.name}</b>　按住拖到綠色的地方` : `<b>佈置</b>　先點傢俱選它，再按住拖${S.phase === 'open' || S.phase === 'closing' ? '<small>遊戲暫停中</small>' : ''}`;
    $('decoBar').innerHTML = `
      <div class="dfl"><button data-d="up" ${fl[i + 1] ? '' : 'disabled'}>▲</button><b>${fname(S.view)}</b><button data-d="down" ${fl[i - 1] ? '' : 'disabled'}>▼</button>
        <button class="dzoom" data-d="zoom">${far() ? '🔍 放大' : '🔍 看整層'}</button><button class="dzoom ${snapOn() ? 'on' : ''}" data-d="snap">🧲 吸附${snapOn() ? '開' : '關'}</button></div>
      ${away.length ? `<div class="daway"><small>收起來的</small>${away.map(o => `<button data-un="${o.key}">${o.name}</button>`).join('')}</div>` : ''}
      <div class="dbtns">
        <button data-d="colors" class="${S.edit.colors ? 'on' : ''}"><i>🎨</i>${it ? '換顏色' : '地板顏色'}</button>
        <button data-d="flip" ${it && it.flip ? '' : 'disabled'}><i>↔️</i>翻轉</button>
        <button data-d="hide" ${it && !it.stay ? '' : 'disabled'}><i>📦</i>收起來</button>
        <button data-d="floor" ${it && carry(it) && decoFloors(it).length > 1 ? '' : 'disabled'} class="${S.edit.fl ? 'on' : ''}"><i>⇅</i>換樓層</button>
      <button data-d="reset" ${it && !it.deco && (r.dx || r.dy || r.flip || r.f) ? '' : 'disabled'}><i>↩️</i>放回原位</button>
        <button data-d="buy" class="dnew ${S.edit.buy ? 'on' : ''}"><i>🛒</i>買傢俱</button>
        <button data-d="light" class="dnew ${S.edit.light ? 'on' : ''}"><i>💡</i>燈光</button>
      </div>
      <button class="primary ddone" data-d="done">完成</button>`;
    const pal = $('decoPal'); pal.style.bottom = `calc(${barH() + 4}px + env(safe-area-inset-bottom))`; // sits right above the bar, however tall it wraps
    if (S.edit.buy) { pal.hidden = false; pal.innerHTML = buyHtml(); return; }
    if (S.edit.light) { pal.hidden = false; pal.innerHTML = lightHtml(); return; }
    if (it && S.edit.fl && carry(it)) { pal.hidden = false;
      pal.innerHTML = `<div class="dph"><b>${it.name}</b><small>搬到哪一層？會放在那層的空位，再拖到想放的地方</small></div><div class="dsw">` +
        decoFloors(it).map(f => `<button data-mf="${f}" ${f === it.f ? 'disabled' : ''} class="${f === it.f ? 'on' : ''}"><b style="font-size:18px">${fname(f)}</b>${f === it.f ? '現在這層' : '搬過去'}</button>`).join('') + '</div>';
      return; }
    if (!it && S.edit.colors) { const cur = (G.floors || {})[S.view] || ''; pal.hidden = false;
      pal.innerHTML = `<div class="dph"><b>${fname(S.view)} 地板</b><small>原色免費，換其他顏色每次 ${yen(FLOOR_PRICE)}・手上 ${yen(G.cash)}</small></div><div class="dsw">` +
        [['', '原色', null], ...Object.entries(FLOOR_COLS).map(([k, c]) => [k, c.name, c.rgb])].map(([k, nm, rgb]) =>
          `<button data-fcol="${k}" class="${cur === k ? 'on' : ''}">${chip(rgb || [196, 140, 88])}${nm}</button>`).join('') + '</div>';
      return; }
    pal.hidden = !(it && S.edit.colors);
    if (!pal.hidden) pal.innerHTML = `<div class="dph"><b>${it.name}</b><small>原色免費，換其他顏色每次 ${yen(it.price)}・手上 ${yen(G.cash)}</small></div><div class="dsw">` +
      [['', '原色'], ...Object.entries(COLORS).map(([k, c]) => [k, c.name])].map(([k, nm]) =>
        `<button data-col="${k}" class="${(r.col || '') === k ? 'on' : ''}"><img src="${swatch(it, k)}" alt="">${nm}</button>`).join('') + '</div>';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('#decoUi button'); if (!b || b.disabled) return;
    if (b.dataset.mf) { const it = sel(); if (it) carryTo(it, +b.dataset.mf); return; }
    if (b.dataset.bcat !== undefined) { S.edit.bcat = b.dataset.bcat; sfx('ui_click'); render(); return; }
    if (b.dataset.bk) return buyHere(b.dataset.bk, b.dataset.cr === '1');
    if (b.dataset.lt !== undefined) return setLight(b.dataset.lt, null);
    if (b.dataset.lb !== undefined) return setLight(null, +b.dataset.lb);
    if (b.dataset.fcol !== undefined) return paintFloor(b.dataset.fcol);
    if (b.dataset.d) act(b.dataset.d); else if (b.dataset.un) unhide(b.dataset.un); else if (b.dataset.col !== undefined) paint(b.dataset.col);
  });
  // drawn over the scene while arranging: outlines, the red no-go spots and the piece being dragged
  function draw(f) {
    if (D && D.moved && D.ev) { // dragging to the screen's edge scrolls the shop along (phones show only part of a floor)
      const r = cv.getBoundingClientRect(), x = D.ev.clientX, y = D.ev.clientY, dir = x < r.left + 48 ? -1 : x > r.right - 48 ? 1 : 0;
      const bot = r.bottom - barH(), dv = y < r.top + 48 ? -1 : y > bot - 40 && y < bot ? 1 : 0;
      if (dir || dv) { CAM.x += dir * 7 / V.s; CAM.y += dv * 7 / V.s; CAM.hold = 0; move({ pointerId: D.id, clientX: x, clientY: y }); }
    }
    const list = here().filter(it => !hid(it.refs[0]));
    g.save();
    for (const it of list) { const b = vbox(it), on = S.edit.sel === it.key;
      g.setLineDash(on ? [] : [6, 5]); g.lineWidth = on ? 3 : 1.6; g.strokeStyle = on ? '#D9773E' : 'rgba(255,255,255,.9)';
      g.beginPath(); g.roundRect ? g.roundRect(b.x0 - 4, b.y0 - 4, b.x1 - b.x0 + 8, b.y1 - b.y0 + 8, 8) : g.rect(b.x0 - 4, b.y0 - 4, b.x1 - b.x0 + 8, b.y1 - b.y0 + 8); g.stroke(); }
    g.setLineDash([]);
    if (D && D.moved) {
      const it = D.it, dx = D.x - it.ref.x, dy = D.y - it.ref.y, b = vbox(it, dx, dy), s = zs(D.y), vy = zy(D.y);
      if (it.mode !== 'hang') for (const p of blockers(f)) { if (it.ref === p.src || it.ref.staff === p.src) continue; const ps = zs(p.y); g.fillStyle = 'rgba(205,70,55,.22)'; g.strokeStyle = 'rgba(190,60,50,.7)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(p.x, zy(p.y), p.r * ps, p.r * .45 * ps * Math.min(2.2, Z.K), 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
      // 吸附 guides: the row or column it lined up with, and the even gaps
      g.strokeStyle = 'rgba(217,119,62,.85)'; g.lineWidth = 1.6; g.setLineDash([7, 6]);
      for (const q of D.guides || []) { g.beginPath();
        if (q.x != null) { g.moveTo(q.x, Z.on ? Z.B : FLOOR); g.lineTo(q.x, viewH()); }
        else if (q.y != null) { g.moveTo(0, zy(q.y)); g.lineTo(W, zy(q.y)); }
        g.stroke();
        if (q.even) { g.setLineDash([]); g.fillStyle = '#D9773E'; for (const ex of q.even) { g.beginPath(); g.arc(ex, zy(q.y) + 14 * zs(q.y), 4, 0, Math.PI * 2); g.fill(); } g.setLineDash([7, 6]); } }
      g.setLineDash([]);
      const ob = vbox(it); g.fillStyle = 'rgba(60,40,25,.35)'; g.fillRect(ob.x0 - 4, ob.y0 - 4, ob.x1 - ob.x0 + 8, ob.y1 - ob.y0 + 8);
      g.fillStyle = D.err ? 'rgba(210,70,55,.45)' : 'rgba(90,190,100,.45)'; g.strokeStyle = D.err ? '#B8402F' : '#3C8C46'; g.lineWidth = 2;
      g.beginPath(); g.ellipse((b.x0 + b.x1) / 2, vy + (it.mode === 'hang' ? 0 : 4 * s), (b.x1 - b.x0) / 2 + 6, (it.mode === 'hang' ? 6 : 12) * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.globalAlpha = .88; zAt(D.x, D.y, () => { g.translate(dx, dy); for (const c of it.calls()) propArt(c.n, c.x, c.y, c.w); g.translate(-dx, -dy); }); g.globalAlpha = 1;
      if (D.err) { g.font = `700 14px "Noto Sans TC",sans-serif`; const tw = g.measureText(D.err).width + 18, tx = Math.max(tw / 2 + 4, Math.min(W - tw / 2 - 4, (b.x0 + b.x1) / 2)), ty = Math.max(24, b.y0 - 16);
        g.fillStyle = 'rgba(255,250,242,.96)'; g.strokeStyle = '#B8402F'; g.beginPath(); g.roundRect ? g.roundRect(tx - tw / 2, ty - 13, tw, 26, 13) : g.rect(tx - tw / 2, ty - 13, tw, 26); g.fill(); g.stroke();
        g.fillStyle = '#9A3426'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(D.err, tx, ty + 1); }
    }
    g.restore();
  }

  // ---------- page bits ----------
  const css = document.createElement('style');
  css.textContent = `
  .game.deco .joy,.game.deco .actbtn,.game.deco .lbtns,.game.deco .rbtns,.game.deco .drawer,.game.deco .openbtn,.game.deco .falert,.game.deco #tutorial{display:none!important}
  #decoUi{position:absolute;inset:0;pointer-events:none;z-index:6;font-family:"Noto Sans TC",sans-serif;color:#4A3426}
  #decoTip{position:absolute;left:50%;top:calc(58px + env(safe-area-inset-top));transform:translateX(-50%);background:rgba(253,248,238,.96);border:2px solid #D9773E;border-radius:999px;padding:5px 16px;font-size:14px;white-space:nowrap;box-shadow:0 4px 14px rgba(60,40,30,.25);max-width:calc(100% - 24px);overflow:hidden;text-overflow:ellipsis}
  #decoTip b{font-family:"LXGW WenKai TC",serif;font-size:16px}#decoTip small{margin-left:8px;color:#8A6A52}
  #decoBar{position:absolute;left:calc(8px + env(safe-area-inset-left));right:calc(8px + env(safe-area-inset-right));bottom:calc(8px + env(safe-area-inset-bottom));pointer-events:auto;background:rgba(253,248,238,.97);border-radius:18px;box-shadow:0 6px 20px rgba(40,25,15,.35);display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 10px}
  #decoBar button{font:inherit;font-weight:700;font-size:13px;border:2px solid #E2CFB3;background:#fff;border-radius:12px;color:#4A3426;padding:4px 8px;cursor:pointer}
  #decoBar button:disabled{opacity:.4;cursor:default}#decoBar button.on{border-color:#D9773E;background:#FFF1E2}
  #decoBar .dfl{display:flex;align-items:center;gap:6px}#decoBar .dfl .dzoom{margin-left:4px;padding:6px 10px}#decoBar .dfl b{min-width:44px;text-align:center;font-family:"LXGW WenKai TC",serif;font-size:16px}
  #decoBar .dbtns{display:flex;gap:6px;flex-wrap:wrap}#decoBar .dbtns button{display:flex;flex-direction:column;align-items:center;min-width:58px;line-height:1.2}#decoBar .dbtns i{font-style:normal;font-size:17px}
  #decoBar .daway{display:flex;gap:4px;align-items:center;flex-wrap:wrap;max-width:100%}#decoBar .daway small{color:#8A6A52;font-size:12px}#decoBar .daway button{background:#F3E6D2;font-size:12px}
  #decoBar .ddone{margin-left:auto;background:#D9773E;border-color:#D9773E;color:#fff;font-size:16px;padding:8px 20px}
  #decoPal{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom));pointer-events:auto;background:rgba(253,248,238,.98);border-radius:18px;box-shadow:0 8px 24px rgba(40,25,15,.4);padding:10px 12px;max-width:calc(100% - 16px)}
  #decoPal .dph{margin-bottom:6px;font-size:13px}#decoPal .dph b{font-family:"LXGW WenKai TC",serif;font-size:16px;margin-right:8px}#decoPal .dph small{color:#8A6A52}
  #decoPal .dsw{display:flex;gap:6px;overflow-x:auto}
  #decoPal .dsw button{font:inherit;font-size:12px;font-weight:700;color:#4A3426;border:2px solid transparent;background:#F3E6D2;border-radius:12px;padding:4px 4px 5px;width:68px;flex:none;display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer}
  #decoPal .dsw button.on{border-color:#D9773E;background:#FFF1E2}#decoPal .dsw img{height:44px;max-width:58px;object-fit:contain}
  #decoBar .dbtns button.dnew{background:#FFF6E8}
  #decoPal .dph .dback{font:inherit;font-size:12px;font-weight:700;border:2px solid #E2CFB3;background:#fff;border-radius:10px;padding:2px 8px;margin-right:6px;cursor:pointer;color:#4A3426}
  #decoPal .dbuy{gap:8px}#decoPal .dbi{flex:none;width:96px;background:#F3E6D2;border-radius:12px;padding:5px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:12px;text-align:center}
  #decoPal .dbi img{height:46px;max-width:80px;object-fit:contain}#decoPal .dbi b{font-size:12px;line-height:1.2}#decoPal .dbi small{color:#8A6A52;font-size:10px;min-height:12px}
  #decoPal .dbi button{width:auto;flex-direction:row;padding:3px 8px;font-size:12px;background:#fff;border:2px solid #E2CFB3}#decoPal .dbi button.buy{background:#D9773E;border-color:#D9773E;color:#fff}
  #decoPal .dlsw{width:40px;height:30px;border-radius:10px;border:1.5px solid rgba(74,52,38,.3);display:block}#decoPal .dbr{margin-top:6px}#decoPal .dbr button{width:auto;padding:5px 12px}
  #decoPal .dfloor{width:52px;height:40px;border-radius:6px;background:repeating-linear-gradient(90deg,rgba(0,0,0,.13) 0 1px,transparent 1px 13px),linear-gradient(180deg,rgba(255,255,255,.18),rgba(0,0,0,.08)),var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.1);margin:2px 0}
  @media (max-width:560px){#decoBar .dbtns button{min-width:52px;font-size:12px}#decoPal{bottom:calc(150px + env(safe-area-inset-bottom))}}`;
  document.head.appendChild(css);
  const ui = document.createElement('div'); ui.id = 'decoUi'; ui.hidden = true;
  ui.innerHTML = '<div id="decoTip"></div><div id="decoPal" hidden></div><div id="decoBar"></div>';
  $('game').appendChild(ui);
  $('decoBtn').onclick = open;

  const barH = () => { const b = $('decoBar'); return b ? b.offsetHeight + 12 : 0; };
  window.DECO = { tableSpot, barH, light, LIGHTS, chosen: () => !!lightOf().k, scale, fx, tinted, refresh, render, draw, down, move, up, open, close, autoPlace, COLORS };
})();
