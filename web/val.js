// 暖陽貓閣「💝 情人節巧克力屋」情人節活動（女兒 2026-12-26 手寫第三頁，Chuck：好啊／我全都要）。
//   活動期間 2027-02-01 ～ 2027-02-20（真實世界日期）。2/1–2/10 跟過年活動重疊，兩個活動一起開。
//   代幣 = 共用的活動代幣 G.tok（index.html TOKEN），情人節叫「巧克力幣」，圖示是金箔巧克力幣；跟過年的福氣幣是同一種，沒用完的留著。
//     只有情人節開著（2/11 以後）才由這裡發：每日任務一個 +100、打烊時每位 5 星客人 +5；重疊期間由 cny.js 發，不會拿兩次。
//     另外：自己做巧克力每天前 5 次各 +20、收到好友的巧克力 +30。
//   巧克力工坊（DIY 小遊戲）：花 ¥60 買材料 → 融化（溫度停在綠色區）→ 倒進愛心模具（倒到線上）→ 灑糖粉（點愛心），1～3 星。
//     做好可以賣掉換錢（星星越多越貴），或留著送好友。
//   送巧克力：只能送互相加好友的人，每天最多送 3 份，附一句固定的話（小朋友也在玩，不能自己打字）。
//     收到的第 1～3 份會擺進店裡（DECOR.valgift），話會貼到「告白牆」。資料庫：supabase/catloft_valentine.sql。
//   告白牆：好友的話 + 打烊時 5 星客人留下的固定句子。
//   換獎品：店長衣服 3 套（女／男各一款，OUTFITS 有 val 欄位）、6 個飾品（CHARMS.val*）、8 件傢俱（DECOR.val*），還有免費的情人節頭像框。
//   限定貓「巧巧」(CAT_DEFS.val_cat)：活動期間「每日簽到」累積 7 天就住進店裡，永久。
//   情侶客人：活動期間偶爾兩位客人一起來，都點餐就是雙人套餐，每人多 ¥40（index.html spawnCustomer / VAL_SET）。
//   巧克力菜單：熔岩蛋糕、巧克力聖代（MENU.lavacake / chocparfait，只在活動期間賣；冬季的熱可可 2 月也還在賣）。
//   手機首頁的 App 圖示在活動期間會戴上小愛心，桌布變粉紅色。
// 進度存在 G.val = { d: 計數的日期, m: 今天做了幾次, ch: 留著的巧克力, sd: 活動期間簽到幾天, sl: 最後一次算到的日期, w: 告白牆 [{ n, m, g }] }。
// 管理員帳號（chency0311、chuck）活動開始前就看得到，方便先試玩；localStorage catloft-val-preview=1 也可以。
(function () {
  const START = '2027-02-01', END = '2027-02-20';
  const ADMINS = ['chency0311', 'chuck'];
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const preview = () => { try { if (localStorage.getItem('catloft-val-preview') === '1') return true; } catch {} return !!(window.CLOUD && ADMINS.includes(String(CLOUD.name || '').toLowerCase())); };
  const live = () => { const t = today(); return t >= START && t <= END; };
  const on = () => !!G && (live() || preview());
  const cnyOn = () => !!(window.CNY && CNY.on());
  const COST = 60, MAKE_TOK = 5, SEND_MAX = 3, CAT_DAYS = 7, CAT_ID = 'val_cat';
  const SELL = [0, 80, 130, 200];

  const st = () => {
    const c = G.val || (G.val = {});
    if (c.d !== today()) { c.d = today(); c.m = 0; }
    if (!Array.isArray(c.w)) c.w = [];
    return c;
  };
  const tok = () => TOKEN.get();
  const addTok = n => TOKEN.add(n, 'val');
  const esc = s => String(s == null ? '' : s).replace(/[<>&"'`]/g, '');

  // ---------- 換獎品 ----------
  const ITEMS = [{ id: 'mo13', cost: 3000 }, { id: 'mo14', cost: 2500 }, { id: 'mo15', cost: 2500 },
    { id: 'valheart', cost: 800 }, { id: 'valbow', cost: 800 }, { id: 'vallace', cost: 1000 }, { id: 'valband', cost: 1000 }, { id: 'valclip', cost: 600 }, { id: 'valchoc', cost: 600 },
    { id: 'valsofa', cost: 1500, decor: true }, { id: 'valtree', cost: 1500, decor: true }, { id: 'valbed', cost: 1000, decor: true }, { id: 'valfount', cost: 1200, decor: true },
    { id: 'valcase', cost: 1200, decor: true }, { id: 'valarch', cost: 1000, decor: true }, { id: 'valtable', cost: 800, decor: true }, { id: 'valwall', cost: 800, decor: true }];
  const outfitOf = it => OUTFITS.find(o => o.id === it.id);
  const isOutfit = it => !it.decor && !CHARMS[it.id];
  const decoN = id => ((G.decos || {})[id] || 0);
  const owns = it => it.decor ? decoN(it.id) >= DECO_MAX : isOutfit(it) ? G.wardrobe.includes(it.id) : G.acc.own.includes(it.id);
  const itemName = it => it.decor ? DECOR[it.id].name : isOutfit(it) ? ((G.mgrSex === 'm' && outfitOf(it).nameM) || outfitOf(it).name) : CHARMS[it.id].name;
  const itemImg = it => it.decor ? 'fx_' + it.id : isOutfit(it) ? `${outfitOf(it).spr}${mgrSfx()}_0` : CHARMS[it.id].img;
  const itemWho = it => it.decor ? `傢俱・這家店有 ${decoN(it.id)}/${DECO_MAX} 件` : isOutfit(it) ? '店長衣服' : { hair: '店長髮夾', neck: '店長圍巾', cat: '貓咪衣飾', chead: '貓咪頭飾' }[CHARMS[it.id].slot];
  const itemDesc = it => it.decor ? DECOR[it.id].desc : isOutfit(it) ? ((G.mgrSex === 'm' && outfitOf(it).descM) || outfitOf(it).desc) : CHARMS[it.id].desc;
  // furniture goes into the shop the manager is in, the same way the furniture shop puts a new piece out
  function giveDecor(d) {
    const n = (G.decos = G.decos || {})[d] || 0; if (n >= DECO_MAX) return false;
    G.decos[d] = n + 1; tagPlaces(G.at); applyPlace();
    const spot = window.DECO && DECO.autoPlace('d_' + d + '_' + n);
    if (!spot) setTimeout(() => toast(`店裡找不到空位，「${DECOR[d].name}」先收起來了，到「佈置」選地方擺`), 1200);
    seatSync(); return true;
  }
  function giveItem(it) {
    if (owns(it)) return;
    if (it.decor) { giveDecor(it.id); return; }
    if (isOutfit(it)) { G.wardrobe.push(it.id); G.outfit = it.id; for (let i = 0; i < 3; i++) art(`${it.id}${mgrSfx()}_${i}`); }
    else { G.acc.own.push(it.id); const C = CHARMS[it.id]; if ((C.slot === 'hair' || C.slot === 'neck') && !G.acc.mgr[C.slot]) G.acc.mgr[C.slot] = it.id; }
  }
  const wearHint = it => it.decor ? '到「佈置」可以搬位置' : isOutfit(it) ? `${G.mgrName}店長換上了！` : CHARMS[it.id].slot === 'hair' || CHARMS[it.id].slot === 'neck' ? '到「衣櫃」可以幫店長戴上' : CHARMS[it.id].slot === 'cat' ? '到「衣櫃」幫貓咪戴上' : '到「喵喵寫真館」幫貓咪戴上';
  const hasFrame = () => (G.frames || []).includes('val');
  function takeFrame() { if (hasFrame()) return; G.frames = [...(G.frames || []), 'val']; G.frame = 'val'; sfx('badge'); toast('拿到「情人節頭像框」！在「我的紀錄」可以換'); saveProgress(); renderPhone(); }

  // ---------- 限定貓「巧巧」：活動期間簽到累積 7 天（不用連續）就住進店裡 ----------
  const hasCat = () => G.cats.some(k => k.id === CAT_ID);
  function catArrives() {
    if (hasCat() || !CAT_DEFS[CAT_ID] || !started) return;
    if (!G.acc.own.includes('valheart')) G.acc.own.push('valheart');
    G.acc.cats[CAT_ID] = 'valheart';
    welcomeCat(CAT_ID, '💝 簽到 7 天，情人節限定貓');
  }
  function signed() {
    if (!on()) return;
    const c = st(); if (c.sl === today()) return;
    c.sl = today(); c.sd = (c.sd || 0) + 1;
    if (c.sd >= CAT_DAYS && !hasCat()) setTimeout(catArrives, 1800);
    else setTimeout(() => toast(`💝 情人節簽到 ${c.sd}/${CAT_DAYS} 天，滿 ${CAT_DAYS} 天巧巧就會來店裡住`), 1800);
  }

  // ---------- 告白牆：只用固定的句子 ----------
  const MSGS = ['情人節快樂！', '這是我親手做的巧克力喔', '謝謝你一直陪我玩', '你的店好可愛', '一起加油開店吧', '送你一顆愛心 💗', '我們的貓咪都好可愛', '下次來我店裡玩'];
  const GUEST_LINES = ['熱可可好暖，心也暖暖的', '第一次約會就是來這裡', '貓咪好可愛，明年還要來', '店長做的巧克力最好吃', '跟最好的朋友一起來的', '祝這家店情人節快樂', '在這裡許願：明年也要幸福', '貓咪靠在我腳邊睡著了 💗'];
  const GUEST_NAMES = ['一位客人', '常來的客人', '戴眼鏡的客人', '一對情侶', '穿毛衣的客人', '帶著花的客人'];
  function addNote(n, m, guest) { const c = st(); c.w.unshift({ n: String(n).slice(0, 16), m: m | 0, g: guest ? 1 : 0 }); c.w = c.w.slice(0, 24); }
  // at closing: some 5-star guests leave a note on the wall (at most 3 a day); returns how many
  function notes(T) {
    if (!on()) return 0;
    const fives = T.ratings.filter(r => r === 5).length; let n = 0;
    for (let i = 0; i < fives && n < 3; i++) if (Math.random() < .35) { addNote(GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)], Math.floor(Math.random() * GUEST_LINES.length), true); n++; }
    return n;
  }

  // ---------- 巧克力工坊（DIY 小遊戲） ----------
  // W = { k: stage 0 melt / 1 pour / 2 sprinkle / 3 done, temp, zone, burnt, fill, spill, dots, hit, left, stars }
  let W = null, raf = 0, last = 0, holding = false;
  function startMake() {
    if (W && W.k < 3) return;
    if (G.cash < COST) { toast(`材料要 ${yen(COST)}，錢不夠`); return; }
    if (S && S.phase === 'settle') return;
    G.cash -= COST; if (S && S.today) S.today.spent += COST;
    W = { k: 0, temp: 22, zone: 0, burnt: false, fill: 0, spill: false, dots: [], hit: 0, left: 6, stars: 0 };
    holding = false; sfx('ui_click'); renderPhone();
  }
  function finishMake() {
    const miss = W.dots.length - W.hit;
    W.stars = Math.max(1, 3 - (W.burnt ? 1 : 0) - (W.spill ? 1 : 0) - (miss >= 3 ? 1 : 0));
    W.k = 3; const c = st(); c.m = (c.m || 0) + 1;
    W.tok = c.m <= MAKE_TOK ? 20 : 0; if (W.tok) addTok(W.tok);
    sfx(W.stars === 3 ? 'badge' : 'stars'); saveProgress(); renderPhone();
  }
  function keep() { if (!W || W.k !== 3) return; const c = st(); c.ch = Math.min(99, (c.ch || 0) + 1); toast(`收好了！現在有 ${c.ch} 顆巧克力可以送好友`); W = null; saveProgress(); renderPhone(); }
  function sell() { if (!W || W.k !== 3) return; const p = SELL[W.stars]; G.cash += p; if (typeof gainEarned === 'function') gainEarned(p); sfx('wallet'); toast(`賣掉了，${yen(p)}！`); W = null; saveProgress(); renderPhone(); }
  // per-frame update while the workshop is on screen; touches the DOM directly instead of re-rendering the phone
  function tick(t) {
    raf = 0; if (!W || W.k > 2 || $('phoneOv').hidden || phoneApp !== 'val') return;
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    const q = id => document.getElementById(id);
    if (W.k === 0) {
      W.temp += (holding ? 26 : -9) * dt; W.temp = Math.max(20, W.temp);
      if (W.temp > 60 && !W.burnt) { W.burnt = true; sfx('wrong'); W.temp = 48; const m = q('valMsg'); if (m) m.textContent = '太燙了！巧克力有點焦…'; }
      if (W.temp >= 40 && W.temp <= 52) W.zone += dt;
      const f = q('valThermo'); if (f) { f.style.height = Math.min(100, (W.temp - 20) / 45 * 100) + '%'; f.classList.toggle('ok', W.temp >= 40 && W.temp <= 52); f.classList.toggle('hot', W.temp > 52); }
      const z = q('valZone'); if (z) z.style.width = Math.min(100, W.zone / 2.5 * 100) + '%';
      const tt = q('valTemp'); if (tt) tt.textContent = Math.round(W.temp) + '°C';
      if (W.zone >= 2.5) { W.k = 1; holding = false; sfx('stars'); renderPhone(); return; }
    } else if (W.k === 1) {
      if (holding) W.fill += 38 * dt;
      if (W.fill > 100 && !W.spill) { W.spill = true; W.fill = 100; holding = false; sfx('wrong'); }
      const f = q('valFill'); if (f) f.style.height = Math.min(100, W.fill) + '%';
      if (!holding && W.fill >= 85) { W.k = 2; W.t = 6; W.dots = [0, 1, 2, 3, 4, 5].map(i => [8 + (i % 3) * 29 + Math.random() * 12, 10 + Math.floor(i / 3) * 42 + Math.random() * 18]); sfx('stars'); renderPhone(); return; }
    } else if (W.k === 2) {
      W.t -= dt; const b = q('valTime'); if (b) b.style.width = Math.max(0, W.t / 6 * 100) + '%';
      if (W.t <= 0 || W.hit >= W.dots.length) { finishMake(); return; }
    }
    raf = requestAnimationFrame(tick);
  }
  function workshop() {
    const c = st();
    let h = `<div class="valbox"><div class="valrow"><b>🍫 巧克力工坊</b><small>今天做了 ${c.m || 0} 次${(c.m || 0) < MAKE_TOK ? `・前 ${MAKE_TOK} 次每次 +20 巧克力幣` : ''}</small></div><div class="valrow"><span>手上有 <b>${c.ch || 0}</b> 顆巧克力可以送人</span></div></div>`;
    if (!W) return h + `<p class="valhint">融化巧克力 → 倒進愛心模具 → 灑上糖粉，做得越漂亮星星越多。</p><div class="row" style="justify-content:center"><button class="primary" id="valMake">做一顆巧克力（材料 ${yen(COST)}）</button></div>
      <p class="valhint">做好可以賣掉：★ ${yen(SELL[1])}、★★ ${yen(SELL[2])}、★★★ ${yen(SELL[3])}，或留著送好友。</p>`;
    if (W.k === 0) h += `<p class="valstep">1/3 融化巧克力</p><p class="valhint" id="valMsg">按住「加熱」，讓溫度停在綠色的 40～52°C，太燙會焦掉喔</p>
      <div class="valmelt"><div class="valpot">🍫<b id="valTemp">22°C</b></div><div class="thermo"><i class="zone"></i><i id="valThermo"></i></div><button class="primary valhold" id="valHold">按住<br>加熱</button></div>
      <div class="valbar"><i id="valZone"></i></div><p class="valhint">綠色區停滿這條就融化好了</p>`;
    else if (W.k === 1) h += `<p class="valstep">2/3 倒進愛心模具</p><p class="valhint">按住「倒」，倒到虛線的地方就放開，倒太多會滿出來</p>
      <div class="valmold"><div class="heart"><i id="valFill"></i><em></em></div><button class="primary valhold" id="valHold">按住<br>倒</button></div>`;
    else if (W.k === 2) h += `<p class="valstep">3/3 灑上糖粉</p><p class="valhint">快點！把愛心都點一下</p><div class="valbar"><i id="valTime" style="width:100%"></i></div>
      <div class="valtop">${W.dots.map((d, i) => `<button class="dot" data-valdot="${i}" style="left:${d[0]}%;top:${d[1]}%">💗</button>`).join('')}</div>`;
    else h += `<div class="valdone"><img src="assets/choc_heart.webp" alt=""><b>${'★'.repeat(W.stars)}${'☆'.repeat(3 - W.stars)}</b><span>${W.stars === 3 ? '超漂亮的愛心巧克力！' : W.stars === 2 ? '還不錯的愛心巧克力' : '有點醜，但是很用心'}${W.burnt ? '（有點焦）' : ''}${W.spill ? '（倒太滿了）' : ''}</span>${W.tok ? `<small>巧克力幣 +${W.tok}</small>` : ''}</div>
      <div class="row" style="justify-content:center"><button class="primary" id="valKeep">留著送好友</button><button id="valSell">賣掉 ${yen(SELL[W.stars])}</button></div>`;
    return h;
  }

  // ---------- 送巧克力給好友（Supabase，supabase/catloft_valentine.sql） ----------
  const online = () => !!(window.CLOUD && CLOUD.sb && !CLOUD.db && CLOUD.uid && window.FRIENDS);
  const rpc = async (fn, args) => { const { data, error } = await CLOUD.sb.rpc(fn, args); if (error) throw error; return data; };
  const NET = { inbox: [], friends: [], sent: 0, err: '', at: 0, busy: false, msg: '' };
  let PICK = null, LINE = 0;
  async function netLoad(force) {
    if (!online() || NET.busy || (!force && Date.now() - NET.at < 20000)) return;
    NET.busy = true;
    try {
      const [inbox, sent, fr] = await Promise.all([rpc('catloft_choc_inbox'), rpc('catloft_choc_sent_today'), rpc('catloft_friend_list')]);
      NET.inbox = inbox || []; NET.sent = sent || 0; NET.friends = (fr || []).filter(f => f.rel === 'friend'); NET.err = '';
    } catch (e) { NET.err = /function|does not exist|schema cache/i.test(String(e && e.message)) ? 'soon' : 'net'; }
    NET.busy = false; NET.at = Date.now();
    if (!$('phoneOv').hidden && phoneApp === 'val' && tab === 'gift') renderPhone();
  }
  async function send(code) {
    const c = st(); if (!(c.ch > 0) || NET.sent >= SEND_MAX) return;
    try {
      const s = await rpc('catloft_choc_send', { p_code: code, p_kind: 'heart', p_msg: LINE });
      if (s === 'ok') { c.ch--; NET.sent++; saveProgress(); sfx('notify'); NET.msg = '送出去了！對方打開「情人節」就會收到 💝'; PICK = null; }
      else NET.msg = { limit: `今天已經送 ${SEND_MAX} 份了，明天再送吧`, full: '對方今天收到太多巧克力了，明天再送吧', not_friend: '要先互相加好友才能送' }[s] || '送不出去，等一下再試';
    } catch { NET.msg = '網路不太穩，等一下再試一次'; }
    renderPhone();
  }
  async function claim() {
    const ids = NET.inbox.map(r => r.id); if (!ids.length) return;
    try {
      const got = (await rpc('catloft_choc_claim', { p_ids: ids }) || []).map(Number), rows = NET.inbox.filter(r => got.includes(Number(r.id)));
      let placed = 0;
      for (const r of rows) { addNote(cleanName(r.shop_name, '朋友', 12), r.msg, false); addTok(30); if (decoN('valgift') < DECO_MAX && S && S.phase !== 'settle' && giveDecor('valgift')) placed++; }
      if (rows.length) { sfx('badge'); NET.msg = `收下 ${rows.length} 份巧克力，巧克力幣 +${rows.length * 30}！${placed ? `${placed} 份擺進店裡了。` : ''}話貼在「告白牆」上`; saveProgress(); }
      NET.inbox = NET.inbox.filter(r => !got.includes(Number(r.id)));
    } catch { NET.msg = '網路不太穩，等一下再試一次'; }
    renderPhone();
  }
  function giftPage() {
    const c = st();
    if (!online()) return '<div class="valbox">送巧克力要先登入帳號，再到「好友」加朋友。</div>';
    netLoad();
    if (NET.err === 'soon') return '<div class="valbox">送巧克力功能準備中，很快就可以用了！</div>';
    let h = NET.msg ? `<div class="valmsg">${NET.msg}</div>` : '';
    if (NET.inbox.length) h += `<div class="valbox"><b>💝 收到的巧克力</b>${NET.inbox.map(r => `<div class="valrow" style="margin-top:6px"><span>${esc(cleanName(r.shop_name, '朋友', 12))}：「${MSGS[r.msg] || MSGS[0]}」</span></div>`).join('')}
      <div class="row" style="justify-content:center;margin:6px 0 0"><button class="primary" id="valClaim">全部收下</button></div></div>`;
    h += `<p class="valhint">只能送給好友，每天最多送 ${SEND_MAX} 份。今天還能送 ${Math.max(0, SEND_MAX - NET.sent)} 份，手上有 ${c.ch || 0} 顆巧克力。</p>`;
    if (!(c.ch > 0)) return h + '<div class="valbox">還沒有巧克力，先到「工坊」做一顆吧！</div>';
    if (NET.sent >= SEND_MAX) return h + '<div class="valbox">今天送完了，明天再送吧！</div>';
    h += `<div class="valbox"><b>附上一句話</b><div class="vallines">${MSGS.map((m, i) => `<button class="chip${LINE === i ? ' now' : ''}" data-valline="${i}">${m}</button>`).join('')}</div></div>`;
    h += `<div class="valbox"><b>送給誰？</b>${NET.friends.map(f => `<div class="valrow" style="margin-top:6px"><span>${esc(cleanName(f.shop_name, '朋友', 12))}</span><button class="primary" data-valsend="${esc(f.code)}">送一顆 💝</button></div>`).join('') || '<p class="muted">還沒有好友，先到「好友」加朋友吧。</p>'}</div>`;
    return h;
  }
  function wallPage() {
    const c = st();
    let h = '<p class="valhint">好友送巧克力時寫的話、客人留下的小紙條，都貼在這裡。店裡擺「告白心形牆」，客人比較容易給 5 星。</p><div class="valwall">';
    h += c.w.length ? c.w.map((n, i) => `<div class="note${n.g ? ' g' : ''}" style="--r:${(i * 37 % 9) - 4}deg"><span>${n.g ? GUEST_LINES[n.m] || GUEST_LINES[0] : MSGS[n.m] || MSGS[0]}</span><small>— ${esc(n.n)}</small></div>`).join('') : '<p class="muted" style="grid-column:1/-1;text-align:center">還沒有紙條。打烊時 5 星客人可能會留言，好友送巧克力也會附上一句話。</p>';
    return h + '</div>';
  }
  function shopPage() {
    let h = `<div class="item"><div style="display:flex;gap:10px;align-items:center">${avatarHtml(64, 'val')}<div style="flex:1;min-width:0"><div class="top"><span class="nm">情人節頭像框</span><b>${hasFrame() ? '已擁有' : '免費'}</b></div><div class="sub">粉紅蝴蝶結和巧克力的頭像框，裡面是${G.mgrName}店長的臉，拿了就永久留著</div>
      <div class="row" style="margin:0">${hasFrame() ? '<button data-app="record">到「我的紀錄」換頭像框</button>' : '<button class="primary" id="valFrame">免費領取</button>'}</div></div></div></div>`;
    h += `<p class="valhint">用巧克力幣直接換。換到的活動結束後還是你的。${cnyOn() ? '巧克力幣和過年的福氣幣是同一種。' : ''}</p>`;
    for (const it of ITEMS) {
      const own = owns(it), out = isOutfit(it);
      h += `<div class="item"><div style="display:flex;gap:10px;align-items:center"><img src="assets/${itemImg(it)}.webp" alt="" style="height:${out ? 96 : 56}px;width:${out ? 40 : 56}px;flex:none;object-fit:contain" onerror="this.remove()">
        <div style="flex:1"><div class="top"><span class="nm">${own ? '✓ ' : ''}${itemName(it)}</span><b>${own ? (it.decor ? '已滿' : '已擁有') : `🍫 ${it.cost.toLocaleString()}`}</b></div><div class="sub">${itemWho(it)}・${itemDesc(it)}</div>
        <div class="row" style="margin:0">${own ? `<button disabled>${it.decor ? `這家店最多 ${DECO_MAX} 件` : wearHint(it)}</button>` : tok() < it.cost ? `<button disabled>還差 ${(it.cost - tok()).toLocaleString()} 巧克力幣</button>` : `<button class="primary" data-valbuy="${it.id}">換這個</button>`}</div></div></div></div>`;
    }
    return h;
  }

  // ---------- phone app ----------
  let tab = 'make';
  const head = () => `<div class="valhead"><div><b>💝 情人節巧克力屋</b><small>${preview() && !live() ? '管理員搶先看・' : ''}活動 2/1～2/20</small></div><div class="valtok"><img src="assets/tok_choc.webp" alt="">巧克力幣 <b>${tok().toLocaleString()}</b></div></div>`;
  const catLine = () => { const c = st(); return `<div class="valcat"><img src="assets/cat_tux_1.webp" alt="" style="filter:sepia(.5) saturate(1.4) hue-rotate(-12deg)"><span>${hasCat() ? '巧巧已經住進店裡了！' : `限定貓「巧巧」：活動期間「每日簽到」<b>${Math.min(CAT_DAYS, c.sd || 0)}/${CAT_DAYS}</b> 天就會來住（不用連續）`}</span><i style="width:${Math.min(100, (c.sd || 0) / CAT_DAYS * 100)}%"></i></div>`; };
  const tabs = () => `<div class="stabs">${[['make', '工坊'], ['gift', '送巧克力'], ['wall', '告白牆'], ['shop', '換獎品']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-valtab="${t[0]}">${t[1]}${t[0] === 'gift' && NET.inbox.length ? '<span class="badge sm">!</span>' : ''}</button>`).join('')}</div>`;
  const earnNote = () => `<p class="valhint" style="margin-top:10px">巧克力幣怎麼拿：每日任務完成一個 +100、打烊時每位 5 星客人 +5、做巧克力每天前 ${MAKE_TOK} 次 +20、收到好友的巧克力 +30。</p>`;
  function page() {
    if (!on()) return '<p class="muted">情人節巧克力屋在 2027 年 2 月 1 日到 2 月 20 日。</p>';
    const body = { make: workshop, gift: giftPage, wall: wallPage, shop: shopPage }[tab] || workshop;
    return head() + tabs() + body() + (tab === 'make' ? catLine() : '') + earnNote();
  }
  function bind(sc) {
    const q = s => sc.querySelector(s);
    sc.querySelectorAll('[data-valtab]').forEach(b => b.onclick = () => { tab = b.dataset.valtab; NET.msg = ''; renderPhone(); });
    q('#valMake') && (q('#valMake').onclick = startMake);
    q('#valKeep') && (q('#valKeep').onclick = keep);
    q('#valSell') && (q('#valSell').onclick = sell);
    q('#valFrame') && (q('#valFrame').onclick = takeFrame);
    q('#valClaim') && (q('#valClaim').onclick = claim);
    sc.querySelectorAll('[data-valline]').forEach(b => b.onclick = () => { LINE = +b.dataset.valline; renderPhone(); });
    sc.querySelectorAll('[data-valsend]').forEach(b => b.onclick = () => { b.disabled = true; send(b.dataset.valsend); });
    sc.querySelectorAll('[data-valdot]').forEach(b => b.onclick = () => { if (!W || W.k !== 2 || b.classList.contains('hit')) return; b.classList.add('hit'); b.textContent = '✨'; W.hit++; sfx('ui_click'); });
    sc.querySelectorAll('[data-valbuy]').forEach(b => b.onclick = () => {
      const it = ITEMS.find(x => x.id === b.dataset.valbuy); if (!it || owns(it) || tok() < it.cost || !on()) return;
      if (it.decor && (!S || S.phase === 'settle')) return;
      addTok(-it.cost); giveItem(it); sfx('delivery'); toast(`換到「${itemName(it)}」！${wearHint(it)}`); saveProgress(); renderPhone();
    });
    const hb = q('#valHold');
    if (hb) {
      const up = () => { holding = false; hb.classList.remove('hold'); };
      hb.addEventListener('pointerdown', e => { e.preventDefault(); hb.setPointerCapture(e.pointerId); holding = true; hb.classList.add('hold'); });
      hb.addEventListener('pointerup', up); hb.addEventListener('pointercancel', up); hb.addEventListener('contextmenu', e => e.preventDefault());
    }
    if (W && W.k <= 2 && !raf) { last = 0; raf = requestAnimationFrame(tick); }
  }
  const sub = () => NET.inbox.length ? '收到巧克力了！' : `巧克力幣 ${tok().toLocaleString()}`;
  const badge = () => on() && (NET.inbox.length > 0 || (st().m || 0) === 0);

  // ---------- earning (index.html calls these only when the New Year event is not on, so nothing is paid twice) ----------
  function quest() { if (on() && !cnyOn()) addTok(100); }
  function settle(T) { if (!on() || cnyOn()) return 0; const n = T.ratings.filter(r => r === 5).length * 5; if (n) addTok(n); return n; }

  // the save's G.val, cleaned (index.html cleanSave calls this)
  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    const int = (v, a, z) => Math.min(z, Math.max(a, Math.floor(+v || 0)));
    const ymd = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
    const w = (Array.isArray(o.w) ? o.w : []).filter(n => n && typeof n.n === 'string').slice(0, 24).map(n => ({ n: n.n.slice(0, 16), m: int(n.m, 0, 15), g: n.g ? 1 : 0 }));
    return { d: ymd(o.d), m: int(o.m, 0, 999), ch: int(o.ch, 0, 99), sd: int(o.sd, 0, 99), sl: ymd(o.sl), w };
  }

  // phone skin: during the event the home-screen icons wear a little heart and the wallpaper turns pink
  function skin() { const sc = document.getElementById('phoneScreen'); if (sc) sc.classList.toggle('valskin', !!(started && on())); }
  setInterval(skin, 2000);
  // check for chocolates friends sent now and then
  let lastIn = 0;
  setInterval(async () => {
    if (!online() || !started || !on()) return;
    NET.at = 0; await netLoad(true);
    if (NET.inbox.length > lastIn) { toast('💝 朋友送你巧克力了！打開手機「情人節」→「送巧克力」收下'); sfx('notify'); }
    lastIn = NET.inbox.length;
  }, 90000);

  const css = document.createElement('style');
  css.textContent = `
