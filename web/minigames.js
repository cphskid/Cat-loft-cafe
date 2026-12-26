// 暖陽貓閣 手機「小遊戲」再加三款：🧩 拼拼圖、🏃 貓咪跑酷、🎣 貓咪釣魚，加上每款第一次玩的教學。
// 跟原本四款一樣畫在 300×360 的 #pgame 畫布上，每款每天第一次玩有零用錢（pgEnd 算），今日推薦雙倍。
//   拼拼圖：抓拍時刻的水彩照片，從 2×2 開始，每拼完一幅就進下一關、片數變多（關卡存在存檔 G.mg.pz）。
//           拼完的總幅數 G.mg.pzd 是「排行榜 → 拼圖」的永久排名（supabase/catloft_board.sql 的 catloft_board_puzzle）。
//   跑酷：點畫面（或空白鍵、↑）跳，空中可以再跳一次；吃小魚餅乾 +1、跳過障礙 +1，撞到扣一顆愛心，45 秒或 3 顆心用完結束。
//   釣魚：點一下拋竿，浮標沉下去、出現「！」時快點一下，然後按住收線，讓指針停在綠色區，進度滿了就釣到。60 秒。
//         釣過的魚記在 G.mg.fish（魚圖鑑），16 種，有普通／少見／稀有／傳說。
//   教學：每款第一次按「開始」先看動畫示範（G.mg.tut 記得看過哪幾款），「怎麼玩？」可以再看。
// 用到 index.html 的全域：MINIGAMES、MG_STEP、PG、G、S、g（目前畫布）、ell、poly、rect、rrect、line、wash、text、art、sprite、
// mgBg、mgHud、mgTick、mgFx、mgCat、mgOf、MG_FUR、pgStart、pgEnd、sfx、rand、pick、clamp、INK、FONT、DFONT、CAT_DEFS、
// saveProgress、renderPhone、phoneApp、BOARD、toast。
(function () {
  MINIGAMES.push(
    { id: 'puzzle', name: '拼拼圖', icon: '🧩', best: 'bestPuzzle', per: 1, help: '把下面的拼圖片拖到上面正確的位置，放對了 +3。拼完就進下一關，片數會越來越多。' },
    { id: 'run', name: '貓咪跑酷', icon: '🏃', best: 'bestRun', per: 2, help: '點畫面（或空白鍵）跳起來，在空中可以再跳一次。吃到小魚餅乾 +1、跳過障礙 +1，撞到會少一顆愛心。45 秒，3 顆愛心用完就結束。' },
    { id: 'fish', name: '貓咪釣魚', icon: '🎣', best: 'bestFish', per: 3, help: '點一下拋竿，浮標沉下去、出現「！」時快點一下。接著按住收線，讓指針停在綠色區，進度條滿了就釣到魚。60 秒。' },
  );
  const MG = () => (G.mg = G.mg || { tut: [], pz: 0, pzd: 0, fish: {} });
  // write to the live game and to the start-of-day snapshot, then save, so progress here is kept even if the day is not finished
  function keep(fn) { fn(MG()); if (S && S.startG) { S.startG.mg = S.startG.mg || { tut: [], pz: 0, pzd: 0, fish: {} }; fn(S.startG.mg); } saveProgress(); }
  const myCat = () => { const ids = (G.duty && G.duty.length ? G.duty : ['orange']); const d = CAT_DEFS[pick(ids)]; return (d && d.base) || 'orange'; };
  // 🎣 who goes fishing: the cat you picked in the app (cycles through the cats in this shop), else a random one on duty
  let fisher = null;
  const fishers = () => (S && S.cats ? S.cats : []).filter(k => !k.away);
  const fisherCat = () => fishers().find(k => k.id === fisher) || null;
  const catImg = (base, pose) => art(`cat_${base}_${pose}`) || art(`cat_orange_${pose}`);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  // ---------------------------------------------------------------- 🧩 拼拼圖
  const PICS = ['mo_loaf', 'mo_nap', 'mo_yarn', 'mo_box', 'mo_yawn', 'mo_feather', 'mo_wash', 'mo_bag', 'mo_rain', 'mo_belly', 'mo_latte', 'mo_sunbeam', 'mo_stretch', 'mo_menu', 'mo_taiyaki', 'mo_pile', 'mo_record', 'mo_blanket', 'mo_lap', 'mo_flower', 'mo_tower', 'mo_bubble', 'mo_peek'];
  const SIZES = [[2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5]]; // cols × rows per level; the last one repeats
  const PIMG = {};
  const picImg = n => { let im = PIMG[n]; if (!im) { im = PIMG[n] = new Image(); im.decoding = 'async'; im.src = `assets/${n}.webp`; } return im.complete && im.naturalWidth ? im : null; };
  const BX = 18, BY = 40, BW = 264, BH = 150, SLOTS = [55, 150, 245], SLOT_Y = 292;
  const lvOf = () => clamp(Math.floor(MG().pz || 0), 0, SIZES.length - 1);
  // one jigsaw edge from (x0,y0) to (x1,y1); s = 1 tab bulges outward, -1 a hole, 0 flat. Walked clockwise, so outward is (dy, -dx).
  function edge(x0, y0, x1, y1, s) {
    if (!s) { g.lineTo(x1, y1); return; }
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux, h = PG.tab * s;
    const P = (u, n) => [x0 + ux * L * u + nx * n * h, y0 + uy * L * u + ny * n * h];
    g.lineTo(...P(.36, 0)); g.bezierCurveTo(...P(.42, .05), ...P(.26, 1), ...P(.5, 1)); g.bezierCurveTo(...P(.74, 1), ...P(.58, .05), ...P(.64, 0)); g.lineTo(x1, y1);
  }
  function piecePath(p) {
    const W = PG.pw, H = PG.ph, x = BX + p.c * W, y = BY + p.r * H;
    g.beginPath(); g.moveTo(x, y);
    edge(x, y, x + W, y, p.e[0]); edge(x + W, y, x + W, y + H, p.e[1]); edge(x + W, y + H, x, y + H, p.e[2]); edge(x, y + H, x, y, p.e[3]);
    g.closePath();
  }
  function drawPic(im, a) {
    g.globalAlpha = a;
    if (im) { const sw = im.naturalWidth, sh = sw * BH / BW, sy = (im.naturalHeight - sh) / 2; g.drawImage(im, 0, Math.max(0, sy), sw, Math.min(im.naturalHeight, sh), BX, BY, BW, BH); }
    else { g.fillStyle = '#F2DCC0'; g.fillRect(BX, BY, BW, BH); }
    g.globalAlpha = 1;
  }
  const traySc = () => Math.min(1, 84 / (PG.pw + PG.tab * 2), 92 / (PG.ph + PG.tab * 2));
  function drawPiece(p, lift) {
    const im = picImg(PG.pic), s = p.placed || p === PG.drag ? 1 : traySc();
    g.save(); g.translate(p.x, p.y); g.scale(s, s); g.translate(-p.hx, -p.hy);
    if (lift) { g.save(); g.translate(3, 4); piecePath(p); g.fillStyle = 'rgba(90,60,40,.25)'; g.fill(); g.restore(); }
    piecePath(p); g.save(); g.clip(); drawPic(im, 1);
    if (!im) text(`${p.r * PG.cols + p.c + 1}`, p.hx, p.hy, 18, '#B98A5C', 'center', FONT, 700);
    g.restore(); piecePath(p); g.strokeStyle = p.placed ? 'rgba(106,75,58,.35)' : INK; g.lineWidth = (p.placed ? 1 : 1.5) / s; g.stroke();
    g.restore();
  }
  function puzzleInit() {
    const lv = lvOf(), [cols, rows] = SIZES[lv], pw = BW / cols, ph = BH / rows;
    const pic = pick(PICS.filter(n => n !== PG.lastPic)); PG.lastPic = pic; picImg(pic);
    const vR = Array.from({ length: rows }, () => Array.from({ length: cols - 1 }, () => pick([1, -1])));
    const hR = Array.from({ length: rows - 1 }, () => Array.from({ length: cols }, () => pick([1, -1])));
    const pieces = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const e = [r ? -hR[r - 1][c] : 0, c < cols - 1 ? vR[r][c] : 0, r < rows - 1 ? hR[r][c] : 0, c ? -vR[r][c - 1] : 0];
      const hx = BX + c * pw + pw / 2, hy = BY + r * ph + ph / 2;
      pieces.push({ r, c, e, hx, hy, x: hx, y: hy, placed: false, slot: -1 });
    }
    const queue = pieces.slice().sort(() => Math.random() - .5);
    Object.assign(PG, { t: 20 + cols * rows * 7, lv, cols, rows, pw, ph, tab: Math.min(pw, ph) * .2, pic, pieces, queue, drag: null, end: 0, wait: 3 });
    for (let i = 0; i < SLOTS.length; i++) puzzleFill(i);
  }
  function puzzleFill(i) { const p = PG.queue.shift(); if (!p) return; p.slot = i; p.x = SLOTS[i]; p.y = SLOT_Y; }
  function puzzlePtr(e, px, py) {
    if (PG.end) return;
    if (e.type === 'pointerdown') {
      const s = traySc();
      const p = PG.pieces.filter(p => !p.placed && p.slot >= 0).reverse().find(p => Math.abs(px - p.x) < (PG.pw / 2 + PG.tab) * s + 6 && Math.abs(py - p.y) < (PG.ph / 2 + PG.tab) * s + 6);
      if (p) { PG.drag = p; PG.dox = 0; PG.doy = -Math.min(18, PG.ph * .3); p.x = px + PG.dox; p.y = py + PG.doy; sfx('ui_click'); PG.pieces.splice(PG.pieces.indexOf(p), 1); PG.pieces.push(p); }
      return;
    }
    const p = PG.drag; if (!p) return;
    if (e.type === 'pointermove') { p.x = clamp(px + PG.dox, 10, 290); p.y = clamp(py + PG.doy, 10, 350); return; }
    PG.drag = null;
    if (Math.hypot(p.x - p.hx, p.y - p.hy) < Math.max(16, Math.min(PG.pw, PG.ph) * .38)) {
      const slot = p.slot; Object.assign(p, { x: p.hx, y: p.hy, placed: true, slot: -1 });
      PG.score += 3; sfx('catch'); mgFx(p.hx, p.hy - 6, '+3', '#6E9B4E'); puzzleFill(slot);
      if (PG.pieces.every(p => p.placed)) puzzleDone();
    } else { p.x = SLOTS[p.slot]; p.y = SLOT_Y; sfx('miss'); }
  }
  function puzzleDone() {
    const bonus = Math.ceil(PG.t / 3), up = PG.lv < SIZES.length - 1; PG.score += bonus; sfx('perfect'); PG.end = 2.2;
    keep(m => { m.pzd = (m.pzd || 0) + 1; if (up) m.pz = Math.max(m.pz || 0, PG.lv + 1); });
    if (typeof BOARD !== 'undefined' && BOARD.puzzle) BOARD.puzzle.at = 0;
    const nx = SIZES[lvOf()];
    mgFx(150, 206, `拼好了！時間獎勵 +${bonus}`, '#6E9B4E');
    PG.doneMsg = up ? `下一關變成 ${nx[0]}×${nx[1]}！` : '已經是最大的拼圖了！';
  }
  MG_STEP.puzzle = function (dt) {
    mgTick(dt);
    const im = picImg(PG.pic);
    if (!im && PG.wait > 0) PG.wait -= dt; else PG.t -= dt; // don't run the clock while the picture is still loading
    const c = PG.ctx, saved = g; g = c; mgBg(c);
    rrect(BX - 4, BY - 4, BW + 8, BH + 8, 8, '#FFFDF8', INK, 1.3);
    drawPic(im, PG.end ? 1 : .2);
    if (!PG.end) { g.strokeStyle = 'rgba(106,75,58,.18)'; g.lineWidth = 1; for (const p of PG.pieces) if (!p.placed) { piecePath(p); g.stroke(); } }
    rrect(8, 236, 284, 114, 14, 'rgba(231,185,140,.25)', 'rgba(106,75,58,.3)', 1.2);
    if (!PG.end) for (const p of PG.pieces) if (p.placed) drawPiece(p);
    for (const p of PG.pieces) if (!p.placed && p.slot >= 0 && p !== PG.drag) drawPiece(p);
    const left = PG.pieces.filter(p => !p.placed).length;
    if (PG.end) { text(`完成！已經拼好 ${MG().pzd} 幅`, 150, 270, 15, INK, 'center', FONT, 700); text(PG.doneMsg || '', 150, 300, 14, '#6E9B4E', 'center', FONT, 700); }
    else text(!im ? '照片載入中…' : `第 ${PG.lv + 1} 關 ${PG.cols}×${PG.rows}・還有 ${left} 片`, 150, 222, 13, '#8B776B', 'center', FONT, 700);
    if (PG.drag) drawPiece(PG.drag, true);
    mgHud(`${Math.ceil(Math.max(0, PG.t))} 秒`); g = saved;
    if (PG.end) { if ((PG.end -= dt) <= 0) { PG.end = 0; pgEnd(); } return; }
    if (PG.t <= 0) pgEnd();
  };

  // ---------------------------------------------------------------- 🏃 貓咪跑酷
  const GROUND = 300, CX = 74, GRAV = 1650, JUMP = 600;
  const OBS = [{ k: 'box', w: 32, h: 28 }, { k: 'pot', w: 24, h: 40 }, { k: 'stack', w: 34, h: 54 }];
  function runInit() {
    const city = Array.from({ length: 12 }, (_, i) => ({ x: i * 34, h: rand(40, 110), w: rand(26, 40), c: pick(['#E8CDB0', '#E2C3A6', '#EBD6BE', '#DDBFA3']) }));
    Object.assign(PG, { t: 45, y: GROUND, vy: 0, jumps: 0, spd: 170, scroll: 0, obs: [], treats: [], next: 260, hearts: 3, inv: 0, base: myCat(), city, end: 0, legs: 0 });
  }
  function runJump() {
    if (PG.end || PG.jumps >= 2) return;
    PG.vy = -JUMP * (PG.jumps ? .85 : 1); PG.jumps++; sfx(PG.jumps === 1 ? 'cat_play' : 'catch');
  }
  function spawnRun() {
    const O = pick(PG.t > 30 ? OBS.slice(0, 2) : OBS), x = 320;
    PG.obs.push({ ...O, x, done: false, hit: false });
    const r = Math.random();
    if (r < .45) for (let i = 0; i < 3; i++) PG.treats.push({ x: x - 22 + i * 24 + O.w / 2, y: GROUND - O.h - 34 - (i === 1 ? 16 : 0) }); // an arc over the obstacle
    else if (r < .8) PG.treats.push({ x: x + 120 + rand(0, 40), y: GROUND - 18 });
    PG.next = rand(190, 320) * (PG.spd / 170);
  }
  function drawObs(o, y = GROUND) {
    const x = o.x;
    if (o.k === 'box') { rect(x, y - o.h, o.w, o.h, '#D9AE85', INK, 1.3); line(x, y - o.h + 8, x + o.w, y - o.h + 8, 'rgba(106,75,58,.4)', 1); rect(x + o.w / 2 - 4, y - o.h, 8, 8, '#E9C9A2', null); }
    else if (o.k === 'pot') { poly([[x + 2, y - 20], [x + o.w - 2, y - 20], [x + o.w - 5, y], [x + 5, y]], '#C97A5A', INK, 1.3); ell(x + o.w / 2, y - 28, 11, 12, '#8DB07A', INK, 1.2); ell(x + o.w / 2 - 6, y - 38, 6, 7, '#A3C48E', INK, 1); }
    else { rect(x, y - 28, o.w, 28, '#D9AE85', INK, 1.3); rect(x + 3, y - o.h, o.w - 6, 26, '#E3BC94', INK, 1.3); line(x + 3, y - o.h + 8, x + o.w - 3, y - o.h + 8, 'rgba(106,75,58,.4)', 1); }
  }
  function drawTreat(t) {
    ell(t.x, t.y, 10, 6, '#E9B872', INK, 1.1); poly([[t.x + 8, t.y], [t.x + 15, t.y - 6], [t.x + 15, t.y + 6]], '#E9B872', INK, 1.1); ell(t.x - 5, t.y - 1, 1.3, 1.3, INK);
  }
  MG_STEP.run = function (dt) {
    mgTick(dt);
    if (!PG.end) {
      PG.t -= dt; PG.spd = 170 + (45 - PG.t) * 2.6; const dx = PG.spd * dt; PG.scroll += dx; PG.legs += dt;
      PG.vy += GRAV * dt; PG.y += PG.vy * dt; if (PG.y >= GROUND) { PG.y = GROUND; PG.vy = 0; PG.jumps = 0; }
      if (PG.inv > 0) PG.inv -= dt;
      if ((PG.next -= dx) <= 0) spawnRun();
      for (const o of PG.obs) {
        o.x -= dx;
        if (!o.hit && !o.done && PG.inv <= 0 && o.x < CX + 18 && o.x + o.w > CX - 18 && PG.y > GROUND - o.h + 4) {
          o.hit = true; PG.hearts--; PG.inv = 1.2; sfx('cat_grumpy'); mgFx(CX, PG.y - 60, '撞到了！', '#C65445');
          if (PG.hearts <= 0) PG.end = 1;
        }
        if (!o.hit && !o.done && o.x + o.w < CX - 18) { o.done = true; PG.score++; mgFx(o.x + o.w / 2, GROUND - o.h - 14, '+1', '#6E9B4E'); }
      }
      for (const t of PG.treats) { t.x -= dx; if (!t.got && Math.abs(t.x - CX) < 22 && Math.abs(t.y - (PG.y - 22)) < 28) { t.got = true; PG.score++; sfx('kibble'); mgFx(t.x, t.y - 10, '+1', '#6E9B4E'); } }
      PG.obs = PG.obs.filter(o => o.x > -50); PG.treats = PG.treats.filter(t => t.x > -20 && !t.got);
      for (const b of PG.city) { b.x -= dx * .25; if (b.x < -45) { b.x += 12 * 34; b.h = rand(40, 110); } }
    }
    const c = PG.ctx, saved = g; g = c;
    c.setTransform(1, 0, 0, 1, 0, 0);
    const sky = c.createLinearGradient(0, 0, 0, GROUND); sky.addColorStop(0, '#FBE3C8'); sky.addColorStop(1, '#FFF6EA'); c.fillStyle = sky; c.fillRect(0, 0, 300, 360);
    wash(230, 70, 60, '#F6B98A', .45);
    for (const b of PG.city) { rect(b.x, GROUND - 24 - b.h, b.w, b.h + 24, b.c, 'rgba(106,75,58,.25)', 1); for (let wy = GROUND - b.h - 10; wy < GROUND - 30; wy += 18) rect(b.x + b.w / 2 - 4, wy, 8, 8, 'rgba(255,248,230,.7)', null); }
    rect(-2, GROUND, 304, 62, '#D8BE9C', INK, 1.3);
    const off = PG.scroll % 40; for (let x = -off; x < 300; x += 40) line(x, GROUND + 2, x - 10, 358, 'rgba(106,75,58,.25)', 1);
    for (const o of PG.obs) drawObs(o);
    for (const t of PG.treats) drawTreat(t);
    // the cat: walk pose while running (bobbing), the leaping pose in the air
    if (!(PG.inv > 0 && Math.floor(PG.inv * 10) % 2)) drawRunCat(CX, PG.y, PG.base, PG.legs);
    text('♥'.repeat(Math.max(0, PG.hearts)) + '♡'.repeat(3 - Math.max(0, PG.hearts)), 150, 18, 16, '#D9737A', 'center', FONT, 700);
    mgHud(`${Math.ceil(Math.max(0, PG.t))} 秒`); g = saved;
    if (PG.end) { if ((PG.end -= dt) <= 0) { PG.end = 0; pgEnd(); } return; }
    if (PG.t <= 0) pgEnd();
  };
  function drawRunCat(x, y, base, legs, ground = GROUND) {
    const air = y < ground - 1, im = catImg(base, air ? 3 : 0), bob = air ? 0 : Math.abs(Math.sin(legs * 14)) * 3;
    ell(x, ground + 2, 22 * (1 - (ground - y) / 260), 4, 'rgba(90,60,40,.18)');
    if (im) sprite(im, x, y - bob, air ? 56 : 46); else mgCat(x, y - 22 - bob, 18, MG_FUR[0]);
  }

  // ---------------------------------------------------------------- 🎣 貓咪釣魚
  const WATER = 172, TIP = [124, 112];
  // rarity 0 普通 1 少見 2 稀有 3 傳說; w = how often it bites; str = how hard it pulls; shape: fish / puffer / boot / can
  const FISH = [
    { k: 'small', name: '小魚', r: 0, pts: 1, w: 22, str: .5, col: '#9DB8C6', s: .8, desc: '池塘裡最常見的小魚。' },
    { k: 'creek', name: '溪哥', r: 0, pts: 1, w: 16, str: .55, col: '#B7C7A4', s: .85, stripe: '#E58E7A', desc: '身上有一點點粉紅色的線。' },
    { k: 'mack', name: '竹莢魚', r: 0, pts: 2, w: 14, str: .8, col: '#7F9FB5', s: 1, desc: '銀亮亮的，貓咪最愛。' },
    { k: 'tilap', name: '吳郭魚', r: 0, pts: 2, w: 12, str: .8, col: '#8E9A7E', s: 1.05, desc: '很會躲在水草裡。' },
    { k: 'saba', name: '鯖魚', r: 1, pts: 2, w: 8, str: .9, col: '#6F93A8', s: 1.05, stripe: '#3F5D70', desc: '背上有波浪花紋。' },
    { k: 'ayu', name: '香魚', r: 1, pts: 3, w: 6, str: .9, col: '#C7CFA0', s: .95, desc: '聞起來有一股西瓜香。' },
    { k: 'bream', name: '鯛魚', r: 1, pts: 3, w: 6, str: 1, col: '#E58E7A', s: 1.1, desc: '紅通通的，看起來很喜氣。' },
    { k: 'kurodai', name: '黑鯛', r: 1, pts: 3, w: 4, str: 1.1, col: '#5D6066', s: 1.1, desc: '力氣很大，要慢慢收線。' },
    { k: 'bass', name: '鱸魚', r: 2, pts: 4, w: 3, str: 1.15, col: '#A0A78C', s: 1.2, stripe: '#6E7458', desc: '大嘴巴，一口就咬住。' },
    { k: 'grouper', name: '石斑魚', r: 2, pts: 4, w: 2.5, str: 1.2, col: '#B58A5C', s: 1.25, spot: '#7A5A3C', desc: '身上都是咖啡色的點點。' },
    { k: 'salmon', name: '鮭魚', r: 2, pts: 4, w: 2.5, str: 1.2, col: '#E9A28A', s: 1.25, desc: '橘色的肉，貓咪看了會流口水。' },
    { k: 'puffer', name: '河豚', r: 2, pts: 3, w: 2.5, str: .9, col: '#E8D49A', s: 1, shape: 'puffer', spot: '#A68A52', desc: '一緊張就會鼓起來。' },
    { k: 'koi', name: '金色錦鯉', r: 3, pts: 5, w: 1.2, str: 1.3, col: '#F0B54A', s: 1.3, spot: '#D8612E', desc: '傳說釣到會有好運氣。' },
    { k: 'rainbow', name: '彩虹魚', r: 3, pts: 6, w: .8, str: 1.35, col: '#9FC9E0', s: 1.2, rainbow: true, desc: '只有好天氣才看得到。' },
    { k: 'boot', name: '舊靴子', r: 0, pts: 0, w: 6, str: .3, col: '#8A6A55', s: 1, shape: 'boot', desc: '誰把靴子丟進池塘的啦！' },
    { k: 'can', name: '空罐子', r: 0, pts: 0, w: 5, str: .3, col: '#C9D0D4', s: 1, shape: 'can', desc: '撿起來丟進回收桶。' },
  ];
  const RARE = [['普通', '#9AA58E'], ['少見', '#5E8C9A'], ['稀有', '#8A6FB0'], ['傳說', '#D9A23A']];
  function pickFish() { const tot = FISH.reduce((a, f) => a + f.w, 0); let r = Math.random() * tot; for (const f of FISH) if ((r -= f.w) < 0) return f; return FISH[0]; }
  function fishInit() { Object.assign(PG, { t: 60, st: 'idle', bx: 0, bt: 0, ten: .3, prog: 0, fish: null, hold: false, pull: 0, low: 0, cast: 0, base: (fisherCat() && CAT_DEFS[fisherCat().id] && CAT_DEFS[fisherCat().id].base) || myCat(), bucket: [], msg: '', msgT: 0, end: 0, isNew: false }); }
  function fishSay(m) { PG.msg = m; PG.msgT = 1.4; }
  function fishPress() {
    if (PG.end) return;
    if (PG.st === 'idle') { PG.st = 'cast'; PG.cast = 0; PG.bx = rand(175, 255); sfx('ui_click'); return; }
    if (PG.st === 'wait') { PG.st = 'idle'; fishSay('太早了，魚還沒咬'); sfx('miss'); return; }
    if (PG.st === 'bite') { PG.st = 'reel'; PG.fish = pickFish(); PG.ten = .45; PG.prog = .12; PG.pull = rand(.4, 1); PG.low = 0; sfx('catch'); PG.hold = true; return; }
    if (PG.st === 'reel') PG.hold = true;
  }
  function fishRelease() { PG.hold = false; }
  function drawFish(f, x, y, s) {
    s *= f.s || 1;
    if (f.shape === 'boot') { poly([[x - 10 * s, y - 16 * s], [x + 4 * s, y - 16 * s], [x + 4 * s, y], [x + 16 * s, y + 2 * s], [x + 16 * s, y + 10 * s], [x - 10 * s, y + 10 * s]], f.col, INK, 1.3); line(x - 10 * s, y + 6 * s, x + 16 * s, y + 6 * s, 'rgba(60,40,30,.5)', 1.2); return; }
    if (f.shape === 'can') { rrect(x - 9 * s, y - 14 * s, 18 * s, 28 * s, 3 * s, f.col, INK, 1.3); rect(x - 9 * s, y - 4 * s, 18 * s, 9 * s, '#E05A4E', null); ell(x, y - 14 * s, 9 * s, 2.5 * s, '#E6EAEC', INK, 1); return; }
    if (f.shape === 'puffer') {
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; line(x + Math.cos(a) * 14 * s, y + Math.sin(a) * 13 * s, x + Math.cos(a) * 19 * s, y + Math.sin(a) * 18 * s, INK, 1.1); }
      poly([[x + 13 * s, y], [x + 22 * s, y - 7 * s], [x + 22 * s, y + 7 * s]], f.col, INK, 1.2);
      ell(x, y, 16 * s, 15 * s, f.col, INK, 1.3); for (const [a, b] of [[-4, -7], [5, -5], [2, 6], [-7, 3]]) ell(x + a * s, y + b * s, 2 * s, 2 * s, f.spot);
      ell(x - 8 * s, y - 3 * s, 2.4 * s, 2.4 * s, INK); ell(x - 13 * s, y + 3 * s, 2.5 * s, 1.6 * s, '#D98A8A'); return;
    }
    poly([[x + 16 * s, y], [x + 28 * s, y - 10 * s], [x + 28 * s, y + 10 * s]], f.col, INK, 1.2);
    poly([[x - 4 * s, y - 9 * s], [x + 6 * s, y - 15 * s], [x + 9 * s, y - 8 * s]], f.col, INK, 1.1);
    ell(x, y, 20 * s, 11 * s, f.col, INK, 1.3);
    if (f.rainbow) { g.save(); g.beginPath(); g.ellipse(x, y, 19 * s, 10 * s, 0, 0, Math.PI * 2); g.clip(); ['#F2A0A0', '#F6D38A', '#B9D99A', '#A8CBE8', '#C8B0E0'].forEach((cl, i) => { g.fillStyle = cl; g.fillRect(x - 20 * s + i * 8 * s, y - 12 * s, 8 * s, 24 * s); }); g.restore(); ell(x, y, 20 * s, 11 * s, null, INK, 1.3); }
    if (f.stripe) for (let i = -1; i <= 1; i++) line(x + i * 6 * s, y - 8 * s, x + i * 6 * s + 3 * s, y + 6 * s, f.stripe, 1.3 * s);
    if (f.spot) for (const [a, b] of [[2, -4], [9, 2], [-4, 3], [5, -1]]) ell(x + a * s, y + b * s, 2.6 * s, 2 * s, f.spot);
    ell(x - 3 * s, y + 4 * s, 12 * s, 4 * s, 'rgba(255,255,255,.3)');
    ell(x - 12 * s, y - 2 * s, 2 * s, 2 * s, INK);
  }
  MG_STEP.fish = function (dt) {
    mgTick(dt); if (PG.msgT > 0) PG.msgT -= dt;
    if (!PG.end) {
      PG.t -= dt; PG.bt += dt;
      if (PG.st === 'cast' && (PG.cast += dt * 2.2) >= 1) { PG.st = 'wait'; PG.timer = rand(1.2, 3.2); sfx('pour'); }
      else if (PG.st === 'wait' && (PG.timer -= dt) <= 0) { PG.st = 'bite'; PG.timer = .9; sfx('meow_ask'); }
      else if (PG.st === 'bite' && (PG.timer -= dt) <= 0) { PG.st = 'idle'; fishSay('魚跑掉了，再拋一次'); sfx('miss'); }
      else if (PG.st === 'reel') {
        const f = PG.fish;
        PG.ten += (PG.hold ? .8 : -.7) * dt;
        if ((PG.pull -= dt) <= 0) { PG.pull = rand(.35, 1.1); PG.ten += rand(.07, .18) * f.str; }
        PG.ten = Math.max(0, PG.ten);
        const ok = PG.ten > .35 && PG.ten < .75;
        PG.prog = clamp(PG.prog + (ok ? .4 / (.6 + .4 * f.str) : -.1) * dt, 0, 1);
        PG.low = PG.ten < .08 ? PG.low + dt : 0;
        if (PG.ten >= 1) { PG.st = 'idle'; PG.hold = false; fishSay('線斷了！拉太用力'); sfx('wrong'); }
        else if (PG.low > 1.5) { PG.st = 'idle'; fishSay('魚溜走了，要按住收線'); sfx('miss'); }
        else if (PG.prog >= 1) {
          PG.st = 'show'; PG.timer = 1.4; PG.hold = false; PG.score += f.pts; PG.bucket.push(f);
          PG.isNew = !(MG().fish || {})[f.k]; keep(m => { m.fish = m.fish || {}; m.fish[f.k] = (m.fish[f.k] || 0) + 1; if (f.pts) { m.box = m.box || {}; m.box[f.k] = Math.min(99, (m.box[f.k] || 0) + 1); } });
          sfx(PG.isNew || f.pts >= 3 ? 'perfect' : f.pts ? 'meow_happy' : 'cat_grumpy');
          mgFx(150, 92, f.pts ? `釣到${f.name}！+${f.pts}` : `是${f.name}…`, f.pts ? '#6E9B4E' : '#8B776B');
        }
      } else if (PG.st === 'show' && (PG.timer -= dt) <= 0) PG.st = 'idle';
      if (PG.t <= 0) PG.end = .6;
    }
    const c = PG.ctx, saved = g; g = c; c.setTransform(1, 0, 0, 1, 0, 0);
    fishScene(PG.bt);
    const im = catImg(PG.base, 1); if (im) sprite(im, 50, 228, 62); else mgCat(50, 200, 20, MG_FUR[0]);
    if (PG.bucket.length) text(`${PG.bucket.filter(f => f.pts).length}`, 96, 216, 12, '#FFFFFF', 'center', FONT, 700);
    // rod and line
    const reel = PG.st === 'reel', bend = reel ? PG.ten * 16 : 0;
    const tip = drawRod(bend);
    let bx = PG.bx, by = WATER + 6;
    if (PG.st === 'cast') { const u = PG.cast; bx = tip[0] + (PG.bx - tip[0]) * u; by = tip[1] + (WATER + 6 - tip[1]) * u - Math.sin(u * Math.PI) * 50; }
    if (PG.st === 'wait') by += Math.sin(PG.bt * 3) * 1.5 + (Math.sin(PG.bt * 11) > .93 ? 3 : 0);
    if (PG.st === 'bite') by += 7;
    if (reel) { bx = PG.bx - PG.prog * (PG.bx - 140) + Math.sin(PG.bt * 9) * 5 * PG.fish.str; by += 4; }
    if (PG.st !== 'idle' && PG.st !== 'show') drawBobber(tip, bx, by, reel || PG.st === 'bite', PG.bt);
    if (PG.st === 'bite') bang(50, 154);
    if (PG.st === 'show') { drawFish(PG.fish, 150, 134, 1.5); if (PG.isNew) { rrect(112, 158, 76, 20, 10, '#D9A23A', null); text('✨ 新發現！', 150, 168, 12, '#FFFFFF', 'center', FONT, 700); } }
    if (reel) {
      gauge(262, 196, 140, PG.ten);
      rrect(130, 40, 120, 12, 6, '#FFFDF8', INK, 1.1); rrect(131, 41, 118 * PG.prog, 10, 5, '#8DB07A', null);
      text('進度', 124, 46, 11, '#8B776B', 'right', FONT, 700);
      text(PG.hold ? '收線中…' : '按住收線', 190, 352, 13, '#5E7F86', 'center', FONT, 700);
    }
    const hint = PG.msgT > 0 ? PG.msg : PG.st === 'idle' ? '點一下拋竿' : PG.st === 'wait' ? '等浮標沉下去…' : PG.st === 'bite' ? '快點一下！' : '';
    if (hint) { rrect(150 - 80, 68, 160, 26, 13, 'rgba(255,253,248,.92)', 'rgba(106,75,58,.4)', 1); text(hint, 150, 81, 13, PG.st === 'bite' ? '#C65445' : INK, 'center', FONT, 700); }
    mgHud(`${Math.ceil(Math.max(0, PG.t))} 秒`); g = saved;
    if (PG.end) { if ((PG.end -= dt) <= 0) { PG.end = 0; pgEnd(); } }
  };
  function fishScene(t) {
    g.fillStyle = '#FFF4E4'; g.fillRect(0, 0, 300, WATER); wash(240, 60, 70, '#F6CFA0', .4);
    for (let i = 0; i < 7; i++) ell(20 + i * 48, WATER - 6, 30, 22 + (i % 3) * 6, i % 2 ? '#B9CFA0' : '#A9C48F', 'rgba(106,75,58,.3)', 1);
    const wg = g.createLinearGradient(0, WATER, 0, 360); wg.addColorStop(0, '#BFDCE0'); wg.addColorStop(1, '#8FBFC9'); g.fillStyle = wg; g.fillRect(0, WATER, 300, 188);
    for (let i = 0; i < 6; i++) { const yy = WATER + 22 + i * 28, xx = ((t * 12 + i * 57) % 340) - 20; line(xx, yy, xx + 26, yy, 'rgba(255,255,255,.55)', 1.4); }
    rect(-4, 226, 120, 14, '#B98A5C', INK, 1.3); for (let x = 10; x < 110; x += 32) rect(x, 240, 8, 120, '#9E7552', INK, 1.1);
    rrect(84, 204, 24, 22, 4, '#9FB3BE', INK, 1.2);
  }
  function drawRod(bend) {
    g.beginPath(); g.moveTo(62, 200); g.quadraticCurveTo(96, 150 + bend, TIP[0], TIP[1] + bend); g.strokeStyle = '#7A5A44'; g.lineWidth = 3; g.lineCap = 'round'; g.stroke();
    return [TIP[0], TIP[1] + bend];
  }
  function drawBobber(tip, bx, by, ring, t) {
    line(tip[0], tip[1], bx, by, 'rgba(106,75,58,.7)', 1);
    if (ring) ell(bx, by + 2, 14 + Math.sin(t * 8) * 3, 4, null, 'rgba(255,255,255,.8)', 1.3);
    ell(bx, by - 4, 5, 6, '#E05A4E', INK, 1.1); ell(bx, by - 8, 5, 3, '#FFFFFF', INK, 1);
  }
  function bang(x, y) { rrect(x - 14, y - 14, 28, 28, 8, '#FFFDF8', INK, 1.3); text('！', x, y, 20, '#C65445', 'center', FONT, 900); }
  function gauge(gx, gy, gh, v) {
    rrect(gx, gy, 24, gh, 10, '#FFFDF8', INK, 1.3);
    g.fillStyle = 'rgba(110,155,78,.45)'; g.fillRect(gx + 2, gy + gh * (1 - .75), 20, gh * .4);
    g.fillStyle = 'rgba(198,84,69,.25)'; g.fillRect(gx + 2, gy + 2, 20, gh * .12);
    const my = gy + gh * (1 - clamp(v, 0, 1)); rect(gx - 6, my - 2, 36, 4, '#6A4B3A', null);
  }
  // fish dex thumbnails, drawn once into data URLs
  const THUMB = {};
  function thumb(f, got) {
    const key = f.k + (got ? 1 : 0); if (THUMB[key]) return THUMB[key];
    const cv = document.createElement('canvas'); cv.width = 120; cv.height = 80; const saved = g; g = cv.getContext('2d'); g.scale(2, 2);
    drawFish(f, 26, 20, .72); if (!got) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#B9AA9A'; g.fillRect(0, 0, 60, 40); }
    g = saved; return (THUMB[key] = cv.toDataURL());
  }
  function dexHtml() {
    const got = MG().fish || {}, n = FISH.filter(f => got[f.k]).length;
    return `<p class="kh" style="margin:8px 0 4px">🐟 魚圖鑑 ${n}/${FISH.length}</p><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">` +
      FISH.map(f => { const c = got[f.k] || 0, [rn, rc] = RARE[f.r];
        return `<div class="item" style="margin:0;padding:6px 4px;text-align:center"><img src="${thumb(f, c)}" alt="" style="width:100%;max-width:60px;height:auto"><div class="nm" style="font-size:12px">${c ? esc(f.name) : '？？？'}</div>` +
          `<div class="sub" style="font-size:10px"><span style="color:${rc}">${rn}</span>${c ? `・${c} 條` : ''}</div>${c ? `<div class="sub" style="font-size:10px">${esc(f.desc)}</div>` : ''}</div>`; }).join('') + '</div>';
  }

  // 🪣 魚桶: fish you caught can be sold or fed to a cat in this shop (daughter's notes 2026-12-26). Old boots and cans aren't kept.
  const SELL = [20, 50, 150, 500], FEED = [2, 4, 8, 15]; // by rarity: ¥ when sold, 親密度 when fed
  const SELL_MAX = 10, EAT_MAX = 3; // a day: fish sold, fish each cat eats
  const boxN = () => Object.values(MG().box || {}).reduce((a, n) => a + n, 0);
  let showBox = false;
  function boxHtml() {
    const box = MG().box || {}, list = FISH.filter(f => box[f.k]), cats = fishers();
    if (!list.length) return `<p class="muted" style="text-align:center">魚桶是空的。釣到的魚會放在這裡，可以賣掉換錢，或拿去餵貓咪。</p>`;
    return `<p class="kh" style="margin:8px 0 4px">🪣 魚桶 ${boxN()} 條</p><p class="muted" style="margin:0 0 6px">賣掉換錢（一天最多 ${SELL_MAX} 條），或餵給這家店的貓咪，親密度會增加（每隻貓一天最多吃 ${EAT_MAX} 條）。</p>` + list.map(f => { const [rn, rc] = RARE[f.r];
      return `<div class="item" style="margin:0 0 6px;padding:6px 8px"><div style="display:flex;flex-direction:row;align-items:center;gap:8px;text-align:left"><img src="${thumb(f, 1)}" alt="" style="width:52px;height:auto;flex:none"><div style="flex:1;min-width:0"><div class="nm">${esc(f.name)} ×${box[f.k]}</div><div class="sub"><span style="color:${rc}">${rn}</span>・賣 ${yen(SELL[f.r])}・餵貓 親密度 +${FEED[f.r]}</div></div>` +
        `<div style="display:flex;flex-direction:column;gap:4px;flex:none"><button data-fsell="${f.k}">賣 ${yen(SELL[f.r])}</button>${cats.length ? `<button class="primary" data-ffeed="${f.k}">🐟 餵貓</button>` : ''}</div></div></div>`; }).join('') +
      (feedFish ? `<div class="item" style="margin:6px 0"><div class="nm">要把${esc((FISH.find(f => f.k === feedFish) || {}).name || '')}給誰吃？</div><div class="row" style="flex-wrap:wrap;gap:6px;margin:6px 0 0">${cats.map(k => `<button data-fcat2="${k.id}">${esc(k.name)}</button>`).join('')}</div></div>` : '');
  }
  let feedFish = null;
  function useFish(k, how, catId) {
    const f = FISH.find(x => x.k === k), box = MG().box || {}; if (!f || !box[k]) return;
    const T = S.fishDay || (S.fishDay = { sold: 0, ate: {} }); // daily limits, so fishing can't be farmed for endless money or bond
    if (how === 'sell' && T.sold >= SELL_MAX) return toast(`今天已經賣了 ${SELL_MAX} 條，魚販說明天再來`);
    if (how === 'feed' && (T.ate[catId] || 0) >= EAT_MAX) return toast(`今天已經吃了 ${EAT_MAX} 條魚，吃太多會胖喔`);
    if (how === 'sell') { T.sold++; keep(m => { m.box[k]--; if (!m.box[k]) delete m.box[k]; }); G.cash += SELL[f.r]; sfx('coins'); toast(`賣掉${f.name}，拿到 ${yen(SELL[f.r])}`); if ($('cash')) $('cash').textContent = yen(G.cash); }
    else { const cat = fishers().find(c => c.id === catId); if (!cat) return;
      T.ate[catId] = (T.ate[catId] || 0) + 1; keep(m => { m.box[k]--; if (!m.box[k]) delete m.box[k]; }); cat.hunger = Math.max(0, (cat.hunger || 0) - 20); addBond(cat, FEED[f.r]); sfx('meow_happy');
      toast(`${cat.name}吃了${f.name}，好開心！親密度 +${FEED[f.r]}`); feedFish = null; }
    renderPhone();
  }

  // ---------------------------------------------------------------- 第一次玩的教學（動畫示範）
  function wrapLines(s, n) {
    const out = []; for (const part of String(s).split(/(?<=。)/)) { let p = part.trim(); while (p.length > n) { out.push(p.slice(0, n)); p = p.slice(n); } if (p) out.push(p); }
    return out;
  }
  const finger = (x, y, down) => { if (down) ell(x, y, 14, 14, 'rgba(217,119,62,.25)', 'rgba(217,119,62,.7)', 2); text('👆', x + 4, y + 16, 26, INK); };
  const DEMO = {
    puzzle(t) {
      const u = (t % 3) / 3;
      rrect(96, 66, 108, 88, 6, '#FFFDF8', 'rgba(106,75,58,.5)', 1.2); g.setLineDash([4, 4]); rrect(123, 88, 54, 44, 4, null, 'rgba(106,75,58,.6)', 1.2); g.setLineDash([]);
      const k = u < .15 ? 0 : u > .75 ? 1 : (u - .15) / .6, px = 150 + (1 - k) * 70 * (u < .85 ? 1 : 0), py = 110 + (1 - k) * 70 * (u < .85 ? 1 : 0);
      rrect(px - 27, py - 22, 54, 44, 4, '#E7B98C', INK, 1.4); text('🐾', px, py, 16);
      if (u < .8) finger(px + 6, py + 6, u > .1);
      if (u > .8) text('+3', 150, 70, 16, '#6E9B4E', 'center', FONT, 700);
    },
    run(t) {
      const u = (t % 2.2) / 2.2, bx = 260 - u * 260, gy = 186, j = bx < 120 && bx > 30 ? Math.sin((120 - bx) / 90 * Math.PI) : 0;
      rect(-2, gy, 304, 8, '#D8BE9C', INK, 1.2);
      drawObs({ k: 'box', w: 30, h: 26, x: bx }, gy);
      drawRunCat(80, gy - j * 52, PG.base || myCat(), t, gy);
      if (bx < 140 && bx > 110) finger(220, 120, true); else finger(220, 120, false);
    },
    fish(t) {
      const u = t % 4, saved = g;
      g.save(); g.beginPath(); g.rect(0, 40, 300, 170); g.clip(); g.translate(0, -36); g.scale(1, 1);
      fishScene(t); const im = catImg(PG.base || myCat(), 1); if (im) sprite(im, 50, 228, 62);
      const tip = drawRod(u > 2.2 ? 10 : 0); drawBobber(tip, 210, WATER + 6 + (u > 1 && u < 2.2 ? 7 : 0), u > 1, t);
      if (u > 1 && u < 2.2) bang(50, 154);
      g.restore(); g = saved;
      if (u > 2.2) gauge(262, 70, 120, .45 + Math.sin(t * 3) * .12);
      finger(150, 120, (u > 1.3 && u < 1.6) || u > 2.2);
      rrect(80, 184, 140, 24, 12, 'rgba(255,253,248,.95)', 'rgba(106,75,58,.4)', 1);
      text(u < 1 ? '等浮標…' : u < 2.2 ? '出現「！」快點' : '按住，指針留在綠色', 150, 196, 13, '#5E7F86', 'center', FONT, 700);
    },
  };
  const STEPS = {
    puzzle: ['按住下面的拼圖片', '拖到上面對的位置放開，放對 +3', '拼完會進下一關，片數越來越多！'],
    run: ['點一下畫面＝跳', '在空中再點一下＝跳更高', '吃餅乾、跳過障礙得分，撞到扣愛心'],
    fish: ['點一下拋竿，等浮標沉下去', '看到「！」快點一下，魚就上鉤了', '按住收線、放開放線，指針要留在綠色區'],
  };
  MG_STEP.tut = function (dt) {
    PG.tt += dt;
    const M = mgOf(PG.tg), c = PG.ctx, saved = g; g = c; mgBg(c);
    text(`怎麼玩：${M.icon} ${M.name}`, 150, 24, 17, INK, 'center', DFONT, 700);
    const steps = STEPS[PG.tg];
    if (DEMO[PG.tg]) DEMO[PG.tg](PG.tt);
    else { text(M.icon, 150, 110, 54, INK); }
    const lines = steps ? steps.map((s, i) => `${i + 1}. ${s}`) : wrapLines(M.help, 18);
    rrect(14, 214, 272, 22 * Math.min(5, lines.length) + 16, 12, '#FFFDF8', 'rgba(106,75,58,.35)', 1.2);
    lines.slice(0, 5).forEach((s, i) => text(s, 26, 233 + i * 22, 13, INK, 'left', FONT, 700));
    text('點畫面或按「知道了，開始！」', 150, 346, 12, '#8B776B', 'center', FONT, 700);
    g = saved;
  };
  // returns true when pgStart should stop here and show the how-to instead
  function teach(game) {
    if (PG.game === 'tut' && PG.run) { if (PG.tg === game) { const id = game; if (!MG().tut.includes(id)) keep(m => { m.tut = [...new Set([...(m.tut || []), id])]; }); return false; } }
    const M = mgOf(game), seen = (MG().tut || []).includes(game) || (G.stats[M.best] || 0) > 0;
    if (seen && !PG.forceTut) return false;
    PG.forceTut = false;
    const cvs = document.getElementById('pgame');
    Object.assign(PG, { run: true, game: 'tut', tg: game, tt: 0, last: performance.now(), ctx: cvs.getContext('2d'), fx: [], score: 0, base: myCat() });
    const bt = document.getElementById('pgStart'); if (bt) { bt.hidden = false; bt.textContent = '知道了，開始！'; }
    const out = document.getElementById('pgOut'); if (out) out.textContent = '';
    cancelAnimationFrame(PG.raf); PG.raf = requestAnimationFrame(pgLoop);
    return true;
  }

  // ---------------------------------------------------------------- hooks called from index.html (pgStart / pgPointer / phone app)
  let showDex = false;
  window.MG2 = {
    init: { puzzle: puzzleInit, run: runInit, fish: fishInit },
    teach,
    ptr: {
      tut: e => { if (e.type === 'pointerdown') pgStart(); },
      puzzle: puzzlePtr,
      run: e => { if (e.type === 'pointerdown') runJump(); },
      fish: e => { if (e.type === 'pointerdown') fishPress(); else if (e.type !== 'pointermove') fishRelease(); },
    },
    // extra rows under the start button in the 小遊戲 app
    html(id) {
      let h = `<div class="row" style="margin:6px 0 0;justify-content:center;gap:6px;flex-wrap:wrap"><button id="pgHelp">❓ 怎麼玩？</button>`;
      if (id === 'puzzle') { const [c, r] = SIZES[lvOf()]; h += `<button id="pgRank">🏆 拼圖排行榜</button></div><p class="muted" style="text-align:center;margin:4px 0">已經拼好 ${MG().pzd || 0} 幅・現在第 ${lvOf() + 1} 關（${c}×${r}）</p>`; }
      else if (id === 'fish') { const got = MG().fish || {}, fc = fisherCat(), cats = fishers();
        h += `<button id="pgDex" class="${showDex ? 'primary' : ''}">🐟 魚圖鑑 ${FISH.filter(f => got[f.k]).length}/${FISH.length}</button><button id="pgBox" class="${showBox ? 'primary' : ''}">🪣 魚桶 ${boxN()}</button>${cats.length > 1 ? `<button id="pgWho">🐱 ${fc ? `${esc(fc.name)}去釣` : '隨便一隻貓去釣'}・換</button>` : ''}</div>${showDex ? dexHtml() : ''}${showBox ? boxHtml() : ''}`; }
      else h += '</div>';
      return h;
    },
    bind(sc) {
      const q = s => sc.querySelector(s);
      q('#pgHelp') && (q('#pgHelp').onclick = () => { sfx('ui_click'); PG.forceTut = true; if (PG.game === 'tut') PG.run = false; pgStart(); });
      q('#pgDex') && (q('#pgDex').onclick = () => { sfx('ui_click'); showDex = !showDex; showBox = false; PG.run = false; renderPhone(); });
      q('#pgBox') && (q('#pgBox').onclick = () => { sfx('ui_click'); showBox = !showBox; showDex = false; feedFish = null; PG.run = false; renderPhone(); });
      q('#pgWho') && (q('#pgWho').onclick = () => { sfx('ui_click'); const c = fishers(), i = c.findIndex(k => k.id === fisher); fisher = i + 1 < c.length ? c[i + 1].id : null; PG.run = false; renderPhone(); });
      sc.querySelectorAll('[data-fsell]').forEach(b => b.onclick = () => useFish(b.dataset.fsell, 'sell'));
      sc.querySelectorAll('[data-ffeed]').forEach(b => b.onclick = () => { sfx('ui_click'); feedFish = b.dataset.ffeed; renderPhone(); });
      sc.querySelectorAll('[data-fcat2]').forEach(b => b.onclick = () => useFish(feedFish, 'feed', b.dataset.fcat2));
      q('#pgRank') && (q('#pgRank').onclick = () => { sfx('app_switch'); PG.run = false; if (typeof BOARD !== 'undefined') BOARD.tab = 'puzzle'; phoneApp = 'rank'; renderPhone(); });
    },
    FISH, SIZES,
  };
  // space / ↑ / W jump and reel while one of these is running (instead of pausing the shop)
  const KEY = k => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'Enter';
  const live = () => PG.run && (PG.game === 'run' || PG.game === 'fish') && document.getElementById('pgame');
  addEventListener('keydown', e => {
    if (!live() || !KEY(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (PG.game === 'run') runJump(); else fishPress();
  }, true);
  addEventListener('keyup', e => { if (live() && KEY(e.key) && PG.game === 'fish') { e.preventDefault(); fishRelease(); } }, true);
})();
