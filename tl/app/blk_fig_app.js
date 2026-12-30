/* ───── 人物 ───── */
const 部位區 = p => ['二頭','三頭','前臂'].includes(p) ? 'arms' : ['股四頭','腿後','臀','小腿'].includes(p) ? 'legs' : 'trunk';
const 區名 = { arms:'手臂', trunk:'軀幹', legs:'腿' };
function segPct(a, b, z) {
  const val = x => z === 'arms' ? (x.la != null && x.ra != null ? x.la + x.ra : null) : z === 'legs' ? (x.ll != null && x.rl != null ? x.ll + x.rl : null) : z === 'trunk' ? x.trunk : x.smm;
  let va = val(a), vb = val(b);
  if (va == null || vb == null) { va = a.smm; vb = b.smm; }
  return va && vb ? (vb - va) / va * 100 : null;
}
// 深淺＝近 4 週真實硬組；厚度＝遊戲化成長點數（比現實快），InBody 進來時校正
function figState() {
  const st = S.settings, t = today();
  const start = st['人物起算日'] || t, base = Number(st['人物底子'] || 0.3), keep = Number(st['人物保留比例'] || 0.5), K = 100;
  // 成長強度：設定裡手動調，重訓、跑步分開
  const gW = Number(st['人物成長倍率'] || 1), gR = st['跑步成長倍率'] == null || st['跑步成長倍率'] === '' ? 1 : Number(st['跑步成長倍率']);
  const daily = {}, four = {};
  部位.forEach(p => four[p] = 0);
  // 跑步：每公里讓腿小幅成長（大約 10 公里 ≈ 股四頭 1 組）
  const 跑步比例 = { '股四頭':0.1, '小腿':0.1, '臀':0.05, '腿後':0.04 };
  S.logs.forEach(l => {
    if (l.type === '有氧') {
      if (!l.w) return;
      if (l.date > addDays(t, -28)) Object.entries(跑步比例).forEach(([p, w]) => four[p] += w * l.w);
      if (l.date < start) return;
      const d = daily[l.date] = daily[l.date] || {};
      Object.entries(跑步比例).forEach(([p, w]) => d[p] = (d[p] || 0) + w * l.w * gR);
      return;
    }
    if (l.hard !== '是' && l.hard !== '可能') return;
    const m = l.hard === '是' ? 1 : 0.6, pp = partsOf(l.ex);
    if (l.date > addDays(t, -28)) Object.entries(pp).forEach(([p, w]) => { if (four[p] != null) four[p] += w * m; });
    if (l.date < start) return;
    const d = daily[l.date] = daily[l.date] || {};
    Object.entries(pp).forEach(([p, w]) => d[p] = (d[p] || 0) + w * m * gW);
  });
  const pts = {}, anchor = {}, lastT = {}, red = {};
  部位.forEach(p => { pts[p] = 0; anchor[p] = 0; red[p] = []; });
  let prevB = S.body.filter(b => b.date < start).pop() || null, note = null, i = 0;
  for (let d = start; d <= t; d = addDays(d, 1), i++) {
    const dp = daily[d] || {};
    部位.forEach(p => { if (dp[p]) { pts[p] += dp[p]; lastT[p] = d; } });
    if (i % 7 === 6) 部位.forEach(p => { if (lastT[p] && daysBetween(lastT[p], d) > 28) pts[p] *= 0.97; });
    S.body.filter(b => b.date === d && d >= start).forEach(b => {
      const res = {};
      ['arms','trunk','legs'].forEach(z => res[z] = prevB ? segPct(prevB, b, z) : null);
      部位.forEach(p => {
        const up = res[部位區(p)] != null && res[部位區(p)] > 1;
        const cut = up ? 0 : Math.max(0, pts[p] - anchor[p]) * (1 - keep);
        if (cut > 0) red[p].push({ left:10, per:cut / 10 });
        anchor[p] = pts[p] - cut;
      });
      note = { date:b.date, res };
      prevB = b;
    });
    部位.forEach(p => { red[p] = red[p].filter(r => { pts[p] = Math.max(0, pts[p] - r.per); r.left--; return r.left > 0; }); });
  }
  const level = {}, lv = {}, shade = {};
  部位.forEach(p => {
    level[p] = base + (1 - base) * (1 - Math.exp(-pts[p] / K));
    lv[p] = 1 + Math.floor(Math.sqrt(pts[p] / 5));
    shade[p] = r1(four[p] / 4);
  });
  const avg = 部位.reduce((a, p) => a + level[p], 0) / 部位.length;
  const calibrating = 部位.some(p => red[p].length);
  return { level, lv, shade, avg, note, calibrating, keep, start };
}

