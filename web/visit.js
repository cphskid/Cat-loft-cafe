// 佈置按讚（Chuck 2026-12-25）：「新增一個排行榜可以幫別人按讚，然後可以看別人的房子跟佈置」。
// 手機「排行榜」的「佈置按讚」分頁列出所有玩家的店，讚多的在前面；點「去參觀」進到那家店看佈置（只能看，不能動），
// 上面的參觀列可以換樓層、換分店、按 ❤️（每家店一個讚，可以收回），按「回我的店」回來。資料庫：supabase/catloft_decor_likes.sql。
// 2026-12-26：分頁上面多了「🏆 本週比賽」（contest.js，每週佈置比賽），參觀參賽的店時參觀列多一個 🗳️ 投票。
// 參觀時把自己的 G、S 先收起來，換成對方的存檔（照一般讀檔規則檢查過），started 設成 false：
// 遊戲時間停住、不存檔、其他功能（禮物、公告、好友…）也不會在參觀時跳出來；回來時全部換回原樣。
// 用到 index.html 的全域：G、S、started、CAM、CLOUD、encodeSave、decodeSave、applyLayout、loadShop、startDay、seatSync、
// updateButtons、renderTasks、renderTutorial、closePhone、openPhone、renderPhone、phoneApp、cleanName、toast、sfx、fname、floorsHere、SHOP_DEFS、$。
(function () {
  const VB = { rows: null, err: false, at: 0, busy: false, mine: null };
  const V = { on: false, saved: null, pid: '', likes: 0, liked: false, me: false, name: '', mgr: '', busy: false };
  const on = () => !!(CLOUD.sb && !CLOUD.db);
  const nm = (t, d) => cleanName(t, d, 12);

  // ---------- the 佈置按讚 tab of 排行榜 ----------
  async function load() {
    if (VB.busy || !on()) return;
    VB.busy = true;
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_decor_board');
      if (error) throw error;
      VB.rows = data || []; VB.err = false;
      const me = VB.rows.find(r => r.is_me); if (me) seen(Number(me.likes) || 0);
    } catch { VB.err = true; }
    VB.busy = false; VB.at = Date.now();
    if (!$('phoneOv').hidden && phoneApp === 'rank') renderPhone();
  }
  // tell the owner when new likes came in since they last looked
  function seen(n) {
    let was = null; try { was = localStorage.getItem('catloft-likes-' + CLOUD.uid); } catch {}
    if (was != null && n > +was) { toast(`❤️ 有 ${n - was} 位玩家幫你的店按讚了！現在一共 ${n} 個讚`); sfx('fan'); }
    try { localStorage.setItem('catloft-likes-' + CLOUD.uid, String(n)); } catch {}
    VB.mine = n;
  }
  function html() {
    const top = window.CONTEST ? CONTEST.seg() : ''; // 🏆 本週比賽 | ❤️ 總讚數 (contest.js)
    if (window.CONTEST && CONTEST.showing()) return top + CONTEST.html();
    if (Date.now() - VB.at > 30000) load();
    let h = top + `<p class="muted" style="margin:0">去別的玩家店裡參觀他們的佈置，喜歡就按 ❤️ 幫他按讚！每家店可以按一個讚。讚最多的店排在最前面。</p>`;
    if (!VB.rows) return h + `<p class="muted">${VB.err ? '連不上排行榜，等一下再試試' : '排行榜載入中…'}</p>`;
    if (!VB.rows.length) return h + '<p class="muted">還沒有店上榜，營業完一天就會出現在這裡。</p>';
    const medal = ['🥇', '🥈', '🥉'];
    h += VB.rows.map(r => {
      const n = Number(r.likes) || 0, shops = Number(r.shops) || 1;
      const btns = r.is_me ? '' : `<div class="row" style="margin:6px 0 0;justify-content:flex-end;gap:6px">
          <button data-vlike="${r.pid}" class="${r.liked ? 'primary' : ''}" aria-label="${r.liked ? '收回讚' : '按讚'}">${r.liked ? '❤️ 已按讚' : '🤍 按讚'}</button>
          <button class="primary" data-visit="${r.pid}">去參觀</button></div>`;
      if (Number(r.rank) > 100) return `<p class="muted" style="text-align:center">⋯ 排行榜只列出前 100 名 ⋯</p><div class="item" style="border-color:#D9A23A;background:#FFF6E0"><div class="top"><span class="nm">${nm(r.shop_name, '貓咪咖啡廳')}（你的店）</span><b>未上榜</b></div><div class="sub">❤️ ${n}・多佈置一下，讓大家來按讚！</div></div>`;
      return `<div class="item"${r.is_me ? ' style="border-color:#D9A23A;background:#FFF6E0"' : ''}><div class="top"><span class="nm">${medal[r.rank - 1] || Number(r.rank) + '.'} ${nm(r.shop_name, '貓咪咖啡廳')}${r.is_me ? '（你的店）' : ''}</span><b>❤️ ${n}</b></div>
        <div class="sub">店長 ${nm(r.mgr, '小暖')}・店鋪 Lv.${Number(r.lv) || 1}・第 ${Number(r.day) || 1} 天${shops > 1 ? `・${shops} 家店` : ''}</div>${btns}</div>`;
    }).join('');
    if (!VB.rows.some(r => r.is_me)) h += '<p class="muted">你還沒營業完一天，打烊之後你的店也會上榜，讓大家來參觀。</p>';
    return h;
  }
  function bind(sc) {
    if (window.CONTEST) CONTEST.bind(sc);
    sc.querySelectorAll('[data-visit]').forEach(b => b.onclick = () => enter(b.dataset.visit));
    sc.querySelectorAll('[data-vlike]').forEach(b => b.onclick = async () => {
      const r = VB.rows && VB.rows.find(x => x.pid === b.dataset.vlike); if (!r) return;
      const n = await like(r.pid, !r.liked); if (n == null) return;
      r.liked = !r.liked; r.likes = n; renderPhone();
    });
  }
  async function like(pid, yes) {
    if (!CLOUD.uid) { toast('要先開始玩、營業完一天才能按讚喔'); return null; }
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_like', { p_pid: pid, p_on: yes });
      if (error) throw error;
      if (yes) sfx('fan');
      VB.at = 0; // the order may change
      return Number(data) || 0;
    } catch (e) {
      toast(/no save/.test(e && e.message) ? '要先營業完一天才能幫別人按讚喔' : /own shop/.test(e && e.message) ? '自己的店不能按讚喔' : '按讚失敗，等一下再試試');
      return null;
    }
  }

  // ---------- visiting a shop (look only) ----------
  async function enter(pid, opts) { // opts.shop: start in that branch (the one entered in the 佈置比賽)
    if (V.on || V.busy || !started || !S || S.phase === 'settle' || S.cook || S.reg || S.mini || S.out || S.edit) { toast('現在不能出門參觀，等一下再試試'); return; }
    V.busy = true;
    let d = null;
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_visit', { p_pid: pid });
      if (error) throw error;
      d = data;
    } catch {}
    V.busy = false;
    if (!d || !d.save) { toast('找不到這家店，等一下再試試'); return; }
    let g;
    try { g = decodeSave(encodeSave(d.save)); } catch { toast('這家店的資料讀不出來，換一家看看'); return; }
    V.saved = { G, S, started, music: G.music };
    V.on = true; V.pid = pid; V.likes = Number(d.likes) || 0; V.liked = !!d.liked; V.me = !!d.me; V.mgr = g.mgrName;
    closePhone(true);
    started = false; // freezes the game clock and keeps every other feature (saves, gifts, pop-ups) out of the visit
    G = g; S = null; applyLayout(G.at);
    const sh = opts && +opts.shop; if (sh && sh !== G.at && G.owned.includes(sh)) loadShop(sh);
    startDay(); S.view = 1; CAM.snap = true; CAM.hold = 0;
    document.body.classList.add('visiting');
    bar(); sfx('door_bell');
    toast(`來到${V.mgr ? `「${nm(V.mgr, '小暖')}」的` : ''}「${nm(G.shopName, '貓咪咖啡廳')}」參觀！左右拖曳看看，喜歡就按 ❤️`);
  }
  function leave() {
    if (!V.on) return;
    const s = V.saved; V.on = false; V.saved = null;
    G = s.G; S = s.S; applyLayout(G.at); seatSync(); started = s.started; CAM.snap = true; CAM.hold = 0;
    document.body.classList.remove('visiting'); $('visitBar').hidden = true;
    updateButtons(); renderTasks(); renderTutorial();
    sfx('door_bell'); openPhone('rank');
    if (window.CONTEST) CONTEST.load();
  }
  function shopTo(id) { if (!V.on || id === G.at || !G.owned.includes(id)) return; loadShop(id); startDay(); S.view = 1; CAM.snap = true; bar(); }
  function floorTo(f) { if (!V.on) return; S.view = f; CAM.snap = true; CAM.hold = 0; bar(); }

  function bar() {
    let el = $('visitBar');
    if (!el) { el = document.createElement('div'); el.id = 'visitBar'; el.className = 'panel visitbar'; $('game').appendChild(el); }
    el.hidden = false;
    const floors = floorsHere().filter(f => f !== 4 || G.at === 2);
    el.innerHTML = `<div class="vtop"><span class="vname">🏠 ${V.mgr ? nm(V.mgr, '小暖') + '的' : ''}「${nm(G.shopName, '貓咪咖啡廳')}」</span>
        ${V.me ? '<span class="vme">你的店</span>' : `${window.CONTEST ? CONTEST.barBtn(V.pid) : ''}<button class="vlike${V.liked ? ' on' : ''}" id="vLike">${V.liked ? '❤️' : '🤍'} ${V.likes}</button>`}
        <button class="primary" id="vBack">回我的店</button></div>
      ${G.owned.length > 1 ? `<div class="seg vseg">${G.owned.map(id => `<button data-vshop="${id}" class="${id === G.at ? 'on' : ''}">${nm(id === G.at ? G.shopName : G.shops[id] && G.shops[id].shopName, SHOP_DEFS[id].name)}</button>`).join('')}</div>` : ''}
      ${floors.length > 1 ? `<div class="seg vseg">${floors.map(f => `<button data-vfloor="${f}" class="${f === S.view ? 'on' : ''}">${fname(f)}</button>`).join('')}</div>` : ''}`;
    $('vBack').onclick = leave;
    if ($('vLike')) $('vLike').onclick = async () => {
      const n = await like(V.pid, !V.liked); if (n == null) return;
      V.liked = !V.liked; V.likes = n; if (V.liked) toast('❤️ 幫這家店按讚了！'); bar();
      const r = VB.rows && VB.rows.find(x => x.pid === V.pid); if (r) { r.liked = V.liked; r.likes = n; }
    };
    if (window.CONTEST) CONTEST.barBind(el, bar);
    el.querySelectorAll('[data-vshop]').forEach(b => b.onclick = () => shopTo(+b.dataset.vshop));
    el.querySelectorAll('[data-vfloor]').forEach(b => b.onclick = () => floorTo(+b.dataset.vfloor));
  }

  const css = document.createElement('style');
  css.textContent = `
    body.visiting .hudtop, body.visiting .rbtns, body.visiting .lbtns, body.visiting .drawer, body.visiting .joy, body.visiting .actbtn,
    body.visiting #openBtn, body.visiting #endBtn, body.visiting #tutorial { display: none !important; }
    .visitbar { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 30; padding: 8px 10px; width: min(560px, calc(100% - 16px)); box-sizing: border-box; }
    .visitbar[hidden] { display: none; }
    .visitbar .vtop { display: flex; align-items: center; gap: 8px; }
    .visitbar .vname { flex: 1; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .visitbar .vlike { min-width: 64px; }
    .visitbar .vlike.on { background: #FFE3E8; border-color: #E58FA0; }
    .visitbar .vme { font-size: 13px; color: #8A6A3A; }
    .visitbar .vseg { margin: 6px 0 0; flex-wrap: wrap; }`;
  document.head.appendChild(css);

  window.VISIT = { html, bind, load, enter, active: () => V.on, pid: () => V.pid, leave };
})();
