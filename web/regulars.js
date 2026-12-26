// 暖陽貓閣「💬 常客故事」（Chuck 2026-12-26 選的第 2 項，範例「阿嬤與橘子」）
// 同一種客人每來一次，客人圖鑑就記一次（G.guests[id].n，本來就有）。來到第 3、10、30 次時，那位客人坐下後頭上會冒出 💬，
// 點一下就跳出一小段故事；第 30 次送店長一個紀念物（兩個是貓咪項圈，會直接戴在故事裡那隻貓身上），粉絲 +5。
// 沒點就離開也沒關係：下次再來會再冒 💬。存檔很久的老玩家，次數早就超過，會從第一段開始，一次來播一段。
// 讀過的故事收在 客人圖鑑 最上面，可以重看。
// 存檔：G.reg = { 客人id: [讀第 1 段的天, 第 2 段, 第 3 段] }。
// 用到 index.html 的全域：G、S、GUEST_DEX、guestOf、CHARMS、CAT_DEFS、catNameOf、bondOf、addBond、hitPerson、headY、zLoc、
// rrect、text、INK、FONT、PS、g、$、toast、sfx、closeChoose、saveProgress、renderPhone、yen。
(function () {
  const AT = [3, 10, 30];
  const FANS = 5;
  // who: g = 客人, m = 店長, n = 旁白。{cat} = 故事裡那隻貓現在的名字，{m} = 店長名字
  const STORIES = [
    { id: 'c3', cat: 'orange', title: '阿嬤與小橘', gift: { charm: 'rbell', name: '小橘的舊鈴鐺', img: 'acc_cat_rbell' }, parts: [
      [['n', '阿嬤又點了一杯熱可可，雙手捧著杯子，眼睛一直跟著{cat}轉。'], ['g', '這隻小橘貓，叫什麼名字呀？'], ['m', '牠叫{cat}，最愛吃了。'], ['g', '{cat}啊……好名字，好名字。']],
      [['n', '{cat}跳上阿嬤旁邊的椅子，阿嬤輕輕摸著牠的頭。'], ['g', '我以前也養過一隻，跟牠長得好像，叫小橘。'], ['g', '每天傍晚，牠都坐在門口，等我買菜回家。'], ['m', '小橘一定很愛阿嬤。'], ['g', '是啊……牠陪了我十八年呢。']],
      [['n', '今天阿嬤從口袋裡拿出一個小布包，慢慢打開。'], ['g', '這是小橘以前戴的鈴鐺，我留了好多年。'], ['g', '放在抽屜裡太寂寞了，送給{cat}好不好？'], ['n', '{m}幫{cat}戴上鈴鐺。{cat}一走路，就叮鈴、叮鈴地響。'], ['g', '……就是這個聲音。'], ['n', '阿嬤笑了，笑得眼睛彎彎的。']],
    ] },
    { id: 'c2', cat: 'tux', title: '午休的五分鐘', gift: { charm: 'rtie', name: '黑豆的小領帶', img: 'acc_cat_rtie' }, parts: [
      [['n', '中午十二點十分，西裝上班族又衝進店裡，直接走向{cat}。'], ['g', '{cat}，給我抱五分鐘就好……'], ['n', '剛好五分鐘，他看了一下手錶，又衝回公司了。'], ['m', '（真的只抱五分鐘耶……）']],
      [['n', '今天他沒有衝進來，而是慢慢走進來，領帶歪歪的。'], ['g', '今天被主管罵了……報告又被退回來。'], ['n', '{cat}默默跳上他的腿，趴下來，怎麼樣都不走。'], ['g', '……好啦，那我多坐一下。'], ['n', '那天，他第一次在店裡待了一個多小時。']],
      [['g', '店長！我升官了！'], ['g', '每次快撐不下去，我就想著中午可以來抱{cat}。'], ['g', '這是我第一條上班用的領帶，請人改小了，送給{cat}。'], ['n', '{cat}戴上小領帶，看起來就像一個小小上班族。'], ['g', '哈哈，以後我們都要好好加油喔，{cat}前輩。']],
    ] },
    { id: 'c4', cat: 'fluffy', title: '窗邊的小說', gift: { name: '簽名小說《窗邊的白貓》', img: 'reg_book' }, parts: [
      [['n', '她又坐在靠窗的位子，翻開一本厚厚的書。'], ['n', '{cat}跳上窗台，在書旁邊縮成一團，睡著了。'], ['g', '噓……不要吵醒牠。'], ['n', '她輕輕翻頁，翻得好慢好慢。']],
      [['g', '店長，跟你說一個秘密。'], ['g', '我其實在寫小說，主角是一隻白白的貓。'], ['g', '牠每天坐在窗邊，看外面的人走來走去。'], ['m', '……那不就是{cat}嗎？'], ['g', '噓——不要跟牠說。']],
      [['g', '店長，書出版了！'], ['n', '她把一本新書放在桌上，封面畫著一隻坐在窗邊的白貓。'], ['g', '第一本簽名書，要送給這家店。'], ['g', '謝謝{cat}，每天都陪我寫。'], ['n', '{cat}聞了聞封面，然後……趴在書上睡著了。']],
    ] },
    { id: 'c7', cat: 'calico', title: '帽T少年的秘密', gift: { name: '手作逗貓棒', img: 'reg_wand' }, parts: [
      [['n', '帽T少年低著頭滑手機，一副很酷的樣子。'], ['n', '可是他的另一隻手，一直在偷偷摸{cat}。'], ['m', '要不要我拿逗貓棒給你？'], ['g', '不、不用！我只是剛好手放在這裡。']],
      [['g', '……店長，我可以跟你說一件事嗎？'], ['g', '我家不能養貓，因為我弟會過敏。'], ['g', '所以……這裡是我唯一能摸貓的地方。'], ['m', '那你隨時來，{cat}都在。'], ['n', '他把帽子拉得低低的，小小聲說了一句：「謝謝。」']],
      [['g', '店長！我考上獸醫系了！'], ['g', '以前我只想摸貓，現在我想照顧很多很多貓。'], ['g', '這是我自己做的逗貓棒，羽毛是我一根一根綁上去的。'], ['n', '{cat}一看到羽毛，就撲了上去。'], ['g', '哈哈！以後{cat}生病，我來幫牠看！']],
    ] },
    { id: 'c35', cat: null, title: '大夜班之後', gift: { name: '小朋友的貓咪畫', img: 'reg_draw' }, parts: [
      [['n', '早上，一位剛下大夜班的護理師走進店裡，點完餐就坐了下來。'], ['n', '才過了一下下，她就靠著椅背睡著了。'], ['n', '{cat}悄悄走過去，窩在她腳邊，陪她一起睡。']],
      [['g', '不好意思，上次在這裡睡著了。'], ['g', '醫院最近好忙，病房裡的小朋友好多。'], ['g', '只有坐在這裡看著{cat}，腦袋才會安靜下來。'], ['m', '累了就來，這裡的位子都幫你留著。']],
      [['g', '店長，這是病房小朋友畫的！'], ['g', '我常常跟他們講{cat}的故事，他們都說好想來看。'], ['g', '等他們病好了，我一定帶他們來。'], ['n', '{m}把小朋友的畫貼在牆上。畫上的每一隻貓，都在笑。']],
    ] },
  ];
  const BY = Object.fromEntries(STORIES.map(s => [s.id, s]));
  const seen = id => (G.reg && G.reg[id]) || [];
  const seated = c => c.state === 'eating' || c.state === 'petting';

  // the story's cat: its own cat if this save has it, otherwise the cat closest to the manager
  function catOf(st) {
    if (st.cat && G.cats.some(c => c.id === st.cat)) return st.cat;
    let best = G.cats[0]?.id; for (const c of G.cats) if ((G.bond[c.id] || 0) > (G.bond[best] || 0)) best = c.id;
    return best;
  }
  const fill = (t, st) => t.replace(/\{cat\}/g, catNameOf(catOf(st))).replace(/\{m\}/g, G.mgrName + '店長');

  // a guest just walked in (index.html spawnCustomer): does this visit open the next chapter?
  function arrive(c, rec) {
    const st = BY[c.look]; if (!st || c.special || (window.VISIT && VISIT.active())) return;
    const n = seen(st.id).length;
    if (n >= AT.length || rec.n < AT[n]) return;
    if (S.customers.some(o => !o.gone && o.reg != null)) return; // one story at a time
    c.reg = n; c.name = guestOf(c.look).name;
  }

  function draw(c, hy) {
    if (c.reg == null || !seated(c)) return;
    if (!c.regTold) { c.regTold = true; toast(`💬 ${guestOf(c.look).name}好像有話想跟你說，點一下${c.floor === S.view ? '' : `（在 ${c.floor}F）`}`); sfx('notify'); }
    const x = c.x + 22, y = hy - 30 + Math.sin(S.t * 3) * 2;
    rrect(x - 15, y - 13, 30, 24, 10, '#FFF6E8', INK, 1.2); text('💬', x, y - 1, 14, INK, 'center', FONT, 700);
  }
  function hit(f, x, y) {
    for (const c of S.customers) {
      if (c.floor !== f || c.hidden || c.reg == null || !seated(c)) continue;
      const q = zLoc(c.x, c.y, x, y);
      if (hitPerson(c, x, y, true) || (Math.abs(q.x - c.x - 22) < 26 && q.y < c.y && q.y > c.y - 150 * PS)) return { act: () => open(c.look, c.reg, c) };
    }
    return null;
  }

  // the story card; c = the guest in the shop (a new chapter), no c = rereading from 客人圖鑑
  function open(id, part, c) {
    const st = BY[id], gd = guestOf(id), lines = st.parts[part], last = part === AT.length - 1, catId = catOf(st);
    const who = w => w === 'g' ? gd.name : w === 'm' ? G.mgrName + '店長' : '';
    const body = lines.map(([w, t], i) => {
      const s = fill(t, st), d = `animation-delay:${(i * .55).toFixed(2)}s`;
      return w === 'n' ? `<p class="rgl rgn" style="${d}">${s}</p>` : `<p class="rgl${w === 'm' ? ' rgm' : ''}" style="${d}"><b>${who(w)}</b>「${s}」</p>`;
    }).join('');
    const gift = last && c ? `<div class="rgl rggift" style="animation-delay:${(lines.length * .55).toFixed(2)}s"><img src="assets/${st.gift.img}.webp" alt=""><div><b>🎁 收到紀念物：${st.gift.name}</b><small>${st.gift.charm ? `${catNameOf(catId)}戴上了，手機「衣櫃」可以換給別隻貓戴` : '放進客人圖鑑的「常客故事」裡了'}・粉絲 +${FANS}</small></div></div>` : '';
    const cd = CAT_DEFS[catId];
    $('chooseCard').innerHTML = `<h2>💬 常客故事：${st.title}<small style="display:block;font-size:13px;font-weight:500;color:var(--muted)">第 ${part + 1} 段／共 ${AT.length} 段・${gd.name}第 ${AT[part]} 次來</small></h2>
      <div class="rghead"><img src="assets/${id}_0.webp" alt="" onerror="this.remove()">${cd ? catThumb(cd, 56) : ''}</div>${body}${gift}
      <div class="row"><button class="primary" id="regOk">${c ? (last ? '謝謝你' : '繼續營業') : '關閉'}</button></div>`;
    $('chooseOv').hidden = false; S.uiPause = true; sfx(c && last ? 'fan' : 'notify');
    $('regOk').onclick = () => { closeChoose(); if (c) done(c, st, part, catId); else if (phoneOpen()) S.uiPause = true; };
  }
  const phoneOpen = () => !$('phoneOv').hidden;

  function done(c, st, part, catId) {
    c.reg = null;
    for (const t of [G, S.startG]) if (t) { t.reg = t.reg || {}; const a = t.reg[st.id] = (t.reg[st.id] || []).slice(0, part); a[part] = G.day; }
    const k = S.cats.find(k => k.id === catId);
    if (k) addBond(k, 3 + part * 4);
    if (part === AT.length - 1) {
      G.fans += FANS; S.today.fans += FANS;
      const ch = st.gift.charm;
      if (ch && CHARMS[ch]) for (const t of [G, S.startG]) if (t) { if (!t.acc.own.includes(ch)) t.acc.own.push(ch); if (CAT_DEFS[catId]) t.acc.cats[catId] = ch; }
      toast(`🎁 ${st.gift.name}收好了，粉絲 +${FANS}`);
    }
    saveProgress();
  }

  // 客人圖鑑 最上面：每位常客的故事進度、紀念物，讀過的段落可以重看
  function dexHtml() {
    let h = `<p class="kh">💬 常客故事</p><p class="muted" style="margin-top:-4px">有些客人來第 ${AT.join('、')} 次時，會跟你說一段自己的故事；第 ${AT[AT.length - 1]} 次會送你紀念物。</p><div style="display:grid;gap:6px;margin-bottom:10px">`;
    for (const st of STORIES) {
      const gd = guestOf(st.id), v = G.guests[st.id], s = seen(st.id), n = v ? v.n : 0, end = s.length >= AT.length;
      if (!v) { h += `<div class="item" style="margin:0;padding:8px;opacity:.55"><div class="nm" style="font-size:13px">？？？ 的故事</div><div class="sub" style="font-size:11px">還沒認識這位客人</div></div>`; continue; }
      const next = end ? '' : n >= AT[s.length] ? '下次來店裡就會說' : `再來 ${AT[s.length] - n} 次`;
      h += `<div class="item" style="margin:0;padding:8px"><div style="display:flex;gap:8px;align-items:center"><img src="assets/${st.id}_0.webp" alt="" style="height:60px;width:28px;flex:none;object-fit:contain" onerror="this.remove()"><div style="flex:1">
        <div class="nm" style="font-size:13px">${st.title}<small class="tg">${gd.name}</small></div>
        <div class="sub" style="font-size:11px">${'●'.repeat(s.length)}${'○'.repeat(AT.length - s.length)} ${end ? '故事看完了' : `第 ${s.length + 1} 段：${next}`}</div>
        <div class="row" style="margin:4px 0 0;flex-wrap:wrap">${s.map((d, i) => `<button class="chip" data-regread="${st.id}:${i}">重看第 ${i + 1} 段</button>`).join('')}</div></div>
        ${end ? `<img src="assets/${st.gift.img}.webp" alt="${st.gift.name}" title="${st.gift.name}" style="height:46px;max-width:56px;object-fit:contain">` : ''}</div></div>`;
    }
    return h + '</div>';
  }
  function bind(sc) {
    sc.querySelectorAll('[data-regread]').forEach(b => b.onclick = () => { const [id, i] = b.dataset.regread.split(':'); if (BY[id] && seen(id)[+i]) open(id, +i, null); });
  }
  // save loader: keep only real guests and up to three day numbers
  function clean(o) {
    const out = {}; if (!o || typeof o !== 'object') return out;
    for (const id of Object.keys(o)) if (BY[id] && Array.isArray(o[id])) { const a = o[id].slice(0, AT.length).map(d => Math.max(1, Math.floor(Number(d) || 1))); if (a.length) out[id] = a; }
    return out;
  }

  const css = document.createElement('style');
  css.textContent = `.rgl{margin:6px 0;line-height:1.6;font-size:15px;opacity:0;animation:rgIn .5s ease forwards}.rgl b{color:#8A5A3C;margin-right:2px}.rgm b{color:#5E8C9A}
.rgn{color:var(--muted);font-size:14px}.rghead{display:flex;gap:10px;align-items:flex-end;justify-content:center;margin:4px 0 6px}.rghead img:first-child{height:96px;width:44px;object-fit:contain}
.rggift{display:flex;gap:10px;align-items:center;background:#FFF6E8;border:1px solid var(--line);border-radius:12px;padding:8px}.rggift img{height:56px;max-width:64px;object-fit:contain}.rggift small{display:block;color:var(--muted)}
@keyframes rgIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}`;
  document.head.appendChild(css);

  window.REG = { STORIES, AT, arrive, draw, hit, open, dexHtml, bind, clean };
})();
