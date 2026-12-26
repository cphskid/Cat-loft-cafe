// 暖陽貓閣「🧧 新年廟會」過年活動（Chuck 2026-12-25：過年可以祈禱抽紅包盲盒，裡面有錢或物品；還要刮刮樂、抽抽樂、過年衣服、一個過年代幣）。
// 規劃文件：https://claude.ai/artifact/NsKenKhsV6tVFHPtwSEeBj（Chuck 說「照建議」）。
//   活動期間 2027-01-01 ～ 2027-02-10（真實世界日期；女兒 2026-12-26 改的，原本 1/22～2/20）；除夕～初五（02-05 ～ 02-10）是「過年黃金週」。
//   福氣幣 = 活動代幣 G.tok，以後的活動共用同一種，過年期間叫福氣幣，沒用完的留到下一個活動。只能靠玩遊戲拿，不能用遊戲幣買。
//     每日任務每完成一個 +100，打烊時每個 5 星客人 +5，紅包／刮刮樂／抽抽樂也會開出福氣幣。
//   祈福抽紅包：每天免費 1 次（黃金週 3 次），按住「祈福」3 秒，6 個紅包挑一個打開，開出錢或物品，機率寫在畫面上。
//   刮刮樂：一張 100 福氣幣，一天最多 5 張，3×3 刮出 3 個一樣的圖案就中獎，沒中也有 20 福氣幣。
//   抽抽樂：30 格的抽籤板，一格 200 福氣幣，一板一個大獎（過年衣服），第 10 格（黃金週第 7 格）還沒中就一定是大獎。
//   過年衣服 6 件（OUTFITS / CHARMS 裡有 cny 欄位的）：用福氣幣直接換，或抽抽樂抽到；抽到已經有的改給 1,000 福氣幣。
// 進度存在 G.tok 和 G.cny = { d: 計數的日期, p: 今天祈福幾次, s: 今天買幾張刮刮樂, pend: 還沒挑的 6 個紅包, card: 刮刮樂, b: 抽抽樂的板子 }。
// 管理員帳號（chency0311、chuck）活動開始前就看得到，方便先試玩。
// 2026-12-26 補齊（女兒的第三頁筆記，Chuck：照建議）：
//   春聯、年獸娃娃（傢俱，福氣幣換）、紅色飾品（中國結項圈、紅燈籠髮夾、紅色招財圍巾）、國王派（活動限定甜點，index.html MENU.kingpie）、
//   過年貓「年年」（祈福累積 7 天就住進店裡，永久）、除夕～初五營收翻倍（index.html closeDay）、過年頭像框（免費領，永久，G.frames）、
//   小遊戲「接紅包」（過年限定，接紅包 +1、金元寶 +3、碰到鞭炮 −2）。
// 用到 index.html 的全域：TOKEN、G、S、started、CLOUD、CHARMS、OUTFITS、TOOLS、saveProgress、renderPhone、openPhone、phoneApp、toast、sfx、yen、mgrSfx、art、$。
(function () {
  const START = '2027-01-01', END = '2027-02-10', GOLD = ['2027-02-05', '2027-02-10'];
  const ADMINS = ['chency0311', 'chuck'];
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const preview = () => { try { if (localStorage.getItem('catloft-cny-preview') === '1') return true; } catch {} return !!(window.CLOUD && ADMINS.includes(String(CLOUD.name || '').toLowerCase())); };
  const live = () => { const t = today(); return t >= START && t <= END; };
  const on = () => !!G && (live() || preview());
  const gold = () => { const t = today(); return t >= GOLD[0] && t <= GOLD[1]; };
  const PRAYS = () => gold() ? 3 : 1, SCRATCH_MAX = 5, SCRATCH_COST = 100, PULL_COST = 200, PITY = () => gold() ? 7 : 10;

  const st = () => {
    const c = G.cny || (G.cny = {});
    if (c.d !== today()) { c.d = today(); c.p = 0; c.s = 0; }
    return c;
  };
  // 福氣幣 = the shared 活動代幣 (TOKEN in index.html)
  const tok = () => TOKEN.get();
  const addTok = n => TOKEN.add(n, 'cny');

  // ---------- prizes ----------
  // code -> [icon, text, give()]
  function prize(code) {
    const cash = n => ['💰', yen(n), () => { G.cash += n; }];
    const t = n => ['🪙', `福氣幣 ${n}`, () => addTok(n)];
    const buff = id => [id === 'catnip' ? '🌿' : '☕', TOOLS[id].name, () => { if (S.buff[id]) G.stock.treat = (G.stock.treat || 0) + 3; else S.buff[id] = true; }];
    if (code === 'catnip' || code === 'brew') return buff(code);
    if (code === 'treat3') return ['🐟', '肉泥 3 條', () => { G.stock.treat = (G.stock.treat || 0) + 3; }];
    if (/^c\d+$/.test(code)) return cash(+code.slice(1));
    if (/^t\d+$/.test(code)) return t(+code.slice(1));
    if (code === 'food') return ['🥟', '年菜食材補給包', () => { G.stock.flour = (G.stock.flour || 0) + 10; G.stock.food = (G.stock.food || 0) + 6; }];
    if (code[0] === 'i') { const it = ITEMS.find(x => x.id === code.slice(1)); return ['🎁', it ? itemName(it) : '過年衣服', () => it && giveItem(it)]; }
    return ['?', '', () => {}];
  }
  // red envelope odds (Chuck saw them in the plan): money 68.5%, items 26%, tokens 5.5%
  const ENVELOPE = [['c88', 30], ['c168', 20], ['c288', 10], ['c666', 5], ['c888', 3], ['c8888', .5], ['catnip', 8], ['brew', 6], ['treat3', 6], ['food', 6], ['t100', 4], ['t300', 1.5]];
  const roll = tbl => { let r = Math.random() * tbl.reduce((s, x) => s + x[1], 0); for (const x of tbl) { r -= x[1]; if (r < 0) return x[0]; } return tbl[0][0]; };
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const big = c => c === 'c8888' || c === 't300' || c[0] === 'i';

  // ---------- 過年衣服 ----------
  const ITEMS = [{ id: 'mo12', cost: 3000 }, { id: 'cnybib', cost: 1500 }, { id: 'cnylion', cost: 1500 }, { id: 'cnygold', cost: 1000 }, { id: 'cnyscarf', cost: 1000 }, { id: 'cnyclip', cost: 800 },
    { id: 'cnyknot', cost: 600 }, { id: 'cnylantern', cost: 600 }, { id: 'cnyhat', cost: 500 }, { id: 'nian', cost: 1200, decor: true }, { id: 'couplet', cost: 600, decor: true }];
  const WEAR = ITEMS.filter(it => !it.decor); // 抽抽樂's big prizes
  const isOutfit = it => !it.decor && !CHARMS[it.id];
  const decoN = it => ((G.decos || {})[it.id] || 0);
  const owns = it => it.decor ? decoN(it) >= DECO_MAX : isOutfit(it) ? G.wardrobe.includes(it.id) : G.acc.own.includes(it.id);
  const itemName = it => it.decor ? DECOR[it.id].name : isOutfit(it) ? ((G.mgrSex === 'm' && OUTFITS.find(o => o.id === it.id).nameM) || OUTFITS.find(o => o.id === it.id).name) : CHARMS[it.id].name;
  const itemImg = it => it.decor ? 'fx_' + it.id : isOutfit(it) ? `${OUTFITS.find(o => o.id === it.id).spr}${mgrSfx()}_0` : CHARMS[it.id].img;
  const itemWho = it => it.decor ? `傢俱・這家店有 ${decoN(it)}/${DECO_MAX} 件` : isOutfit(it) ? '店長衣服' : { hair: '店長髮夾', neck: '店長圍巾', cat: '貓咪衣飾', chead: '貓咪頭飾' }[CHARMS[it.id].slot];
  const itemDesc = it => it.decor ? DECOR[it.id].desc : isOutfit(it) ? ((G.mgrSex === 'm' && OUTFITS.find(o => o.id === it.id).descM) || OUTFITS.find(o => o.id === it.id).desc) : CHARMS[it.id].desc;
  // furniture goes into the shop the manager is in, the same way the furniture shop puts a new piece out
  function giveDecor(d) {
    const n = (G.decos = G.decos || {})[d] || 0; if (n >= DECO_MAX) return;
    G.decos[d] = n + 1; tagPlaces(G.at); applyPlace();
    const spot = window.DECO && DECO.autoPlace('d_' + d + '_' + n);
    if (!spot) setTimeout(() => toast(`店裡找不到空位，「${DECOR[d].name}」先收起來了，到「佈置」選地方擺`), 1200);
    seatSync();
  }
  function giveItem(it) {
    if (owns(it)) return;
    if (it.decor) { giveDecor(it.id); return; }
    if (isOutfit(it)) { G.wardrobe.push(it.id); G.outfit = it.id; for (let i = 0; i < 3; i++) art(`${it.id}${mgrSfx()}_${i}`); }
    else { G.acc.own.push(it.id); const C = CHARMS[it.id]; if ((C.slot === 'hair' || C.slot === 'neck') && !G.acc.mgr[C.slot]) G.acc.mgr[C.slot] = it.id; }
  }
  const wearHint = it => it.decor ? '到「佈置」可以搬位置' : isOutfit(it) ? `${G.mgrName}店長換上了！` : CHARMS[it.id].slot === 'hair' || CHARMS[it.id].slot === 'neck' ? '到「衣櫃」可以幫店長戴上' : CHARMS[it.id].slot === 'cat' ? '到「衣櫃」幫貓咪戴上' : '到「喵喵寫真館」幫貓咪戴上';

  // ---------- 抽抽樂 board ----------
  function newBoard() {
    const left = WEAR.filter(it => !owns(it)), bigCode = left.length ? 'i' + left[Math.floor(Math.random() * left.length)].id : 't1000';
    const pz = [bigCode, ...Array(4).fill('t500'), ...Array(8).fill('t50'), ...Array(7).fill('c168'), ...Array(5).fill('catnip'), ...Array(5).fill('treat3')];
    const c = st(); c.b = { k: (c.b ? c.b.k : 0) + 1, pz: shuffle(pz), o: [], big: bigCode, hit: -1 };
    return c.b;
  }
  const board = () => { const c = st(); if (!c.b || !Array.isArray(c.b.pz) || c.b.pz.length !== 30) newBoard(); return c.b; };
  function pull(i) {
    const b = board();
    if (b.hit >= 0 || b.o.includes(i) || tok() < PULL_COST) return;
    addTok(-PULL_COST);
    const bi = b.pz.findIndex(x => x === b.big);
    // pity: the 10th pull of a board (7th in the golden week) is the big prize if it has not come out yet
    if (b.o.length + 1 >= PITY() && b.pz[i] !== b.big && !b.o.includes(bi)) [b.pz[i], b.pz[bi]] = [b.pz[bi], b.pz[i]];
    let code = b.pz[i];
    // the board's big prize was picked when the board was made; if it was got some other way since, give tokens instead
    if (code[0] === 'i') { const it = ITEMS.find(x => x.id === code.slice(1)); if (!it || owns(it)) code = 't1000'; }
    b.o.push(i); prize(code)[2]();
    if (b.pz[i] === b.big) { b.hit = i; sfx('badge'); } else sfx(code === 't500' ? 'stars' : 'wallet');
    b.last = code;
    saveProgress(); renderPhone();
  }

  // ---------- 祈福紅包 ----------
  const praysLeft = () => on() ? Math.max(0, PRAYS() - st().p) : 0;
  function pray() {
    const c = st(); if (c.pend || praysLeft() <= 0) return;
    c.p++; c.pend = Array.from({ length: 6 }, () => roll(ENVELOPE)); c.pick = -1;
    if (c.pl !== today()) { c.pl = today(); c.pd = (c.pd || 0) + 1; }
    sfx('quest'); saveProgress(); renderPhone();
    if (c.pd >= CAT_DAYS && !hasCat()) setTimeout(catArrives, 600);
  }
  function pickEnv(i) {
    const c = st(); if (!c.pend || c.pick >= 0) return;
    c.pick = i; const P = prize(c.pend[i]); P[2]();
    sfx(big(c.pend[i]) ? 'badge' : 'wallet'); toast(`🧧 紅包裡是：${P[1]}！`);
    saveProgress(); renderPhone();
  }
  function doneEnv() { const c = st(); c.pend = null; c.pick = -1; saveProgress(); renderPhone(); }

  // ---------- 過年貓「年年」：祈福累積 7 天（不用連續）就住進店裡，永久留著，戴著金元寶項圈來 ----------
  const CAT_DAYS = 7, CAT_ID = 'cny_cat';
  const hasCat = () => G.cats.some(k => k.id === CAT_ID);
  function catArrives() {
    if (hasCat() || !CAT_DEFS[CAT_ID]) return;
    if (!G.acc.own.includes('cnygold')) G.acc.own.push('cnygold');
    G.acc.cats[CAT_ID] = 'cnygold';
    welcomeCat(CAT_ID, '🧧 祈福 7 天，過年貓');
  }
  // ---------- 過年頭像框：免費領，永久 ----------
  const hasFrame = () => (G.frames || []).includes('cny');
  function takeFrame() { if (hasFrame()) return; G.frames = [...(G.frames || []), 'cny']; G.frame = 'cny'; sfx('badge'); toast('拿到「過年頭像框」！在「我的紀錄」可以換'); saveProgress(); renderPhone(); }

  // ---------- 刮刮樂 ----------
  const SYM = { gold: ['金元寶', '💰', 't1000'], cat: ['招財貓', '🐱', 't300'], red: ['紅包', '🧧', 'c666'], orange: ['橘子', '🍊', 'food'], fire: ['鞭炮', '🧨', 't150'] };
  const SCRATCH = [['gold', 2], ['cat', 8], ['red', 10], ['orange', 15], ['fire', 15], ['', 50]];
  function makeCard() {
    const w = roll(SCRATCH), keys = Object.keys(SYM), g = [], cnt = {};
    if (w) { for (let i = 0; i < 3; i++) g.push(w); cnt[w] = 3; }
    while (g.length < 9) { const k = keys[Math.floor(Math.random() * keys.length)]; if ((cnt[k] || 0) >= (k === w ? 3 : 2)) continue; cnt[k] = (cnt[k] || 0) + 1; g.push(k); }
    return { g: shuffle(g), w, done: false };
  }
  function buyCard() {
    const c = st(); if ((c.card && !c.card.done) || c.s >= SCRATCH_MAX || tok() < SCRATCH_COST) return;
    addTok(-SCRATCH_COST); c.s++; c.card = makeCard(); sfx('ui_click'); saveProgress(); renderPhone();
  }
  function reveal() {
    const c = st(), k = c.card; if (!k || k.done) return;
    k.done = true; const code = k.w ? SYM[k.w][2] : 't20', P = prize(code); P[2]();
    sfx(k.w === 'gold' || k.w === 'cat' ? 'badge' : k.w ? 'stars' : 'wallet');
    saveProgress(); renderPhone();
  }
  // the silver layer is a canvas over the symbols; rubbing clears it, and past 55% the card counts as scratched
  function scratchable(cv) {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height;
    const gr = x.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#C9C4BC'); gr.addColorStop(.5, '#E6E1D8'); gr.addColorStop(1, '#B9B3AA');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(120,100,80,.55)'; x.font = `bold ${W / 11}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('用手指刮開', W / 2, H / 2);
    let down = false, n = 0;
    const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const rub = e => {
      if (!down) return; e.preventDefault();
      const [px, py] = at(e); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(px, py, W / 12, 0, Math.PI * 2); x.fill();
      if (++n % 8 === 0) { const d = x.getImageData(0, 0, W, H).data; let clear = 0; for (let i = 3; i < d.length; i += 16) if (d[i] < 40) clear++; if (clear / (d.length / 16) > .55) { down = false; reveal(); } }
    };
    cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); rub(e); });
    cv.addEventListener('pointermove', rub);
    cv.addEventListener('pointerup', () => { down = false; });
    cv.addEventListener('pointercancel', () => { down = false; });
  }

  // ---------- phone app ----------
  let tab = 'pray';
  const head = () => `<div class="cnyhead"><div><b>🧧 新年廟會</b><small>${preview() && !live() ? '管理員搶先看・' : ''}${gold() ? '過年黃金週！' : ''}活動到 2/10</small></div><div class="cnytok">🪙 福氣幣 <b>${tok().toLocaleString()}</b></div></div>`;
  const tabs = () => `<div class="stabs">${[['pray', '祈福紅包'], ['scratch', '刮刮樂'], ['board', '抽抽樂'], ['shop', '換獎品']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-cnytab="${t[0]}">${t[1]}${t[0] === 'pray' && praysLeft() ? '<span class="badge sm">!</span>' : ''}</button>`).join('')}</div>`;
  function prayPage() {
    const c = st();
    if (c.pend) {
      const opened = c.pick >= 0;
      return `<p class="cnyhint">${opened ? '其他紅包裡本來是…' : '挑一個紅包打開！'}</p><div class="cnyenv">${c.pend.map((code, i) => { const P = prize(code), me = i === c.pick;
        return `<button class="env${opened ? ' open' : ''}${me ? ' me' : ''}${opened && big(code) ? ' big' : ''}" data-env="${i}" ${opened ? 'disabled' : ''}><span class="fu">福</span><span class="pz"><i>${P[0]}</i>${P[1]}</span></button>`; }).join('')}</div>
        ${opened ? `<p class="cnywin">你打開的紅包：<b>${prize(c.pend[c.pick])[1]}</b></p><div class="row" style="justify-content:center"><button class="primary" id="cnyEnvOk">收下</button></div>` : ''}`;
    }
    const left = praysLeft();
    return `<div class="cnyaltar"><img src="assets/acc_clip_cny.webp" alt="招財貓" class="${left ? 'wave' : ''}"><div class="incense"></div></div>
      ${left ? `<button class="cnypray" id="cnyPray"><span class="ring"></span><b>按住 祈福</b><small>按住 3 秒</small></button><p class="cnyhint">今天還可以祈福 ${left} 次${gold() ? '（過年黃金週一天 3 次）' : ''}</p>`
        : `<p class="cnyhint">今天祈福過了，明天再來！${gold() ? '' : '除夕到初五一天可以祈福 3 次。'}</p>`}
      <div class="cnycat">${hasCat() ? '🐱 過年貓「年年」已經住進店裡了！' : `🐱 過年貓：祈福 <b>${Math.min(CAT_DAYS, c.pd || 0)}/${CAT_DAYS}</b> 天就會來店裡住（不用連續）`}<i style="width:${Math.min(100, (c.pd || 0) / CAT_DAYS * 100)}%"></i></div>
      <details class="cnyodds"><summary>獎勵一覽（機率）</summary><table>${ENVELOPE.map(([code, w]) => `<tr><td>${prize(code)[0]} ${prize(code)[1]}</td><td>${w}%</td></tr>`).join('')}</table></details>`;
  }
  function scratchPage() {
    const c = st(), k = c.card;
    let h = '';
    if (k) {
      h += `<div class="cnycard"><div class="cnygrid">${k.g.map(s => `<span class="${k.done && s === k.w ? 'hit' : ''}"><i>${SYM[s][1]}</i><small>${SYM[s][0]}</small></span>`).join('')}</div>${k.done ? '' : '<canvas id="cnyScratch" width="360" height="360"></canvas>'}</div>`;
      h += k.done ? `<p class="cnywin">${k.w ? `3 個${SYM[k.w][0]}！中了 <b>${prize(SYM[k.w][2])[1]}</b>` : '沒有 3 個一樣的，送你安慰獎 <b>福氣幣 20</b>'}</p>` : '<div class="row" style="justify-content:center"><button id="cnyReveal">一次全部刮開</button></div>';
    } else h += '<p class="cnyhint">刮出 3 個一樣的圖案就中獎！</p>';
    if (!k || k.done) h += `<div class="row" style="justify-content:center">${c.s >= SCRATCH_MAX ? `<button disabled>今天的 ${SCRATCH_MAX} 張都買完了，明天再來</button>` : tok() < SCRATCH_COST ? `<button disabled>福氣幣不夠（一張 ${SCRATCH_COST}）</button>` : `<button class="primary" id="cnyBuyCard">買一張刮刮樂（${SCRATCH_COST} 福氣幣）</button>`}</div><p class="cnyhint">今天買了 ${c.s}/${SCRATCH_MAX} 張</p>`;
    h += `<details class="cnyodds"><summary>獎勵一覽（機率）</summary><table>${SCRATCH.map(([s, w]) => `<tr><td>${s ? `3 個${SYM[s][1]}${SYM[s][0]}：${prize(SYM[s][2])[1]}` : '沒中：福氣幣 20'}</td><td>${w}%</td></tr>`).join('')}</table></details>`;
    return h;
  }
  function boardPage() {
    const b = board(), P = prize(b.big), pity = PITY(), left = Math.max(1, pity - b.o.length);
    let h = `<div class="cnybig"><span>這一板的大獎</span><b>${P[0]} ${P[1]}</b><small>${b.hit >= 0 ? '已經被你抽中了！' : `最多再抽 ${left} 格一定中`}</small></div><div class="cnyboard">`;
    for (let i = 0; i < 30; i++) {
      const o = b.o.includes(i), code = b.pz[i];
      h += o ? `<span class="cell open${i === b.hit ? ' big' : ''}">${prize(code)[0]}<small>${code[0] === 'i' ? '大獎' : prize(code)[1]}</small></span>` : `<button class="cell" data-pull="${i}" ${b.hit >= 0 || tok() < PULL_COST ? 'disabled' : ''}>${i + 1}</button>`;
    }
    h += '</div>';
    if (b.hit >= 0) h += `<p class="cnywin">🎉 抽中大獎 <b>${P[1]}</b>！${b.big[0] === 'i' ? wearHint(ITEMS.find(x => x.id === b.big.slice(1))) : ''}</p><div class="row" style="justify-content:center"><button class="primary" id="cnyNewBoard">換下一板</button></div>`;
    else if (b.last) h += `<p class="cnyhint">剛剛抽到：${prize(b.last)[1]}</p>`;
    h += `<p class="cnyhint">一格 ${PULL_COST} 福氣幣。一板 30 格：1 個大獎、4 個福氣幣 500，其他是小獎。抽到第 ${pity} 格還沒中，第 ${pity} 格一定是大獎。</p>`;
    return h;
  }
  function shopPage() {
    let h = `<div class="item"><div style="display:flex;gap:10px;align-items:center">${avatarHtml(64, 'cny')}<div style="flex:1;min-width:0"><div class="top"><span class="nm">過年頭像框</span><b>${hasFrame() ? '已擁有' : '免費'}</b></div><div class="sub">紅色燈籠和梅花的頭像框，裡面是${G.mgrName}店長的臉，拿了就永久留著</div>
      <div class="row" style="margin:0">${hasFrame() ? '<button data-app="record">到「我的紀錄」換頭像框</button>' : '<button class="primary" id="cnyFrame">免費領取</button>'}</div></div></div></div>`;
    h += '<p class="cnyhint">用福氣幣直接換過年衣服和傢俱。換到的活動結束後還是你的。</p>';
    for (const it of ITEMS) {
      const own = owns(it);
      h += `<div class="item"><div style="display:flex;gap:10px;align-items:center"><img src="assets/${itemImg(it)}.webp" alt="" style="height:${isOutfit(it) ? 96 : 56}px;width:${isOutfit(it) ? 40 : 56}px;flex:none;object-fit:contain" onerror="this.remove()">
        <div style="flex:1"><div class="top"><span class="nm">${own ? '✓ ' : ''}${itemName(it)}</span><b>${own ? (it.decor ? '已滿' : '已擁有') : `🪙 ${it.cost.toLocaleString()}`}</b></div><div class="sub">${itemWho(it)}・${itemDesc(it)}</div>
        <div class="row" style="margin:0">${own ? `<button disabled>${it.decor ? `這家店最多 ${DECO_MAX} 件` : wearHint(it)}</button>` : tok() < it.cost ? `<button disabled>還差 ${(it.cost - tok()).toLocaleString()} 福氣幣</button>` : `<button class="primary" data-cnybuy="${it.id}">換這件</button>`}</div></div></div></div>`;
    }
    return h;
  }
  const earnNote = () => '<p class="cnyhint" style="margin-top:10px">福氣幣怎麼拿：每日任務完成一個 +100、打烊時每位 5 星客人 +5，紅包、刮刮樂、抽抽樂也會開出來。</p>';
  function page() {
    if (!on()) return '<p class="muted">新年廟會在 2027 年 1 月 1 日到 2 月 10 日。</p>';
    const body = { pray: prayPage, scratch: scratchPage, board: boardPage, shop: shopPage }[tab] || prayPage;
    return head() + tabs() + body() + earnNote();
  }
  function bind(sc) {
    const q = s => sc.querySelector(s);
    sc.querySelectorAll('[data-cnytab]').forEach(b => b.onclick = () => { tab = b.dataset.cnytab; renderPhone(); });
    sc.querySelectorAll('[data-env]').forEach(b => b.onclick = () => pickEnv(+b.dataset.env));
    sc.querySelectorAll('[data-pull]').forEach(b => b.onclick = () => pull(+b.dataset.pull));
    sc.querySelectorAll('[data-cnybuy]').forEach(b => b.onclick = () => {
      const it = ITEMS.find(x => x.id === b.dataset.cnybuy); if (!it || owns(it) || tok() < it.cost || !on()) return;
      if (it.decor && (!S || S.phase === 'settle')) return;
      addTok(-it.cost); giveItem(it); sfx('delivery'); toast(`換到「${itemName(it)}」！${wearHint(it)}`); saveProgress(); renderPhone();
    });
    q('#cnyEnvOk') && (q('#cnyEnvOk').onclick = doneEnv);
    q('#cnyFrame') && (q('#cnyFrame').onclick = takeFrame);
    q('#cnyBuyCard') && (q('#cnyBuyCard').onclick = buyCard);
    q('#cnyReveal') && (q('#cnyReveal').onclick = reveal);
    q('#cnyNewBoard') && (q('#cnyNewBoard').onclick = () => { newBoard(); saveProgress(); renderPhone(); });
    const cv = q('#cnyScratch'); if (cv) scratchable(cv);
    // hold 3 seconds to pray: the ring fills up; letting go early starts over
    const pb = q('#cnyPray');
    if (pb) {
      let t0 = 0, raf = 0;
      const stop = () => { t0 = 0; cancelAnimationFrame(raf); pb.style.setProperty('--p', 0); pb.classList.remove('hold'); };
      const step = t => { if (!t0) return; const k = Math.min(1, (t - t0) / 3000); pb.style.setProperty('--p', k); if (k >= 1) { stop(); pray(); } else raf = requestAnimationFrame(step); };
      pb.addEventListener('pointerdown', e => { e.preventDefault(); pb.setPointerCapture(e.pointerId); t0 = performance.now(); pb.classList.add('hold'); raf = requestAnimationFrame(step); });
      pb.addEventListener('pointerup', stop); pb.addEventListener('pointercancel', stop);
      pb.addEventListener('contextmenu', e => e.preventDefault());
    }
  }
  const sub = () => praysLeft() ? '今天可以祈福！' : `福氣幣 ${tok().toLocaleString()}`;

  // ---------- earning ----------
  function quest() { if (on()) addTok(100); }
  // at closing: 5 tokens per 5-star guest today; returns the amount for the settle card
  function settle(T) { if (!on()) return 0; const n = T.ratings.filter(r => r === 5).length * 5; if (n) addTok(n); return n; }

  // ---------- 🧧 button next to the flame ----------
  function paint() {
    const b = $('cnyBtn'); if (!b) return;
    b.hidden = !started || !on(); if (b.hidden) return;
    b.classList.toggle('hot', praysLeft() > 0);
  }
  const btn = document.getElementById('cnyBtn');
  if (btn) btn.onclick = () => { if (!started || !S || S.phase === 'settle' || S.cook || S.reg || S.mini) { toast('等一下再來祈福喔'); return; } tab = 'pray'; openPhone('cny'); };
  setInterval(paint, 3000);

  // the save's G.cny, cleaned (index.html cleanSave calls this)
  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    const int = (v, a, z) => Math.min(z, Math.max(a, Math.floor(+v || 0)));
    const okCode = c => typeof c === 'string' && /^(c\d{1,5}|t\d{1,4}|catnip|brew|treat3|food|i[a-z0-9]{2,12})$/.test(c);
    const ymdOk = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
    const out = { d: ymdOk(o.d), p: int(o.p, 0, 9), s: int(o.s, 0, 99), pd: int(o.pd, 0, 999), pl: ymdOk(o.pl) };
    if (Array.isArray(o.pend) && o.pend.length === 6 && o.pend.every(okCode)) { out.pend = o.pend.slice(); out.pick = int(o.pick, -1, 5); }
    if (o.card && Array.isArray(o.card.g) && o.card.g.length === 9 && o.card.g.every(s => SYM[s]) && (o.card.w === '' || SYM[o.card.w])) out.card = { g: o.card.g.slice(), w: o.card.w, done: !!o.card.done };
    if (o.b && Array.isArray(o.b.pz) && o.b.pz.length === 30 && o.b.pz.every(okCode) && okCode(o.b.big))
      out.b = { k: int(o.b.k, 0, 99999), pz: o.b.pz.slice(), o: (Array.isArray(o.b.o) ? o.b.o : []).map(i => int(i, 0, 29)).filter((v, i, a) => a.indexOf(v) === i), big: o.b.big, hit: int(o.b.hit, -1, 29), ...(okCode(o.b.last) ? { last: o.b.last } : {}) };
    return out;
  }

  // CSS lives here so index.html only needs the script tag
  const css = document.createElement('style');
  css.textContent = `
