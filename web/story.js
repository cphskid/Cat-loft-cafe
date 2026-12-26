// 暖陽貓閣「🧪 食譜研發」「📜 長篇任務」「📚 閱讀」「節日小圖示」（Chuck 的女兒 2026-12-26 手寫筆記）
//   食譜研發（掌上菜單 → 研發）：用食譜代幣 G.rt 或錢研發 MENU 裡有 rd 的新菜。每日任務一個 +1 枚、三個都完成再 +2（index.html claimDaily）。
//     研發好的菜每家店都能賣（G.rd[菜] = 研發那天），跟升級開放的菜一樣，隔天客人才會點（dishOld）。
//   長篇任務（任務 → 長篇）：3 個故事、每個 5 章。每章開頭、結尾都是對話畫面；目標達成後回手機看結尾、領獎勵。
//     一章完成後，下一章隔天才開（慢慢看故事）。「出門去 X」的目標要真的出門（outing.js 在公園／市場／聯名公司多一個按鈕）。
//     G.sq[故事] = { c: 第幾章, st: 0 還沒開始 / 1 進行中 / 2 目標達成, b: 開始時的數字, n: 計數, d: 上一章完成的天 , f: 全部完成 }
//   閱讀：書架「貓咪的過去」（原始 7 隻貓各 2 章，跟小日記第 2、5 頁一起解鎖）＋「長篇任務回顧」（看過的章節可以重看）。
//   節日小圖示：手機首頁一排節日，平常是黑白的，越接近越有顏色，當天全彩發光。
// 用到 index.html 的全域：G、S、MENU、DISHES、DISH_DRAW、CHARMS、GUEST_DEX、ROLES、CAT_DEFS、topLv、shopLv、yen、toast、sfx、say、later、
// saveProgress、renderPhone、closePhone、mgrSpr、catNameOf、gainExp、g（畫布）、DIARY。粉絲只會增加。
(function () {
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const both = fn => { fn(G); if (S && S.startG) fn(S.startG); };

  const css = document.createElement('style');
  css.textContent = `
  #storyOv{z-index:12}#storyOv .card{max-width:760px;padding:14px}
  #storyOv .out-stage{background-position:center}
  .rd-ic{width:52px;height:52px;flex:none;border-radius:12px;background:#FFF6EA;border:1px solid #E7D5BF}
  .rd-row{display:flex;gap:10px;align-items:center}
  .rd-tok{display:flex;gap:10px;align-items:center;background:#FFF3E0;border:1.5px solid #E0A85A;border-radius:12px;padding:8px 12px;margin:0 0 8px}
  .rd-tok b{font-size:22px;color:#B0603A}
  .sq-ch{display:flex;gap:6px;margin:6px 0 2px}.sq-ch i{flex:1;height:6px;border-radius:3px;background:#E9DDCF}.sq-ch i.on{background:#D9A23A}.sq-ch i.cur{background:#E8C46A}
  .sq-who{width:46px;height:70px;object-fit:contain;flex:none}
  .rdbk{white-space:pre-line;line-height:1.8;font-size:15px;background:#FFFBF4;border:1.5px solid #E2CDB4;border-radius:12px;padding:12px 14px}
  .holi{display:flex;flex:none;gap:6px;overflow-x:auto;margin:4px 0 8px;padding:2px 2px 4px;min-height:58px}
  .holi button{flex:none;display:flex;flex-direction:column;align-items:center;gap:1px;padding:4px 6px;min-width:52px;border-radius:12px;background:rgba(255,250,240,.75);border:1px solid #E5D5C0}
  .holi .e{font-size:24px;line-height:1.1;transition:filter .3s}.holi small{font-size:10px;color:#7A5E4C;white-space:nowrap}
  .holi button.now{border-color:#E0A040;box-shadow:0 0 0 2px rgba(240,190,80,.45),0 0 12px rgba(240,180,60,.7)}
  .holi button.now .e{animation:holiGlow 1.6s ease-in-out infinite}
  @keyframes holiGlow{0%,100%{transform:scale(1)}50%{transform:scale(1.15)}}`;
  document.head.appendChild(css);
  const ov = document.createElement('div');
  ov.className = 'overlay'; ov.id = 'storyOv'; ov.hidden = true;
  ov.innerHTML = '<div class="card" id="storyCard"></div>';
  document.body.appendChild(ov);

  // ================= 食譜研發 =================
  const RD_TIER = { 1: { t: 8, c: 2000 }, 2: { t: 10, c: 3000 }, 3: { t: 15, c: 6000 }, 4: { t: 20, c: 10000 } };
  const RD_LIST = () => DISHES.filter(d => MENU[d].rd && MENU[d].rd !== 'story');
  const SECRET = () => DISHES.filter(d => MENU[d].rd === 'story');
  const kind = d => MENU[d].meal ? '正餐' : MENU[d].res === 'ice' ? '冰品' : '甜點';
  const rt = () => (G && G.rt) || 0;
  const has = d => !!(G.rd && G.rd[d]);
  // a little picture of a dish, drawn by the game's own dish painter onto a small canvas
  const ICON = {};
  function dishIcon(d) {
    if (ICON[d]) return ICON[d];
    const f = DISH_DRAW[d]; if (!f) return '';
    try {
      const c = document.createElement('canvas'); c.width = c.height = 104; const x = c.getContext('2d'), keep = g;
      g = x; x.lineJoin = 'round'; x.lineCap = 'round';
      try { f(52, 58, 3); } finally { g = keep; }
      return (ICON[d] = c.toDataURL());
    } catch { return ''; }
  }
  let armed = ''; // first tap arms a research button, the second spends (players mis-tap on phones)
  function research(d, how) {
    const T = RD_TIER[MENU[d].rd]; if (!T || has(d)) return;
    if (MENU[d].lv > topLv()) return toast(`店鋪 Lv.${MENU[d].lv} 才能研發${MENU[d].name}`);
    if (how === 't' && rt() < T.t) return toast(`食譜代幣不夠（還差 ${T.t - rt()} 枚）`);
    if (how === 'c' && G.cash < T.c) return toast(`錢不夠（還差 ${yen(T.c - G.cash)}）`);
    if (armed !== d + how) { armed = d + how; sfx('ui_click'); return renderPhone(); }
    armed = '';
    both(g2 => { if (how === 't') g2.rt = Math.max(0, (g2.rt || 0) - T.t); else g2.cash -= T.c; g2.rd = g2.rd || {}; g2.rd[d] = G.day; });
    if (how === 'c') S.today.spent += T.c;
    gainExp(10); sfx('quest');
    saveProgress(); renderPhone();
    setTimeout(() => popup(`<h2 style="margin-top:0">🧪 研發成功！</h2><div style="text-align:center"><img src="${dishIcon(d)}" alt="" style="width:120px"></div>
      <p style="text-align:center;font-size:18px"><b>${MENU[d].name}</b></p>
      <p class="muted">已經加進每家店的菜單（售價 ${yen(G.prices[d] || MENU[d].base)}）。今天可以先去廚房試做，<b>明天開始</b>客人才會點喔！</p>`), 200);
  }
  function labPage() {
    let h = `<div class="rd-tok"><span style="font-size:30px">🍳</span><div style="flex:1"><div>食譜代幣 <b>${rt()}</b> 枚</div><div class="sub">每日任務每完成一個 +1 枚，三個都完成再 +2 枚；長篇任務也會送</div></div></div>
      <p class="muted">用代幣或用錢都可以研發，研發好每家店都能賣。研發當天可以去廚房試做，隔天客人才會點。</p>`;
    for (const d of RD_LIST()) {
      const M = MENU[d], T = RD_TIER[M.rd], ok = has(d), lock = M.lv > topLv();
      const btn = (how, label, can) => `<button class="${armed === d + how ? 'primary' : ''}" data-rd="${d}" data-how="${how}" ${can ? '' : 'disabled'}>${armed === d + how ? '再按一次確定研發' : label}</button>`;
      h += `<div class="item"><div class="rd-row"><img class="rd-ic" src="${dishIcon(d)}" alt=""><div style="flex:1;min-width:0"><div class="top" style="margin:0"><span class="nm">${ok ? '✓ ' : ''}${M.name}</span><span class="sub">${kind(d)}</span></div>
        <div class="sub">售價約 ${yen(M.base)}・一批 ${M.batch} 份・${(typeof COOK_STEPS !== 'undefined' && COOK_STEPS[d] || []).length} 個步驟</div></div></div>
        <div class="row" style="margin:6px 0 0;flex-wrap:wrap;gap:6px">${ok ? `<span class="sub">${G.rd[d] >= G.day ? '今天剛研發好・明天客人就會點' : `第 ${G.rd[d]} 天研發完成`}</span>`
          : lock ? `<button disabled>🔒 店鋪 Lv.${M.lv} 才能研發</button>`
          : btn('t', `🍳 ${T.t} 枚代幣`, rt() >= T.t) + btn('c', `${yen(T.c)}`, G.cash >= T.c)}</div></div>`;
    }
    h += '<p class="kh">🔒 隱藏食譜</p>';
    for (const d of SECRET()) {
      const st = STORIES.find(s => s.ch.some(c => c.rw && c.rw.rd === d));
      h += `<div class="item${has(d) ? '' : ' locked'}"><div class="rd-row"><img class="rd-ic" src="${has(d) ? dishIcon(d) : ''}" alt="" ${has(d) ? '' : 'style="opacity:.25"'}><div><div class="nm">${has(d) ? '✓ ' + MENU[d].name : '？？？'}</div>
        <div class="sub">${has(d) ? '長篇任務的謝禮・每家店都能賣' : `完成長篇任務《${st ? st.name : ''}》就拿得到`}</div></div></div></div>`;
    }
    return h;
  }

  // ================= 長篇任務 =================
  // a line: [who, text]. who: 'm' the manager, a guest id (c3…), or a staff role (cook, server…)
  const STORIES = [
    { id: 'grandma', name: '阿嬤的老食譜', who: 'c3', open: () => G.day >= 3, lock: '第 3 天開放',
      desc: '慈祥的阿嬤年輕時在市場開過點心攤，可是她手寫的食譜本不見了……',
      ch: [
        { t: '阿嬤的心事', bg: 'bg1',
          intro: [['c3', '店長啊，阿嬤年輕的時候，在市場開過一家小小的點心攤喔。'], ['c3', '最近整理房子，那本手寫的食譜本，怎麼找都找不到……'], ['m', '阿嬤別擔心，我幫您找找看！'], ['c3', '市場賣菜的老攤販，說不定還記得我呢。']],
          goal: { k: 'out', at: 'mkt', txt: '出門去「市場」問問老攤販' },
          out: [['c22', '陳阿嬤的點心攤？當然記得！她做的雞蛋糕，整條街都聞得到香味。'], ['c22', '食譜本喔……我記得她借給公園那邊、很會打毛線的林奶奶了。'], ['m', '太好了，我去公園找林奶奶！']],
          rw: { cash: 300, rt: 1 } },
        { t: '公園的林奶奶', bg: 'out_park',
          intro: [['m', '聽說林奶奶常常坐在公園的大樹下打毛線。'], ['m', '找一天出門去公園看看吧。']],
          goal: { k: 'out', at: 'park', txt: '出門去「公園」找林奶奶' },
          out: [['c43', '你說陳阿嬤的食譜本？有有有，奶奶收得好好的。'], ['c43', '不過呀……奶奶想先嚐嚐你們店裡的點心。'], ['c43', '要是做得好吃，奶奶就放心把書還給她。'], ['m', '好！我一定做出最好吃的點心。']],
          rw: { cash: 300, rt: 1 } },
        { t: '林奶奶的考驗', bg: 'bg1',
          intro: [['m', '林奶奶要嚐我們的點心……'], ['m', '火候一定要剛剛好才行！']],
          goal: { k: 'perfect', n: 3, txt: '做出 3 次「完美火候」' },
          out: [['c43', '嗯！這個火候剛剛好，好吃。'], ['c43', '這本食譜，你幫奶奶還給陳阿嬤吧，替我問聲好。'], ['m', '謝謝林奶奶！']],
          rw: { cash: 500, rt: 2 } },
        { t: '缺了一角的那頁', bg: 'bg1',
          intro: [['m', '找到了！可是……雞蛋糕那一頁被水沾濕了。'], ['m', '最後一行字糊掉了，看不清楚要加什麼。'], ['m', '找店裡的廚師一起研究看看吧。']],
          goal: { k: 'chat', role: 'cook', txt: '跟煮飯人員聊天，一起研究食譜', alt: { k: 'cook', d: '*', n: 2, txt: '還沒請煮飯人員：自己在廚房做 2 批點心試試看' } },
          out: [['cook', '這個字……應該是「蜂蜜」！'], ['cook', '麵糊加一匙蜂蜜，烤出來會更香、更有古早味。'], ['m', '原來是這樣！我來試試看。']],
          rw: { cash: 500, rt: 2 } },
        { t: '古早味的味道', bg: 'bg1',
          intro: [['m', '照著阿嬤的食譜，再加一匙蜂蜜……'], ['m', '「古早味貓咪雞蛋糕」！做好了一定要第一個給阿嬤吃。']],
          start: { rd: 'eggcake' },
          goal: { k: 'cook', d: 'eggcake', n: 1, txt: '在廚房做 1 批「古早味貓咪雞蛋糕」' },
          out: [['c3', '就是這個味道……跟阿嬤年輕時做的一模一樣。'], ['c3', '這本食譜，阿嬤就送給你們店了。'], ['c3', '讓更多人吃到這個味道，阿嬤就很開心了。'], ['m', '謝謝阿嬤！我一定會好好珍惜。']],
          rw: { cash: 3000, rt: 5, fans: 5, txt: '隱藏食譜「古早味貓咪雞蛋糕」' } },
      ] },
    { id: 'qing', name: '小晴的畢業禮物', who: 'c6', open: () => topLv() >= 3, lock: '店鋪 Lv.3 開放',
      desc: '第一天的那位高中生小晴，要畢業了。她想送全班一份特別的禮物。',
      ch: [
        { t: '小晴的煩惱', bg: 'bg1',
          intro: [['c6', '店長！我下個月就要畢業了……'], ['c6', '我想送全班一份特別的禮物，大家都好喜歡這裡的貓咪。'], ['m', '那我們一起想想！先多陪陪貓咪，看看大家最喜歡誰吧。']],
          goal: { k: 'pet', n: 10, txt: '跟貓咪玩 10 次' },
          out: [['c6', '我想到了！做成貓咪形狀的餅乾，一人一片送給大家！'], ['m', '好主意，我們店裡的貓掌餅乾最適合了。']],
          rw: { cash: 300, rt: 1 } },
        { t: '一班三十個人', bg: 'bg1',
          intro: [['c6', '我們班有三十個人喔……要做好多好多餅乾！'], ['m', '交給我吧！']],
          goal: { k: 'cook', d: 'cookie', n: 3, txt: '在廚房做 3 批「貓掌奶油餅乾」' },
          out: [['c6', '哇，好多餅乾！'], ['c6', '可是……要用什麼包起來才好看呢？'], ['m', '市場旁邊好像有一家文具店，我去看看。']],
          rw: { cash: 400, rt: 1 } },
        { t: '市場的文具店', bg: 'out_mkt',
          intro: [['m', '出門去市場找找包裝紙吧。']],
          goal: { k: 'out', at: 'mkt', txt: '出門去「市場」找包裝紙' },
          out: [['c11', '你是貓咪咖啡廳的店長嗎？我常常去看貓！'], ['c11', '這是我們家文具店的貓咪包裝紙，送給你們！'], ['m', '好可愛！小晴一定會很開心。']],
          rw: { cash: 400, rt: 2 } },
        { t: '全班的祝福', bg: 'bg1',
          intro: [['c6', '店長，畢業那天我想帶全班來店裡。'], ['c6', '我想讓大家看到，這裡是全世界最溫暖的店！'], ['m', '那這幾天要讓客人都滿意才行。']],
          goal: { k: 'five', n: 5, txt: '拿到 5 個 5 星評價' },
          out: [['c6', '好多人都說這裡超棒的！'], ['c6', '那……畢業那天就拜託店長了！']],
          rw: { cash: 500, rt: 2 } },
        { t: '畢業派對', bg: 'bg1',
          intro: [['c6', '店長！我們全班來了！'], ['m', '歡迎歡迎！今天大家都是最重要的客人。']],
          goal: { k: 'serve', n: 15, txt: '接待 15 位客人' },
          out: [['c6', '謝謝店長！大家都說這是最棒的畢業派對。'], ['c6', '這是全班一起畫的卡片，上面有每一隻貓咪喔。'], ['c6', '上了大學，我還是會常常回來的！'], ['m', '畢業快樂，小晴！']],
          rw: { cash: 2500, rt: 5, fans: 20, txt: '全班同學都變成粉絲了' } },
      ] },
    { id: 'cat', name: '神秘的貓紳士', who: 'c20', open: () => done('grandma'), lock: '完成《阿嬤的老食譜》後開放',
      desc: '肩上坐著橘貓的神秘紳士，在座位上留下了一隻舊懷錶……',
      ch: [
        { t: '遺失的懷錶', bg: 'bg1',
          intro: [['m', '打烊收桌子的時候，在窗邊的座位撿到一隻舊懷錶。'], ['m', '這是那位戴高帽、肩上坐著橘貓的紳士坐的位子……'], ['m', '他好像很常在公園出現，去找找看吧。']],
          goal: { k: 'out', at: 'park', txt: '出門去「公園」找貓紳士' },
          out: [['c12', '戴高帽的爺爺？我晨跑常看到他在這裡餵貓。'], ['c12', '不過最近，他都往聯名公司那條街走喔。'], ['m', '謝謝妳！我去那邊問問。']],
          rw: { cash: 500, rt: 1 } },
        { t: '那條街的公司', bg: 'out_co',
          intro: [['m', '去聯名公司那條街打聽看看吧。']],
          goal: { k: 'out', at: 'co', txt: '出門去「聯名公司」打聽' },
          out: [['c2', '那位紳士？他是我們公司的老顧問。'], ['c2', '他說每天下午，都會去一家有貓的咖啡廳喝伯爵茶。'], ['m', '……那不就是我們店嗎？']],
          rw: { cash: 500, rt: 2 } },
        { t: '懷錶背面的貓', bg: 'bg1',
          intro: [['m', '懷錶背面刻著一隻小橘貓。'], ['m', '紳士肩上的橘貓，好像最愛吃肉泥了……'], ['m', '多準備一點，等他們再來吧。']],
          goal: { k: 'fed', n: 5, txt: '餵貓咪吃 5 次肉泥' },
          out: [['m', '店裡的貓咪都吃得好開心。'], ['m', '紳士什麼時候會再來呢？']],
          rw: { cash: 600, rt: 2 } },
        { t: '口耳相傳', bg: 'bg1',
          intro: [['m', '如果店裡更有名一點，紳士一定會聽說懷錶在我們這裡。'], ['m', '大家一起加油吧！']],
          goal: { k: 'fans', n: 30, txt: '粉絲增加 30 人' },
          out: [['c20', '……喵。'], ['m', '啊！貓紳士！您的懷錶在我們這裡！']],
          rw: { cash: 800, rt: 2 } },
        { t: '四十年前的咖啡廳', bg: 'bg1',
          intro: [['c20', '這隻懷錶，是四十年前，我在這條街開的咖啡廳……第一位客人送的。'], ['c20', '那時候店裡也有一隻橘貓，每天陪客人喝伯爵茶。'], ['c20', '能不能請你，做一塊伯爵茶戚風給我？就像那時候一樣。'], ['m', '我試試看！']],
          start: { rd: 'chiffon' },
          goal: { k: 'cook', d: 'chiffon', n: 1, txt: '在廚房做 1 批「伯爵茶貓耳戚風」' },
          out: [['c20', '……就是這個味道。'], ['c20', '這條街有你們這家店，我很放心。'], ['c20', '這頂小禮帽，送給店裡的貓咪們吧。'], ['m', '謝謝您！歡迎常常回來喝茶。']],
          rw: { cash: 5000, rt: 5, fans: 10, item: 'tophat', txt: '貓咪頭飾「紳士小禮帽」、隱藏食譜「伯爵茶貓耳戚風」' } },
      ] },
  ];
  // what a goal counts, read from the game
  const pets = () => G.cats.reduce((a, c) => a + (c.pets || 0), 0);
  const VAL = { perfect: () => G.stats.perfect || 0, pet: pets, serve: () => G.stats.guests || 0, fed: () => G.stats.fed || 0, fans: () => G.fans || 0 };
  const sq = id => (G.sq = G.sq || {}, G.sq[id] || (G.sq[id] = { c: 0, st: 0, b: 0, n: 0, d: 0, f: 0 }));
  const done = id => !!(G && G.sq && G.sq[id] && G.sq[id].f);
  const hasRole = r => !!(S && S.staff && S.staff.some(s => String(s.role).replace(/\d+$/, '') === r));
  // the goal in play: a chat goal with nobody of that role hired falls back to its alt
  function goalOf(s, St) { const Gl = St.ch[s.c].goal; return Gl.k === 'chat' && Gl.alt && !hasRole(Gl.role) ? Gl.alt : Gl; }
  function prog(St) {
    const s = sq(St.id), Gl = goalOf(s, St);
    if (s.st === 2) return [1, 1];
    if (VAL[Gl.k]) return [Math.max(0, VAL[Gl.k]() - s.b), Gl.n];
    if (Gl.n) return [s.n, Gl.n];
    return [0, 1];
  }
  const avail = St => { const s = sq(St.id); return !s.f && St.open() && s.st === 0 && (s.c === 0 || G.day > s.d); };
  const reached = St => { const s = sq(St.id); return !s.f && s.st === 2; };
  const going = St => { const s = sq(St.id); return !s.f && s.st === 1; };
  function setSq(id, ch) { both(g2 => { g2.sq = g2.sq || {}; g2.sq[id] = Object.assign({ c: 0, st: 0, b: 0, n: 0, d: 0, f: 0 }, g2.sq[id], ch); }); }

  function begin(St) {
    const s = sq(St.id), C = St.ch[s.c], Gl = goalOf(s, St);
    play(C.intro, C.bg, `📜 ${St.name}・第 ${s.c + 1} 章「${C.t}」`, () => {
      setSq(St.id, { st: 1, b: VAL[Gl.k] ? VAL[Gl.k]() : 0, n: 0 });
      if (C.start && C.start.rd) unlockRd(C.start.rd);
      toast(`📜 新目標：${Gl.txt}`); saveProgress(); if (!$('phoneOv').hidden) renderPhone();
    });
  }
  function unlockRd(d) { if (!has(d)) { both(g2 => { g2.rd = g2.rd || {}; g2.rd[d] = G.day; }); toast(`🔓 隱藏食譜「${MENU[d].name}」加進菜單了，到廚房就能做！`); } }
  function finish(St, viaOuting) {
    const s = sq(St.id), C = St.ch[s.c], R = C.rw || {}, last = s.c === St.ch.length - 1, got = [];
    if (R.cash) { both(g2 => { g2.cash += R.cash; }); got.push(yen(R.cash)); }
    if (R.rt) { both(g2 => { g2.rt = (g2.rt || 0) + R.rt; }); got.push(`🍳 食譜代幣 ${R.rt} 枚`); }
    if (R.fans) { G.fans += R.fans; if (S) S.today.fans += R.fans; got.push(`粉絲 +${R.fans}`); }
    if (R.item && CHARMS[R.item]) both(g2 => { if (!g2.acc.own.includes(R.item)) g2.acc.own.push(R.item); });
    if (R.txt) got.push(R.txt);
    gainExp(last ? 20 : 6);
    setSq(St.id, last ? { st: 0, f: 1, c: s.c, d: G.day } : { c: s.c + 1, st: 0, n: 0, b: 0, d: G.day });
    sfx('quest'); saveProgress();
    const msg = `<h2 style="margin-top:0">${last ? '🎉 故事完結！' : '📜 這一章完成了'}</h2><p><b>《${St.name}》第 ${s.c + 1} 章「${esc(C.t)}」</b></p>
      <p>獎勵：${got.join('、')}</p><p class="muted">${last ? '可以在手機「閱讀 → 長篇任務回顧」重看整個故事。' : '下一章明天開放，到手機「任務 → 長篇」看看。'}</p>`;
    if (viaOuting) return msg;
    popup(msg); if (!$('phoneOv').hidden) renderPhone();
  }
  function seeEnd(St) { const s = sq(St.id), C = St.ch[s.c]; play(C.out, C.bg, `📜 ${St.name}・第 ${s.c + 1} 章「${C.t}」`, () => finish(St)); }

  // hooks from the game
  function hit(test, add = 1) {
    if (!G || !G.sq || !started()) return;
    for (const St of STORIES) {
      const s = G.sq[St.id]; if (!s || s.f || s.st !== 1) continue;
      const Gl = goalOf(s, St); if (!test(Gl)) continue;
      if (Gl.k === 'chat') { setSq(St.id, { st: 2 }); sfx('quest'); toast(`📜 長篇任務《${St.name}》目標達成！打開手機「任務 → 長篇」看結局`); saveProgress(); continue; }
      else { s.n += add; if (S && S.startG && S.startG.sq && S.startG.sq[St.id]) S.startG.sq[St.id].n = s.n; }
      check();
    }
  }
  const started = () => !!(S && S.today);
  const made = d => hit(Gl => Gl.k === 'cook' && (Gl.d === d || (Gl.d === '*' && !MENU[d].meal)));
  const ev = k => hit(Gl => Gl.k === k);
  const chat = role => hit(Gl => Gl.k === 'chat' && Gl.role === String(role).replace(/\d+$/, ''));
  function check() {
    if (!G || !G.sq) return;
    for (const St of STORIES) {
      const s = G.sq[St.id]; if (!s || s.f || s.st !== 1) continue;
      const Gl = goalOf(s, St); if (Gl.k === 'out' || Gl.k === 'chat') continue;
      const [v, n] = prog(St);
      if (v >= n) { setSq(St.id, { st: 2 }); sfx('quest'); toast(`📜 長篇任務《${St.name}》目標達成！打開手機「任務 → 長篇」看結局`); }
    }
  }
  setInterval(() => { try { if (started() && !S.uiPause) check(); } catch {} }, 1500);

  // outing.js: a button when a story wants the manager here. stage(title, line, who, btns) is outing's own screen
  function outBtn(at, stage, home, report) {
    const St = STORIES.find(St => going(St) && goalOf(sq(St.id), St).k === 'out' && goalOf(sq(St.id), St).at === at);
    if (!St) return null;
    const s = sq(St.id), C = St.ch[s.c], title = `📜 ${St.name}`;
    const step = i => {
      if (i >= C.out.length) { const msg = finish(St, true); report && report(`長篇任務《${St.name}》第 ${s.c + 1} 章完成`); return stage(title, msg.replace(/<h2[^>]*>.*?<\/h2>/, ''), null, [home]); }
      const [w, t] = C.out[i], P = who(w);
      stage(title, (w === 'm' ? `<b>${esc(G.mgrName)}</b>：` : '') + esc(t), w === 'm' ? lastWho(C.out, i) : P, [{ t: i < C.out.length - 1 ? '繼續 ▶' : '完成這一章', primary: true, fn: () => step(i + 1) }]);
    };
    return { t: `📜 ${St.name}：${C.goal.txt.replace(/^出門去「.*?」/, '')}`, primary: true, fn: () => step(0) };
  }
  const lastWho = (L, i) => { for (let j = i; j >= 0; j--) if (L[j][0] !== 'm') return who(L[j][0]); for (let j = i; j < L.length; j++) if (L[j][0] !== 'm') return who(L[j][0]); return null; };
  function who(w) {
    if (w === 'm') return { spr: mgrSpr(), name: G.mgrName };
    if (ROLES[w]) { const st = S && S.staff && S.staff.find(s => String(s.role).replace(/\d+$/, '') === w); return { spr: w, name: st ? st.name : ROLES[w].name }; }
    const x = GUEST_DEX.find(x => x.id === w); return { spr: w, name: x ? x.name.replace(/^.* /, '') : '' };
  }

  // a dialogue scene of our own (same look as the outing screens)
  function play(lines, bg, title, onEnd) {
    S.uiPause = true; ov.hidden = false;
    const step = i => {
      if (i >= lines.length) { ov.hidden = true; S.uiPause = !$('phoneOv').hidden; onEnd && onEnd(); return; }
      const [w, t] = lines[i], other = w === 'm' ? lastWho(lines, i) : who(w);
      $('storyCard').innerHTML = `<div class="out-stage" style="background-image:url(assets/${bg}.webp)"><div class="out-title">${esc(title)}</div>
        <div class="out-who" style="left:30%"><img src="assets/${mgrSpr()}_0.webp" alt=""><span class="nm">${esc(G.mgrName)}</span></div>
        ${other ? `<div class="out-who flip" style="left:68%"><img src="assets/${other.spr}_0.webp" alt="" onerror="this.remove()"><span class="nm">${esc(other.name)}</span></div>` : ''}</div>
        <div class="out-say">${w === 'm' ? `<b>${esc(G.mgrName)}</b>：` : other ? `<b>${esc(other.name)}</b>：` : ''}${esc(t)}</div>
        <div class="out-btns"><button class="primary" id="sqNext">${i < lines.length - 1 ? '繼續 ▶' : '好！'}</button></div>`;
      $('sqNext').onclick = () => { sfx('ui_click'); step(i + 1); };
    };
    step(0);
  }
  function popup(html) {
    $('storyCard').innerHTML = html + '<div class="row"><button class="primary" id="sqOk">好！</button></div>';
    ov.hidden = false; S.uiPause = true;
    $('sqOk').onclick = () => { ov.hidden = true; S.uiPause = !$('phoneOv').hidden; };
  }

  function storyPage() {
    let h = `<p class="muted">每個故事有 5 章。每章看完開頭的對話就會有一個目標，達成後回這裡看結局、領獎勵。一章完成後，下一章隔天開放。</p>`;
    for (const St of STORIES) {
      const s = sq(St.id), x = GUEST_DEX.find(x => x.id === St.who), open = St.open();
      const bar = St.ch.map((c, i) => `<i class="${s.f || i < s.c ? 'on' : i === s.c && s.st ? 'cur' : ''}"></i>`).join('');
      let body;
      if (s.f) body = `<div class="sub">🎉 已經全部完成！到「閱讀 → 長篇任務回顧」可以重看。</div>`;
      else if (!open) body = `<div class="sub">🔒 ${St.lock}</div>`;
      else {
        const C = St.ch[s.c], Gl = goalOf(s, St);
        if (s.st === 0 && s.c > 0 && G.day <= s.d) body = `<div class="sub">第 ${s.c + 1} 章「${esc(C.t)}」明天開放</div>`;
        else if (s.st === 0) body = `<div class="sub">第 ${s.c + 1} 章「${esc(C.t)}」</div><div class="row" style="margin:6px 0 0"><button class="primary" data-sq="${St.id}" data-act="go">${s.c ? '開始這一章' : '開始故事'}</button></div>`;
        else if (s.st === 2) body = `<div class="sub">第 ${s.c + 1} 章「${esc(C.t)}」：✓ ${esc(Gl.txt)}</div><div class="row" style="margin:6px 0 0"><button class="primary" data-sq="${St.id}" data-act="end">看結局、領獎勵</button></div>`;
        else {
          const [v, n] = prog(St);
          body = `<div class="sub">第 ${s.c + 1} 章「${esc(C.t)}」</div><div style="margin:4px 0"><b>目標：</b>${esc(Gl.txt)}</div>` +
            (Gl.k === 'out' ? '<div class="sub">營業時間走到 1F 門口，或用手機「出去玩」出門。</div>' : Gl.k === 'chat' ? '<div class="sub">點一下店員就會走過去聊天。</div>' : `<div class="prog"><i style="width:${Math.min(1, v / n) * 100}%"></i></div><div class="sub">${Math.min(v, n)}/${n}</div>`) +
            `<div class="row" style="margin:6px 0 0"><button data-sq="${St.id}" data-act="re">再看一次開頭</button></div>`;
        }
      }
      h += `<div class="item"><div class="rd-row"><img class="sq-who" src="assets/${St.who}_0.webp" alt="" onerror="this.remove()"><div style="flex:1;min-width:0">
        <div class="top" style="margin:0"><span class="nm">《${St.name}》</span>${hot(St) ? '<span class="badge sm">!</span>' : ''}</div><div class="sub">${open || s.f ? esc(St.desc) : '？？？'}</div>
        <div class="sq-ch">${bar}</div>${body}</div></div></div>`;
      void x;
    }
    return h;
  }
  const hot = St => avail(St) || reached(St);

  // ================= 閱讀 =================
  // 《X的過去》 two chapters per original cat (titles from diary.js BOOKS). {me} = the cat's name, {m} = the manager
  const PAST = {
    orange: [
      '那年夏天的午後，下了好大的雨。\n一隻小小的橘色小貓，縮在巷口的紙箱裡，全身濕透，叫也叫不出聲音。\n巷口賣咖啡的奶奶撐著傘經過，蹲下來看了好久。\n「哎呀，這麼小一隻。」\n奶奶把紙箱抱到屋簷下，鋪了一條舊毛巾，又倒了一小碟溫溫的牛奶。\n那是{me}這輩子，第一次覺得「暖暖的」。',
      '後來，{me}每天傍晚都會去巷口等奶奶。\n奶奶會一邊賣咖啡，一邊跟{me}說話：「今天客人多不多啊？」「有沒有乖乖的？」\n有一天，奶奶的咖啡攤收起來了。奶奶說，她要搬去跟兒子住了。\n「我幫你找了一個好地方。」\n那個地方，有溫暖的燈、有很香的咖啡，還有一位會蹲下來摸頭的店長。\n就是這裡。',
    ],
    tux: [
      '很久以前，城裡有一間老戲院。\n{me}住在戲院的後台，睡在一箱一箱的舞台布景中間。\n每天晚上，大幕拉開，音樂響起，觀眾的拍手聲像下雨一樣。\n{me}最喜歡躲在側幕旁邊，偷看演員鞠躬。\n老團長說：「這隻貓穿著燕尾服，天生就是當紳士的料。」',
      '有一天，老戲院要拆了。\n最後一場演出結束的時候，所有演員都站上舞台，對觀眾深深一鞠躬。\n老團長把{me}抱上舞台，說：「這位是我們的貓咪團員。」\n台下響起了最大最大的拍手聲。\n那天以後，{me}再也沒有聽過那樣的掌聲。\n直到有一天，在{shop}，有客人看到{me}從貓跳台跳下來，忍不住拍了手。',
    ],
    fluffy: [
      '{me}以前住在一棟老公寓的三樓。\n窗台上有一個軟軟的坐墊，{me}每天都趴在那裡看雲。\n一朵像魚，一朵像毛線球，一朵……像{me}自己。\n住在屋子裡的老爺爺，每天下午都會坐在窗邊畫畫。\n他說：「你就是我最好的模特兒。」',
      '老爺爺畫了好多好多張{me}。\n睡著的{me}、打哈欠的{me}、看雲的{me}。\n後來，老爺爺生病住院了，再也沒有回來。\n他的女兒把{me}和一張畫一起，送到了中途之家。\n畫的背面寫著：「請幫牠找一個，陽光照得到的地方。」\n{m}看到那張畫的時候，說：「我們店裡，陽光最多了。」',
    ],
    calico: [
      '{me}是在市場長大的。\n魚攤的阿伯會丟小魚乾給{me}，水果攤的阿姨會幫{me}擋雨。\n每天早上，{me}都會從市場這一頭，巡邏到那一頭。\n大家都叫{me}「市場的人氣王」。',
      '有一天，市場辦廟會，鞭炮聲好大好大。\n{me}嚇得一直跑一直跑，跑到不認識的街上。\n等{me}回過神來，已經找不到回市場的路了。\n下著小雨的晚上，一位店長蹲下來，把{me}抱進了一家飄著咖啡香的店。\n後來{me}才知道，市場的阿伯一直在找{me}。\n現在，阿伯偶爾會來店裡，帶著小魚乾。',
    ],
    gray: [
      '城裡的圖書館，有一個沒有人會去的角落。\n那裡有一張舊沙發，旁邊的書架上，放著好多很少人借的厚書。\n{me}就住在那個角落。\n安靜的下午，{me}會聽著翻書的聲音睡著。\n管理員阿姨說：「這是我們圖書館的館貓。」',
      '有一個小女孩，每個星期六都會來圖書館。\n她總是坐在{me}旁邊，小聲地唸故事書給{me}聽。\n有一天，她在借書證背面寫了{me}的名字。\n後來小女孩長大，搬去很遠的城市念書。\n圖書館也整修了，那個角落不見了。\n管理員阿姨把{me}送來{shop}，說：「這裡也有很多故事。」',
    ],
    tabby: [
      '{me}最喜歡爬屋頂。\n從這一家的屋頂，跳到那一家的屋頂，\n可以看到整條街的燈，一盞一盞亮起來。\n{me}覺得，自己是全世界最勇敢的探險家。',
      '有一天晚上，{me}跳得太遠，跑到一條從來沒去過的街。\n回頭一看，每一個屋頂都長得不一樣了。\n{me}在一個陌生的屋簷下，等了整整一夜。\n天亮的時候，聞到一陣很香很香的烤餅乾味道。\n{me}順著香味走，走到了一扇木門前面。\n門打開了，{m}說：「你迷路了嗎？要不要進來吃早餐？」',
    ],
    milk: [
      '{me}以前有一個家。\n家裡有一個大哥哥，每天放學都會大喊：「我回來了！」\n{me}每天下午，都坐在門口等那句話。\n等門打開，等腳步聲，等大哥哥把{me}抱起來轉圈圈。',
      '有一天，大哥哥拖著大大的行李箱出門，就沒有再回來了。\n{me}還是每天坐在門口等。\n後來{me}被送到親戚家，又被送到中途之家。\n直到在{shop}，有一天，有人在網路上看到店裡的照片，留言說：\n「那是我家的貓！我去國外念書了，謝謝你們照顧牠。」\n大哥哥說，他回國的第一天，一定會來看{me}。',
    ],
  };
  const fillPast = (t, id) => esc(t).replace(/\{(\w+)\}/g, (m, k) => k === 'me' ? esc(catNameOf(id)) : k === 'm' ? esc(G.mgrName) : k === 'shop' ? esc(G.shopName) : m);
  const pastOpen = (id, ch) => !!(window.DIARY && DIARY.opened(id) > (ch ? 4 : 1));
  const READ_K = 'catloft-read';
  const readSet = () => { try { return new Set(JSON.parse(localStorage.getItem(READ_K) || '[]')); } catch { return new Set(); } };
  const markReadK = k => { const s = readSet(); if (s.has(k)) return; s.add(k); try { localStorage.setItem(READ_K, JSON.stringify([...s])); } catch {} };
  let reading = null; // { k: 'past', id, ch } or { k: 'sq', id }
  const pastList = () => Object.keys(PAST).filter(id => CAT_DEFS[id]);
  function readPage() {
    if (reading && reading.k === 'past') {
      const { id, ch } = reading, T = window.DIARY && DIARY.BOOKS ? DIARY.BOOKS[id][ch] : '';
      markReadK(`p_${id}_${ch}`);
      return `<button id="rdBack">‹ 書架</button><h3 style="margin:8px 0 4px">《${esc(catNameOf(id))}的過去》第 ${ch + 1} 章「${esc(T)}」</h3><div class="rdbk">${fillPast(PAST[id][ch], id)}</div>`;
    }
    if (reading && reading.k === 'sq') {
      const St = STORIES.find(s => s.id === reading.id), s = sq(St.id), n = s.f ? St.ch.length : s.c;
      return `<button id="rdBack">‹ 書架</button><h3 style="margin:8px 0 4px">《${St.name}》</h3>` + St.ch.slice(0, n).map((C, i) =>
        `<p class="kh">第 ${i + 1} 章「${esc(C.t)}」</p><div class="rdbk">${C.intro.concat(C.out).map(([w, t]) => `<b>${esc(who(w).name)}</b>：${esc(t)}`).join('\n')}</div>`).join('');
    }
    const rs = readSet();
    let h = `<p class="muted">店長的小書架。跟貓咪的感情越好，就會想起越多以前的事；長篇任務看過的章節也會收在這裡。</p><p class="kh">🐾 貓咪的過去</p>`;
    for (const id of pastList()) {
      const nm = catNameOf(id), T = window.DIARY && DIARY.BOOKS ? DIARY.BOOKS[id] : ['', ''];
      h += `<div class="item"><div class="top" style="margin:0"><span class="nm">《${esc(nm)}的過去》</span></div>${[0, 1].map(ch => pastOpen(id, ch)
        ? `<button style="display:block;width:100%;text-align:left;margin-top:6px" data-rdp="${id}" data-ch="${ch}">第 ${ch + 1} 章「${esc(T[ch])}」${rs.has(`p_${id}_${ch}`) ? '' : ' <b style="color:#D0605A">NEW</b>'}</button>`
        : `<div class="sub" style="margin-top:6px">🔒 第 ${ch + 1} 章：和${esc(nm)}的親密度再高一點（小日記第 ${ch ? 5 : 2} 頁）</div>`).join('')}</div>`;
    }
    h += '<p class="kh">📜 長篇任務回顧</p>';
    const anySq = STORIES.filter(St => sq(St.id).c > 0 || sq(St.id).f);
    h += anySq.length ? anySq.map(St => `<button class="item" style="display:block;width:100%;text-align:left" data-rds="${St.id}"><span class="nm">《${St.name}》</span><span class="sub">　${sq(St.id).f ? '全 5 章' : `看到第 ${sq(St.id).c} 章`}</span></button>`).join('')
      : '<p class="muted">完成長篇任務的章節後，這裡就能重看。</p>';
    return h;
  }
  const readNew = () => !!G && pastList().some(id => [0, 1].some(ch => pastOpen(id, ch) && !readSet().has(`p_${id}_${ch}`)));

  // ================= 節日小圖示 =================
  // [名字, emoji, 月, 日]; 過年 follows the New Year event window when cny.js knows it
  const HOLIDAYS = [['元旦', '🎉', 1, 1], ['情人節', '💝', 2, 14], ['愚人節', '🤡', 4, 1], ['兒童節', '🎈', 4, 4], ['母親節', '💐', 5, 0], ['端午節', '🐉', 6, 19],
    ['七夕', '🌌', 8, 19], ['中秋節', '🥮', 9, 25], ['萬聖節', '🎃', 10, 31], ['聖誕節', '🎄', 12, 25], ['過年', '🧧', 2, 6]];
  const LUNAR = { 2027: { '端午節': [6, 9], '七夕': [8, 8], '中秋節': [9, 15], '過年': [2, 6] }, 2028: { '端午節': [5, 28], '七夕': [8, 26], '中秋節': [10, 3], '過年': [1, 26] } };
  function holiDate(H, y) {
    const [name, , m0, d0] = H, L = LUNAR[y] && LUNAR[y][name];
    if (L) return new Date(y, L[0] - 1, L[1]);
    if (name === '母親節') { const d = new Date(y, 4, 1); const first = (7 - d.getDay()) % 7 + 1; return new Date(y, 4, first + 7); } // second Sunday of May
    return new Date(y, m0 - 1, d0);
  }
  function holidays() {
    const now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), out = [];
    for (const H of HOLIDAYS) for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
      const d = holiDate(H, y), days = Math.round((d - t0) / 864e5);
      if (days >= 0 && days < 400) { out.push({ name: H[0], e: H[1], days, d }); break; }
    }
    const ny = out.find(H => H.name === '過年'); if (ny && window.CNY && CNY.on && CNY.on()) ny.days = 0; // the New Year event is on
    return out.sort((a, b) => a.days - b.days).slice(0, 7);
  }
  function holiStrip() {
    return `<div class="holi">${holidays().map(H => { const c = H.days === 0 ? 1 : Math.max(0, 1 - H.days / 30);
      return `<button class="${H.days === 0 ? 'now' : ''}" data-holi="${H.name}" data-days="${H.days}"><span class="e" style="filter:grayscale(${(1 - c).toFixed(2)}) opacity(${(.55 + c * .45).toFixed(2)})">${H.e}</span><small>${H.name}</small><small>${H.days === 0 ? '就是今天！' : `${H.days} 天後`}</small></button>`; }).join('')}</div>`;
  }
  function bindHoli(sc) {
    sc.querySelectorAll('[data-holi]').forEach(b => b.onclick = () => { sfx('ui_click'); const n = +b.dataset.days;
      toast(n === 0 ? `${b.dataset.holi}快樂！` : `再 ${n} 天就是${b.dataset.holi}了${n <= 30 ? '，圖示會越來越有顏色喔' : ''}`); });
  }

  // ================= phone glue =================
  function page(app) { return app === 'lab' ? labPage() : app === 'story' ? storyPage() : app === 'read' ? readPage() : ''; }
  function bind(sc, app) {
    sc.querySelectorAll('[data-rd]').forEach(b => b.onclick = () => research(b.dataset.rd, b.dataset.how));
    sc.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => {
      const St = STORIES.find(s => s.id === b.dataset.sq), a = b.dataset.act; sfx('ui_click');
      if (a === 'go' && avail(St)) begin(St);
      else if (a === 'end' && reached(St)) seeEnd(St);
      else if (a === 're') { const C = St.ch[sq(St.id).c]; play(C.intro, C.bg, `📜 ${St.name}`, null); }
    });
    sc.querySelectorAll('[data-rdp]').forEach(b => b.onclick = () => { sfx('ui_click'); reading = { k: 'past', id: b.dataset.rdp, ch: +b.dataset.ch }; renderPhone(); sc.scrollTop = 0; });
    sc.querySelectorAll('[data-rds]').forEach(b => b.onclick = () => { sfx('ui_click'); reading = { k: 'sq', id: b.dataset.rds }; renderPhone(); sc.scrollTop = 0; });
    const back = sc.querySelector('#rdBack'); if (back) back.onclick = () => { sfx('ui_click'); reading = null; renderPhone(); };
    if (app !== 'lab') armed = '';
  }
  function sub(app) {
    if (!G) return '';
    if (app === 'lab') return badge('lab') ? '可以研發新菜！' : `食譜代幣 ${rt()} 枚`;
    if (app === 'story') { if (STORIES.some(reached)) return '目標達成，看結局！'; if (STORIES.some(avail)) return '新的一章開放了'; const f = STORIES.filter(St => sq(St.id).f).length; return `長篇故事 ${f}/${STORIES.length}`; }
    if (app === 'read') return '貓咪的過去';
    return '';
  }
  function badge(app) {
    if (!G) return false;
    if (app === 'lab') return RD_LIST().some(d => !has(d) && MENU[d].lv <= topLv() && rt() >= RD_TIER[MENU[d].rd].t);
    if (app === 'story') return STORIES.some(hot);
    if (app === 'read') return readNew();
    return false;
  }
  function clean(o) {
    const out = {};
    if (!o || typeof o !== 'object') return out;
    const n = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.floor(v) : d);
    for (const St of STORIES) {
      const s = o[St.id]; if (!s || typeof s !== 'object') continue;
      out[St.id] = { c: Math.max(0, Math.min(St.ch.length - 1, n(s.c, 0))), st: [0, 1, 2].includes(s.st) ? s.st : 0, b: Math.max(0, n(s.b, 0)), n: Math.max(0, n(s.n, 0)), d: Math.max(0, n(s.d, 0)), f: s.f ? 1 : 0 };
    }
    return out;
  }
  window.STORY = { page, bind, sub, badge, clean, made, ev, chat, outBtn, done, holiStrip, bindHoli, dishIcon, resetRead: () => { reading = null; }, STORIES, RD_TIER };
})();