/* ───── 3D 人物（three.js＋模型資料 Model） ───── */
const F3 = (() => {
  let st = null, loading = null, failed = false, need = true, dataKey = '';
  let pulse = null;
  const demoMini = {};   // 這次打開 App 已經縮起來的動作示範（動作名稱 → true）
  const demoOn = name => S.settings['動作示範'] !== '否' && !!demoKind(name);
  let mode = 'body', motion = '站立', yaw = 0, pitch = 0.05, va = null, focus = null, lastScr = '';
  const FULL = { tx:0, ty:0.3, tz:0, d:48 };
  let view = { ...FULL };
  const PARTS = 部位;
  // 動作頁特寫：每個部位面向鏡頭的角度；手腳只看靠鏡頭那一邊
  const VIEW = { '胸':[0,0], '腹':[0,0], '前三角':[0.55,1], '側三角':[1.45,1], '後三角':[2.5,1], '二頭':[0.45,1], '三頭':[2.6,1], '前臂':[0.5,1],
                 '背':[Math.PI,0], '臀':[Math.PI,0], '腿後':[Math.PI,0], '股四頭':[0.25,0], '小腿':[Math.PI - 0.3,0] };
  function ensure() {
    if (st || loading || failed) return;
    if (!window.DecompressionStream) { failed = true; LP.finish(); return; }
    // three.js（頁面一開就在下載）和模型（MD：手機有存就直接用）都好了才建人物
    const paintNow = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));   // 先讓「建立 3D 人物」的字畫出來，建人物時畫面會停一下
    loading = Promise.all([window.__three, MD.load()]).then(paintNow).then(() => FIG3D.load()).then(D => {
      const canvas = document.createElement('canvas'); canvas.className = 'f3cv';
      const r = new THREE.WebGLRenderer({ canvas, antialias:true });
      r.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));   // 1.5 倍解析度：看起來差不多，iPhone 比較不熱、不耗電
      const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 1, 200);
      const F = FIG3D.build(D, THREE); scene.add(F.group);
      st = { D, r, scene, cam, F, canvas, box:F.bbox(PARTS, 0) };
      theme(); bind(canvas); dataKey = ''; LP.step('build'); mount(); requestAnimationFrame(loop);
    }).catch(e => { failed = true; loading = null; LP.finish(); console.error(e); mount(); });
  }
  function theme() {
    if (!st) return;
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    st.F.setSkin(S.settings['人物皮膚'] || '基礎', dark, S.settings['肌纖維'] !== '否');
    st.r.setClearColor(new THREE.Color(getComputedStyle(document.body).getPropertyValue('--card').trim() || '#fff'));
    need = true;
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener && matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  // 操作：一指左右拖＝旋轉、上下拖＝俯仰；兩指捏合＝放大縮小（同時可以拖著移動）；電腦用滾輪放大；點兩下回原本的大小
  function bind(cv) {
    let drag = null, last = 0, pin = null; const pts = new Map();
    const perPx = () => 2 * view.d * Math.tan(st.cam.fov * Math.PI / 360) / (cv.clientHeight || 1);   // 畫面上 1 px 等於幾個單位
    const pan = (dx, dy) => { view.tx += dx * Math.cos(yaw); view.tz -= dx * Math.sin(yaw); view.ty += dy; clampView(); };   // dx：往畫面右邊、dy：往上
    const zoomed = () => mode === 'body' && view.d < FULL.d * 0.85;
    // 以畫面上某一點為中心縮放（那一點不動）
    function zoomAt(px, py, d) {
      const r = cv.getBoundingClientRect(), k = perPx(), ox = (px - r.left - r.width / 2) * k, oy = (r.top + r.height / 2 - py) * k;
      const nd = Math.max(8, Math.min(70, d)), f = 1 - nd / view.d; view.d = nd; pan(ox * f, oy * f); need = true;
    }
    cv.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, { x:e.clientX, y:e.clientY }); cv.setPointerCapture(e.pointerId); va = null;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pin = { dist:Math.hypot(a.x - b.x, a.y - b.y) || 1, d:view.d, mx:(a.x + b.x) / 2, my:(a.y + b.y) / 2 }; drag = null; return; }
      drag = { x:e.clientX, y:e.clientY, yaw, pitch, ty:view.ty, sy:window.scrollY, lock:null };
      const t = Date.now(); if (t - last < 300) goView(mode === 'focus' && focus ? focus.v : FULL, mode === 'focus' && focus ? focus.yaw : 0, 0.05); last = t;
    });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
      if (pin && pts.size >= 2) { const [a, b] = [...pts.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, k = perPx();
        pan(-(mx - pin.mx) * k, (my - pin.my) * k); pin.mx = mx; pin.my = my;
        zoomAt(mx, my, pin.d * pin.dist / (Math.hypot(a.x - b.x, a.y - b.y) || 1)); return; }
      if (!drag) return;
      // 一指：先看手指往哪個方向走，左右＝轉身；上下＝放大時移動人物、沒放大時捲動整頁
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.lock) { if (Math.hypot(dx, dy) < 8) return; drag.lock = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'; }
      // 記組頁的小人物（focus）方向跟主畫面相反：手指往右，鏡頭往右繞（使用者回報原本反了）
      if (drag.lock === 'h') { yaw = drag.yaw + (mode === 'focus' ? 1 : -1) * dx * 0.012; need = true; return; }
      if (zoomed()) { view.ty = drag.ty + dy * perPx(); clampView(); va = null; need = true; }
      else window.scrollTo(0, drag.sy - dy);
    });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pin = null; if (!pts.size) drag = null;
      else if (pts.size === 1) { const p = [...pts.values()][0]; drag = { x:p.x, y:p.y, yaw, pitch }; } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, view.d * Math.exp(e.deltaY * 0.0015)); }, { passive:false });
  }
  // 放大後移動不能把人物拖出畫面：看的位置限制在身體範圍內
  function clampView() {
    const b = st && st.box; if (!b) return;
    const lim = (v, a, lo, hi) => Math.max(b.mn[a] - lo, Math.min(b.mx[a] + hi, v));
    view.tx = lim(view.tx, 0, 1, 1); view.tz = lim(view.tz, 2, 1, 1); view.ty = lim(view.ty, 1, 0, 3);   // 往上留頭的空間，往下到腳踝
  }
  function goView(v, y, p) { va = { a:{ ...view }, b:v, ya:yaw, yb:y, pa:pitch, pb:p, t0:performance.now() }; need = true; }
  function place() {
    if (va) {
      const k = Math.min(1, (performance.now() - va.t0) / 600), e = 1 - Math.pow(1 - k, 3);
      for (const key of ['tx','ty','tz','d']) view[key] = va.a[key] + (va.b[key] - va.a[key]) * e;
      yaw = va.ya + (va.yb - va.ya) * e; pitch = va.pa + (va.pb - va.pa) * e;
      if (k >= 1) va = null; else need = true;
    }
    const d = view.d, c = st.cam;
    c.position.set(view.tx + Math.sin(yaw) * Math.cos(pitch) * d, view.ty + Math.sin(pitch) * d, view.tz + Math.cos(yaw) * Math.cos(pitch) * d);
    c.lookAt(view.tx, view.ty, view.tz);
  }
  let lastT = 0, cost = 5, slow = false;   // cost＝畫一格示範平均要幾毫秒
  function loop(now) {
    requestAnimationFrame(loop);
    if (!st || !st.canvas.isConnected || document.hidden) return;
    // 走路、跑步每秒 30 格；動作示範每秒 60 格（手機算不過來就自動退回 30）；手指拖動時照樣每格都畫
    const isDemo = mode === 'focus' && focus && focus.demo;
    if (!need && now - lastT < (isDemo && !slow ? 12 : 31)) return;
    lastT = now; const c0 = performance.now();
    if (st.F.tick(now)) need = true;
    if (mode === 'focus' && focus && focus.demo && FIG3D.DEMO.times && now - focus.t0 > FIG3D.DEMO.times * ((st.F.demoT && st.F.demoT.period) || FIG3D.DEMO.tempo.reduce((a, b) => a + b, 0)) * 1000 + 400) demoFold(focus.name);
    if (pulse) {                                   // 存完一組：練到的肌肉鼓一下
      const k = (now - pulse.t0) / 1100;   // 鼓兩下：先大後小（像心跳／充血）
      const g = pulse.g0.slice(); if (k < 1) g[pulse.i] += k < 0.45 ? 0.34 * Math.sin(Math.PI * k / 0.45) : 0.2 * Math.sin(Math.PI * (k - 0.45) / 0.55);
      st.F.U.grow.value = g; if (k >= 1) pulse = null; need = true;
    }
    if (need) { need = false; place(); st.r.render(st.scene, st.cam); if (isDemo) cost += (Math.min(40, performance.now() - c0) - cost) * 0.05; if (cost > 13) slow = true; else if (cost < 9) slow = false; }
  }
  // 把資料（成長等級、近 4 週硬組）套到人物
  function applyData(force) {
    if (!st) return;
    const key = S.logs.length + '|' + S.body.length + '|' + (S.settings['人物起算日'] || '') + '|' + (S.settings['人物底子'] || '') + '|' + (S.settings['人物保留比例'] || '') + '|' + today();
    if (key === dataKey && !force) return; dataKey = key;
    const FS = figState();
    st.F.setLevels(PARTS.map(p => FS.level[p]));
    st._shade = PARTS.map(p => Math.min(1, FS.shade[p] / 12));
    if (mode === 'body') st.F.U.shade.value = st._shade;
    need = true;
  }
  // render() 之後呼叫：找畫面上的位置，把畫布放進去
  function mount() {
    const prev = lastScr; lastScr = S.screen;
    const slot = document.querySelector('.f3slot');
    if (!slot) return;
    if (failed) { slot.innerHTML = '<div class="sub" style="padding:40px 10px;text-align:center">人物需要網路才能載入，連上網路後重新整理就會出現</div>'; return; }
    if (!st) { slot.innerHTML = LP.html(); LP.paint(); ensure(); return; }
    // 動作示範一直播（v6.24，FIG_DEMO.times＝0），按「收起」才縮：縮起來時只留一條「看動作示範」，點了再打開重播
    const dm = slot.dataset.mode === 'focus' && demoOn(slot.dataset.ex);
    slot.classList.toggle('mini', !!(dm && demoMini[slot.dataset.ex]));
    if (dm && demoMini[slot.dataset.ex]) { slot.innerHTML = `<button class="f3open" data-a="demoOpen" data-v="${esc(slot.dataset.ex)}">▶ 看動作示範</button>`; if (mode === 'focus') { st.F.snap('站立'); mode = 'mini'; focus = null; } return; }
    slot.innerHTML = ''; slot.appendChild(st.canvas);
    if (dm) slot.insertAdjacentHTML('beforeend', `<button class="f3x" data-a="demoClose" data-v="${esc(slot.dataset.ex)}">收起</button>`);
    const w = slot.clientWidth, h = slot.clientHeight; st.r.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix();
    applyData();
    const m = slot.dataset.mode;
    if (m === 'focus') setFocus(slot.dataset.ex);
    else if (mode !== 'body') { mode = 'body'; focus = null; st.F.U.shade.value = st._shade; if (motion !== '站立' || st.F.playing) st.F.setPose(motion);   // 從記組頁回來：動作示範停掉、回站姿
      goView(FULL, 0, 0.05); }
    else if (prev !== S.screen) { view = { ...FULL }; yaw = 0; pitch = 0.05; va = null; }   // 從別頁回主畫面：回到原本大小
    need = true;
  }
  // 動作示範：動作名稱有關鍵字就用對應的模板（由上往下第一個符合的），沒有就看主要部位；有氧播跑步／走路
  const DEMO_KEY = [
    [/反向腕彎舉/, '反向腕彎舉'], [/腕彎舉/, '腕彎舉'], [/握力|前臂訓練/, '握力'],
    [/腿彎舉/, n => /俯臥|趴/.test(n) ? '俯臥腿彎舉' : '坐姿腿彎舉'],
    [/槌|錘/, '槌式彎舉'], [/上斜.*彎舉/, '上斜彎舉'], [/牧師|集中|機械二頭/, '牧師椅彎舉'], [/貝氏/, '貝氏彎舉'], [/滑輪.*彎舉|繩索.*彎舉/, '滑輪彎舉'], [/槓.*彎舉/, '槓鈴彎舉'], [/彎舉/, '彎舉'],
    [/過頭|頸後/, n => /滑輪|繩索/.test(n) ? '滑輪過頭三頭' : /三頭/.test(n) ? '過頭三頭' : '啞鈴肩推'],
    [/仰臥三頭|碎顱/, '仰臥三頭'], [/三頭屈伸|三頭後踢|俯身臂屈伸/, '三頭後踢'], [/單手.*下壓/, '單手下壓'], [/下壓/, '三頭下壓'],
    [/窄握/, n => /啞鈴/.test(n) ? '啞鈴窄推' : '窄推'], [/機械雙槓/, '機械雙槓'], [/雙槓/, '雙槓'],
    [/山羊挺身|背伸/, '山羊挺身'], [/伏地挺身|俯地挺身/, '伏地挺身'], [/內旋/, '站姿夾胸'],
    [/上斜反向飛鳥|俯身.*飛鳥/, '俯身反向飛鳥'], [/機械反向飛鳥/, '機械反向飛鳥'], [/後三角|反向飛鳥/, '滑輪反向飛鳥'], [/面拉/, '面拉'], [/呂小軍/, '呂小軍飛鳥'],
    [/滑輪.*飛鳥|繩索.*飛鳥|夾胸/, '滑輪飛鳥'], [/上斜.*飛鳥/, '上斜飛鳥'], [/啞鈴飛鳥/, '啞鈴飛鳥'], [/飛鳥|蝴蝶/, '機械飛鳥'],
    [/腿部推舉|腿推|倒蹬/, '腿推'],
    [/阿諾/, '阿諾肩推'], [/軍式/, '軍式推舉'], [/史密斯肩推/, '史密斯肩推'], [/機械.*肩|肩部推舉/, '機械肩推'], [/肩推|推舉/, '啞鈴肩推'],
    [/機械.*臥推|機械.*推胸|推胸機/, n => /上斜/.test(n) ? '機械上斜推' : '機械推胸'],
    [/上斜.*推/, n => /啞鈴/.test(n) ? '上斜啞鈴推' : '上斜推'], [/下斜.*推/, '下斜推'], [/啞鈴.*臥推/, '啞鈴臥推'], [/臥推|推胸/, '臥推'],
    [/側平舉/, n => /滑輪|繩索/.test(n) ? '滑輪側平舉' : /機械/.test(n) ? '機械側平舉' : /坐姿/.test(n) ? '坐姿側平舉' : '側平舉'],
    [/前平舉|前舉/, n => /槓片/.test(n) ? '槓片前平舉' : '前平舉'],
    [/直立划船|直立上拉/, '直立划船'], [/聳肩/, '聳肩'],
    [/直臂下拉/, '直臂下拉'], [/反手引體/, '反手引體'], [/引體/, '引體向上'], [/站姿.*下拉/, '站姿下拉'], [/下拉/, '下拉'],
    [/坐姿.*划船|機械.*划船|滑輪.*划船|繩索.*划船/, '坐姿划船'], [/單手.*啞鈴.*划船|單手啞鈴划船/, '單手划船'], [/啞鈴.*划船/, '啞鈴划船'], [/划船|T槓/, '槓鈴划船'],
    [/前蹲/, '前蹲舉'], [/高腳杯/, '高腳杯深蹲'], [/哈克/, '哈克深蹲'], [/跨步|弓箭|分腿|保加利亞|登階/, '跨步蹲'], [/股四頭屈伸|腿伸/, '腿伸'], [/蹲/, '深蹲'],
    [/相撲/, '相撲硬舉'], [/羅馬尼亞|RDL|早安|直腿硬舉/, n => /啞鈴/.test(n) ? '啞鈴羅馬尼亞' : '羅馬尼亞硬舉'], [/硬舉/, '硬舉'], [/臀推|臀橋|橋/, '臀推'],
    [/後踢/, '腿後踢'], [/外展/, '腿外展'], [/內收/, '腿內收'],
    [/坐姿提踵/, '坐姿提踵'], [/提踵/, '提踵'],
    [/單槓抬腿|懸垂.*抬腿|吊.*抬腿/, '單槓抬腿'], [/抬腿/, '撐體抬腿'], [/腳踏車/, '空中腳踏車'], [/轉體/, '轉體'], [/健腹輪/, '健腹輪'],
    [/繩索.*捲腹|跪姿捲腹/, '跪姿捲腹'], [/機械.*腹|腹部屈體/, '機械捲腹'], [/槓片屈體|槓片捲腹/, '槓片捲腹'], [/捲腹|卷腹|仰臥起坐|屈體/, '捲腹'], [/棒式|平板支撐/, '棒式']];
  const DEMO_PART = { 胸:'臥推', 背:'下拉', 前三角:'啞鈴肩推', 側三角:'側平舉', 後三角:'機械反向飛鳥', 二頭:'彎舉', 三頭:'三頭下壓', 前臂:'腕彎舉', 腹:'捲腹', 股四頭:'深蹲', 腿後:'羅馬尼亞硬舉', 臀:'臀推', 小腿:'提踵' };
  function demoKind(name) {
    const e = exOf(name);
    if (e.group === '有氧') return /走|健走|爬坡/.test(name) ? '走路' : '跑步';
    for (const [re, k] of DEMO_KEY) if (re.test(name)) return typeof k === 'function' ? k(name) : k;
    return DEMO_PART[e.primary] || null;
  }
  // 動作示範的鏡頭：照模板的角度（cam＝[繞身體轉幾弧度, 俯角]），框住整個動作過程
  function demoView() {
    const DB = st.F.demoBox, DT = st.F.demoT; if (!DB || !DT) return null;
    const yw = DT.cam ? DT.cam[0] : 0, pt = DT.cam ? DT.cam[1] : 0.05, c = [0, 1, 2].map(a => (DB.mn[a] + DB.mx[a]) / 2);
    const ex = Math.abs((DB.mx[0] - DB.mn[0]) * Math.cos(yw)) + Math.abs((DB.mx[2] - DB.mn[2]) * Math.sin(yw));
    const ey = (DB.mx[1] - DB.mn[1]) * Math.cos(pt) + (Math.abs((DB.mx[2] - DB.mn[2]) * Math.cos(yw)) + Math.abs((DB.mx[0] - DB.mn[0]) * Math.sin(yw))) * Math.sin(pt);
    const asp = st.cam.aspect || 1.6, size = Math.max(ey, ex / asp) * 1.1 / (DT.zoom || 1);
    return { v:{ tx:c[0], ty:c[1] + (DT.at || 0), tz:c[2], d:size / (2 * Math.tan(st.cam.fov * Math.PI / 360)) }, yaw:yw, pitch:pt };
  }
  // 測試用：直接播某個模板
  function showDemo(kind, fix) { if (!st) return false; st.F.snap('站立'); if (!st.F.demo(kind, fix)) return false; const dv = demoView(); if (dv) { view = { ...dv.v }; yaw = dv.yaw; pitch = dv.pitch; va = null; } need = true; return true; }
  function setFocus(name) {
    const e = exOf(name), sec = (e.secondary || '').split(',').map(s => s.trim()).filter(Boolean);
    const key = name + '|' + e.primary + '|' + sec.join(',');
    if (mode === 'focus' && focus && focus.key === key) return;
    mode = 'focus'; st.F.snap('站立');
    const dk = S.settings['動作示範'] === '否' ? null : demoKind(name), demoOn = dk && st.F.demo && st.F.demo(dk);
    st.F.U.shade.value = PARTS.map(p => p === e.primary ? 1 : sec.includes(p) ? 0.38 : 0);
    const dv = demoOn && demoView();
    if (dv) { focus = { key, v:dv.v, yaw:dv.yaw, demo:dk, name, t0:performance.now() }; goView(dv.v, dv.yaw, dv.pitch); return; }
    if (demoOn) focus = { key, v:FULL, yaw:0, demo:dk, name, t0:performance.now() };
    const vv = VIEW[e.primary] || [0, 0], bb = st.F.bbox([e.primary], vv[1] ? 1 : 0);
    if (!bb) { focus = { key, v:FULL, yaw:0 }; goView(FULL, 0, 0.05); return; }
    const c = [0, 1, 2].map(a => (bb.mn[a] + bb.mx[a]) / 2), size = Math.max((bb.mx[1] - bb.mn[1]) * 1.7, (bb.mx[0] - bb.mn[0]) * 1.5, 4.2) * (demoOn ? 1.5 : 1);
    const v = { tx:c[0], ty:c[1], tz:c[2], d:size / (2 * Math.tan(st.cam.fov * Math.PI / 360)) };
    focus = { key, v, yaw:vv[0] }; goView(v, vv[0], 0.05);
  }
  // 正回饋：人物上方飄出 +1 硬組、升級提示
  function cheer(msgs, primary, hard) {
    const slot = document.querySelector('.f3slot'); if (!slot) return;
    slot.style.position = 'relative';
    msgs.forEach((m, j) => setTimeout(() => {
      const el = document.createElement('div'); el.className = 'cheer' + (/Lv|破紀錄/.test(m) ? ' lv' : j === 0 && hard ? ' hard' : ''); el.textContent = m;
      if (j) el.style.left = (50 + (j % 2 ? 14 : -14)) + '%';
      slot.appendChild(el); setTimeout(() => el.remove(), 1300);
    }, 250 + j * 420));
    const i = PARTS.indexOf(primary);
    if (st && i >= 0) { pulse = { i, t0:performance.now(), g0:(pulse ? pulse.g0 : st.F.U.grow.value).slice() }; need = true; }
    try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
  }
  // 收起／打開動作示範
  function demoFold(name) { demoMini[name] = true; if (st) st.F.snap('站立'); focus = null; mode = 'mini'; document.querySelectorAll('.f3slot').forEach(sl => { if (sl.dataset.ex === name) { sl.classList.add('mini'); sl.innerHTML = `<button class="f3open" data-a="demoOpen" data-v="${esc(name)}">▶ 看動作示範</button>`; } }); }
  function demoUnfold(name) { delete demoMini[name]; focus = null; mode = 'mini'; }
  function setMotion(m) { motion = m; if (st && mode === 'body') st.F.setPose(m); }
  return { mount, setMotion, applyData, cheer, theme, demoKind, showDemo, demoFold, demoUnfold, demoMini, look:(tx, ty, tz, d, yw, pt) => { view = { tx, ty, tz, d }; yaw = yw; pitch = pt; va = null; need = true; }, get F() { return st && st.F; }, get data() { return st && st.D; }, preload: ensure, get motion() { return motion; }, get failed() { return failed; } };
})();

