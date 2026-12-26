// 街坊秘密基地 (shop 4, Stage 2): what the GDD planned for Stage 2 —
//  外帶: office workers order to go at the counter, wait by the door and leave with their box (busier at lunch);
//  電話預約: the phone on the counter rings, whoever answers books a table for later, the table gets a 「預約席」 sign
//  and the neighbours come at that time and sit straight down (already paid by phone). The 電話人員 answers by herself.
// Hooks in index.html: decideOrder, takeOrder, serveTask, updCust ('toPick'), update, drawWorld, hitTest, nearbyActions, findJob.
(function () {
  const HERE = () => G && G.at === 4;
  const PHONE = { x: 536, y: 448 }, ANSWER = { x: 536, y: 486 };
  const PICK = [{ x: 150, y: 598 }, { x: 206, y: 586 }, { x: 98, y: 588 }, { x: 252, y: 600 }]; // waiting for a takeaway box, by the door
  const MAX_CALLS = 4;
  const hm = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;
  const st = () => S.alley || (S.alley = { next: 540 + rand(20, 60), calls: 0, ring: null, list: [] });

  // ---- 外帶
  function order(c, o) {
    if (!HERE() || c.special || !o.dish || c.resv) return;
    const lunch = S.time >= 600 && S.time < 840;
    if (Math.random() < (lunch ? .4 : .12)) { o.takeout = true; o.loft = false; o.treat = false; c.office = true; }
  }
  function pickup(c) {
    const used = S.customers.filter(o => o !== c && o.spot != null).map(o => o.spot);
    const i = PICK.findIndex((_, j) => !used.includes(j)); c.spot = i < 0 ? 0 : i;
    const p = PICK[c.spot]; routeTo(c, 1, p.x, p.y); c.state = 'toPick';
    later(1, () => { if (!c.gone && !c.say) sayFor(c, pick(['外帶，我中午要回公司', '幫我裝盒子，謝謝', '外帶一份，趕時間'])); });
  }
  function arrived(c) { c.state = 'waitFood'; c.pat = c.maxPat = 40 * patMul(); c.wait = 0; c.face = 1; }
  function gotIt(c) {
    c.spot = null; S.today.takeN = (S.today.takeN || 0) + 1;
    sayFor(c, pick(['謝謝！我帶回去吃', '好香喔，下次再來', '這家店果然好吃']));
    later(.8, () => { if (!c.gone) leave(c); });
  }

  // ---- 電話預約
  function answer(w) {
    const A = st(), r = A.ring; if (!r) return;
    A.ring = null; A.next = S.time + rand(70, 130);
    sfx('phone_pickup', 1);
    A.list.push({ at: r.at, n: r.n, t: null, state: 'wait' }); S.today.resvN = (S.today.resvN || 0) + 1;
    say(w, `您好，${G.shopName}～ ${hm(r.at)}、${r.n} 位，幫您留位子喔`);
    toast(`📞 接到預約：${hm(r.at)}，${r.n} 位客人（會先留一張桌子）`);
  }
  function ringNow() {
    const A = st(), at = Math.min(19.5 * 60, Math.round((S.time + rand(100, 200)) / 30) * 30);
    A.ring = { t: 16, n: 2 + Math.floor(Math.random() * 3), at, taken: false }; A.calls++;
    sfx('phone_ring', 1); toast('📞 吧檯的電話響了！快去接（街坊打來預約）');
  }
  function arrive(r) {
    if (S.queue.length >= QUEUE.length) return false;
    const n0 = S.customers.length; spawnCustomer(); const c = S.customers[n0]; if (!c) return false;
    c.resv = r; c.name = c.name || '預約的街坊';
    const t = r.t && S.tables.includes(r.t) && !r.t.cust && !r.t.dirty ? r.t : null;
    if (r.t) r.t.resv = null;
    if (!t) return true; // no table could be kept: they queue like everyone else
    S.queue.splice(S.queue.indexOf(c), 1); c.slot = null;
    const o = c.order = decideOrder(c); o.loft = false; o.treat = false; o.beans = false; o.merch = false; o.say = null;
    if (!o.dish) o.dish = unlockedDishes()[0];
    const p = G.prices[o.dish]; G.cash += p; gainEarned(p); S.today.dessert += p;
    t.cust = c; c.table = t; c.state = 'toTable'; routeTo(c, t.f || 1, t.x - 44, t.y + 2);
    c.stars += 1; // a table waiting for them, right on time
    later(1.2, () => { if (!c.gone) sayFor(c, pick(['我們有打電話預約喔', '預約的位子在這裡耶', '果然有留位子，好貼心'])); });
    return true;
  }
  function tick(dt) {
    if (!HERE()) return;
    const A = st();
    if (A.ring) { A.ring.t -= dt; if (A.ring.t <= 0) { A.ring = null; A.next = S.time + rand(50, 100); toast('電話響太久，對方掛掉了…'); } }
    else if (S.time >= A.next && A.calls < MAX_CALLS && S.time < 17 * 60) ringNow();
    for (const r of A.list) {
      if (r.state === 'wait' && S.time >= r.at - 30) {
        const t = S.tables.find(t => !t.cust && !t.dirty && !t.resv && !t.bar);
        if (t) { t.resv = r; r.t = t; r.state = 'held'; }
        else if (S.time >= r.at) r.state = 'held';
      }
      if (r.state === 'held' && S.time >= r.at && arrive(r)) r.state = 'came';
    }
  }
  function endDay() { if (!S || !S.alley) return; S.alley.ring = null; for (const t of S.tables) t.resv = null; }
  function job(s) {
    const A = HERE() && S.phase === 'open' && st(), r = A && A.ring;
    if (!r || r.taken) return null;
    r.taken = true;
    return { label: '接電話', steps: [{ f: 1, x: ANSWER.x - 20, y: ANSWER.y, dur: .8, fn: w => answer(w) }], onEnd: () => { if (A.ring === r) r.taken = false; } };
  }

  // ---- drawing / input
  function draw(f) {
    if (!HERE() || f !== 1) return;
    const A = S.alley, r = A && A.ring, sh = r ? Math.sin(S.t * 40) * 2 : 0, { x, y } = PHONE;
    g.save(); g.translate(x + sh, y);
    ell(0, 0, 15, 7, '#3E2C23', INK, 1.1); rrect(-13, -12, 26, 12, 5, '#5A3A2A', INK, 1.1); ell(0, -6, 5, 4, '#E9DCC4', INK, .8);
    rrect(-16, -20, 32, 7, 3, '#3E2C23', INK, 1);
    g.restore();
    if (r) { alertMark(x, y - 44); g.globalAlpha = .7; text('♪', x + 22, y - 24 - (S.t * 30 % 12), 14, '#D9773E'); g.globalAlpha = 1; }
    for (const t of S.tables) if (t.resv && !t.cust && (t.f || 1) === 1) {
      rrect(t.x - 44, t.y - 48, 52, 20, 6, '#FFF6E6', '#D9773E', 1.4);
      text(`預約 ${hm(t.resv.at)}`, t.x - 18, t.y - 37, 10, '#B0582A', 'center', FONT, 700);
    }
    for (const c of S.customers) if (c.order && c.order.takeout && c.state === 'waitFood' && !c.say) text('外帶', c.x, c.y + 12, 11, '#B0582A', 'center', FONT, 700);
  }
  const callTask = () => addTask('接電話', [{ f: 1, ...ANSWER, dur: .6, fn: w => answer(w) }]);
  function hit(f, x, y) {
    if (!HERE() || f !== 1) return null;
    if (Math.abs(x - PHONE.x) < 30 && y > PHONE.y - 40 && y < PHONE.y + 12) {
      const A = st();
      if (A.ring) return { act: callTask };
      return { act: () => toast(A.list.filter(r => r.state !== 'came').length ? '今天的預約：' + A.list.filter(r => r.state !== 'came').map(r => `${hm(r.at)} ${r.n} 位`).join('、') : '電話很安靜。街坊打來預約時會響喔') };
    }
    return null;
  }
  function near(add, list) {
    if (!HERE() || !S.alley || !S.alley.ring) return;
    add(ANSWER.x, ANSWER.y, '接預約電話', callTask); list[list.length - 1].d *= .3;
  }
  window.ALLEY = { order, pickup, arrived, gotIt, tick, endDay, job, draw, hit, near };
})();
