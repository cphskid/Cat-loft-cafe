// 暖陽貓閣 手機「小遊戲」再加三款：🧩 拼拼圖、🏃 貓咪跑酷、🎣 貓咪釣魚。
// 跟原本四款一樣畫在 300×360 的 #pgame 畫布上，每款每天第一次玩有零用錢（pgEnd 算），今日推薦雙倍。
//   拼拼圖：抓拍時刻的水彩照片切成 12 片，從下面托盤拖到正確位置 +3，90 秒內拼完，剩下秒數 ÷3 加分。
//   跑酷：點畫面（或空白鍵、↑）跳，空中可以再跳一次；吃小魚餅乾 +1、跳過障礙 +1，撞到扣一顆愛心，45 秒或 3 顆心用完結束。
//   釣魚：點一下拋竿，浮標往下沉、出現「！」時快點一下，然後按住收線，讓指針停在綠色區，進度滿了就釣到。60 秒。
// 用到 index.html 的全域：MINIGAMES、MG_STEP、PG、G、g（目前畫布）、ell、poly、rect、rrect、line、wash、text、art、sprite、
// mgBg、mgHud、mgTick、mgFx、mgCat、MG_FUR、pgEnd、sfx、rand、pick、clamp、INK、FONT、DFONT、CAT_DEFS。
(function () {
  MINIGAMES.push(
    { id: 'puzzle', name: '拼拼圖', icon: '🧩', best: 'bestPuzzle', per: 1, help: '把下面的拼圖片拖到上面正確的位置，放對了 +3。90 秒內拼完，剩下的秒數也會變成分數。' },
    { id: 'run', name: '貓咪跑酷', icon: '🏃', best: 'bestRun', per: 2, help: '點畫面（或空白鍵）跳起來，在空中可以再跳一次。吃到小魚餅乾 +1、跳過障礙 +1，撞到會少一顆愛心。45 秒，3 顆愛心用完就結束。' },
    { id: 'fish', name: '貓咪釣魚', icon: '🎣', best: 'bestFish', per: 3, help: '點一下拋竿，浮標沉下去、出現「！」時快點一下。接著按住收線，讓指針停在綠色區，進度條滿了就釣到魚。60 秒。' },
  );
  const myCat = () => { const ids = (G.duty && G.duty.length ? G.duty : ['orange']); const d = CAT_DEFS[pick(ids)]; return (d && d.base) || 'orange'; };
  const catImg = (base, pose) => art(`cat_${base}_${pose}`) || art(`cat_orange_${pose}`);

  // ---------------------------------------------------------------- 🧩 拼拼圖
  const PICS = ['mo_loaf', 'mo_nap', 'mo_yarn', 'mo_box', 'mo_yawn', 'mo_feather', 'mo_wash', 'mo_bag', 'mo_rain', 'mo_belly', 'mo_latte'];
  const PIMG = {};
  const picImg = n => { let im = PIMG[n]; if (!im) { im = PIMG[n] = new Image(); im.decoding = 'async'; im.src = `assets/${n}.webp`; } return im.complete && im.naturalWidth ? im : null; };
  const COLS = 4, ROWS = 3, PW = 66, PH = 50, BX = 18, BY = 40, TAB = 11, SLOTS = [55, 150, 245], SLOT_Y = 292;
  // one jigsaw edge from (x0,y0) to (x1,y1); s = 1 tab bulges outward, -1 a hole, 0 flat. Walked clockwise, so outward is (dy, -dx).
  function edge(x0, y0, x1, y1, s) {
    if (!s) { g.lineTo(x1, y1); return; }
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux, h = TAB * s;
    const P = (u, n) => [x0 + ux * L * u + nx * n * h, y0 + uy * L * u + ny * n * h];
    g.lineTo(...P(.36, 0)); g.bezierCurveTo(...P(.42, .05), ...P(.26, 1), ...P(.5, 1)); g.bezierCurveTo(...P(.74, 1), ...P(.58, .05), ...P(.64, 0)); g.lineTo(x1, y1);
  }
  function piecePath(p) {
    const x = BX + p.c * PW, y = BY + p.r * PH;
    g.beginPath(); g.moveTo(x, y);
    edge(x, y, x + PW, y, p.e[0]); edge(x + PW, y, x + PW, y + PH, p.e[1]); edge(x + PW, y + PH, x, y + PH, p.e[2]); edge(x, y + PH, x, y, p.e[3]);
    g.closePath();
  }
  function drawPic(im, a) {
    g.globalAlpha = a;
    if (im) { const sw = im.naturalWidth, sh = sw * (ROWS * PH) / (COLS * PW), sy = (im.naturalHeight - sh) / 2; g.drawImage(im, 0, Math.max(0, sy), sw, Math.min(im.naturalHeight, sh), BX, BY, COLS * PW, ROWS * PH); }
    else { g.fillStyle = '#F2DCC0'; g.fillRect(BX, BY, COLS * PW, ROWS * PH); }
    g.globalAlpha = 1;
  }
  function drawPiece(p, lift) {
    const im = picImg(PG.pic);
    g.save(); g.translate(p.x - p.hx, p.y - p.hy);
    if (lift) { g.save(); g.translate(3, 4); piecePath(p); g.fillStyle = 'rgba(90,60,40,.25)'; g.fill(); g.restore(); }
    piecePath(p); g.save(); g.clip(); drawPic(im, 1);
    if (!im) text(`${p.r * COLS + p.c + 1}`, p.hx, p.hy, 18, '#B98A5C', 'center', FONT, 700);
    g.restore(); piecePath(p); g.strokeStyle = p.placed ? 'rgba(106,75,58,.35)' : INK; g.lineWidth = p.placed ? 1 : 1.5; g.stroke();
    g.restore();
  }
  function puzzleInit() {
    const pic = pick(PICS.filter(n => n !== PG.lastPic)); PG.lastPic = pic; picImg(pic);
    const vR = Array.from({ length: ROWS }, () => Array.from({ length: COLS - 1 }, () => pick([1, -1])));
    const hR = Array.from({ length: ROWS - 1 }, () => Array.from({ length: COLS }, () => pick([1, -1])));
    const pieces = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const e = [r ? -hR[r - 1][c] : 0, c < COLS - 1 ? vR[r][c] : 0, r < ROWS - 1 ? hR[r][c] : 0, c ? -vR[r][c - 1] : 0];
      const hx = BX + c * PW + PW / 2, hy = BY + r * PH + PH / 2;
      pieces.push({ r, c, e, hx, hy, x: hx, y: hy, placed: false, slot: -1 });
    }
    const queue = pieces.slice().sort(() => Math.random() - .5);
    Object.assign(PG, { t: 90, pic, pieces, queue, drag: null, end: 0, wait: 3 });
    for (let i = 0; i < SLOTS.length; i++) puzzleFill(i);
  }
  function puzzleFill(i) { const p = PG.queue.shift(); if (!p) return; p.slot = i; p.x = SLOTS[i]; p.y = SLOT_Y; }
  function puzzlePtr(e, px, py) {
    if (PG.end) return;
    if (e.type === 'pointerdown') {
      const p = PG.pieces.filter(p => !p.placed && p.slot >= 0).reverse().find(p => Math.abs(px - p.x) < PW / 2 + 8 && Math.abs(py - p.y) < PH / 2 + 8);
      if (p) { PG.drag = p; PG.dox = p.x - px; PG.doy = p.y - py; sfx('ui_click'); PG.pieces.splice(PG.pieces.indexOf(p), 1); PG.pieces.push(p); }
      return;
    }
    const p = PG.drag; if (!p) return;
    if (e.type === 'pointermove') { p.x = clamp(px + PG.dox, 10, 290); p.y = clamp(py + PG.doy, 10, 350); return; }
    PG.drag = null;
    if (Math.hypot(p.x - p.hx, p.y - p.hy) < 22) {
      const slot = p.slot; Object.assign(p, { x: p.hx, y: p.hy, placed: true, slot: -1 });
      PG.score += 3; sfx('catch'); mgFx(p.hx, p.hy - 6, '+3', '#6E9B4E'); puzzleFill(slot);
      if (PG.pieces.every(p => p.placed)) { const bonus = Math.ceil(PG.t / 3); PG.score += bonus; mgFx(150, 210, `拼好了！時間獎勵 +${bonus}`, '#6E9B4E'); sfx('perfect'); PG.end = 1.8; }
    } else { p.x = SLOTS[p.slot]; p.y = SLOT_Y; sfx('miss'); }
  }
  MG_STEP.puzzle = function (dt) {
    mgTick(dt);
    const im = picImg(PG.pic);
    if (!im && PG.wait > 0) PG.wait -= dt; else PG.t -= dt; // don't run the clock while the picture is still loading
    const c = PG.ctx, saved = g; g = c; mgBg(c);
    rrect(BX - 4, BY - 4, COLS * PW + 8, ROWS * PH + 8, 8, '#FFFDF8', INK, 1.3);
    drawPic(im, PG.end ? 1 : .2);
    if (!PG.end) { g.strokeStyle = 'rgba(106,75,58,.18)'; g.lineWidth = 1; for (const p of PG.pieces) if (!p.placed) { piecePath(p); g.stroke(); } }
    rrect(8, 236, 284, 114, 14, 'rgba(231,185,140,.25)', 'rgba(106,75,58,.3)', 1.2);
    if (!PG.end) for (const p of PG.pieces) if (p.placed) drawPiece(p);
    for (const p of PG.pieces) if (!p.placed && p.slot >= 0 && p !== PG.drag) drawPiece(p);
    if (PG.drag) drawPiece(PG.drag, true);
    const left = PG.pieces.filter(p => !p.placed).length;
    text(PG.end ? '完成！' : !im ? '照片載入中…' : `還有 ${left} 片・拖到上面對的位置`, 150, 222, 13, '#8B776B', 'center', FONT, 700);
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
  function drawObs(o) {
    const x = o.x, y = GROUND;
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
    if (!(PG.inv > 0 && Math.floor(PG.inv * 10) % 2)) {
      const air = PG.y < GROUND - 1, im = catImg(PG.base, air ? 3 : 0), bob = air ? 0 : Math.abs(Math.sin(PG.legs * 14)) * 3;
      ell(CX, GROUND + 2, 22 * (1 - (GROUND - PG.y) / 260), 4, 'rgba(90,60,40,.18)');
      if (im) sprite(im, CX, PG.y - bob, air ? 56 : 46);
      else mgCat(CX, PG.y - 22 - bob, 18, MG_FUR[0]);
    }
    text('♥'.repeat(Math.max(0, PG.hearts)) + '♡'.repeat(3 - Math.max(0, PG.hearts)), 150, 18, 16, '#D9737A', 'center', FONT, 700);
    if (PG.t > 42) text('點畫面跳！空中可以再跳一次', 150, 120, 14, '#8B776B', 'center', FONT, 700);
    mgHud(`${Math.ceil(Math.max(0, PG.t))} 秒`); g = saved;
    if (PG.end) { if ((PG.end -= dt) <= 0) { PG.end = 0; pgEnd(); } return; }
    if (PG.t <= 0) pgEnd();
  };

  // ---------------------------------------------------------------- 🎣 貓咪釣魚
  const WATER = 172, TIP = [124, 112];
  const FISH = [
    { k: 'small', name: '小魚', pts: 1, w: 45, str: .5, col: '#9DB8C6' },
    { k: 'mack', name: '竹莢魚', pts: 2, w: 25, str: .8, col: '#7F9FB5' },
    { k: 'bream', name: '鯛魚', pts: 3, w: 15, str: 1, col: '#E58E7A' },
    { k: 'koi', name: '金色錦鯉', pts: 5, w: 5, str: 1.3, col: '#F0B54A' },
    { k: 'boot', name: '舊靴子', pts: 0, w: 10, str: .3, col: '#8A6A55' },
  ];
  function pickFish() { let r = Math.random() * 100; for (const f of FISH) if ((r -= f.w) < 0) return f; return FISH[0]; }
  function fishInit() { Object.assign(PG, { t: 60, st: 'idle', bx: 0, bt: 0, ten: .3, prog: 0, fish: null, hold: false, pull: 0, low: 0, cast: 0, base: myCat(), bucket: [], msg: '', msgT: 0, end: 0 }); }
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
    if (f.k === 'boot') { poly([[x - 10 * s, y - 16 * s], [x + 4 * s, y - 16 * s], [x + 4 * s, y], [x + 16 * s, y + 2 * s], [x + 16 * s, y + 10 * s], [x - 10 * s, y + 10 * s]], f.col, INK, 1.3); return; }
    poly([[x + 16 * s, y], [x + 28 * s, y - 10 * s], [x + 28 * s, y + 10 * s]], f.col, INK, 1.2);
    ell(x, y, 20 * s, 11 * s, f.col, INK, 1.3); ell(x - 3 * s, y + 3 * s, 12 * s, 5 * s, 'rgba(255,255,255,.35)');
    ell(x - 12 * s, y - 2 * s, 2 * s, 2 * s, INK);
    if (f.k === 'koi') { ell(x + 2 * s, y - 4 * s, 6 * s, 4 * s, '#FFF4DE'); ell(x + 10 * s, y + 2 * s, 4 * s, 3 * s, '#D8612E'); }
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
          PG.st = 'show'; PG.timer = 1.2; PG.hold = false; PG.score += f.pts; PG.bucket.push(f);
          sfx(f.pts >= 3 ? 'perfect' : f.pts ? 'meow_happy' : 'cat_grumpy'); mgFx(150, 92, f.pts ? `釣到${f.name}！+${f.pts}` : '是舊靴子…丟進垃圾桶', f.pts ? '#6E9B4E' : '#8B776B');
        }
      } else if (PG.st === 'show' && (PG.timer -= dt) <= 0) PG.st = 'idle';
      if (PG.t <= 0) PG.end = .6;
    }
    const c = PG.ctx, saved = g; g = c; c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#FFF4E4'; c.fillRect(0, 0, 300, WATER); wash(240, 60, 70, '#F6CFA0', .4);
    for (let i = 0; i < 7; i++) ell(20 + i * 48, WATER - 6, 30, 22 + (i % 3) * 6, i % 2 ? '#B9CFA0' : '#A9C48F', 'rgba(106,75,58,.3)', 1);
    const wg = c.createLinearGradient(0, WATER, 0, 360); wg.addColorStop(0, '#BFDCE0'); wg.addColorStop(1, '#8FBFC9'); c.fillStyle = wg; c.fillRect(0, WATER, 300, 188);
    for (let i = 0; i < 6; i++) { const yy = WATER + 22 + i * 28, xx = ((PG.bt * 12 + i * 57) % 340) - 20; line(xx, yy, xx + 26, yy, 'rgba(255,255,255,.55)', 1.4); }
    // dock + bucket + the cat
    rect(-4, 226, 120, 14, '#B98A5C', INK, 1.3); for (let x = 10; x < 110; x += 32) rect(x, 240, 8, 120, '#9E7552', INK, 1.1);
    rrect(84, 204, 24, 22, 4, '#9FB3BE', INK, 1.2); if (PG.bucket.length) text(`${PG.bucket.filter(f => f.pts).length}`, 96, 216, 12, '#FFFFFF', 'center', FONT, 700);
    const im = catImg(PG.base, 1); if (im) sprite(im, 50, 228, 62); else mgCat(50, 200, 20, MG_FUR[0]);
    // rod and line
    const reel = PG.st === 'reel', bend = reel ? PG.ten * 16 : 0;
    g.beginPath(); g.moveTo(62, 200); g.quadraticCurveTo(96, 150 + bend, TIP[0], TIP[1] + bend); g.strokeStyle = '#7A5A44'; g.lineWidth = 3; g.lineCap = 'round'; g.stroke();
    const tip = [TIP[0], TIP[1] + bend];
    let bx = PG.bx, by = WATER + 6;
    if (PG.st === 'cast') { const u = PG.cast; bx = tip[0] + (PG.bx - tip[0]) * u; by = tip[1] + (WATER + 6 - tip[1]) * u - Math.sin(u * Math.PI) * 50; }
    if (PG.st === 'wait') by += Math.sin(PG.bt * 3) * 1.5 + (Math.sin(PG.bt * 11) > .93 ? 3 : 0);
    if (PG.st === 'bite') by += 7;
    if (reel) { bx = PG.bx - PG.prog * (PG.bx - 140) + Math.sin(PG.bt * 9) * 5 * PG.fish.str; by += 4; }
    if (PG.st !== 'idle' && PG.st !== 'show') {
      line(tip[0], tip[1], bx, by, 'rgba(106,75,58,.7)', 1);
      if (reel || PG.st === 'bite') { ell(bx, by + 2, 14 + Math.sin(PG.bt * 8) * 3, 4, null, 'rgba(255,255,255,.8)', 1.3); }
      ell(bx, by - 4, 5, 6, '#E05A4E', INK, 1.1); ell(bx, by - 8, 5, 3, '#FFFFFF', INK, 1);
    }
    if (PG.st === 'bite') { rrect(36, 140, 28, 28, 8, '#FFFDF8', INK, 1.3); text('！', 50, 154, 20, '#C65445', 'center', FONT, 900); }
    if (PG.st === 'show') drawFish(PG.fish, 150, 132, 1.6);
    // tension gauge while reeling
    if (reel) {
      const gx = 262, gy = 196, gh = 140;
      rrect(gx, gy, 24, gh, 10, '#FFFDF8', INK, 1.3);
      g.fillStyle = 'rgba(110,155,78,.45)'; g.fillRect(gx + 2, gy + gh * (1 - .75), 20, gh * .4);
      g.fillStyle = 'rgba(198,84,69,.25)'; g.fillRect(gx + 2, gy + 2, 20, gh * .12);
      const my = gy + gh * (1 - clamp(PG.ten, 0, 1)); rect(gx - 6, my - 2, 36, 4, '#6A4B3A', null);
      rrect(130, 40, 120, 12, 6, '#FFFDF8', INK, 1.1); rrect(131, 41, 118 * PG.prog, 10, 5, '#8DB07A', null);
      text('進度', 124, 46, 11, '#8B776B', 'right', FONT, 700);
      text(PG.hold ? '收線中…' : '按住收線', 190, 352, 13, '#5E7F86', 'center', FONT, 700);
    }
    const hint = PG.msgT > 0 ? PG.msg : PG.st === 'idle' ? '點一下拋竿' : PG.st === 'wait' ? '等浮標沉下去…' : PG.st === 'bite' ? '快點一下！' : '';
    if (hint) { rrect(150 - 80, 68, 160, 26, 13, 'rgba(255,253,248,.92)', 'rgba(106,75,58,.4)', 1); text(hint, 150, 81, 13, PG.st === 'bite' ? '#C65445' : INK, 'center', FONT, 700); }
    mgHud(`${Math.ceil(Math.max(0, PG.t))} 秒`); g = saved;
    if (PG.end) { if ((PG.end -= dt) <= 0) { PG.end = 0; pgEnd(); } }
  };

  // ---------------------------------------------------------------- hooks called from index.html (pgStart / pgPointer)
  window.MG2 = {
    init: { puzzle: puzzleInit, run: runInit, fish: fishInit },
    ptr: {
      puzzle: puzzlePtr,
      run: e => { if (e.type === 'pointerdown') runJump(); },
      fish: e => { if (e.type === 'pointerdown') fishPress(); else if (e.type !== 'pointermove') fishRelease(); },
    },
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