function figCard() {
  const F = figState();
  const top = 部位.slice().sort((a, b) => F.lv[b] - F.lv[a]);
  let note = '';
  if (F.note && daysBetween(F.note.date, today()) <= 14) {
    const zs = ['arms','trunk','legs'], up = z => F.note.res[z] != null && F.note.res[z] > 1;
    const ups = zs.filter(up).map(z => 區名[z]), downs = zs.filter(z => !up(z)).map(z => 區名[z]);
    const md = F.note.date.slice(5).replace('-', '/');
    const msg = [ups.length ? `${ups.join('、')}真的有長，全部保留` : '', downs.length ? `${downs.join('、')}上次量測後多長的部分保留 ${Math.round(F.keep * 100)}%` : ''].filter(Boolean).join('；');
    note = [F.calibrating ? `${md} InBody 校正中` : `${md} InBody 已校正`, msg];
  }
  return `<div class="card fig-card"><div class="f3slot" data-mode="body"></div>
  <div class="row" style="justify-content:center;gap:6px;margin-top:4px">${['站立','走路','跑步'].map(m => `<button class="chip ${F3.motion === m ? 'on' : ''}" data-a="motion" data-v="${m}">${m}</button>`).join('')}</div>
  ${note ? `<details class="fignote"><summary>${esc(note[0])}・點開看</summary><div class="sub">${esc(note[1])}</div></details>` : ''}
  <details style="margin-top:6px"><summary class="sub">各部位等級與近 4 週硬組</summary><div class="lvgrid">${top.map(p => `<div><span>${p}</span><b>Lv ${F.lv[p]}</b><span class="sub">${F.shade[p]} 組／週</span></div>`).join('')}</div>
  <div class="sub" style="margin-top:6px">深淺＝近 4 週每週硬組（12 組最深）；肌肉大小＝從 ${F.start.replace(/-/g, '/')} 起累積的訓練，會比現實長得快，InBody 進來時校正。左右拖動可以旋轉，兩指捏合（電腦用滾輪）可以放大，點兩下回原本的大小。</div></details></div>`;
}
function miniFig(name) {
  const e = exOf(name);
  if (!e.primary) return '';
  const sec = (e.secondary || '').split(',').map(s => s.trim()).filter(Boolean);
  return `<div class="f3slot focus" data-mode="focus" data-ex="${esc(name)}"></div>
  <div class="sub" style="margin-top:4px"><span class="dot" style="opacity:.72"></span>主要：${esc(e.primary)}${sec.length ? `　<span class="dot" style="opacity:.26"></span>次要：${esc(sec.join('、'))}` : ''}</div>`;
}
