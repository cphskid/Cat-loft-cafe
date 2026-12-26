// 暖陽貓閣「🐾 貓咪長大」（Chuck 2026-12-26 選的第 5 點）
// 1. 長大：領養來的小貓（圖鑑「還是小貓」那種，BODIES[0]）每天長大一點，陪店長 14 天就變成大貓（體型跟一般貓一樣）。
//    第 7 天開始是「少年貓」。長大那天早上有一張貓咪消息卡，打烊的今日回憶也會記下來。
// 2. 生日：每隻貓都有自己的生日。領養的貓＝來店滿 30 天、60 天…；最早的 7 隻原始貓錯開（第 7、11、15…31 天，之後每 30 天）。
//    生日當天貓咪戴生日帽，頭上有「🎂 生日」，店長點牠就會端蛋糕慶生：親密度 +20、粉絲 +1，同一層客人一起說生日快樂。
// 3. 新把戲：每隻貓陪店長越久，學會越多把戲（第 3 天握手、7 天揮手拜拜、14 天站起來、21 天打滾、30 天跳圈圈），
//    點貓咪的選單裡多一區「🐾 把戲」，表演給客人看會讓同一層的客人比較有耐心。
// 存檔：G.cats 裡每隻貓多 gr（已經慶祝長大）、tk（已經宣布學會幾個把戲）、bd（上次慶生是第幾天），index.html 的 cleanSave 會留下來。
// 用到 index.html 的全域：G、S、BODIES、CAT_DEFS、catDays、catNameOf、catThumb、petTask、addBond、gainExp、wakeCat、endPlay、funDrop、
// isMgr、talk、say、later、toast、sfx、floatText、drawCat、ell、rrect、text、line、heart、pawPrint、g、INK、DFONT、FONT、$、closeChoose、saveProgress。
(function () {
  const GROW_DAYS = 14, TEEN_DAYS = 7, BDAY_EVERY = 30;
  const TRICKS = [
    { id: 'shake', day: 3,  name: '握手',     desc: '伸出肉球跟店長握手',           cue: '握手！',   reply: '喵（伸出肉球）' },
    { id: 'wave',  day: 7,  name: '揮手拜拜', desc: '舉起前腳揮一揮，客人看了好開心', cue: '說拜拜～', reply: '喵～（揮揮）' },
    { id: 'stand', day: 14, name: '站起來',   desc: '用後腳站起來討摸摸',           cue: '站起來！', reply: '喵！（站好）' },
    { id: 'roll',  day: 21, name: '打滾',     desc: '在地上滾一圈，露出圓圓的肚子',   cue: '打個滾～', reply: '咕嚕咕嚕～' },
    { id: 'hoop',  day: 30, name: '跳圈圈',   desc: '一口氣跳過小圈圈',             cue: '跳過去！', reply: '喵嗚！' },
  ];
  const KINDS = ['bday', ...TRICKS.map(t => t.id)];
  const rec = id => G && G.cats ? G.cats.find(c => c.id === id) : null;
  const daysOf = id => rec(id) ? catDays(id) : 0;
  const isKit = d => !!d && d.size === 0;
  const learnedN = days => TRICKS.filter(t => days >= t.day).length;
  const learned = id => TRICKS.slice(0, learnedN(daysOf(id)));

  // ---------- 長大 ----------
  // 0 小貓、1 少年貓、2 大貓；不是小貓的貓一直是 2
  function stage(id) { const d = CAT_DEFS[id]; if (!isKit(d) || !rec(id)) return isKit(d) ? 0 : 2; const n = daysOf(id); return n >= GROW_DAYS ? 2 : n >= TEEN_DAYS ? 1 : 0; }
  // makeCat 用的體型：小貓從 BODIES[0] 慢慢長到 BODIES[1]
  function size(id, d) {
    const B = BODIES[d.size] || BODIES[1];
    if (!isKit(d) || !rec(id)) return B;
    const t = Math.max(0, Math.min(1, (daysOf(id) - 1) / (GROW_DAYS - 1))), A = BODIES[1];
    return { ...B, name: t >= 1 ? '' : B.name, s: B.s + (A.s - B.s) * t, sx: B.sx + (A.sx - B.sx) * t };
  }
  const desc = (id, d) => isKit(d) && stage(id) === 2 ? d.desc.replace('還是小貓、', '在店裡長大、') : d.desc;

  // ---------- 生日 ----------
  function bdayBase(id) { const d = CAT_DEFS[id], c = rec(id); if (!d || !c) return 0; return d.orig ? 3 + d.no * 4 : c.since + BDAY_EVERY; }
  // 今天是第幾次在店裡過生日（不是生日回 0）
  function bdayN(id) { const b = bdayBase(id); if (!b || !G) return 0; const k = G.day - b; return k >= 0 && k % BDAY_EVERY === 0 ? k / BDAY_EVERY + 1 : 0; }
  function nextBday(id) { const b = bdayBase(id); if (!b) return 0; const k = G.day - b; return k <= 0 ? b : b + Math.ceil(k / BDAY_EVERY) * BDAY_EVERY; }
  const isBday = id => bdayN(id) > 0;
  const bdayOpen = id => isBday(id) && rec(id).bd !== G.day; // 今天還沒慶生
  const visiting = () => window.VISIT && VISIT.active();

  // ---------- 早上：長大、學會新把戲、今天生日 ----------
  let NEWS = [];
  function morning() {
    if (!G || !S || visiting()) return;
    NEWS = []; S.today.grow = [];
    let intro = false;
    for (const c of G.cats) {
      const d = CAT_DEFS[c.id]; if (!d) continue;
      const days = catDays(c.id), nm = catNameOf(c.id), here = S.cats.some(k => k.id === c.id);
      if (isKit(d) && days >= GROW_DAYS && !c.gr) { c.gr = 1; NEWS.push([d, '🐈', `<b>${nm}</b>長大了！從小貓變成大貓了`]); S.today.grow.push(['🐈', `${nm}長大了，變成大貓了`]); }
      else if (isKit(d) && days === TEEN_DAYS) NEWS.push([d, '🌱', `<b>${nm}</b>變成少年貓了，再 ${GROW_DAYS - TEEN_DAYS} 天就是大貓`]);
      const n = learnedN(days);
      if (c.tk == null) { if (n) intro = true; c.tk = n; }
      else if (n > c.tk) { for (const T of TRICKS.slice(c.tk, n)) { NEWS.push([d, '✨', `<b>${nm}</b>學會了「${T.name}」！點牠就能叫牠表演`]); S.today.grow.push(['🐾', `${nm}學會了「${T.name}」`]); } c.tk = n; }
      if (bdayOpen(c.id)) NEWS.push([d, '🎂', `今天是<b>${nm}</b>的生日！（第 ${bdayN(c.id)} 次在店裡過生日）${here ? '點一下牠，幫牠慶生' : '牠今天不在這家店，排牠上班就能一起慶生'}`]);
    }
    if (intro) NEWS.unshift([null, '🐾', '店裡的貓咪會表演把戲了！陪店長越久學越多：第 3 天握手、7 天揮手拜拜、14 天站起來、21 天打滾、30 天跳圈圈。點貓咪就能叫牠表演']);
    if (NEWS.length && G.day > 1) setTimeout(newsCard, 1600);
  }
  function newsCard(n = 0) {
    if (!S || S.phase === 'settle' || !NEWS.length) return;
    if (!$('chooseOv').hidden || !$('phoneOv').hidden || S.cook || S.reg || S.mini || S.out || !$('loadOv').hidden) { if (n < 40) setTimeout(() => newsCard(n + 1), 1500); return; }
    const card = $('chooseCard');
    card.innerHTML = `<h2>🐾 貓咪們的消息</h2><p class="muted">第 ${G.day} 天早上</p><div class="mem">` +
      NEWS.map(([d, ic, t]) => `<div class="memrow"><span class="ic">${d ? catThumb(d, 34) : ic}</span><span>${d ? ic + ' ' : ''}${t}</span></div>`).join('') + '</div>';
    const b = document.createElement('button'); b.className = 'primary'; b.textContent = '好可愛！'; b.onclick = closeChoose;
    const row = document.createElement('div'); row.className = 'row'; row.appendChild(b); card.appendChild(row);
    $('chooseOv').hidden = false; S.uiPause = true; NEWS = []; sfx('notify');
  }

  // ---------- 慶生 ----------
  const nearGuests = k => S.customers.filter(c => c.floor === k.floor && !c.hidden && c.pat != null);
  function act(k, kind, cue, reply) {
    endPlay(k); funDrop(k); k.path = []; k.state = 'idle'; k.anim = { kind, t: kind === 'bday' ? 5 : 3.2, held: 0 };
    k.face = S.mgr.x > k.x ? 1 : -1; S.mgr.face = -k.face;
    talk(S.mgr, cue, k, reply);
  }
  function bdayTask(k) {
    const t = petTask(k); t.label = `幫${k.name}慶生`;
    t.steps[0].fn = w => {
      if (!isMgr(w) || !bdayOpen(k.id)) return;
      if (k.state === 'sleep') wakeCat(k);
      act(k, 'bday', `${k.name}，生日快樂！`, '喵～♡（吹蠟燭）'); sfx('cheer', k.floor);
      rec(k.id).bd = G.day; k.happy = 90;
      addBond(k, 20); gainExp(3); G.fans += 1; S.today.fans += 1;
      nearGuests(k).forEach((c, i) => { c.pat = Math.min(c.maxPat, c.pat + c.maxPat * .2); if (i < 4) later(1 + i * .6, () => { if (!c.gone) say(c, pick(['生日快樂～', '祝你生日快樂！', '好可愛的生日帽', '🎂 生日快樂喵'])); }); });
      (S.today.grow || (S.today.grow = [])).push(['🎂', `幫${k.name}過了生日（第 ${bdayN(k.id)} 次在店裡過生日）`]);
      later(2.2, () => toast(`${k.name}的生日派對：親密度 +20、客人拍照分享，粉絲 +1`));
      saveProgress();
    };
    return t;
  }
  // actPet 先問這裡：今天生日、還沒慶生，點貓就是慶生
  function tap(k) {
    if (visiting() || !bdayOpen(k.id) || (S.phase === 'closing' && k.state === 'sleep')) return false;
    queueTask(bdayTask(k)); return true;
  }

  // ---------- 把戲 ----------
  function trickTask(k, T) {
    const t = petTask(k); t.label = `叫${k.name}${T.name}`;
    t.steps[0].fn = w => {
      if (!isMgr(w)) return;
      if (k.state === 'sleep') wakeCat(k);
      act(k, T.id, T.cue, T.reply); sfx('meow_happy', k.floor);
      addBond(k, 2);
      const once = (S.trickDone || (S.trickDone = {})), key = k.id + T.id;
      if (!once[key]) { once[key] = 1; gainExp(1); const near = nearGuests(k);
        for (const c of near) c.pat = Math.min(c.maxPat, c.pat + c.maxPat * .1);
        if (near.length) { const c = pick(near); later(1.4, () => { if (!c.gone) say(c, pick(['好厲害！', '哇～會' + T.name + '耶', '再一次再一次！', '太聰明了吧'])); }); }
        S.today.tricks = (S.today.tricks || 0) + 1; }
    };
    return t;
  }
  // 點貓咪的選單（chooseBond）多一區：學會的把戲＋下一個要學的
  function rows(k) {
    const box = document.createElement('div'); if (visiting() || !rec(k.id)) return box;
    const days = daysOf(k.id), got = learned(k.id), nx = TRICKS[got.length];
    const h = document.createElement('p'); h.className = 'kh'; h.style.margin = '4px 0 0'; h.textContent = `🐾 ${k.name}的把戲（陪你第 ${days} 天）`; box.appendChild(h);
    for (const T of got) { const b = document.createElement('button'); b.className = 'opt'; b.innerHTML = `<span>${T.name}</span><small>${T.desc}</small>`; b.onclick = () => { closeChoose(); queueTask(trickTask(k, T)); }; box.appendChild(b); }
    if (nx) { const b = document.createElement('button'); b.className = 'opt'; b.disabled = true; b.innerHTML = `<span>🔒 ${nx.name}</span><small>再陪牠 ${nx.day - days} 天就會學會</small>`; box.appendChild(b); }
    return box;
  }
  const hasMenu = k => !visiting() && learned(k.id).length > 0;

  // ---------- 喵喵家族「我的貓」每隻貓多一行 ----------
  function info(id) {
    const d = CAT_DEFS[id]; if (!d || !rec(id)) return '';
    const days = daysOf(id), st = stage(id), got = learned(id), nx = TRICKS[got.length], nb = nextBday(id), out = [];
    if (isKit(d)) out.push(st === 2 ? '🐈 已經長成大貓了' : `${st ? '🌱 少年貓' : '🍼 小貓'}（再 ${GROW_DAYS - days} 天長成大貓）`);
    out.push(isBday(id) ? `🎂 今天生日！${bdayOpen(id) ? '' : '（慶生過了）'}` : `🎂 下次生日：第 ${nb} 天`);
    out.push(`🐾 ${got.length ? '會' + got.map(t => t.name).join('、') : '還沒學會把戲'}${nx ? `（${nx.name}：再 ${nx.day - days} 天）` : ''}`);
    return `<div class="sub" style="margin-top:2px">${out.join('・')}</div>`;
  }
  const mem = T => (T && T.grow ? T.grow.slice() : []).concat(T && T.tricks ? [['🐾', `貓咪們今天表演了 ${T.tricks} 次把戲給客人看`]] : []);

  // ---------- 畫 ----------
  // 生日帽：用 photo.js 的頭頂位置；回 true 表示畫了（就不畫平常的頭飾）
  function hat(k, ci, pose, x, y, f) {
    if (!isBday(k.id) || pose === 2 || !window.PHOTO || !PHOTO.HEAD) return false;
    const a = (PHOTO.HEAD[k.def.base] || PHOTO.HEAD.orange)[pose]; if (!a) return false;
    const w = ci.naturalWidth * CATK * k.size.sx, h = ci.naturalHeight * CATK * k.size.s, span = a[2] / 100 * w, bw = span * .8, hh = span * 1.2;
    g.save(); g.translate(x, y); if (f < 0) g.scale(-1, 1);
    g.translate((a[0] / 100 - .5) * w - span * .08, -h + a[1] / 100 * h + span * .12); g.rotate(a[3] * Math.PI / 180 - .18);
    const cone = () => { g.beginPath(); g.moveTo(-bw / 2, 0); g.lineTo(0, -hh); g.lineTo(bw / 2, 0); g.quadraticCurveTo(0, bw * .18, -bw / 2, 0); g.closePath(); };
    cone(); g.fillStyle = '#F29BB0'; g.fill(); g.save(); g.clip();
    g.strokeStyle = '#FBE08A'; g.lineWidth = bw * .16; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-bw, -hh * i / 4 + bw * .3); g.lineTo(bw, -hh * i / 4 - bw * .3); g.stroke(); }
    g.restore(); cone(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke();
    g.beginPath(); g.arc(0, -hh, bw * .17, 0, Math.PI * 2); g.fillStyle = '#FFF6E4'; g.fill(); g.stroke();
    g.restore(); return true;
  }
  // 頭上的「🎂 生日」小牌子（還沒慶生才有）
  function tag(k, cx, cy) {
    if (visiting() || !bdayOpen(k.id)) return false;
    const bob = Math.sin(S.t * 3) * 2;
    rrect(cx - 34, cy - 14 + bob, 68, 26, 12, '#FFF0F3', '#E07A93', 1.4); text('🎂 生日', cx, cy - 1 + bob, 12, '#C2506E', 'center', FONT, 700);
    return true;
  }
  // drawCatAnim 先問這裡：慶生、把戲的動作
  function draw(k, a, ox, oy, of, out) {
    if (!KINDS.includes(a.kind)) return false;
    const s = k.size.s, p = 1 - Math.max(0, a.t) / (a.kind === 'bday' ? 5 : 3.2);
    if (a.kind === 'bday') {
      drawCat(k);
      const cx = ox + 34 * of, fl = Math.sin(S.t * 18) * 1.2;
      ell(cx, oy, 18, 4, 'rgba(70,45,30,.16)');
      rrect(cx - 15, oy - 20, 30, 20, 5, '#FFF3E6', INK, 1.2); rrect(cx - 15, oy - 22, 30, 8, 4, '#F29BB0', INK, 1.1);
      for (const dx of [-8, 0, 8]) ell(cx + dx, oy - 9, 2.2, 2.2, '#E4565E');
      line(cx, oy - 22, cx, oy - 34, '#7FB3D9', 3);
      if (p < .55) { ell(cx, oy - 39 + fl, 2.8, 5, '#F5B342'); ell(cx, oy - 38 + fl, 1.3, 2.4, '#FFF1B8'); }
      else { g.globalAlpha = Math.max(0, 1 - (p - .55) * 3); text('～', cx + 4, oy - 44 - (p - .55) * 30, 12, '#B8ADA3', 'center', DFONT, 700); g.globalAlpha = 1; }
      const cols = ['#E88080', '#EBB46A', '#8FC48A', '#7FA9D6', '#C79ADB', '#F2C24E'];
      for (let i = 0; i < 14; i++) { const q = (p * 1.6 + i / 14) % 1, x = ox + Math.sin(i * 2.3) * 60 + Math.sin(q * 6 + i) * 6, y = oy - 120 + q * 110;
        g.globalAlpha = 1 - q; g.fillStyle = cols[i % cols.length]; g.save(); g.translate(x, y); g.rotate(q * 6 + i); g.fillRect(-3, -1.5, 6, 3); g.restore(); }
      g.globalAlpha = 1; text('生日快樂！', ox, oy - 92, 16, '#D9773E', 'center', DFONT, 700);
    } else if (a.kind === 'shake') {
      drawCat(k); const bob = Math.sin(a.t * 7) * 3, hx = ox + 21 * of * s, hy = oy - 28 * s + bob, pc = k.tux ? k.belly : k.body;
      line(ox + 9 * of * s, oy - 18 * s, hx, hy, k.body, 7 * s); ell(hx, hy, 6 * s, 5 * s, pc, out, 1.1); pawPrint(hx + of * s, hy, .28 * s, '#F2A9A9');
      text('握手～', ox, oy - 78, 14, '#D9773E', 'center', DFONT, 700);
    } else if (a.kind === 'wave') {
      drawCat(k); const sw = Math.sin(a.t * 11) * 6 * s, hx = ox + 26 * of * s + sw, hy = oy - 44 * s, pc = k.tux ? k.belly : k.body;
      line(ox + 14 * of * s, oy - 24 * s, hx, hy, k.body, 7 * s); ell(hx, hy, 6 * s, 5.5 * s, pc, out, 1.1);
      for (const d of [-1, 1]) line(hx + d * 12, hy - 4, hx + d * 16, hy - 10, '#C9A98C', 1.4);
      text('拜拜～', ox, oy - 92, 14, '#D9773E', 'center', DFONT, 700);
    } else if (a.kind === 'stand') {
      const px = ox - 16 * of * s, an = -of * .55 * Math.min(1, p * 5, (1 - p) * 5);
      g.save(); g.translate(px, oy); g.rotate(an); g.translate(-px, -oy); drawCat(k); g.restore();
      text('站起來了！', ox, oy - 88, 14, '#D9773E', 'center', DFONT, 700);
    } else if (a.kind === 'roll') {
      const py = oy - 16 * s, an = of * Math.PI * 2 * Math.min(1, p * 1.4);
      k.x = ox + Math.sin(Math.min(1, p * 1.4) * Math.PI) * 14 * of;
      g.save(); g.translate(k.x, py); g.rotate(an); g.translate(-k.x, -py); drawCat(k); g.restore();
      text('咕嚕咕嚕～', ox, oy - 76, 14, '#D9773E', 'center', DFONT, 700);
    } else if (a.kind === 'hoop') {
      const back = p >= .5, q = (p * 2) % 1, dir = back ? -1 : 1, rx = 7, ry = 30, hy = oy - 44;
      line(ox, hy + ry, ox, oy, '#B07E52', 3);
      g.beginPath(); g.ellipse(ox, hy, rx, ry, 0, Math.PI / 2, Math.PI * 1.5); g.strokeStyle = '#E0605A'; g.lineWidth = 4; g.stroke();
      const pj = k.jumpFrom; k.jumpFrom = 1;
      k.x = ox + (q - .5) * 110 * of * dir; k.y = oy - Math.sin(q * Math.PI) * 52; k.face = of * dir; drawCat(k); k.jumpFrom = pj;
      g.beginPath(); g.ellipse(ox, hy, rx, ry, 0, -Math.PI / 2, Math.PI / 2); g.strokeStyle = '#E0605A'; g.lineWidth = 4; g.stroke();
      text('跳！', ox, oy - 96, 15, '#D9773E', 'center', DFONT, 700);
    }
    return true;
  }

  window.KITTY = { TRICKS, GROW_DAYS, size, stage, desc, learned, hasMenu, rows, tap, morning, info, mem, hat, tag, draw, isBday, bdayOpen, bdayN, nextBday };
})();
