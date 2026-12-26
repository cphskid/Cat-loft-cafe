// 每週佈置比賽（2026-12-26 Chuck 選「佈置比賽：跟真的玩家比，用按讚決定名次，沒有電腦」）。
// 手機「排行榜 → 佈置按讚」分頁上面多一個切換：「🏆 本週比賽」和「❤️ 總讚數」（原本的佈置按讚排行）。
// 每週一個主題（只是建議，大家投票決定名次）。免費報名，選一家自己的店參賽（隨時可以換）。
// 每人每週 3 票，一家店最多 1 票，可以收回改投；自己的店不能投。投票的地方：比賽清單上，或去參觀時上面的參觀列。
// 票跟讚分開：讚永遠累積，比賽票每週歸 0，也不算進「本週」分級積分。
// 每週一 00:00（台灣時間）結算：第 1 名 ¥3,000、第 2 名 ¥2,000、第 3 名 ¥1,000、第 4–10 名 ¥500（要至少 1 票），
// 有報名就有參加獎 ¥100。結算後第一次上線跳「上週佈置比賽結果」卡，按「收下獎金」入帳。
// 資料庫：supabase/catloft_contest.sql。資料庫還沒有這些函式時，比賽切換不會出現。
// 用到 index.html 的全域：G、S、CLOUD、started、phoneApp、renderPhone、closeChoose、saveProgress、cleanName、toast、sfx、yen、SHOP_DEFS、$；
// 以及 visit.js 的 VISIT（去參觀）。
(function () {
  const THEMES = [
    ['☕', '溫馨咖啡角', '暖暖的燈光和桌椅，讓人想坐下來喝一杯'],
    ['🌿', '綠意小森林', '多擺盆栽和植物，把店變成一座小森林'],
    ['🐾', '貓咪遊樂場', '貓跳台、貓玩具，讓貓咪玩得最開心'],
    ['📚', '午後讀書時光', '書櫃、沙發和安靜的角落'],
    ['🎨', '繽紛色彩', '用「換顏色」把傢俱配出漂亮的顏色'],
    ['🌸', '季節的味道', '把現在的季節或節日佈置進店裡'],
    ['🤍', '簡約清爽', '傢俱少少的、乾淨整齊也很美'],
    ['💗', '夢幻粉紅', '粉粉的、可愛的、像夢一樣'],
  ];
  const VOTES = 3;
  const PRIZE = [[1, 3000], [2, 2000], [3, 1000], [10, 500]];
  const C = { ok: null, mode: 'contest', st: null, err: false, at: 0, busy: false, pick: false };
  const on = () => !!(CLOUD.sb && !CLOUD.db);
  const nm = (t, d) => cleanName(t, d, 12);
  const T0 = Date.UTC(2026, 11, 21); // 2026-12-21, the first contest week
  function theme(week) {
    const w = week ? Date.parse(week + 'T00:00:00Z') : Date.now();
    const i = Math.floor((w - T0) / (7 * 864e5));
    return THEMES[((i % THEMES.length) + THEMES.length) % THEMES.length];
  }
  const prize = rk => { for (const [n, y] of PRIZE) if (rk <= n) return y; return 0; };

  async function load() {
    if (C.busy || !on()) return;
    C.busy = true;
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_contest_state');
      if (error) throw error;
      C.ok = true; C.st = data || null; C.err = false;
    } catch (e) {
      if (C.ok == null && /function|schema cache|not find/i.test(String(e?.message || e?.code || ''))) C.ok = false; // 資料庫還沒裝好
      C.err = true;
    }
    C.busy = false; C.at = Date.now();
    if (!$('phoneOv').hidden && phoneApp === 'rank') renderPhone();
  }
  function left() {
    const end = C.st?.week_end ? new Date(C.st.week_end + 'T00:00:00+08:00') : null;
    if (!end) return '';
    const ms = Math.max(0, end - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
    return d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${m} 分` : `${m} 分鐘`;
  }
  const shopName = id => nm(id === G.at ? G.shopName : G.shops?.[id]?.shopName, SHOP_DEFS[id]?.name || '貓咪咖啡廳');
  const entry = pid => C.st?.entries?.find(e => e.pid === pid);

  // the switch at the top of the 佈置按讚 tab (only once the database has the contest)
  function seg() {
    if (!C.ok) { if (C.ok == null && Date.now() - C.at > 30000) load(); return ''; }
    return `<div class="seg ct-seg">${[['contest', '🏆 本週比賽'], ['likes', '❤️ 總讚數']].map(([v, t]) => `<button data-ctmode="${v}" class="${C.mode === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  }
  const showing = () => C.ok && C.mode === 'contest';

  function html() {
    if (Date.now() - C.at > 20000) load();
    const st = C.st, [ic, tname, hint] = theme(st?.week);
    let h = `<div class="ct-theme"><div class="ct-ic">${ic}</div><div><div class="sub">本週主題</div><b>${tname}</b><div class="sub">${hint}</div></div></div>`;
    if (!st) return h + `<p class="muted">${C.err ? '連不上比賽，等一下再試試' : '比賽載入中…'}</p>`;
    h += `<p class="muted" style="margin:6px 0 0">⏰ 還有 ${left()} 結算（每週一 0:00）・主題只是建議，名次由大家投票決定</p>`;
    if (st.last?.length) h += `<div class="ct-last">上週冠軍：${st.last.map(r => `${['🥇', '🥈', '🥉'][r.rank - 1] || ''}${nm(r.name, '貓咪咖啡廳')}${r.me ? '（你）' : ''}`).join('　')}</div>`;
    // my entry
    const owned = (G.owned || [1]).filter(id => SHOP_DEFS[id]);
    if (st.my_shop) {
      h += `<div class="ct-me">✅ 你已經報名了，參賽的店：<b>${shopName(st.my_shop)}</b>`;
      if (owned.length > 1) h += C.pick ? `<div class="seg">${owned.map(id => `<button data-ctshop="${id}" class="${id === st.my_shop ? 'on' : ''}">${shopName(id)}</button>`).join('')}</div>` : ` <button data-ctpick>換一家</button>`;
      h += `<div class="sub">去佈置得更漂亮吧！別人參觀時看到的是你存檔裡的樣子。</div></div>`;
    } else {
      h += `<div class="ct-me"><b>免費報名，讓大家來參觀投票！</b>`;
      h += owned.length > 1 ? `<div class="sub">選一家店參賽：</div><div class="seg">${owned.map(id => `<button data-ctshop="${id}">${shopName(id)}</button>`).join('')}</div>`
        : `<div class="row" style="margin:6px 0 0"><button class="primary" data-ctshop="${owned[0] || 1}">🏆 報名參加</button></div>`;
      h += `</div>`;
    }
    h += `<p style="margin:8px 0 0">🗳️ 你這週還有 <b>${Number(st.votes_left) || 0}</b> / ${VOTES} 票</p>`;
    h += `<details class="wk-how"><summary>比賽怎麼玩？獎金？</summary><ul class="unl">
      <li>每週一個主題，報名免費，選一家自己的店參賽</li><li>每個人每週 ${VOTES} 票，一家店最多投 1 票，可以收回改投別家</li>
      <li>自己的店不能投；營業完一天才能報名和投票</li><li>比賽的票跟讚分開算，票每週歸 0</li>
      <li>獎金：第 1 名 ${yen(3000)}、第 2 名 ${yen(2000)}、第 3 名 ${yen(1000)}、第 4–10 名 ${yen(500)}（至少要有 1 票）</li>
      <li>有報名的人都有參加獎 ${yen(100)}</li></ul></details>`;
    const list = st.entries || [];
    if (!list.length) return h + '<p class="muted">這週還沒有人報名，第一個報名的就是你！</p>';
    const medal = ['🥇', '🥈', '🥉'];
    h += list.map(r => {
      const rk = Number(r.rank), v = Number(r.votes) || 0;
      const btns = r.me ? '' : `<div class="row" style="margin:6px 0 0;justify-content:flex-end;gap:6px">
          <button data-ctvote="${r.pid}" class="${r.voted ? 'primary' : ''}">${r.voted ? '🗳️ 已投票' : '🗳️ 投一票'}</button>
          <button class="primary" data-ctvisit="${r.pid}">去參觀</button></div>`;
      const pz = v > 0 && prize(rk) ? `・現在的名次可拿 ${yen(prize(rk) + 100)}` : '';
      return `<div class="item"${r.me ? ' style="border-color:#D9A23A;background:#FFF6E0"' : ''}><div class="top"><span class="nm">${v > 0 && medal[rk - 1] ? medal[rk - 1] : rk + '.'} ${nm(r.name, '貓咪咖啡廳')}${r.me ? '（你的店）' : ''}</span><b>🗳️ ${v} 票</b></div>
        <div class="sub">店長 ${nm(r.mgr, '小暖')}・參賽：${nm(SHOP_DEFS[r.shop]?.name, '貓咪咖啡廳')}${pz}</div>${btns}</div>`;
    }).join('');
    return h;
  }

  async function vote(pid, yes) {
    if (!CLOUD.uid) { toast('要先開始玩、營業完一天才能投票喔'); return null; }
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_contest_vote', { p_pid: pid, p_on: yes });
      if (error) throw error;
      const e = entry(pid);
      if (e && C.st) { if (e.voted !== yes) C.st.votes_left = Math.max(0, (Number(C.st.votes_left) || 0) + (yes ? -1 : 1)); e.voted = yes; e.votes = Number(data) || 0; }
      if (yes) { sfx('fan'); toast(`🗳️ 投了一票！這週還有 ${C.st?.votes_left ?? 0} 票`); }
      C.at = Date.now() - 15000; // refresh the order soon
      return Number(data) || 0;
    } catch (e) {
      const m = String(e?.message || '');
      toast(/no votes left/.test(m) ? `這週的 ${VOTES} 票都投完了，可以先收回一票再改投` : /no save/.test(m) ? '要先營業完一天才能投票喔'
        : /own shop/.test(m) ? '自己的店不能投喔' : /not entered/.test(m) ? '這家店這週沒有參賽' : '投票失敗，等一下再試試');
      return null;
    }
  }
  async function enter(shop) {
    if (!CLOUD.uid) { toast('要先開始玩、營業完一天才能報名喔'); return; }
    try {
      const { error } = await CLOUD.sb.rpc('catloft_contest_enter', { p_shop: shop });
      if (error) throw error;
      const first = !C.st?.my_shop;
      if (C.st) C.st.my_shop = shop;
      C.pick = false; sfx(first ? 'levelup' : 'app_switch');
      toast(first ? `🏆 報名成功！「${shopName(shop)}」參加本週佈置比賽` : `參賽的店換成「${shopName(shop)}」了`);
      C.at = 0; load();
    } catch (e) { toast(/no save/.test(String(e?.message)) ? '要先營業完一天才能報名喔' : '報名失敗，等一下再試試'); }
    renderPhone();
  }
  function bind(sc) {
    sc.querySelectorAll('[data-ctmode]').forEach(b => b.onclick = () => { C.mode = b.dataset.ctmode; sfx('app_switch'); renderPhone(); });
    sc.querySelectorAll('[data-ctshop]').forEach(b => b.onclick = () => enter(+b.dataset.ctshop));
    sc.querySelectorAll('[data-ctpick]').forEach(b => b.onclick = () => { C.pick = true; renderPhone(); });
    sc.querySelectorAll('[data-ctvote]').forEach(b => b.onclick = async () => {
      const e = entry(b.dataset.ctvote); if (!e) return;
      if (await vote(e.pid, !e.voted) != null) renderPhone();
    });
    sc.querySelectorAll('[data-ctvisit]').forEach(b => b.onclick = () => { const e = entry(b.dataset.ctvisit); if (e && window.VISIT) VISIT.enter(e.pid, { shop: e.shop }); });
  }

  // the vote button on the visit bar (visit.js), when the shop being visited is in this week's contest
  function barBtn(pid) {
    const e = C.ok && entry(pid);
    if (!e || e.me) return '';
    return `<button class="vvote${e.voted ? ' on' : ''}" id="vVote">🗳️ ${e.voted ? '已投' : '投票'} ${Number(e.votes) || 0}</button>`;
  }
  function barBind(el, redraw) {
    const b = el.querySelector('#vVote'); if (!b) return;
    b.onclick = async () => { const e = entry(window.VISIT?.pid()); if (!e) return; if (await vote(e.pid, !e.voted) != null) redraw(); };
  }

  // ---------- result card (once per finished week) ----------
  const free = () => started && S && S.phase !== 'settle' && !S.cook && !S.reg && !S.mini && !S.uiPause && !S.out && $('phoneOv').hidden && $('chooseOv').hidden
    && !(window.VISIT && VISIT.active());
  let nbusy = false;
  async function news() {
    if (nbusy || !on() || !CLOUD.uid || C.ok === false || !free()) return;
    nbusy = true;
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_contest_news');
      if (error) { if (/function|schema cache|not find/i.test(String(error.message || ''))) C.ok = false; return; }
      for (const x of data || []) {
        if (!free()) break;
        const rk = Number(x.rank) || 0, votes = Number(x.votes) || 0, cash = Math.floor(Number(x.reward) || 0), [ic, tname] = theme(x.week_start);
        const top = votes > 0 && rk <= 3;
        await new Promise(done => {
          const c = $('chooseCard');
          c.innerHTML = `<h2>🏆 上週佈置比賽結果</h2><div class="ct-theme"><div class="ct-ic">${ic}</div><div><div class="sub">主題</div><b>${tname}</b></div></div>
            <p style="font-size:17px;text-align:center">${top ? `${['🥇', '🥈', '🥉'][rk - 1]} 恭喜！你的店拿到第 <b>${rk}</b> 名！` : votes > 0 ? `你的店拿到第 <b>${rk}</b> 名` : '謝謝你參加比賽！'}</p>
            <p>一共 ${Number(x.entries) || 1} 家店參賽，你得到 <b>${votes}</b> 票。</p>
            ${cash > 0 ? `<p style="font-size:20px;font-weight:700;text-align:center">獎金 ${yen(cash)}</p>` : ''}
            <p class="muted">這週有新的主題，到「排行榜 → 佈置按讚 → 本週比賽」再報名吧！</p><div class="row"><button class="primary" id="ctOk">${cash > 0 ? '收下獎金' : '好！'}</button></div>`;
          $('chooseOv').hidden = false; S.uiPause = true; sfx(top ? 'levelup' : 'notify');
          $('ctOk').onclick = async () => {
            closeChoose();
            try {
              const { data: got } = await CLOUD.sb.rpc('catloft_contest_claim', { p_week: x.week_start });
              const n = Math.floor(Number(got) || 0);
              if (n > 0 && Number.isSafeInteger(n)) { G.cash += n; if (S.startG) S.startG.cash += n; saveProgress(); sfx('wallet'); toast(`佈置比賽獎金 ${yen(n)} 入帳！`); }
            } catch {}
            done();
          };
        });
      }
    } catch {} finally { nbusy = false; }
  }
  setInterval(() => { if (document.visibilityState === 'visible') news(); }, 120000);
  const wait = setInterval(() => { if (started && on() && CLOUD.uid) { clearInterval(wait); load(); setTimeout(news, 14000); } }, 2000);

  const css = document.createElement('style');
  css.textContent = `
    .ct-seg{margin:0 0 8px}
    .ct-theme{display:flex;gap:10px;align-items:center;background:#FFF6E0;border:1px solid #E8C98A;border-radius:10px;padding:8px 10px;margin:4px 0 0}
    .ct-theme .ct-ic{font-size:30px}.ct-theme b{font-size:17px}
    .ct-last{margin:6px 0 0;padding:6px 8px;border-radius:8px;background:#F3EBDD;font-size:13px}
    .ct-me{margin:8px 0 0;padding:8px 10px;border:1px dashed #C9A56A;border-radius:10px}
    .ct-me .seg{flex-wrap:wrap}
    .visitbar .vvote{min-width:70px}.visitbar .vvote.on{background:#E3F0FF;border-color:#7FA6DB}`;
  document.head.appendChild(css);

  window.CONTEST = { get ok() { return !!C.ok; }, seg, showing, html, bind, barBtn, barBind, load, news, theme };
})();
