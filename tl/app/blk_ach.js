/* ───── 成就 ───── */
const 成就類 = ['規律','有效量','紀錄品質','多面向進步','長期結果'];
// 難度七級：灰 → 白 → 綠 → 藍 → 紫 → 橘 → 紅
const 成就級 = [
  { n:'入門', c:'#8f8d88', fg:'#ffffff' }, { n:'普通', c:'#f4f3ef', fg:'#4a4945' }, { n:'進階', c:'#1D9E75', fg:'#ffffff' },
  { n:'精良', c:'#2F7FD0', fg:'#ffffff' }, { n:'史詩', c:'#7F5FD0', fg:'#ffffff' }, { n:'傳說', c:'#E07B24', fg:'#ffffff' }, { n:'神話', c:'#D33F3F', fg:'#ffffff' } ];
// 每個成就一個專屬線條圖示（40×40）
const 成就圖 = {
  foot:'<path d="M15 9c3 0 4 4 4 8s-2 6-4 6-4-2-4-6 1-8 4-8zM14 25h4v3a2 2 0 0 1-4 0zM25 15c3 0 4 4 4 8s-2 6-4 6-4-2-4-6 1-8 4-8zM24 31h4v2a2 2 0 0 1-4 0z"/>',
  pencil:'<path d="M12 28l2-6 13-13 4 4-13 13zM14 22l4 4M24 12l4 4M12 28l-1 3 3-1"/>',
  dumbbell:'<path d="M9 16v8M13 13v14M27 13v14M31 16v8M13 20h14"/>',
  trophy:'<path d="M14 9h12v6a6 6 0 0 1-12 0zM14 11h-4a4 4 0 0 0 4 6M26 11h4a4 4 0 0 1-4 6M20 21v5M15 31h10M17 26h6v5h-6z"/>',
  chain:'<path d="M17 23l6-6M14 20l-3 3a4 4 0 0 0 6 6l3-3M26 20l3-3a4 4 0 0 0-6-6l-3 3"/>',
  checklist:'<path d="M12 9h16v23H12zM16 7h8v4h-8zM15 18l2 2 4-4M15 26l2 2 4-4M23 19h3M23 27h3"/>',
  plates:'<path d="M10 14a10 4 0 1 0 20 0a10 4 0 1 0-20 0M10 14v5a10 4 0 0 0 20 0v-5M10 19v5a10 4 0 0 0 20 0v-5"/>',
  gem:'<path d="M12 15l4-5h8l4 5-8 15zM12 15h16M16 10l4 5 4-5M20 15v15"/>',
  target:'<path d="M20 9a11 11 0 1 0 0.01 0zM20 14a6 6 0 1 0 0.01 0zM20 19a1 1 0 1 0 0.01 0zM29 11l-8 8M26 9l3 2 2 3"/>',
  delta:'<path d="M20 9l11 20H9zM20 9v20M14.5 19l5.5 10 5.5-10"/>',
  watch:'<path d="M20 13a9 9 0 1 0 0.01 0zM20 17v5l3 2M17 9h6M20 9v4"/>',
  stairs:'<path d="M9 31h6v-6h6v-6h6v-6h4M24 9h7v7"/>',
  flame:'<path d="M20 9c2 5 8 8 8 15a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 5 3 5-1-5 0-9 1-12z"/>',
  calendar:'<path d="M10 12h20v19H10zM10 17h20M15 9v5M25 9v5M14 24l4 3 7-7"/>',
  ledger:'<path d="M11 9h15l3 3v19H11zM15 15h10M15 20h10M15 25h6M11 9v22"/>',
  arrows3:'<path d="M12 30V18M9 21l3-3 3 3M20 30V12M17 15l3-3 3 3M28 30V20M25 23l3-3 3 3"/>',
  figure:'<path d="M20 8a3 3 0 1 0 0.01 0zM12 15h16M20 15v8M20 23l-5 9M20 23l5 9M12 15l-2 6M28 15l2 6"/>',
  horseshoe:'<path d="M13 31V19a7 7 0 0 1 14 0v12M13 31h4M23 31h4M17 31V19a3 3 0 0 1 6 0v12"/>',
  scale:'<path d="M20 9v22M13 31h14M11 13h18M11 13l-3 8h6zM29 13l-3 8h6zM20 9a1.5 1.5 0 1 0 0.01 0z"/>',
  wall:'<path d="M9 12h22v18H9zM9 18h22M9 24h22M15 12v6M25 12v6M20 18v6M14 24v6M26 24v6M22 15l4 4-5 3 6 4"/>',
  hourglass:'<path d="M12 9h16M12 31h16M14 9c0 7 12 7 12 11s-12 4-12 11M26 9c0 7-12 7-12 11"/>',
  star:'<path d="M20 8l3.5 7.5 8 1-6 5.5 1.5 8L20 26l-7 4 1.5-8-6-5.5 8-1z"/>',
  sprout:'<path d="M20 31V18M20 22c-6 0-9-4-9-9 6 0 9 4 9 9M20 18c0-6 4-9 9-9 0 6-4 9-9 9M13 31h14"/>',
  mountain:'<path d="M8 31l9-14 5 7 3-4 7 11zM17 17V9l6 2-6 2"/>',
  tree:'<path d="M20 31v-7M14 31h12M20 8l7 9h-4l5 7H12l5-7h-4z"/>',
  medal:'<path d="M15 8l3 8M25 8l-3 8M20 17a7 7 0 1 0 0.01 0zM20 20v8M17 23h6"/>',
  crown:'<path d="M9 28l2-14 6 6 3-9 3 9 6-6 2 14zM9 31h22"/>',
  sun:'<path d="M20 15a5 5 0 1 0 0.01 0zM20 8v3M20 29v3M8 20h3M29 20h3M11.5 11.5l2 2M26.5 26.5l2 2M11.5 28.5l2-2M26.5 13.5l2-2"/>',
};
function achCtx() {
  const days = {}, weeks = {}, months = {};
  S.logs.forEach(l => { days[l.date] = 1; });
  Object.keys(days).forEach(d => { const w = weekStart(d); weeks[w] = (weeks[w] || 0) + 1; const m = d.slice(0, 7); months[m] = (months[m] || 0) + 1; });
  // 每週各部位硬組
  const wp = {};
  S.logs.forEach(l => { if (l.hard !== '是' && l.hard !== '可能') return; const w = weekStart(l.date); const o = wp[w] = wp[w] || {}; Object.entries(partsOf(l.ex)).forEach(([p, x]) => o[p] = (o[p] || 0) + x); });
  // 連續幾週每週至少 2 練
  let run = 0, best = 0;
  const ws = Object.keys(weeks).sort();
  if (ws.length) for (let w = ws[0]; w <= weekStart(today()); w = addDays(w, 7)) { if ((weeks[w] || 0) >= 2) { run++; best = Math.max(best, run); } else if (w !== weekStart(today())) run = 0; }
  // 進步面向
  const dims = new Set(); let multiDay = false, breakStuck = false;
  const dayGain = {};
  const keys = new Set(S.logs.filter(l => l.type === '正式').map(key));
  keys.forEach(k => {
    const ss = sessOf(k); let wasStuck = false;
    ss.forEach((s, i) => {
      const g = gains(s, ss.slice(0, i));
      g.forEach(x => dims.add(x[0]));
      if (g.length) { dayGain[s.date] = (dayGain[s.date] || 0) + 1; if (wasStuck) breakStuck = true; wasStuck = false; }
      else if (i >= 2 && !wasStuck) { const l3 = ss.slice(i - 2, i + 1); if (daysBetween(l3[0].date, s.date) >= 10 && daysBetween(l3[0].date, s.date) <= 42 && l3.every(x => gains(x, ss.slice(0, ss.indexOf(x))).length === 0)) wasStuck = true; }
    });
  });
  multiDay = Object.values(dayGain).some(n => n >= 3);
  // 季度推進
  const t = today(), q1 = addDays(t, -90), q0 = addDays(t, -180);
  let quarter = false;
  keys.forEach(k => { const L = S.logs.filter(l => key(l) === k && l.e1 && l.q !== '借力'); const a = Math.max(0, ...L.filter(l => l.date > q1).map(l => l.e1)), b = Math.max(0, ...L.filter(l => l.date > q0 && l.date <= q1).map(l => l.e1)); if (a && b && a >= b * 1.1) quarter = true; });
  // InBody
  const smm = S.body.filter(b => b.smm != null).map(b => b.smm);
  let up1 = false, up2 = false; for (let i = 1; i < smm.length; i++) { if (smm[i] - smm[i - 1] >= 0.3) { up1 = true; if (i >= 2 && smm[i - 1] - smm[i - 2] >= 0.3) up2 = true; } }
  const sessF = {}; S.logs.forEach(l => { if (l.type === '正式') { const o = sessF[l.date] = sessF[l.date] || { n:0, rir:0 }; o.n++; if (l.rir != null) o.rir++; } });
  return { days, weeks, months, wp, best, dims, multiDay, breakStuck, quarter, up1, up2, sessF };
}
const 群 = { '胸':['胸'], '背':['背'], '肩':['前三角','側三角','後三角'], '手臂':['二頭','三頭','前臂'], '腿':['股四頭','腿後','臀','小腿'] };
// [編號, 類別, 名稱, 條件說明, 判斷, 難度(0-6), 圖示]
const 成就表 = [
  ['r1','規律','第一步','記錄第一次訓練', c => Object.keys(c.days).length > 0, 0, 'foot'],
  ['q0','紀錄品質','誠實開始','第一次替正式組填「還能做」', c => S.logs.some(l => l.type === '正式' && l.rir != null), 0, 'pencil'],
  ['v0','有效量','第一組硬組','完成第一組確定的硬組', c => S.logs.some(l => l.hard === '是'), 0, 'dumbbell'],
  ['p1','多面向進步','第一次破紀錄','任何動作破一次紀錄', c => S.logs.some(l => l.pr), 0, 'trophy'],
  ['r2','規律','四週不斷','連續 4 週，每週至少練 2 天', c => c.best >= 4, 1, 'chain'],
  ['q2','紀錄品質','全部填好','一次訓練 8 組以上正式組，每組都填了「還能做」', c => Object.values(c.sessF).some(o => o.n >= 8 && o.rir === o.n), 1, 'checklist'],
  ['v1','有效量','單次十五','一次訓練做滿 15 組確定的硬組', c => Object.keys(c.days).some(d => S.logs.filter(l => l.date === d && l.hard === '是').length >= 15), 1, 'plates'],
  ['q5','紀錄品質','品質意識','累積 10 組有標動作品質', c => S.logs.filter(l => l.q).length >= 10, 1, 'gem'],
  ['v2','有效量','部位十組','某個部位一週累積 10 組硬組', c => Object.values(c.wp).some(o => Object.values(o).some(n => n >= 10)), 2, 'target'],
  ['v3','有效量','三角全開','同一週前、側、後三角都各有 4 組硬組', c => Object.values(c.wp).some(o => ['前三角','側三角','後三角'].every(p => (o[p] || 0) >= 4)), 2, 'delta'],
  ['q4','紀錄品質','休息有數','累積 50 組有記到實際休息時間', c => S.logs.filter(l => l.rest != null).length >= 50, 2, 'watch'],
  ['p3','多面向進步','一日三進','一次訓練有 3 個動作比以前進步', c => c.multiDay, 2, 'stairs'],
  ['r5','規律','月練十二','一個月練滿 12 天', c => Object.values(c.months).some(n => n >= 12), 3, 'flame'],
  ['r3','規律','一季穩定','連續 12 週，每週至少練 2 天', c => c.best >= 12, 3, 'calendar'],
  ['q1','紀錄品質','誠實記錄','累積 100 組正式組有填「還能做」', c => S.logs.filter(l => l.type === '正式' && l.rir != null).length >= 100, 3, 'ledger'],
  ['p2','多面向進步','次數推進','同重量多做幾下，累積 10 次', c => S.logs.filter(l => l.pr && l.pr.kind === 'rep').length >= 10, 3, 'arrows3'],
  ['v4','有效量','全身到位','同一週胸、背、肩、手臂、腿都各有 6 組硬組', c => Object.values(c.wp).some(o => Object.values(群).every(ps => ps.reduce((a, p) => a + (o[p] || 0), 0) >= 6)), 4, 'figure'],
  ['v5','有效量','三頭追上','一週的三頭硬組不少於二頭，而且至少 6 組', c => Object.values(c.wp).some(o => (o['三頭'] || 0) >= 6 && (o['三頭'] || 0) >= (o['二頭'] || 0)), 4, 'horseshoe'],
  ['q3','紀錄品質','校準十次','完成 10 次校準', c => S.logs.filter(l => l.cal != null).length >= 10, 4, 'scale'],
  ['p4','多面向進步','突破停滯','一個停滯的動作重新進步', c => c.breakStuck, 4, 'wall'],
  ['r4','規律','半年如一','連續 26 週，每週至少練 2 天', c => c.best >= 26, 5, 'hourglass'],
  ['p5','多面向進步','五種進步','累積出現過 5 種不同面向的進步', c => c.dims.size >= 5, 5, 'star'],
  ['l1','長期結果','真實成長','InBody 骨骼肌比上次多 0.3 公斤以上', c => c.up1, 5, 'sprout'],
  ['l3','長期結果','季度推進','某個動作近 3 個月的推估極限比前 3 個月高 10%', c => c.quarter, 5, 'mountain'],
  ['l2','長期結果','連兩次成長','連續兩次 InBody 骨骼肌都增加', c => c.up2, 6, 'tree'],
  ['l4','長期結果','百日訓練','累積 100 天訓練紀錄', c => Object.keys(c.days).length >= 100, 6, 'medal'],
  ['l5','長期結果','千組硬組','累積 1000 組確定的硬組', c => S.logs.filter(l => l.hard === '是').length >= 1000, 6, 'crown'],
  ['r6','規律','一年如一','連續 52 週，每週至少練 2 天', c => c.best >= 52, 6, 'sun'],
];
// 成就判斷很花時間：紀錄沒變就用上次的結果
let _achCache = null;
function achUnlocked() { const k = S.ver + '|' + S.body.length + '|' + today(); if (_achCache && _achCache.k === k) return _achCache.u; const c = achCtx(); const u = new Set(成就表.filter(a => { try { return a[4](c); } catch (e) { return false; } }).map(a => a[0])); _achCache = { k, u }; return u; }
function achSeen() { return new Set((S.settings['已看成就'] || '').split(',').filter(Boolean)); }
function saveSeen(set) { const v = [...set].join(','); S.settings['已看成就'] = v; sendQ('api_saveSetting', ['已看成就', v], '已看成就'); }
function badge(a, locked, big) {
  const s = big ? 64 : 48;
  if (locked) return `<svg viewBox="0 0 40 40" width="${s}" height="${s}" class="badge"><circle cx="20" cy="20" r="18" fill="none" stroke="var(--tx3)" stroke-width="1.2" stroke-dasharray="3 3"/><text x="20" y="25" text-anchor="middle" font-size="14" fill="var(--tx3)">?</text></svg>`;
  const t = 成就級[a[5]];
  return `<svg viewBox="0 0 40 40" width="${s}" height="${s}" class="badge"><circle cx="20" cy="20" r="18.5" fill="${t.c}" stroke="${a[5] === 1 ? '#bdbab3' : t.c}" stroke-width="1.2"/><g fill="none" stroke="${t.fg}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${成就圖[a[6]]}</g></svg>`;
}
function tierTag(a) { const t = 成就級[a[5]]; return `<span class="tier" style="background:${t.c};color:${t.fg};${a[5] === 1 ? 'border:1px solid #bdbab3;' : ''}">${t.n}</span>`; }
function vAch() {
  const u = achUnlocked();
  let h = `<h1>成就</h1><div class="sub">已解鎖 ${u.size} / ${成就表.length}　顏色代表難度：${成就級.map((t, i) => `<span class="tdot" style="background:${t.c};${i === 1 ? 'border:1px solid #bdbab3;' : ''}"></span>`).join('')}</div>`;
  成就類.forEach(cat => {
    const L = 成就表.filter(a => a[1] === cat).sort((x, y) => x[5] - y[5]);
    h += `<div class="sec">${cat}　${L.filter(a => u.has(a[0])).length}/${L.length}</div><div class="achgrid">${L.map(a => { const on = u.has(a[0]); return `<div class="ach ${on ? '' : 'off'}">${badge(a, !on)}<div class="sp"><b>${on ? a[2] : '？？？'}</b> ${tierTag(a)}<div class="sub">${a[3]}</div></div></div>`; }).join('')}</div>`;
  });
  return h;
}
function newAchHTML(ids) {
  if (!ids.length) return '';
  return `<div class="card"><h2>解鎖成就</h2>${ids.map((id, i) => { const a = 成就表.find(x => x[0] === id); return `<div class="ach pop" style="animation-delay:${0.25 + i * 0.35}s">${badge(a, false, true)}<div class="sp"><b>${a[2]}</b> ${tierTag(a)}<div class="sub">${a[3]}</div></div></div>`; }).join('')}</div>`;
}