.valhead{display:flex;justify-content:space-between;align-items:center;gap:8px;background:linear-gradient(135deg,#E8A0B4,#8A5A44);color:#FFF4EE;border-radius:12px;padding:8px 12px;margin-bottom:8px}
.valhead b{font-size:16px}.valhead small{display:block;font-size:11px;opacity:.9}.valtok{display:flex;align-items:center;gap:4px;background:rgba(255,255,255,.2);border-radius:20px;padding:3px 10px 3px 4px;font-size:13px;white-space:nowrap}.valtok img{width:22px;height:22px}.valtok b{font-size:15px;color:#FFE6B0}
.valhint{text-align:center;color:var(--muted);font-size:13px;margin:6px 0}.valstep{text-align:center;font-weight:700;color:#8A5A44;margin:6px 0 0}
.valbox{background:#FFF7F5;border:1.5px solid #F1D2DA;border-radius:12px;padding:8px 10px;margin:6px 0;font-size:13px}.valbox b{color:#8A4A3A}
.valrow{display:flex;justify-content:space-between;align-items:center;gap:8px}.valrow small{color:var(--muted);font-size:12px}
.valmsg{background:#FFF0F3;border:1.5px dashed #E39AAE;border-radius:12px;padding:8px 10px;margin:6px 0;font-size:13px;color:#A04866}
.valcat{position:relative;overflow:hidden;display:flex;align-items:center;gap:6px;margin:6px 0;padding:6px 10px;border-radius:10px;background:#FFF6EE;border:1px solid #D9A58C;font-size:13px}.valcat img{height:34px}.valcat b{color:#B5486A}.valcat i{position:absolute;left:0;bottom:0;height:4px;background:#E28CA4}
.valmelt{display:flex;align-items:center;justify-content:center;gap:18px;margin:8px 0}.valpot{font-size:48px;line-height:1;display:flex;flex-direction:column;align-items:center;gap:4px}.valpot b{font-size:18px;color:#8A5A44}
.valmelt .thermo{position:relative;width:22px;height:110px;border-radius:11px;background:#F4ECE6;border:2px solid #8A5A44;overflow:hidden}
.valmelt .thermo .zone{position:absolute;left:0;right:0;bottom:${(40 - 20) / 45 * 100}%;height:${12 / 45 * 100}%;background:rgba(110,155,78,.35)}
.valmelt .thermo #valThermo{position:absolute;left:3px;right:3px;bottom:0;border-radius:8px;background:#D08A5A;height:4%}.valmelt .thermo #valThermo.ok{background:#6E9B4E}.valmelt .thermo #valThermo.hot{background:#C65445}
.valbar{height:8px;border-radius:6px;background:#F1E4E0;overflow:hidden;margin:6px 20px}.valbar i{display:block;height:100%;width:0;background:#E28CA4}
.valhold{width:92px;height:92px;border-radius:50%;font-size:17px;line-height:1.25;flex:none;touch-action:none;user-select:none;-webkit-user-select:none}.valhold.hold{transform:scale(.96);filter:brightness(.92)}
.valmold{display:flex;justify-content:center;align-items:center;gap:18px;margin:10px 0}.valmold .heart{position:relative;width:150px;height:140px;background:#F6E7EA;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 92'%3E%3Cpath d='M50 90C20 66 2 50 2 28 2 13 14 2 28 2c9 0 17 5 22 13C55 7 63 2 72 2c14 0 26 11 26 26 0 22-18 38-48 62z'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 92'%3E%3Cpath d='M50 90C20 66 2 50 2 28 2 13 14 2 28 2c9 0 17 5 22 13C55 7 63 2 72 2c14 0 26 11 26 26 0 22-18 38-48 62z'/%3E%3C/svg%3E") center/contain no-repeat}
.valmold .heart #valFill{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(#7E4B33,#5A3322)}
.valmold .heart em{position:absolute;left:0;right:0;top:15%;border-top:3px dashed #E28CA4}
.valtop{position:relative;height:190px;margin:8px auto;width:100%;max-width:280px;box-sizing:border-box;border-radius:50% 50% 46% 46%/40% 40% 60% 60%;background:radial-gradient(#8A5638,#5A3322);box-shadow:inset 0 -6px 12px rgba(0,0,0,.25)}
.valtop .dot{position:absolute;width:40px;height:40px;border:none;border-radius:50%;background:rgba(255,255,255,.18);font-size:22px;padding:0}.valtop .dot.hit{background:none}
.valdone{display:flex;flex-direction:column;align-items:center;gap:2px;margin:8px 0}.valdone img{width:110px;animation:valPop .5s ease-out}.valdone b{font-size:24px;color:#E0A818}.valdone span{font-size:14px}.valdone small{color:#B5486A}
@keyframes valPop{0%{transform:scale(.5) rotate(-10deg)}100%{transform:none}}
.vallines{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.valwall{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px;border-radius:16px;background:#F7C9D4;box-shadow:inset 0 0 0 4px #EFB0C0;margin:6px 0}
.valwall .note{transform:rotate(var(--r));background:#FFFDF6;border-radius:4px;padding:8px 6px 6px;font-size:13px;box-shadow:0 2px 4px rgba(120,60,60,.18);display:flex;flex-direction:column;gap:2px;position:relative}
.valwall .note::before{content:'';position:absolute;top:-5px;left:50%;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:#E06C8A}.valwall .note.g{background:#FFF4E6}.valwall .note small{color:var(--muted);font-size:11px;text-align:right}
.valskin.home{background:linear-gradient(170deg,#FDEBEF,#F7D3DC 60%,#EFC6B8)}
.valskin .app-ic{position:relative}.valskin .app-ic::after{content:'♥';position:absolute;left:calc(50% + 18px);top:4px;z-index:2;font-size:17px;line-height:1;color:#E06C8A;text-shadow:0 0 2px #fff,0 0 2px #fff}
`;
  document.head.appendChild(css);

  window.VAL = { on, live, preview, page, bind, sub, badge, clean, quest, settle, notes, signed, START, END };
})();
