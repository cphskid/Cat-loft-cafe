// 暖陽貓閣「🃏 貓咪卡冊」（Chuck 2026-11-15 定案、2026-12-25「照建議」開始做；提案在專案資料夾 previews/貓咪卡冊/）
//   卡片畫的是「店裡發生的瞬間」，不是貓本身，所以跟喵喵圖鑑、客人圖鑑不重複。
//   四種稀有度：🐾 日常 60%、🌸 可愛 28%、✨ 閃亮 10%（任何一張日常／可愛卡的閃亮版，同一張圖加彩虹邊框）、👑 傳說 2%（每套 1 張）。
//   卡組：店貓的一天（7 隻原始貓 × 6 張）、常客的故事（8）、抓拍時刻（喵喵寫真館的 12 張抓拍照片，在店裡抓拍到也算拿到）、
//         活動卡（第一個是過年 8 張，只在活動期間出，用活動代幣＝過年時叫「福氣幣」抽；活動結束後明年會再回來）。
//   拿卡：每天 1 包免費（3 張）、用 ¥ 買卡包（每天最多 10 包）、活動卡包、抓拍時刻、朋友送的、貓掌點數指定換。
//   抽卡：一堆一模一樣的卡包（很多隻淺色、沒畫眼睛的貓）轉轉轉 → 按「停！」挑一包 → 手指沿虛線劃過去用剪刀剪開；
//         裡面有閃亮或傳說卡，剪開那一瞬間卡包會亮起來（傳說金光、閃亮彩虹光）。
//   保底：一般卡包連續 10 包沒出閃亮／傳說，下一包一定有閃亮；活動卡包第 10 包一定出👑（出了重算）。
//   重複的卡：換貓掌點數、升級挑戰（每次 0.1% 變成閃亮版，第 50 次一定成功，Chuck 定的）、送給朋友（傳說卡不能送）。
//   對小朋友友善：永遠不用真錢、機率寫在卡包上、有保底、重複卡不浪費、每天最多買 10 包。
// 存檔 G.cards = { n: {卡id: 張數}, s: {卡id: 1 有閃亮版}, p: 貓掌點數, u: {卡id: 升級失敗次數}, f: 領免費卡包的那天,
//   t: 免費卡包券, b: [第幾天, 那天買了幾包], q: 一般卡包沒出閃亮的包數, e: 活動卡包沒出傳說的包數, got: [領過的獎勵], w: [想要的卡], ti: [稱號] }
// 送卡給朋友用 Supabase（supabase/catloft_cards.sql）。活動代幣用 window.TOKEN（過年那串做的，跟聯名代幣同一種）。
// 用到 index.html 的全域：G、S、CLOUD、CAT_DEFS、BOND_MAX、catNameOf、cleanName、yen、toast、sfx、saveProgress、renderPhone、phoneApp、openPhone、$、rand、pick。
(function () {
  // ---------- 稀有度 ----------
  const R = [
    { name: '日常', icon: '🐾', w: 60, pts: 5, cost: 30 },
    { name: '可愛', icon: '🌸', w: 28, pts: 15, cost: 80 },
    { name: '閃亮', icon: '✨', w: 10, pts: 40, cost: 200 },
    { name: '傳說', icon: '👑', w: 2, pts: 100, cost: 400 },
  ];
  const UP_P = 0.001, UP_MAX = 50, BUY_MAX = 10, PITY = 10, EV_PITY = 10;

  // ---------- 卡片 ----------
  // t: 標題（{n} = 那隻貓現在的名字），r: 0 日常、1 可愛、3 傳說，back: 背面一句話
  const CATS7 = {
    orange: [['{n}偷舔奶油', 0, '趁店長轉身，{n}把蛋糕上的奶油舔掉了一角。'], ['{n}守在烤箱前', 0, '餅乾還沒烤好，{n}已經在門口坐好了。'], ['{n}趴在收銀台', 0, '收銀台是全店最暖的地方，{n}說的。'],
      ['{n}追自己的尾巴', 0, '轉了三圈，還是沒抓到。'], ['{n}的招財貓', 1, '舉起一隻腳，客人就進來了。其實{n}只是在舔腳。'], ['下雨天的紙箱', 3, '很久以前的雨天，巷口的奶奶把紙箱抱回了屋簷下。', '橘子']],
    tux: [['{n}看雨', 0, '下雨天，{n}會在窗台坐一整個下午。'], ['{n}的優雅一跳', 0, '從貓跳台跳下來，客人都拍手了。'], ['{n}整理燕尾服', 0, '胸口的白毛要舔三次，才夠帥。'],
      ['{n}在書櫃上', 0, '一隻腳垂下來，像在等誰。'], ['紳士{n}', 1, '打上小領結，{n}今天是店裡最帥的。'], ['老戲院的後台', 3, '紅色的布幕後面，每天晚上都有好多拍手聲。', '黑豆']],
    fluffy: [['{n}的午睡', 0, '貓跳台最上面，曬得到太陽的那一格。'], ['{n}和毛線球', 0, '玩著玩著，就被毛線綁起來了。'], ['包包裡的{n}', 0, '客人的包包好像很好睡。'],
      ['梳毛時間', 0, '一梳，{n}就呼嚕呼嚕。'], ['花圈{n}', 1, '戴上小雛菊花圈，像一朵雲開了花。'], ['窗台上的雲朵', 3, '老爺爺的畫室裡，窗台上睡著一朵雲。', '雪球']],
    calico: [['第一位客人', 0, '開店那天，{n}是第一個跑去門口迎接的。'], ['{n}踩踩', 0, '軟軟的坐墊，踩一踩更好睡。'], ['{n}聞花香', 0, '鼻子碰到花瓣，打了一個小噴嚏。'],
      ['跟{n}擊掌', 0, '小朋友伸出手，{n}也伸出了腳。'], ['{n}和三花貓蛋糕', 1, '哪一個是蛋糕？哪一個是{n}？'], ['市場的人氣王', 3, '以前在早市，每個攤販都認識這隻三花貓。', '咪咪']],
    gray: [['{n}伸懶腰', 0, '早上的陽光，要用全身來曬。'], ['{n}在貓跳台中層', 0, '不高不低，剛剛好。'], ['陪客人看書', 0, '客人翻一頁，{n}也看一頁。'],
      ['書堆上的{n}', 0, '疊得高高的書，是{n}的王座。'], ['眼鏡{n}', 1, '戴上圓眼鏡，{n}看起來好有學問。'], ['圖書館的角落', 3, '以前，{n}住在一間安靜的圖書館裡。', '灰灰']],
    tabby: [['{n}抓貓抓板', 0, '紙屑飛來飛去，{n}好開心。'], ['{n}撲逗貓棒', 0, '四隻腳都離開地面了！'], ['衝上樓梯', 0, '一下子就跑到 2F 了。'],
      ['桌子底下的{n}', 0, '桌巾下面露出兩隻眼睛。'], ['翻肚的{n}', 1, '肚子給你摸，只有今天喔。'], ['屋頂上的探險家', 3, '以前，{n}每天都在屋頂上看夕陽。', '條條']],
    milk: [['跟著店員走', 0, '店員走到哪，{n}跟到哪。'], ['{n}在門口迎賓', 0, '門口的鈴鐺一響，{n}就去迎接。'], ['收銀台旁的{n}', 0, '{n}在幫忙看有沒有找錯錢。'],
      ['{n}盯著拉花', 0, '杯子裡也有一隻貓？'], ['蝴蝶結{n}', 1, '粉紅色的蝴蝶結，{n}很喜歡。'], ['等門的貓', 3, '以前，{n}每天都在門口等一個人回家。', '奶茶']],
  };
  const GUESTS = [
    ['g1', '小晴的推薦', 0, '「我們班的人下課都要來！」'], ['g2', '攝影師的鏡頭', 0, '趴在地上，才拍得到最可愛的角度。'], ['g3', '阿嬤的老照片', 0, '「牠長得好像我以前養的那隻。」'],
    ['g4', '存了好久的零用錢', 0, '小撲滿裡的硬幣，全部倒出來了。'], ['g5', '和服奶奶的午後', 1, '扇子搧呀搧，雪球也跟著打瞌睡。'], ['g6', '美食評論家的筆記', 0, '「拿鐵：五顆星。三花貓：無價。」'],
    ['g7', '貓咪博士來了', 1, '「這些孩子都很健康，被照顧得很好。」'], ['g8', '神秘的貓紳士', 3, '肩膀上的橘貓眨了眨眼，他就不見了。'],
  ];
  const CNY = [
    ['cny1', '一起貼春聯', 0, '橘子幫忙壓著春聯，黑豆負責檢查有沒有貼歪。'], ['cny2', '紅包裡的灰灰', 0, '紅包袋好像大了一點點。'], ['cny3', '條條舞獅', 1, '咚咚鏘！條條是全店最會舞獅的貓。'],
    ['cny4', '年夜飯', 0, '咪咪在桌邊等，看有沒有魚掉下來。'], ['cny5', '窗外的煙火', 0, '黑豆看著天空，眼睛裡也有煙火。'], ['cny6', '一籃橘子', 1, '大吉大利，還有一顆白色的雪球。'],
    ['cny7', '元宵燈籠', 0, '紅紅的燈籠，暖暖的光。'], ['cny8', '團圓', 3, '大家都在，就是最好的新年。'],
  ];
  const SETS = [], CARD = {};
  const add = (set, c) => { CARD[c.id] = c; set.ids.push(c.id); };
  for (const [base, list] of Object.entries(CATS7)) {
    const set = { id: 'cat_' + base, tab: 'day', cat: base, ids: [], name: n => `${n}的一天` }; SETS.push(set);
    list.forEach(([t, r, back, book], i) => add(set, { id: base + (i + 1), set: set.id, cat: base, r, t, back, book, img: `cards/${base}${i + 1}` }));
  }
  { const set = { id: 'guest', tab: 'guest', ids: [], name: () => '常客的故事' }; SETS.push(set);
    for (const [id, t, r, back] of GUESTS) add(set, { id, set: set.id, r, t, back, img: `cards/${id}` }); }
  { const set = { id: 'snap', tab: 'snap', ids: [], name: () => '抓拍時刻' }; SETS.push(set);
    for (const m of (window.PHOTO && PHOTO.MOMENTS) || []) add(set, { id: 'mo_' + m.id, mo: m.id, set: set.id, cat: m.base, r: m.star >= 3 ? 3 : m.star - 1, t: '{m}', mt: m.t, back: '在店裡抓拍到的瞬間。抓拍到了，這張卡也會自動收進卡冊。', img: m.img }); }
  // 活動卡組：from～to（台灣時間），結束後明年同一段時間會再出現
  const EVENTS = [{ id: 'cny', name: '過年', icon: '🧧', from: '01-22', to: '02-20', reward: { cash: 30000, title: '新年收藏家' } }];
  { const set = { id: 'cny', tab: 'event', ev: 'cny', ids: [], name: () => '🧧 過年卡冊' }; SETS.push(set);
    for (const [id, t, r, back] of CNY) add(set, { id, set: set.id, ev: 'cny', r, t, back, img: `cards/${id}` }); }
  const NORMAL = Object.values(CARD).filter(c => !c.ev).map(c => c.id);

  // ---------- 存檔 ----------
  const fresh = () => ({ n: {}, s: {}, p: 0, u: {}, f: 0, t: 0, b: [0, 0], q: 0, e: 0, got: [], w: [], ti: [] });
  function clean(o) {
    const c = fresh(); if (!o || typeof o !== 'object') return c;
    const int = (v, lo, hi) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo; };
    for (const [k, v] of Object.entries(o.n || {})) if (CARD[k]) { const x = int(v, 0, 999); if (x) c.n[k] = x; }
    for (const k of Object.keys(o.s || {})) if (CARD[k] && CARD[k].r < 3 && o.s[k]) c.s[k] = 1;
    for (const [k, v] of Object.entries(o.u || {})) if (CARD[k]) { const x = int(v, 0, UP_MAX); if (x) c.u[k] = x; }
    c.p = int(o.p, 0, 9999999); c.f = int(o.f, 0, 9999999); c.t = int(o.t, 0, 99); c.q = int(o.q, 0, PITY); c.e = int(o.e, 0, EV_PITY);
    if (Array.isArray(o.b)) c.b = [int(o.b[0], 0, 9999999), int(o.b[1], 0, BUY_MAX)];
    c.got = Array.isArray(o.got) ? [...new Set(o.got.filter(x => typeof x === 'string' && /^[a-z0-9_:]{1,24}$/.test(x)))] : [];
    c.w = Array.isArray(o.w) ? [...new Set(o.w.filter(k => CARD[k]))].slice(0, 5) : [];
    c.ti = Array.isArray(o.ti) ? [...new Set(o.ti.filter(x => typeof x === 'string').map(x => x.replace(/[<>&"'`\\]/g, '').slice(0, 8)))].slice(0, 10) : [];
    return c;
  }
  const st = g2 => (g2.cards && typeof g2.cards === 'object' && g2.cards.n) ? g2.cards : (g2.cards = fresh());
  const C = () => st(G);
  // the same change on G and on the day-start snapshot, so cards aren't lost if the day is restarted
  const both = fn => { fn(st(G), G); if (S && S.startG && S.startG !== G) fn(st(S.startG), S.startG); };
  const has = id => (C().n[id] || 0) > 0;
  const kinds = ids => ids.filter(has).length;

  // names: a card about a cat uses the name the player gave that cat
  const catNm = base => { try { return catNameOf(base); } catch { return (CAT_DEFS[base] || {}).name || ''; } };
  const title = c => c.mo ? (c.mt ? c.mt(catNm(c.cat)) : c.t) : c.t.replace(/\{n\}/g, c.cat ? catNm(c.cat) : '');
  const backText = c => c.back.replace(/\{n\}/g, c.cat ? catNm(c.cat) : '');

  // 抓拍時刻 caught in the shop count as cards too (photo.js keeps them in G.album.m)
  function syncSnaps() {
    const m = G.album && G.album.m; if (!m) return false; let any = false;
    for (const id of Object.keys(m)) if (CARD['mo_' + id] && !has('mo_' + id)) { both(c => { c.n['mo_' + id] = Math.max(1, c.n['mo_' + id] || 0); }); any = true; }
    return any;
  }

  // ---------- 活動 ----------
  const ymd = () => { const d = new Date(Date.now() + 8 * 3600e3); return d.toISOString().slice(0, 10); }; // 台灣時間
  function evNowC() { const md = ymd().slice(5); return EVENTS.find(e => e.from <= e.to ? md >= e.from && md <= e.to : md >= e.from || md <= e.to) || null; }
  const evDaysLeft = e => { const t = ymd(), y = +t.slice(0, 4), end = new Date(`${e.to < t.slice(5) ? y + 1 : y}-${e.to}T23:59:59+08:00`); return Math.max(0, Math.ceil((end - Date.now()) / 864e5)); };
  const TK = () => window.TOKEN || null;
  const tokName = () => (TK() && TK().name()) || '活動代幣';

  // ---------- 卡包 ----------
  const PACKS = {
    free: { name: '今日免費卡包', n: 3, desc: '每天送 1 包' },
    p1: { name: '貓咪卡包', n: 5, cash: 1000, desc: '5 張一包' },
    p2: { name: '可愛卡包', n: 5, cash: 10000, desc: '5 張・至少 1 張可愛以上', min: 1 },
    p3: { name: '傳說卡包', n: 5, cash: 30000, desc: '5 張・一定有 1 張傳說', min: 3 },
    ev: { name: '活動卡包', n: 5, tok: 800, desc: `5 張・第 ${EV_PITY} 包一定出👑`, ev: true },
  };
  const boughtToday = () => C().b[0] === G.day ? C().b[1] : 0;
  const freeLeft = () => (C().f !== G.day ? 1 : 0) + C().t;
  function roll(minR) {
    let x = Math.random() * 100, r = 0;
    for (let i = 3; i >= 0; i--) { const lo = R.slice(0, i).reduce((s, q) => s + q.w, 0); if (x >= lo) { r = i; break; } }
    return Math.max(r, minR || 0);
  }
  // one card of rarity r (2 = shiny version of a 日常/可愛 card) from a pool of card ids
  function pickCard(pool, r) {
    const want = r === 3 ? pool.filter(id => CARD[id].r === 3) : r === 2 ? pool.filter(id => CARD[id].r < 3) : pool.filter(id => CARD[id].r === r);
    const list = want.length ? want : pool;
    // a little help: cards you don't have yet come up a bit more often
    const missing = list.filter(id => !has(id));
    const id = missing.length && Math.random() < .35 ? pick(missing) : pick(list);
    return { id, shiny: r === 2 && CARD[id].r < 3 };
  }
  function draw(kind) {
    const P = PACKS[kind], ev = P.ev ? evNowC() : null;
    const pool = P.ev ? SETS.find(s => s.ev === (ev && ev.id)).ids : NORMAL;
    const out = [];
    for (let i = 0; i < P.n; i++) out.push(roll(0));
    if (P.min && !out.some(r => r >= P.min)) out[out.length - 1] = P.min === 3 ? 3 : roll(1);
    const c = C();
    if (P.ev) { if (!out.includes(3) && c.e + 1 >= EV_PITY) out[out.length - 1] = 3; }
    else if (!out.some(r => r >= 2) && c.q + 1 >= PITY) out[out.length - 1] = 2;
    const cards = out.map(r => pickCard(pool, r));
    const best = Math.max(...cards.map(x => x.shiny ? 2 : CARD[x.id].r));
    return { kind, cards, best, ev: ev && ev.id };
  }
  // pay and put the cards in the album right away (the animation is only for show, closing the phone loses nothing)
  function open(kind) {
    const P = PACKS[kind]; if (!P) return null;
    if (kind === 'free') { if (!freeLeft()) return null; }
    else if (P.cash) { if (G.cash < P.cash || boughtToday() >= BUY_MAX) return null; }
    else if (P.tok) { if (!evNowC() || !TK() || TK().get() < P.tok) return null; }
    const d = draw(kind);
    if (P.tok && !TK().spend(P.tok)) return null;
    const isNew = {};
    for (const x of d.cards) { if (!has(x.id)) isNew[x.id] = 1; if (x.shiny && !C().s[x.id]) isNew[x.id + '*'] = 1; }
    both((c, g2) => {
      if (kind === 'free') { if (c.f !== G.day) c.f = G.day; else c.t = Math.max(0, c.t - 1); }
      if (P.cash) { g2.cash -= P.cash; c.b = [G.day, (c.b[0] === G.day ? c.b[1] : 0) + 1]; }
      for (const x of d.cards) { c.n[x.id] = (c.n[x.id] || 0) + 1; if (x.shiny) c.s[x.id] = 1; }
      if (P.ev) c.e = d.best >= 3 ? 0 : Math.min(EV_PITY, c.e + 1);
      else c.q = d.best >= 2 ? 0 : Math.min(PITY, c.q + 1);
    });
    d.isNew = isNew; saveProgress(); setTimeout(checkRewards, 0);
    return d;
  }

  // ---------- 獎勵 ----------
  const MILES = [[10, '免費卡包 1 包', c => { c.t++; }], [25, '¥5,000', (c, g2) => { g2.cash += 5000; }],
    [50, () => TK() ? `${tokName()} 300` : '¥3,000', (c, g2) => { if (TK()) { if (g2 === G) TK().add(300, '卡冊收藏值 50 種'); } else g2.cash += 3000; }],
    [NORMAL.length, '稱號「卡冊大師」＋金色卡冊', c => { c.ti.push('卡冊大師'); }]];
  function setReward(set) {
    if (set.ev) { const e = EVENTS.find(x => x.id === set.ev); return [`${yen(e.reward.cash)}＋稱號「${e.reward.title}」＋金色卡框`, (c, g2) => { g2.cash += e.reward.cash; c.ti.push(e.reward.title); }]; }
    if (set.cat) return [`${catNm(set.cat)}親密度 +100、貓掌 +100、¥3,000`, (c, g2) => { g2.cash += 3000; c.p += 100; g2.bond[set.cat] = Math.min(BOND_MAX, (g2.bond[set.cat] || 0) + 100); }];
    return ['貓掌 +100、¥5,000', (c, g2) => { g2.cash += 5000; c.p += 100; }];
  }
  const mileName = m => typeof m[1] === 'function' ? m[1]() : m[1];
  function checkRewards() {
    if (!started || !G) return; syncSnaps();
    const c = C(), done = [];
    for (const set of SETS) {
      const key = 'set:' + set.id; if (c.got.includes(key) || kinds(set.ids) < set.ids.length) continue;
      const [txt, fn] = setReward(set); both((cc, g2) => { cc.got.push(key); fn(cc, g2); }); done.push(`集滿「${set.name(catNm(set.cat || 'orange'))}」：${txt}`);
    }
    const k = kinds(Object.keys(CARD));
    for (const m of MILES) { const key = 'mile:' + m[0]; if (c.got.includes(key) || kinds(NORMAL) < m[0]) continue;
      both((cc, g2) => { cc.got.push(key); m[2](cc, g2); }); done.push(`收藏值 ${m[0]} 種：${mileName(m)}`); }
    if (done.length) { sfx('badge'); saveProgress(); for (const t of done) toast('🃏 ' + t); REW = done; if (!$('phoneOv').hidden && phoneApp === 'cards') renderPhone(); }
    return k;
  }

  // ---------- 重複的卡 ----------
  function toPoints(id) {
    const c = CARD[id]; if ((C().n[id] || 0) < 2) return;
    both(cc => { cc.n[id]--; cc.p += R[c.r].pts; }); sfx('coins'); saveProgress();
    MSG = `換到 ${R[c.r].pts} 🐾 貓掌點數`;
  }
  function upgrade(id) {
    const c = CARD[id]; if ((C().n[id] || 0) < 2 || c.r >= 3 || C().s[id]) return;
    const tries = (C().u[id] || 0) + 1, ok = Math.random() < UP_P || tries >= UP_MAX;
    both(cc => { cc.n[id]--; if (ok) { cc.s[id] = 1; delete cc.u[id]; } else cc.u[id] = tries; });
    saveProgress();
    if (ok) { sfx('perfect'); MSG = `✨ 升級成功！「${title(c)}」變成閃亮版了！`; GLOW = id; }
    else { sfx('ui_click'); MSG = `沒成功…（${tries} / ${UP_MAX}，第 ${UP_MAX} 次一定成功）`; }
  }
  function redeem(id, shiny) {
    const c = CARD[id], cost = shiny ? R[2].cost : R[c.r].cost;
    if (C().p < cost || (shiny ? (C().s[id] || c.r >= 3 || !has(id)) : has(id))) return;
    both(cc => { cc.p -= cost; if (shiny) cc.s[id] = 1; else cc.n[id] = 1; }); sfx('badge'); saveProgress();
    MSG = shiny ? `換到了「${title(c)}」的閃亮版！` : `換到了「${title(c)}」！`; checkRewards();
  }

  // ---------- 送卡給朋友（Supabase） ----------
  const MSGS = ['送你～', '我多一張！', '加油集滿！', '新年快樂！', '謝謝你送我的卡！'];
  const online = () => !!(CLOUD.sb && !CLOUD.db && CLOUD.uid && window.FRIENDS);
  const rpc = async (fn, args) => { const { data, error } = await CLOUD.sb.rpc(fn, args); if (error) throw error; return data; };
  const NET = { inbox: [], wants: [], friends: [], sent: 0, err: '', at: 0, busy: false };
  async function netLoad(force) {
    if (!online() || NET.busy || (!force && Date.now() - NET.at < 20000)) return;
    NET.busy = true;
    try {
      const [inbox, wants, sent, fr] = await Promise.all([rpc('catloft_card_inbox'), rpc('catloft_card_wants'), rpc('catloft_card_sent_today'), rpc('catloft_friend_list')]);
      NET.inbox = inbox || []; NET.wants = wants || []; NET.sent = sent || 0; NET.friends = (fr || []).filter(f => f.rel === 'friend'); NET.err = '';
    } catch (e) { NET.err = /function|does not exist|schema cache/i.test(String(e && e.message)) ? 'soon' : 'net'; }
    NET.busy = false; NET.at = Date.now();
    if (!$('phoneOv').hidden && phoneApp === 'cards') renderPhone();
  }
  async function claim(ids) {
    try {
      const got = await rpc('catloft_card_claim', { p_ids: ids }) || [], rows = NET.inbox.filter(r => got.map(Number).includes(Number(r.id)) && CARD[r.card]);
      if (rows.length) { both(c => { for (const r of rows) c.n[r.card] = (c.n[r.card] || 0) + 1; }); saveProgress(); sfx('badge');
        MSG = `收下了 ${rows.length} 張卡：${rows.map(r => `「${title(CARD[r.card])}」`).join('')}`; checkRewards(); }
      NET.inbox = NET.inbox.filter(r => !got.map(Number).includes(Number(r.id)));
    } catch { MSG = '網路不太穩，等一下再試一次'; }
    renderPhone();
  }
  async function send(code, id, msg) {
    const c = CARD[id]; if (!c || c.r >= 3 || (C().n[id] || 0) < 2) return;
    try {
      const s = await rpc('catloft_card_send', { p_code: code, p_card: id, p_msg: msg | 0 });
      if (s === 'ok') { both(cc => { cc.n[id]--; }); saveProgress(); sfx('notify'); NET.sent++; MSG = `送出「${title(c)}」了！`; SEND = null; }
      else MSG = { limit: '今天已經送 3 張了，明天再送吧', full: '對方今天已經收到 3 張了，明天再送吧', not_friend: '要先互相加好友才能送卡' }[s] || '送不出去，等一下再試';
    } catch { MSG = '網路不太穩，等一下再試一次'; }
    renderPhone();
  }
  async function pushWants() { if (!online()) return; try { await rpc('catloft_card_want', { p_cards: C().w }); } catch {} }

  // ---------- 畫面 ----------
  let TAB = 'day', CAT = 'orange', VIEW = null, MSG = '', REW = null, GLOW = '', SEND = null;
  let D = null; // the pack being opened: { ...draw, stage: 'spin'|'cut'|'reveal'|'done', i }
  const art = c => `assets/${c.img}.webp`;
  const esc = s => String(s).replace(/[<>&"'`]/g, '');
  function cardHtml(id, o = {}) {
    const c = CARD[id], n = C().n[id] || 0, sh = o.shiny != null ? o.shiny : !!C().s[id], own = o.own != null ? o.own : n > 0;
    if (!own) {
      const sil = c.cat ? `<img src="assets/cat_${c.cat}_${c.r === 3 ? 1 : 0}.webp" alt="">` : '';
      return `<button class="cdc lock r${c.r}" data-cdv="${id}"><i>${sil}<b>${c.r === 3 ? '👑' : '?'}</b></i><span>${c.r === 3 ? '傳說・回憶' : '還沒拿到'}</span></button>`;
    }
    const tag = sh ? R[2] : R[c.r];
    return `<button class="cdc r${c.r}${sh ? ' sh' : ''}${o.big ? ' big' : ''}"${o.nolink ? '' : ` data-cdv="${id}"`}><i style="background-image:url(${art(c)})"></i><em>${tag.icon} ${tag.name}</em>${n > 1 && !o.big ? `<u>×${n}</u>` : ''}<span>${esc(title(c))}</span></button>`;
  }
  const tabs = () => [['day', '店貓'], ['guest', '常客'], ['snap', '抓拍'], ['event', '活動'], ['shop', '抽卡'], ...(online() ? [['swap', '交換' + (NET.inbox.length ? '🎁' : '')]] : [])];
  function page() {
    if (!G.cards || !G.cards.n) both(() => {}); syncSnaps();
    if (D) return drawPage();
    if (VIEW) return viewPage();
    const c = C(), all = Object.keys(CARD).length, k = kinds(NORMAL);
    const next = MILES.find(m => !c.got.includes('mile:' + m[0]));
    let h = `<div class="cdtop"><span>🐾 貓掌 <b>${c.p.toLocaleString()}</b></span>${c.ti.length ? `<span class="cdti">🏅 ${c.ti.map(esc).join('・')}</span>` : ''}</div>`;
    h += `<div class="stabs">${tabs().map(t => `<button class="${TAB === t[0] ? 'on' : ''}" data-cdtab="${t[0]}">${t[1]}</button>`).join('')}</div>`;
    if (MSG) { h += `<div class="cdmsg">${esc(MSG)}</div>`; MSG = ''; }
    if (REW) { h += `<div class="cdmsg gold">🎉 ${REW.map(esc).join('<br>🎉 ')}</div>`; REW = null; }
    if (TAB === 'shop') return h + shopPage();
    if (TAB === 'swap') return h + swapPage();
    h += `<div class="cdbox"><div class="cdrow"><b>收藏值 ${k} / ${NORMAL.length} 種</b><small>${next ? `下一個：${next[0]} 種 → ${mileName(next)}` : '全部集滿了！'}</small></div><div class="cdbar"><i style="width:${Math.round(k / NORMAL.length * 100)}%"></i></div></div>`;
    if (TAB === 'day') {
      h += `<div class="cdcats">${Object.keys(CATS7).map(b => { const s = SETS.find(x => x.cat === b); return `<button class="${CAT === b ? 'on' : ''}" data-cdcat="${b}"><img src="assets/cat_${b}_1.webp" alt="">${kinds(s.ids)}/6</button>`; }).join('')}</div>`;
      h += setHtml(SETS.find(x => x.cat === CAT));
      h += `<p class="muted">👑 傳說卡是每隻貓「以前的故事」的插圖，書櫃開放後也會出現在《${catNm(CAT)}的過去》第 1 章。</p>`;
    } else if (TAB === 'guest') h += setHtml(SETS.find(x => x.id === 'guest'));
    else if (TAB === 'snap') h += `<p class="muted">在店裡看到貓頭上冒出「📷✨」時點一下，抓拍到的照片也會變成卡片。卡包也抽得到。</p>` + setHtml(SETS.find(x => x.id === 'snap'));
    else if (TAB === 'event') h += eventPage();
    return h;
  }
  function setHtml(set) {
    const got = kinds(set.ids), key = 'set:' + set.id, done = C().got.includes(key), [rw] = setReward(set);
    return `<div class="cdrow" style="margin:10px 2px 6px"><b>${esc(set.name(catNm(set.cat || 'orange')))}　${got} / ${set.ids.length}</b><small>閃亮版 ${set.ids.filter(id => C().s[id]).length} / ${set.ids.filter(id => CARD[id].r < 3).length}</small></div>
      <div class="cdgrid">${set.ids.map(id => cardHtml(id)).join('')}</div>
      <div class="cdbox cdrw${done ? ' ok' : ''}">🎁 <b>集滿 ${set.ids.length} 張</b>：${esc(rw)}${done ? '　✓ 領過了' : ''}</div>`;
  }
  function eventPage() {
    const e = evNowC(), E = EVENTS[0], set = SETS.find(s => s.ev === E.id);
    let h = e ? `<div class="cdbox cdev">${E.icon} <b>${E.name}活動中</b>　剩 ${evDaysLeft(e)} 天　｜　${tokName()} ${TK() ? TK().get().toLocaleString() : 0}</div>`
      : `<div class="cdbox cdev">${E.icon} <b>${E.name}卡冊</b>：${E.from.replace('-', '/')} ～ ${E.to.replace('-', '/')} 開放，活動期間才抽得到。<br><small>沒集滿也不會不見，明年${E.name}會再出現。</small></div>`;
    h += setHtml(set);
    h += `<div class="cdbox" style="font-size:13px;line-height:1.6"><b>怎麼拿：</b>活動卡包 ${PACKS.ev.tok} ${tokName()}（第 ${EV_PITY} 包一定出👑）・朋友送重複卡・貓掌點數換<br><b>難在哪：</b>👑 不能用 ¥ 買、不能送</div>`;
    return h;
  }
  function odds(kind) {
    const P = PACKS[kind];
    if (P.min === 3) return '每包一定有 1 張👑傳說，其他 4 張照一般機率';
    const l = R.map(r => `${r.icon}${r.name} ${r.w}%`).join('・');
    return P.min ? `${l}（至少 1 張可愛以上）` : l;
  }
  function shopPage() {
    const c = C(), fl = freeLeft(), bt = boughtToday(), e = evNowC();
    let h = `<div class="cdbox"><b>獎勵一覽</b>（每張卡的機率）<div class="cdodds">${R.map(r => `<span class="r${R.indexOf(r)}">${r.icon} ${r.name}<b>${r.w}%</b></span>`).join('')}</div>
      <small>✨ 閃亮＝任何一張日常／可愛卡的閃亮版。還沒有的卡比較容易抽到。</small></div>`;
    h += `<div class="cdbox cdpity">🍀 ${c.q >= PITY - 1 ? '下一包一般卡包一定有閃亮！' : `再抽 ${PITY - c.q} 包一般卡包沒出閃亮，下一包保證有閃亮`}</div>`;
    const row = (kind, can, price, why) => { const P = PACKS[kind];
      return `<div class="item cdpk"><img src="assets/cards/pack.webp" alt=""><div><div class="top"><span class="nm">${P.name}</span><b>${price}</b></div><div class="sub">${P.desc}<br>${odds(kind)}</div>
        <div class="row" style="margin:4px 0 0">${can ? `<button class="primary" data-cdopen="${kind}">抽這包</button>` : `<button disabled>${why}</button>`}</div></div></div>`; };
    h += row('free', fl > 0, fl > 0 ? `免費 ×${fl}` : '免費', '明天再來領');
    if (e) h += row('ev', TK() && TK().get() >= PACKS.ev.tok, `${PACKS.ev.tok} ${tokName()}`, TK() ? `${tokName()}不夠` : '活動還沒開始');
    for (const k of ['p1', 'p2', 'p3']) h += row(k, G.cash >= PACKS[k].cash && bt < BUY_MAX, yen(PACKS[k].cash), bt >= BUY_MAX ? '今天買 10 包了' : '錢不夠');
    h += `<p class="muted">用遊戲裡的錢買，不用真的錢。每天最多買 ${BUY_MAX} 包（今天買了 ${bt} 包）。</p>`;
    return h;
  }
  function viewPage() {
    const id = VIEW, c = CARD[id], cc = C(), n = cc.n[id] || 0, sh = !!cc.s[id], own = n > 0;
    let h = `<div class="cdrow" style="margin:4px 2px 10px"><button data-cdback="1">‹ 卡冊</button><small>${own ? `有 ${n} 張` : '還沒拿到'}</small></div>`;
    if (MSG) { h += `<div class="cdmsg">${esc(MSG)}</div>`; MSG = ''; }
    if (own) {
      h += `<div class="cdview"><div class="${GLOW === id ? 'cdglow' : ''}">${cardHtml(id, { big: true })}</div><div class="cdback"><b>卡片背面</b><p>${esc(backText(c))}</p>
        ${c.r === 3 && c.cat ? `<p class="gold">📖 書櫃《${catNm(c.cat)}的過去》第 1 章〈${esc(c.t)}〉的插圖</p>` : ''}</div></div>`;
      GLOW = '';
      if (n > 1) {
        const tries = cc.u[id] || 0;
        h += `<div class="cdbox"><b>重複的 ${n - 1} 張可以：</b><div class="row" style="margin:8px 0 0;flex-wrap:wrap">
          <button data-cdpts="${id}">換貓掌點數 +${R[c.r].pts} 🐾</button>
          ${c.r < 3 && !sh ? `<button class="primary" data-cdup="${id}">✨ 升級挑戰</button>` : ''}
          ${c.r < 3 && online() ? `<button data-cdgive="${id}">🎁 送給朋友</button>` : ''}</div>
          ${c.r < 3 && !sh ? `<small>升級成功率 0.1%，成功就變成閃亮版。沒成功累積 ${tries} / ${UP_MAX}，第 ${UP_MAX} 次一定成功。</small><div class="cdbar"><i style="width:${tries / UP_MAX * 100}%;background:#C9A0E8"></i></div>` : ''}
          ${c.r >= 3 ? '<small>👑 傳說卡不能送，要自己收集。</small>' : ''}</div>`;
      }
      if (c.r < 3 && !sh) h += `<div class="cdbox">✨ 閃亮版：抽卡包 10% 會出、升級挑戰，或用 ${R[2].cost} 🐾 換。<div class="row" style="margin:6px 0 0"><button ${cc.p >= R[2].cost ? '' : 'disabled'} data-cdbuy="${id}" data-sh="1">用 ${R[2].cost} 🐾 換閃亮版</button></div></div>`;
    } else {
      h += `<div class="cdview"><div>${cardHtml(id)}</div><div class="cdback"><b>${R[c.r].icon} ${R[c.r].name}卡</b><p>${c.ev ? `${EVENTS.find(e => e.id === c.ev).name}活動才抽得到。` : c.mo ? `提示：${esc((PHOTO.MOMENTS.find(m => m.id === c.mo) || {}).hint || '')}` : '抽卡包、朋友送、或用貓掌點數換。'}</p></div></div>`;
      h += `<div class="row" style="flex-wrap:wrap"><button ${cc.p >= R[c.r].cost ? 'class="primary"' : 'disabled'} data-cdbuy="${id}">用 ${R[c.r].cost} 🐾 換這張（有 ${cc.p}）</button>
        ${online() && c.r < 3 ? `<button data-cdwant="${id}">${cc.w.includes(id) ? '💗 取消想要' : '🤍 我想要這張'}</button>` : ''}</div>`;
      if (online() && c.r < 3) h += `<p class="muted">按「我想要這張」，朋友在「交換」就看得到（最多 5 張）。</p>`;
    }
    return h;
  }
  function swapPage() {
    netLoad();
    if (NET.err === 'soon') return `<div class="cdbox">送卡功能準備中，很快就可以用了！</div>`;
    let h = `<p class="muted">只能送重複的卡；每天最多送 3 張、收 3 張；👑 傳說卡不能送。今天還能送 ${Math.max(0, 3 - NET.sent)} 張。</p>`;
    if (NET.inbox.length) {
      h += `<div class="cdbox"><b>🎁 收到的禮物</b>${NET.inbox.map(r => CARD[r.card] ? `<div class="cdrow" style="margin-top:6px"><span>${esc(cleanName(r.shop_name, '朋友', 12))}送你「${esc(title(CARD[r.card]))}」<small>「${MSGS[r.msg] || MSGS[0]}」</small></span></div>` : '').join('')}
        <div class="row" style="margin:8px 0 0"><button class="primary" data-cdclaim="1">全部收下</button></div></div>`;
    }
    if (SEND) {
      h += `<div class="cdbox"><b>送「${esc(title(CARD[SEND]))}」給誰？</b>${NET.friends.map(f => `<div class="cdrow" style="margin-top:6px"><span>${esc(cleanName(f.shop_name, '朋友', 12))}</span><button class="primary" data-cdsend="${f.code}">送給他</button></div>`).join('') || '<p class="muted">還沒有好友，先到「好友」加朋友吧。</p>'}
        <div class="row" style="margin:6px 0 0"><button data-cdsendx="1">取消</button></div></div>`;
    }
    const wants = NET.wants.filter(w => (w.cards || []).some(id => CARD[id]));
    h += `<div class="cdbox"><b>朋友想要的</b>${wants.length ? wants.map(w => `<div style="margin-top:8px"><small>${esc(cleanName(w.shop_name, '朋友', 12))} 想要：</small><div class="cdmini">${w.cards.filter(id => CARD[id]).map(id => {
        const can = (C().n[id] || 0) > 1 && CARD[id].r < 3 && NET.sent < 3;
        return `<span>${cardHtml(id, { own: true, shiny: false })}${can ? `<button class="primary" data-cdgift="${w.code}" data-id="${id}">送一張（我有 ${C().n[id]}）</button>` : `<button disabled>${(C().n[id] || 0) > 1 ? '今天送完了' : '沒有多的'}</button>`}</span>`; }).join('')}</div></div>`).join('')
      : '<p class="muted">朋友還沒有標「想要」的卡。</p>'}</div>`;
    h += `<div class="cdbox"><b>我想要的</b>（${C().w.length} / 5）<div class="cdmini">${C().w.map(id => `<span>${cardHtml(id, { own: true, shiny: false })}</span>`).join('') || '<small>在卡冊點一張還沒拿到的卡，按「我想要這張」。</small>'}</div></div>`;
    return h;
  }

  // ---------- 抽卡動畫 ----------
  let raf = 0, ang = 0, cut = null;
  function drawPage() {
    const P = PACKS[D.kind];
    if (D.stage === 'spin') return `<div class="cddraw"><h4>卡包轉轉轉…</h4><small>每一包都長一樣，按「停！」挑一包</small><div id="cdRing">${Array.from({ length: 8 }, (_, i) => `<div class="cdpack" data-i="${i}"><b>貓咪卡包</b></div>`).join('')}</div>
      <button class="primary cdbig" id="cdStop">停！</button><small>${P.name}・${P.n} 張</small></div>`;
    if (D.stage === 'cut') return `<div class="cddraw"><h4 id="cdH">選好了！</h4><small>手指沿著虛線劃過去，把它剪開 ✂️</small>
      <div class="cdcut" id="cdCut"><div class="cdpack one"><b>貓咪卡包</b></div><div class="cdline"></div><div class="cdtrail" id="cdTrail"></div><div class="cdsc" id="cdSc">✂️</div><div class="cdlight" id="cdLight"></div></div>
      <small>（用點的也可以：點兩下就剪開）</small></div>`;
    if (D.stage === 'reveal') {
      const x = D.cards[D.i], c = CARD[x.id], nw = D.isNew[x.id] || (x.shiny && D.isNew[x.id + '*']);
      return `<div class="cddraw" data-cdnext="1"><h4>${x.shiny || c.r === 3 ? '✨ 出現了！✨' : '出現了！'}</h4>
        <div class="cdshow${x.shiny ? ' sh' : c.r === 3 ? ' gold' : ''}">${cardHtml(x.id, { big: true, own: true, shiny: x.shiny, nolink: true })}</div>
        ${nw ? `<div class="cdnew">NEW！收進卡冊${c.cat ? `「${catNm(c.cat)}的一天」` : ''}</div>` : `<div class="cdnew dup">已經有了（現在有 ${C().n[x.id]} 張）</div>`}
        <small>${D.i + 1} / ${D.cards.length}・點一下看下一張</small></div>`;
    }
    return `<div class="cddraw"><h4>這包抽到了</h4><div class="cdgrid">${D.cards.map(x => cardHtml(x.id, { own: true, shiny: x.shiny, nolink: true })).join('')}</div>
      <div class="row" style="justify-content:center"><button class="primary" data-cddone="1">收進卡冊</button>${freeLeft() && D.kind === 'free' ? '<button data-cdopen="free">再開一包免費的</button>' : ''}</div></div>`;
  }
  function spin() {
    cancelAnimationFrame(raf);
    const ring = document.getElementById('cdRing'); if (!ring) return;
    const packs = [...ring.children], W = ring.clientWidth, H = ring.clientHeight;
    const step = () => {
      if (!document.body.contains(ring)) return;
      ang += D && D.stage === 'spin' ? .035 : 0;
      packs.forEach((p, i) => { const a = ang + i / packs.length * Math.PI * 2, s = .7 + .3 * (Math.sin(a) + 1) / 2;
        p.style.transform = `translate(${W / 2 - 55 + Math.cos(a) * W * .32}px, ${H / 2 - 78 + Math.sin(a) * H * .2}px) scale(${s}) rotate(${Math.cos(a) * 12}deg)`; p.style.zIndex = Math.round(s * 100); p.style.opacity = .55 + .45 * s; });
      raf = requestAnimationFrame(step);
    };
    step();
  }
  function bindCut(sc) {
    const box = sc.querySelector('#cdCut'); if (!box) return;
    const sc2 = box.querySelector('#cdSc'), trail = box.querySelector('#cdTrail'); let x0 = null, taps = 0, done = false;
    const finish = () => {
      if (done) return; done = true; sfx('chop');
      const glow = D.best >= 3 ? 'gold' : D.best === 2 ? 'rain' : '';
      box.classList.add('open'); if (glow) { box.classList.add(glow); sc.querySelector('#cdH').textContent = '哇！在發光！'; setTimeout(() => sfx('perfect'), 150); }
      setTimeout(() => { if (D) { D.stage = 'reveal'; D.i = 0; renderPhone(); } }, glow ? 1300 : 650);
    };
    const pos = e => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
    box.onpointerdown = e => { x0 = pos(e); box.setPointerCapture && box.setPointerCapture(e.pointerId); };
    box.onpointermove = e => { if (x0 == null || done) return; const x = pos(e), a = Math.min(x0, x), b = Math.max(x0, x);
      trail.style.left = a * 100 + '%'; trail.style.width = (b - a) * 100 + '%'; sc2.style.left = `calc(${x * 100}% - 24px)`;
      if (b - a > .6) finish(); };
    box.onpointerup = () => { x0 = null; if (!done && ++taps >= 2) finish(); };
  }

  function bind(sc) {
    const on = (sel, fn) => sc.querySelectorAll(sel).forEach(b => b.onclick = e => { e.stopPropagation(); fn(b); });
    on('[data-cdtab]', b => { TAB = b.dataset.cdtab; VIEW = null; sfx('ui_click'); if (TAB === 'swap') netLoad(true); renderPhone(); });
    on('[data-cdcat]', b => { CAT = b.dataset.cdcat; renderPhone(); });
    on('[data-cdv]', b => { if (D) return; VIEW = b.dataset.cdv; sfx('ui_click'); renderPhone(); });
    on('[data-cdback]', () => { VIEW = null; renderPhone(); });
    on('[data-cdopen]', b => { const d = open(b.dataset.cdopen); if (!d) { toast('現在不能抽這包'); renderPhone(); return; } D = { ...d, stage: 'spin', i: 0 }; VIEW = null; sfx('app_switch'); renderPhone(); });
    on('[data-cddone]', () => { D = null; TAB = 'shop'; renderPhone(); });
    on('[data-cdpts]', b => { toPoints(b.dataset.cdpts); renderPhone(); });
    on('[data-cdup]', b => { upgrade(b.dataset.cdup); renderPhone(); });
    on('[data-cdbuy]', b => { redeem(b.dataset.cdbuy, !!b.dataset.sh); renderPhone(); });
    on('[data-cdwant]', b => { const id = b.dataset.cdwant; both(c => { c.w = c.w.includes(id) ? c.w.filter(x => x !== id) : [...c.w, id].slice(-5); }); saveProgress(); pushWants(); renderPhone(); });
    on('[data-cdgive]', b => { SEND = b.dataset.cdgive; VIEW = null; TAB = 'swap'; netLoad(true); renderPhone(); });
    on('[data-cdsend]', b => send(b.dataset.cdsend, SEND, 0));
    on('[data-cdsendx]', () => { SEND = null; renderPhone(); });
    on('[data-cdgift]', b => send(b.dataset.cdgift, b.dataset.id, 1));
    on('[data-cdclaim]', () => claim(NET.inbox.map(r => r.id)));
    const stop = sc.querySelector('#cdStop'); if (stop) stop.onclick = e => { e.stopPropagation(); sfx('ui_click'); D.stage = 'cut'; renderPhone(); };
    const nx = sc.querySelector('[data-cdnext]'); if (nx) nx.onclick = () => { if (!D) return; D.i++; if (D.i >= D.cards.length) D.stage = 'done'; else { const x = D.cards[D.i]; sfx(x.shiny || CARD[x.id].r === 3 ? 'stars' : 'ui_click'); } renderPhone(); };
    if (D && D.stage === 'spin') spin();
    if (D && D.stage === 'cut') bindCut(sc);
    if (D && D.stage === 'reveal' && D.i === 0) { const x = D.cards[0]; if (x.shiny || CARD[x.id].r === 3) sfx('stars'); }
  }
  // phone home screen: small line under the icon, and the red dot
  function sub() { if (!G || !G.cards) return '收集・抽卡・交換'; const k = kinds(NORMAL); return freeLeft() ? '今天的免費卡包！' : `${k}/${NORMAL.length} 種`; }
  const can = () => !!(started && G && G.day >= 1 && freeLeft() > 0);
  function reset() { D = null; VIEW = null; MSG = ''; SEND = null; }

  // check for cards friends sent now and then, and tell the player
  let lastInbox = 0;
  setInterval(async () => {
    if (!online() || !started) return;
    const before = NET.inbox.length; NET.at = 0; await netLoad(true);
    if (NET.inbox.length > before && NET.inbox.length !== lastInbox) { toast(`🎁 朋友送你卡片了！打開手機「貓咪卡冊」→「交換」收下`); sfx('notify'); }
    lastInbox = NET.inbox.length;
  }, 90000);

  // add CSS once
  const css = document.createElement('style');
  css.textContent = `
  .cdtop{display:flex;justify-content:space-between;gap:8px;font-size:13px;margin:0 2px 6px;color:#6B4A34}.cdti{color:#B07A10}
  .cdmsg{background:#FFF6E6;border:1.5px dashed #E7A565;border-radius:12px;padding:8px 10px;margin:6px 0;font-size:13px;color:#8A4E1A}.cdmsg.gold{border-color:#E3B23C;background:#FFF9E3}
  .cdbox{background:#fff;border:1.5px solid #EFE3D5;border-radius:14px;padding:10px 12px;margin:8px 0;font-size:13px}.cdbox small{color:#8A7262}
  .cdrow{display:flex;justify-content:space-between;align-items:center;gap:8px}.cdrow small{color:#8A7262;font-size:12px}
  .cdbar{height:8px;background:#F1E7DA;border-radius:6px;overflow:hidden;margin-top:6px}.cdbar i{display:block;height:100%;background:#E98B3C}
  .cdcats{display:flex;gap:4px;overflow-x:auto;margin:6px 0}.cdcats button{flex:none;display:flex;flex-direction:column;align-items:center;padding:3px 5px;font-size:11px;border-radius:10px;min-width:44px}
  .cdcats button img{width:36px;height:30px;object-fit:contain}.cdcats button.on{background:#5A3E32;color:#fff}
  .cdgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
  .cdc{position:relative;display:flex;flex-direction:column;padding:4px;border-radius:10px;border:0;background:#B5A898;aspect-ratio:3/4.3;width:100%;cursor:pointer;min-width:0}
  .cdc i{flex:1;border-radius:7px;background:#F6EFE4 center/cover;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center}
  .cdc span{font-size:11px;font-weight:700;color:#fff;text-align:center;padding:3px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .cdc em{position:absolute;top:7px;left:7px;font-size:10px;font-style:normal;background:rgba(255,255,255,.88);border-radius:7px;padding:0 5px;font-weight:700;color:#7D6E60}
  .cdc u{position:absolute;top:7px;right:7px;font-size:11px;text-decoration:none;background:#E98B3C;color:#fff;border-radius:8px;padding:0 5px;font-weight:700}
  .cdc.r1{background:#E7A3B4}.cdc.r1 em{color:#C45B78}.cdc.r3{background:linear-gradient(135deg,#E3B23C,#F7DC8A,#D39A24)}.cdc.r3 em{color:#B07A10}
  .cdc.sh{background:linear-gradient(135deg,#F6C7E0,#C9E4FF,#FFF3B0,#C8F0D8,#F6C7E0);box-shadow:0 0 10px rgba(255,220,120,.9)}.cdc.sh span{color:#7A5A20}.cdc.sh em{color:#9C6CC0}
  .cdc.sh i:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.55) 45%,transparent 60%);background-size:250% 100%;animation:cdshine 2.6s linear infinite}
  @keyframes cdshine{from{background-position:120% 0}to{background-position:-120% 0}}
  .cdc.lock{background:#DDD0C2}.cdc.lock.r3{background:#EAD9A8}.cdc.lock i{background:#EFE6DA}.cdc.lock i img{width:80%;filter:brightness(0) opacity(.14)}.cdc.lock i b{position:absolute;font-size:24px;color:#C9B8A6}.cdc.lock span{color:#9C8A78}
  .cdc.big{width:170px;flex:none}.cdc.big span{font-size:14px}.cdc.big em{font-size:12px}
  .cdrw.ok{background:#F4F9EE;border-color:#BFD9A8}.cdev{background:#FFF4F0;border-color:#F0B8A8}
  .cdview{display:flex;gap:10px;align-items:stretch;margin:6px 0}.cdback{flex:1;background:#FFFAF0;border:2px solid #E3B23C;border-radius:12px;padding:10px;font-size:13px;line-height:1.6}.cdback .gold{color:#B07A10}
  .cdglow .cdc{animation:cdpop 1s ease}@keyframes cdpop{0%{transform:scale(.8);filter:brightness(2)}100%{transform:none;filter:none}}
  .cdodds{display:flex;gap:6px;margin:6px 0}.cdodds span{flex:1;text-align:center;border-radius:8px;padding:4px 0;background:#F6EFE4;font-size:12px}.cdodds b{display:block;font-size:15px}
  .cdodds .r1{background:#FBE7EC}.cdodds .r2{background:#F1E6FB}.cdodds .r3{background:#FFF1CC}.cdpity{background:#FFF8EE;border:1.5px dashed #E7A565;color:#A35C1C}
  .cdpk{display:flex;gap:10px;align-items:flex-start}.cdpk>img{width:54px;border-radius:8px;flex:none;box-shadow:0 2px 6px rgba(80,50,30,.2)}.cdpk>div{flex:1}
  .cdmini{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.cdmini>span{width:92px;display:flex;flex-direction:column;gap:4px}.cdmini button{font-size:11px;padding:4px}
  .cddraw{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;min-height:440px;background:radial-gradient(circle at 50% 45%,#FFF4DF,#F3E2C8);border-radius:16px;padding:14px 10px}
  .cddraw h4{margin:4px 0 0;font-size:20px}.cddraw small{color:#8A7262}.cddraw .cdgrid{width:100%}
  #cdRing{position:relative;width:100%;height:300px}
  .cdpack{position:absolute;left:0;top:0;width:110px;height:156px;border-radius:12px;overflow:hidden;background:url(assets/cards/pack.webp) center/cover;box-shadow:0 6px 14px rgba(80,50,30,.25)}
  .cdpack:before{content:"";position:absolute;left:0;right:0;top:0;height:9%;background:repeating-linear-gradient(90deg,rgba(233,178,106,.75) 0 8px,rgba(255,255,255,.6) 8px 16px)}
  .cdpack b{position:absolute;bottom:5%;left:0;right:0;text-align:center;color:#C47A3E;font-weight:900;font-size:14px;text-shadow:0 0 5px #fff}
  .cdbig{font-size:20px;padding:10px 60px}
  .cdcut{position:relative;width:200px;height:286px;margin:24px auto 10px;touch-action:none;user-select:none}
  .cdcut .cdpack.one{position:absolute;inset:0;width:auto;height:auto;transform:rotate(-2deg)}.cdcut .cdpack.one b{font-size:22px}
  .cdline{position:absolute;left:-24px;right:-24px;top:46px;border-top:3px dashed #5A3E32}
  .cdtrail{position:absolute;top:42px;height:10px;left:0;width:0;background:#FFFBE0;filter:blur(3px)}
  .cdsc{position:absolute;top:18px;left:-24px;font-size:44px;transform:rotate(-90deg);pointer-events:none}
  .cdlight{position:absolute;inset:-60px;pointer-events:none;opacity:0;transition:opacity .25s}
  .cdcut.open .cdpack.one:before{transform:translateY(-30px) rotate(-8deg);transition:transform .4s}
  .cdcut.gold .cdlight{opacity:1;background:radial-gradient(ellipse at 50% 20%,rgba(255,226,110,.98),rgba(255,200,80,.5) 35%,transparent 65%)}
  .cdcut.rain .cdlight{opacity:1;background:radial-gradient(ellipse at 50% 20%,rgba(255,255,255,.95),rgba(255,190,230,.6) 25%,rgba(170,215,255,.45) 40%,rgba(255,240,150,.3) 52%,transparent 66%)}
  .cdshow{margin:10px 0;animation:cdpop .6s ease}.cdshow.gold{filter:drop-shadow(0 0 16px rgba(255,210,90,.95))}.cdshow.sh{filter:drop-shadow(0 0 16px rgba(220,190,255,.95))}
  .cdshow .cdc.big{width:200px}.cdnew{font-weight:900;color:#D0741F}.cdnew.dup{color:#8A7262;font-weight:400}
  `;
  document.head.appendChild(css);

  window.CARDS = { page, bind, sub, can, clean, reset, check: checkRewards, CARD, SETS, open };
})();