.cnybtn{color:#B8322A}.cnybtn .fl{font-size:18px}.cnybtn.hot{animation:flPulse 1.6s ease-in-out infinite}.cnybtn.hot::after{content:'';position:absolute;top:2px;right:2px;width:8px;height:8px;border-radius:50%;background:var(--bad)}.cnybtn{position:relative}
.cnyhead{display:flex;justify-content:space-between;align-items:center;gap:8px;background:linear-gradient(135deg,#C8372D,#9E2A22);color:#FCE9C0;border-radius:12px;padding:8px 12px;margin-bottom:8px}
.cnyhead b{font-size:16px}.cnyhead small{display:block;font-size:11px;opacity:.85}.cnytok{background:rgba(255,240,200,.18);border-radius:20px;padding:3px 10px;font-size:13px;white-space:nowrap}.cnytok b{font-size:15px;color:#FFE08A}
.cnyhint{text-align:center;color:var(--muted);font-size:13px;margin:6px 0}
.cnywin{text-align:center;font-size:15px;margin:8px 0}.cnywin b{color:#B8322A}
.cnyaltar{position:relative;display:flex;justify-content:center;margin:6px 0}.cnyaltar img{height:120px}.cnyaltar img.wave{animation:cnyWave 1.4s ease-in-out infinite;transform-origin:50% 90%}
@keyframes cnyWave{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
.cnypray{--p:0;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;width:120px;height:120px;margin:4px auto;border-radius:50%;border:none;color:#FCE9C0;background:radial-gradient(#C8372D 60%,#9E2A22);box-shadow:0 4px 14px rgba(150,40,30,.35);touch-action:none;user-select:none;-webkit-user-select:none}
.cnypray b{font-size:18px}.cnypray small{font-size:11px;opacity:.85}
.cnypray .ring{position:absolute;inset:-6px;border-radius:50%;background:conic-gradient(#F2C14E calc(var(--p)*360deg),rgba(242,193,78,.18) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 7px),#000 0);mask:radial-gradient(farthest-side,transparent calc(100% - 7px),#000 0)}
.cnypray.hold{transform:scale(.96)}
.cnyenv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:6px 0}
.cnyenv .env{position:relative;height:118px;border:none;border-radius:10px;background:linear-gradient(#D23F33,#A92D24);color:#FCE9C0;box-shadow:0 3px 8px rgba(120,30,20,.3);overflow:hidden;padding:0}
.cnyenv .env::before{content:'';position:absolute;left:0;right:0;top:0;height:36px;background:#B5332A;border-radius:0 0 50% 50%/0 0 100% 100%}
.cnyenv .fu{position:relative;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;margin-top:18px;border-radius:50%;background:#F2C14E;color:#A92D24;font-size:22px;font-weight:700}
.cnyenv .pz{display:none}
.cnyenv .env.open{background:#FFF6E4;color:var(--ink);opacity:.6}.cnyenv .env.open::before,.cnyenv .env.open .fu{display:none}
.cnyenv .env.open .pz{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;font-size:13px;font-weight:700;gap:2px}.cnyenv .env.open .pz i{font-style:normal;font-size:26px}
.cnyenv .env.me{opacity:1;outline:3px solid #C8372D;animation:cnyPop .5s ease-out}.cnyenv .env.big.me{outline-color:#E0A818;box-shadow:0 0 18px rgba(240,190,60,.9)}
@keyframes cnyPop{0%{transform:scale(.7) rotateY(90deg)}100%{transform:none}}
.cnycat{position:relative;overflow:hidden;margin:8px 0;padding:8px 10px;border-radius:10px;background:#FFF6E4;border:1px solid #E6B04A;font-size:13px;text-align:center}.cnycat b{color:#B8322A}.cnycat i{position:absolute;left:0;bottom:0;height:4px;background:#E0A818}
.cnyodds{margin:8px 0;font-size:13px}.cnyodds summary{cursor:pointer;color:var(--muted)}.cnyodds table{width:100%;border-collapse:collapse}.cnyodds td{padding:2px 4px;border-bottom:1px dashed var(--line)}.cnyodds td:last-child{text-align:right;font-variant-numeric:tabular-nums}
.cnycard{position:relative;width:min(100%,300px);aspect-ratio:1;margin:6px auto;border-radius:12px;background:#C8372D;padding:10px;box-sizing:border-box}
.cnygrid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;height:100%}.cnygrid span{display:flex;flex-direction:column;align-items:center;justify-content:center;background:#FFF6E4;border-radius:8px}.cnygrid i{font-style:normal;font-size:32px}.cnygrid small{font-size:11px;color:var(--muted)}.cnygrid span.hit{background:#FFE08A;box-shadow:inset 0 0 0 3px #E0A818}
.cnycard canvas{position:absolute;inset:10px;width:calc(100% - 20px);height:calc(100% - 20px);border-radius:8px;touch-action:none;cursor:pointer}
.cnybig{display:flex;flex-direction:column;align-items:center;background:#FFF6E4;border:2px solid #E0A818;border-radius:12px;padding:6px;margin:4px 0 8px}.cnybig span{font-size:12px;color:var(--muted)}.cnybig b{font-size:16px;color:#B8322A}.cnybig small{font-size:12px;color:var(--muted)}
.cnyboard{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
.cnyboard .cell{aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;border-radius:6px;border:1px solid #E6B04A;background:linear-gradient(#F7D36A,#E8B23E);color:#8A4B12;font-weight:700;font-size:14px;padding:0}
.cnyboard .cell:disabled{opacity:.75}.cnyboard .cell.open{background:#FFF6E4;border-style:dashed;font-size:18px;font-weight:400}.cnyboard .cell.open small{font-size:9px;color:var(--muted);line-height:1.1}.cnyboard .cell.big{background:#FFE08A;box-shadow:0 0 10px rgba(240,190,60,.9)}
`;
  document.head.appendChild(css);

  // ---------- 小遊戲「過年接紅包」(index.html MINIGAMES 'hong'，只在活動期間出現) ----------
  function drawHong(it) {
    const { x, y } = it;
    if (it.kind === 'red') { rrect(x - 10, y - 14, 20, 28, 3, '#C8372D', INK, 1.2); rrect(x - 10, y - 14, 20, 9, 3, '#A92A22', INK, 1); ell(x, y - 4, 4, 4, '#F2C14E', INK, .8); }
    else if (it.kind === 'gold') { ell(x, y + 3, 15, 6, '#E0A818', INK, 1.2); ell(x, y - 2, 8, 7, '#F2C94E', INK, 1.1); ell(x - 3, y - 4, 2.5, 2, '#FFF1B8'); }
    else { rrect(x - 5, y - 15, 10, 26, 3, '#B8322A', INK, 1.2); line(x, y - 15, x + 3, y - 22, '#6A4B3A', 1.4); ell(x + 3, y - 23, 2.5, 2.5, '#F2A33A'); line(x - 5, y - 6, x + 5, y - 6, '#F2C14E', 1.4); line(x - 5, y + 3, x + 5, y + 3, '#F2C14E', 1.4); }
  }
  MG_STEP.hong = function (dt) {
    PG.t -= dt; PG.spawn -= dt; if (KEYV.x) PG.x = clamp(PG.x + KEYV.x * 260 * dt, 24, 276);
    const late = PG.t <= 15;
    if (PG.spawn <= 0) {
      PG.spawn = rand(.33, .65) * (late ? .75 : 1);
      const r = Math.random(), kind = r < .2 ? 'bad' : r < .3 ? 'gold' : 'red';
      PG.items.push({ x: rand(20, 280), y: -20, vy: rand(110, 170) * (late ? 1.3 : 1) * (kind === 'gold' ? 1.25 : 1), kind, sway: rand(0, 6) });
    }
    for (const it of PG.items) {
      it.y += it.vy * dt; if (it.kind === 'red') it.x += Math.sin(it.y / 30 + it.sway) * 18 * dt;
      if (!it.hit && it.y > 300 && it.y < 330 && Math.abs(it.x - PG.x) < 34) {
        it.hit = true; const pts = { red: 1, gold: 3, bad: -2 }[it.kind];
        sfx(pts < 0 ? 'miss' : pts > 1 ? 'coins' : 'catch'); PG.score = Math.max(0, PG.score + pts); it.fx = pts > 0 ? '+' + pts : '−2'; it.fy = it.y;
      }
    }
    PG.items = PG.items.filter(it => it.y < 380 && !(it.hit && it.y > it.fy + 30));
    const cx = PG.ctx, saved = g; g = cx;
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#FFF1E2'; cx.fillRect(0, 0, 300, 360);
    wash(60, 70, 110, '#F6C9B0', .35); wash(250, 260, 120, '#F7DDA4', .35);
    // lanterns on a string along the top
    line(0, 34, 300, 30, '#8B5A3C', 1.2);
    for (let i = 0; i < 5; i++) { const lx = 30 + i * 60, ly = 40 + Math.sin(PG.t * 2 + i) * 1.5; line(lx, 32, lx, ly - 8, '#8B5A3C', 1); ell(lx, ly, 10, 8, '#D8402F', INK, 1); line(lx, ly + 8, lx, ly + 14, '#F2C14E', 1.4); }
    cx.fillStyle = '#E7C9A8'; cx.fillRect(0, 330, 300, 30);
    for (const it of PG.items) {
      if (it.hit) { g.globalAlpha = .9; text(it.fx, it.x, it.y - 10, 16, it.fx[0] === '−' ? '#C65445' : '#C8372D', 'center', FONT, 700); g.globalAlpha = 1; continue; }
      drawHong(it);
    }
    // the cat holding up a red lucky bag
    const x = PG.x, y = 318;
    ell(x, y + 6, 28, 13, '#C8372D', INK, 1.3); line(x - 16, y - 4, x + 16, y - 4, '#F2C14E', 2); text('福', x, y + 10, 13, '#F2C14E', 'center', DFONT, 700);
    ell(x, y - 20, 16, 14, '#F2C24E', INK, 1.3); poly([[x - 12, y - 28], [x - 9, y - 42], [x - 3, y - 32]], '#F2C24E', INK, 1.1); poly([[x + 3, y - 32], [x + 9, y - 42], [x + 12, y - 28]], '#F2C24E', INK, 1.1);
    ell(x - 5, y - 21, 1.6, 2, INK); ell(x + 5, y - 21, 1.6, 2, INK); wash(x - 9, y - 15, 4, '#F2A0A0', .5); wash(x + 9, y - 15, 4, '#F2A0A0', .5);
    text(`分數 ${PG.score}`, 12, 18, 15, INK, 'left', FONT, 700); text(`${Math.ceil(Math.max(0, PG.t))} 秒`, 288, 18, 15, PG.t < 8 ? '#C65445' : INK, 'right', FONT, 700);
    g = saved;
    if (PG.t <= 0) pgEnd();
  };

  window.CNY = { on, gold, page, bind, sub, quest, settle, paint, clean, praysLeft, get tab() { return tab; }, set tab(v) { tab = v; } };
})();
