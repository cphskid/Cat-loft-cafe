// 每週排行・分級（2026-12-26，女兒手寫筆記「排行」）：手機「排行榜」的「本週」分頁。
// 五個等級 🥉銅貓 → 🥈銀貓 → 🥇金貓 → 💠白金貓 → 💎鑽石貓，大家從銅貓開始，只跟同一級的店比「本週積分」（不比店鋪等級）。
// 每週一 00:00（台灣時間）結算：同級前 5 名升一級、整週 0 分掉一級；第 1 名、2–3 名、4–10 名有獎金，積分歸 0。
// 讚數不歸 0（「佈置按讚」分頁照樣累積）；本週收到的讚每個另外算 +5 分。
// 每營業完一天打烊時送出今天的積分：營業完一天 +20、每完成 1 個每日任務 +10、每則 5★ 評價 +2（一天最多 +30）。
// 資料庫：supabase/catloft_week.sql。資料庫還沒有這些函式時，「本週」分頁不會出現，打烊也不會送分。
// 用到 index.html 的全域：G、S、CLOUD、started、BOARD、phoneApp、renderPhone、closeChoose、saveProgress、cleanName、toast、sfx、yen、$。
(function () {
  const TIERS = [
    { ic: '🥉', name: '銅貓', c: '#B07445' }, { ic: '🥈', name: '銀貓', c: '#8E98A3' }, { ic: '🥇', name: '金貓', c: '#C9A03A' },
    { ic: '💠', name: '白金貓', c: '#4FA3A8' }, { ic: '💎', name: '鑽石貓', c: '#5B7FD6' },
  ];
  const UP = 5; // 每一級前 5 名升級
  const REWARD = [[500, 300, 100], [1000, 600, 200], [2000, 1200, 400], [3500, 2000, 700], [5000, 3000, 1000]]; // 第1名、2–3名、4–10名
  const W = { ok: null, view: null, rows: null, err: false, at: 0, busy: false, my: 0, end: null, today: null };
  const on = () => !!(CLOUD.sb && !CLOUD.db);
  const tn = t => `${TIERS[t].ic} ${TIERS[t].name}`;

  // ---------- points for one closed day ----------
  function dayPts(T, dailyDone) {
    const five = T.ratings.filter(r => r === 5).length;
    const parts = [['營業完一天', 20], [`每日任務 ${dailyDone} 個`, 10 * dailyDone], [`5★ 評價 ${five} 則`, Math.min(30, 2 * five)]];
    return { pts: parts.reduce((a, p) => a + p[1], 0), parts };
  }
  function submit(T, dailyDone, day) {
    W.today = dayPts(T, dailyDone);
    if (!on() || W.ok === false) return;
    (typeof sbSaving !== 'undefined' && sbSaving || Promise.resolve()).then(() => CLOUD.uid && CLOUD.sb.rpc('catloft_week_submit', { p_day: day, p_pts: W.today.pts }))
      .then(() => { W.at = 0; }).catch(() => {});
  }
  // the line on the day-end money screen
  function line() {
    if (!W.today || !W.ok) return '';
    return `<p class="muted">🏆 本週積分 +${W.today.pts}（${W.today.parts.filter(p => p[1]).map(p => `${p[0]} +${p[1]}`).join('、')}）・手機「排行榜 → 本週」看名次</p>`;
  }

  // ---------- 本週 tab ----------
  async function load() {
    if (W.busy || !on()) return;
    W.busy = true;
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_week_board', { p_tier: W.view });
      if (error) throw error;
      W.ok = true; W.rows = data || []; W.err = false;
      const r0 = W.rows[0];
      if (r0) { W.my = Number(r0.my_tier) || 0; W.end = r0.week_end; }
      if (W.view == null) W.view = W.my;
    } catch (e) {
      if (W.ok == null && /function|schema cache|not find/i.test(String(e?.message || e?.code || ''))) W.ok = false; // 資料庫還沒裝好
      W.err = true;
    }
    W.busy = false; W.at = Date.now();
    if (!$('phoneOv').hidden && phoneApp === 'rank') renderPhone();
  }
  // Monday 00:00 Taipei of next week, from the server (week_end) or worked out here
  function endsAt() {
    if (W.end) return new Date(W.end + 'T00:00:00+08:00');
    const tw = new Date(Date.now() + 8 * 3600e3), dow = (tw.getUTCDay() + 6) % 7;
    return new Date(Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), tw.getUTCDate() - dow + 7) - 8 * 3600e3);
  }
  function left() {
    const ms = Math.max(0, endsAt() - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
    return d ? `${d} 天 ${h} 小時` : h ? `${h} 小時 ${m} 分` : `${m} 分鐘`;
  }
  const rw = (t, rk) => rk == null ? 0 : rk === 1 ? REWARD[t][0] : rk <= 3 ? REWARD[t][1] : rk <= 10 ? REWARD[t][2] : 0;
  function html() {
    if (Date.now() - W.at > 30000) load();
    const v = W.view ?? W.my, rows = W.rows || [];
    const me = W.rows?.find(r => r.is_me);
    let h = `<div class="wk-chips">${TIERS.map((t, i) => `<button data-wk="${i}" class="${i === v ? 'on' : ''}" style="--c:${t.c}">${t.ic}<small>${t.name}${i === W.my ? '・我' : ''}</small></button>`).join('')}</div>`;
    if (v === W.my) {
      const rk = me && me.rank != null ? Number(me.rank) : null, pts = me ? Number(me.pts) || 0 : 0;
      const goal = W.my < 4 ? (rk && rk <= UP ? `現在在升級區！保持前 ${UP} 名，下週升到 ${tn(W.my + 1)}` : `擠進前 ${UP} 名，下週就能升到 ${tn(W.my + 1)}`) : '已經是最高等級了！拿第 1 名有最多獎金';
      h += `<div class="wk-me" style="--c:${TIERS[W.my].c}"><div class="wk-badge">${TIERS[W.my].ic}</div><div><b>${TIERS[W.my].name}級</b>
        <div>本週積分 <b>${pts}</b> 分${rk ? `・第 ${rk} 名` : '・還沒上榜'}</div><div class="sub">${goal}</div>
        ${rw(W.my, rk) ? `<div class="sub">現在的名次結算可拿 ${yen(rw(W.my, rk))}</div>` : ''}</div></div>`;
    } else h += `<p class="muted" style="margin:6px 0 0">偷看 ${tn(v)}級 本週的排名（你在 ${tn(W.my)}級）。</p>`;
    h += `<p class="muted" style="margin:6px 0 0">⏰ 還有 ${left()} 結算（每週一 0:00），結算後積分歸 0、重新開始。</p>`;
    h += `<details class="wk-how"><summary>積分怎麼算？升級和獎金？</summary><ul class="unl">
      <li>營業完一天 +20</li><li>每完成 1 個每日任務 +10</li><li>每則 5★ 評價 +2（一天最多 +30）</li><li>本週別人幫你的店按讚，每個 +5</li>
      <li>同一天（真實日期）最多算 240 分</li><li>只跟同一級的店比，跟店鋪等級無關</li>
      <li>每週結算：前 ${UP} 名升一級；整週都沒玩（0 分）會掉一級</li>
      <li>獎金（${tn(v)}級）：第 1 名 ${yen(REWARD[v][0])}、第 2–3 名 ${yen(REWARD[v][1])}、第 4–10 名 ${yen(REWARD[v][2])}</li></ul></details>`;
    if (!W.rows) return h + `<p class="muted">${W.err ? '連不上排行榜，等一下再試試' : '排行榜載入中…'}</p>`;
    const list = rows.filter(r => r.rank != null);
    if (!list.length) return h + `<p class="muted">${v === W.my ? '這週這一級還沒有人得分，營業完一天第一名就是你的！' : '這週這一級還沒有人得分。'}</p>`;
    let shownLine = false;
    for (const r of list) {
      const rk = Number(r.rank);
      if (rk > 100) { h += `<p class="muted" style="text-align:center">⋯ 只列出前 100 名 ⋯</p>`; }
      if (!shownLine && rk > UP && v < 4) { shownLine = true; h += `<div class="wk-line">⬆ 以上前 ${UP} 名下週升到 ${tn(v + 1)}</div>`; }
      h += `<div class="item${rk <= UP && v < 4 ? ' wk-up' : ''}"${r.is_me ? ' style="border-color:#D9A23A;background:#FFF6E0"' : ''}><div class="top"><span class="nm"><i class="wk-rk${rk <= 3 ? ' t' + rk : ''}">${rk}</i>${cleanName(r.shop_name, '貓咪咖啡廳', 12)}${r.is_me ? '（你的店）' : ''}</span><b>${Number(r.pts) || 0} 分</b></div>${rw(v, rk) ? `<div class="sub">結算獎金 ${yen(rw(v, rk))}</div>` : ''}</div>`;
    }
    if (!shownLine && v < 4 && list.length) h += `<div class="wk-line">⬆ 以上前 ${UP} 名下週升到 ${tn(v + 1)}</div>`;
    return h;
  }
  function bind(sc) {
    sc.querySelectorAll('[data-wk]').forEach(b => b.onclick = () => { W.view = +b.dataset.wk; W.rows = null; W.at = 0; sfx('app_switch'); renderPhone(); });
  }

  // ---------- weekly result card (once per finished week) ----------
  const free = () => started && S && S.phase !== 'settle' && !S.cook && !S.reg && !S.mini && !S.uiPause && !S.out && $('phoneOv').hidden && $('chooseOv').hidden;
  let nbusy = false;
  async function news() {
    if (nbusy || !on() || !CLOUD.uid || W.ok === false || !free()) return;
    nbusy = true;
    try {
      const { data, error } = await CLOUD.sb.rpc('catloft_week_news');
      if (error) { if (/function|schema cache|not find/i.test(String(error.message || ''))) W.ok = false; return; }
      for (const x of data || []) {
        if (!free()) break;
        const t = Math.max(0, Math.min(4, Number(x.tier) || 0)), nt = Math.max(0, Math.min(4, Number(x.new_tier) || 0)), cash = Math.floor(Number(x.reward) || 0);
        const head = nt > t ? `🎉 升級了！${tn(t)} → <b>${tn(nt)}</b>` : nt < t ? `上週沒有營業，從 ${tn(t)} 回到 ${tn(nt)}，這週再加油！` : `繼續待在 ${tn(nt)}級`;
        await new Promise(done => {
          const c = $('chooseCard');
          c.innerHTML = `<h2>🏆 上週排行結算</h2><div class="wk-res" style="--c:${TIERS[nt].c}"><div class="wk-badge big">${TIERS[nt].ic}</div><p style="font-size:17px">${head}</p></div>
            <p>${x.rank ? `上週在 ${tn(t)}級 拿到第 <b>${x.rank}</b> 名，積分 ${x.points} 分。` : '上週沒有得分。'}</p>
            ${cash > 0 ? `<p style="font-size:20px;font-weight:700;text-align:center">獎金 ${yen(cash)}</p>` : ''}
            <p class="muted">新的一週開始了，積分從 0 重新算。</p><div class="row"><button class="primary" id="wkOk">${cash > 0 ? '收下獎金' : '好！'}</button></div>`;
          $('chooseOv').hidden = false; S.uiPause = true; sfx(nt > t ? 'levelup' : 'notify');
          $('wkOk').onclick = async () => {
            closeChoose();
            const { data: got } = await CLOUD.sb.rpc('catloft_week_claim', { p_week: x.week_start });
            const n = Math.floor(Number(got) || 0);
            if (n > 0 && Number.isSafeInteger(n)) { G.cash += n; if (S.startG) S.startG.cash += n; saveProgress(); sfx('wallet'); toast(`排行獎金 ${yen(n)} 入帳！`); }
            done();
          };
        });
      }
      W.at = 0;
    } catch {} finally { nbusy = false; }
  }
  setInterval(() => { if (document.visibilityState === 'visible') news(); }, 120000);
  const wait = setInterval(() => { if (started && on() && CLOUD.uid) { clearInterval(wait); load(); setTimeout(news, 6000); } }, 2000);

  window.WEEK = { get ok() { return !!W.ok; }, html, bind, submit, line, load, news, TIERS };
})();
