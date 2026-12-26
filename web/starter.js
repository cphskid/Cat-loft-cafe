'use strict';
// ====================== 新手三天：實習生小晨 + 每日小目標 ======================
// Chuck 2026-12-26: at the start there is nobody to help and it gets hectic (hiring costs ¥9,000+, you start with ¥500).
// - Days 1-3 a free trainee, 小晨 (小禾 if the manager is called 小晨), helps out like a server (serve food, clear tables, clean the restroom), and takes the order
//   when a guest has waited at the counter 8 s and there is no cashier. No wage.
//   Day 1 she turns up at 10:00 (after the guided first guest), days 2-3 she is there from the morning.
//   After closing on day 3 she says goodbye and leaves a 推薦信: the next hire's interview fee is half price.
// - Each of days 1-3 has one small goal (chip under the clock). Reaching it pays at once; the day-end card shows tomorrow's goal.
// - Guests already come slower on days 1-3 (EASY in index.html).
// Save: G.starter = { got: bit per day whose goal was paid, cp: 1 while the half-price letter is unused }.
(() => {
  const css = document.createElement('style');
  css.textContent = `
.falert.goal{border-color:#E0B54A;background:#FFFBEA;font-weight:600}
.falert.goal i{background:none;font-size:15px}
.falert.goal.ok{border-color:#7FA86A;background:#F1F7EC}
.falert.goal small{color:var(--muted);font-weight:500}
.game.goaling .lbtns{top:calc(138px + env(safe-area-inset-top))}
.game.goaling .drawer{top:calc(138px + env(safe-area-inset-top))}`;
  document.head.appendChild(css);

  const DAYS = 3;
  let NAME = '小晨'; // the manager's default name is 小暖, so the trainee is someone else
  const pickName = () => (NAME = G && G.mgrName === '小晨' ? '小禾' : '小晨');
  const GOALS = {
    1: { text: '接待 4 位客人', n: 4, prog: () => S.today.ratings.length, cash: 300 },
    2: { text: '拿到 3 個 5 星評價', n: 3, prog: () => S.today.ratings.filter(r => r === 5).length, cash: 500 },
    3: { text: '今天營收達到 ¥600', n: 600, prog: () => S.today.dessert + S.today.loft + S.today.beans + S.today.treat, cash: 500, letter: true },
  };
  const prize = q => `¥${q.cash}${q.letter ? ` + ${pickName()}的推薦信` : ''}`;
  const st = () => G.starter || (G.starter = { got: 0, cp: 0 });
  const on = () => G && S && G.day <= DAYS && S.day <= DAYS && G.at === 1;
  const goal = () => (on() ? GOALS[S.day] : null);
  const got = d => !!(st().got & (1 << d));

  // ---- the helper ----
  const HELPER = { name: '', title: '實習生（免費幫忙到第 3 天）', wage: 0, desc: '幫忙送餐、收桌子、打掃洗手間，客人等太久也會幫忙點餐',
    apron: '#9FB8AD', hair: '#6B4A3A', shirt: '#FFFFFF', home: { f: 1, x: 610, y: 566 }, long: false };
  function makeHelper(atDoor) {
    const h = HELPER.home; pickName();
    const s = { role: 'helper', key: 'helper', slot: 1, ...HELPER, name: NAME, spr: 'helper', home: { ...h }, helper: true,
      floor: atDoor ? 1 : h.f, x: atDoor ? DOOR.x : h.x, y: atDoor ? DOOR.y : h.y, path: [], speed: 215, face: 1,
      stamina: 100, task: null, mode: 'idle', actT: 0, si: 0, carry: null, cool: 0, resting: false, hidden: false,
      shift: 'all', brk: 0, away: false, brkDone: false, coffeeCool: rand(30, 70) };
    if (atDoor) routeTo(s, h.f, h.x, h.y);
    return s;
  }
  const here = () => S.staff.find(s => s.helper);
  function arrive(atDoor) {
    if (here()) return;
    const s = makeHelper(atDoor); S.staff.push(s);
    if (atDoor) {
      sfx('hire'); toast(`實習生${NAME}來幫忙了！這三天免費幫你送餐、收桌子，客人等太久也會幫忙點餐`);
      later(2.2, () => say(s, `店長好！我是咖啡學校的實習生${NAME}，這三天來幫忙！`));
      later(5.5, () => say(S.mgr, '太好了，正需要人手！'));
    }
  }
  // morning of day 2 / 3: she's already at work
  function morning() {
    S.st = { shown: false };
    if (!on()) return;
    if (S.day > 1) {
      arrive(false);
      const s = here();
      later(1.5, () => say(s, S.day === DAYS ? '今天是我實習的最後一天，一起加油！' : '店長早安！今天也請多指教～'));
    }
    const q = goal();
    if (q && !got(S.day)) later(2.6, () => toast(`🎯 今天的小目標：${q.text}（獎勵 ${prize(q)}）`));
    paint();
  }
  function tick() {
    if (S && !S.st) morning(); // a save loaded before this file was read
    if (!on()) { paint(); return; }
    // day 1: 10:00, or as soon as the guide is done with the first guest
    if (S.day === 1 && S.phase === 'open' && !here() && (S.time >= 600 || (!(window.TUT && TUT.hold()) && S.cid >= 3))) arrive(true);
    const q = goal();
    if (q && !got(S.day) && S.phase !== 'settle' && q.prog() >= q.n) {
      st().got |= 1 << S.day; G.cash += q.cash; if (q.letter) st().cp = 1;
      sfx('quest'); toast(`🎯 小目標完成：${q.text}！拿到 ${prize(q)}`);
      if (q.letter) later(1.2, () => toast(`${NAME}的推薦信：下一次在「喵才獵人」雇人，雇用費半價`));
      const s = here(); if (s) say(s, pick(['店長好厲害！', '做到了耶！', '耶～目標達成！']));
      if (typeof saveProgress === 'function') saveProgress();
    }
    paint();
  }
  // goal chip under the clock
  let chip = null, last = '';
  function paint() {
    if (!chip) {
      const top = document.querySelector('.hudtop'); if (!top) return;
      chip = document.createElement('button'); chip.className = 'falert goal'; chip.id = 'goalChip'; chip.hidden = true;
      chip.setAttribute('aria-label', '新手小目標');
      chip.onclick = () => { const q = goal(); if (q) toast(got(S.day) ? `今天的小目標完成了！明天${S.day < DAYS ? '還有新的' : '開始就靠店長自己囉'}` : `🎯 ${q.text}，做到就拿 ${prize(q)}`); };
      top.querySelector('.hudrow').after(chip);
    }
    const q = goal(), show = !!q && S.phase !== 'settle' && !(S.close && S.close.wind != null);
    let h = '';
    if (show) {
      const done = got(S.day), p = Math.min(q.n, q.prog()), num = q.n >= 100 ? `¥${p}/¥${q.n}` : `${p}/${q.n}`;
      h = done ? `<i>✅</i><span>小目標完成！<small>第 ${S.day} 天</small></span>` : `<i>🎯</i><span>${q.text} <b>${num}</b> <small>獎勵 ${prize(q)}</small></span>`;
      chip.classList.toggle('ok', done);
    }
    if (h !== last) { chip.innerHTML = h; last = h; }
    chip.hidden = !show;
    const gm = document.getElementById('game'); if (gm) gm.classList.toggle('goaling', show);
  }
  // job list: same as the server's
  function job(s) {
    const c = S.customers.find(c => c.state === 'waitFood' && !c.assigned && S.display[c.order.dish] > 0);
    if (c) return serveTask(c, SERVER_PICK);
    // no cashier yet and a guest has been waiting at the counter a while: she takes the order (the manager still can, any time)
    const q = S.queue[0];
    if (S.phase === 'open' && q && !q.path.length && q.wait > 8 && s.cool <= 0 && !S.reg && S.mgr.task?.kind !== 'order' && !S.staff.some(o => o.role === 'cashier' && !o.away))
      return { label: '幫忙點餐', kind: 'order', steps: [{ f: 1, ...CASHIER_SPOT, dur: .9, fn: w => { if (!takeOrder(true, w)) w.cool = 3; } }] };
    const t = S.tables.find(t => t.dirty && !t.busy);
    if (t) return clearTask(t);
    if (S.restroomDirt >= 3 && !S.wcBusy && !S.mini) {
      S.wcBusy = true;
      return { label: '打掃洗手間', steps: [{ f: 1, ...WC.door, dur: 3, fn: () => { S.restroomDirt = 0; floatText(1, 809, 270, '亮晶晶 ✨', '#D9A23A'); } }], onEnd: () => S.wcBusy = false };
    }
    return null;
  }
  // 今日回憶: what the trainee did / goodbye on day 3, plus tomorrow's goal
  function memRows(day) {
    if (day > DAYS || G.at !== 1) return [];
    pickName();
    const rows = [], q = GOALS[day];
    if (q) rows.push(['🎯', got(day) ? `今天的小目標「${q.text}」完成了，拿到 ${prize(q)}` : `今天的小目標「${q.text}」這次沒達成，沒關係，明天再加油`]);
    if (day === DAYS) rows.push(['🌻', `實習生${NAME}的三天實習結束了：「店長，謝謝你！以後忙不過來，記得去手機「喵才獵人」找夥伴喔」${st().cp ? '<br>她留下一封<b>推薦信</b>：下一次雇人，雇用費半價' : ''}`]);
    else if (here()) rows.push(['🌻', `實習生${NAME}今天幫了很多忙，明天也會來（實習到第 ${DAYS} 天）`]);
    const nx = GOALS[day + 1];
    if (nx) rows.push(['🔜', `明天的小目標：<b>${nx.text}</b>，獎勵 ${prize(nx)}`]);
    return rows;
  }
  // hiring discount from the letter
  const fee = f => (st().cp ? Math.round(f / 2 / 100) * 100 : f);
  function usedLetter() { if (st().cp) { pickName(); st().cp = 0; toast(`用掉了${NAME}的推薦信，雇用費半價`); } }
  const clean = o => ({ got: Number.isInteger(o?.got) ? clamp(o.got, 0, 255) : 0, cp: o?.cp === 1 ? 1 : 0 });
  window.STARTER = { morning, tick, job, memRows, fee, usedLetter, clean, letter: () => !!(G && G.starter && G.starter.cp), DAYS };
})();
// what the trainee talks about when the manager chats with her (same format as STAFF_CHATS in index.html)
if (typeof STAFF_CHATS === 'object') STAFF_CHATS.helper = [
  [['s', '店長，我在咖啡學校學了一年，第一次在真的店裡幫忙！'], ['m', '你做得很好喔'], ['s', '嘿嘿，貓咪們也好可愛']],
  [['m', '今天累不累？'], ['s', '不會！送餐的時候貓咪會跟在後面，好好笑'], ['m', '牠們在監督你啦']],
  [['s', '店長，客人多的時候可以先收桌子，下一位客人才有位子坐'], ['m', '原來如此，學到了'], ['s', '這是學校老師教的～']],
  [['s', '實習結束以後，店長可以在手機「喵才獵人」找正式員工喔'], ['m', '好，我會記得'], ['s', '面試的時候要選看起來可靠的人！']],
];
