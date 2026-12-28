/* ───── 多面向進步 ───── */
function repsOf(name) {
  const e = exOf(name), big = e.size === '大';
  const s = (e.reps || S.settings[big ? '大動作次數' : '小動作次數'] || (big ? '6-10' : '10-15')).split('-').map(Number);
  return [s[0], s[1] || s[0]];
}
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
// 「輔助」記的是機器幫你扛的重量，越輕越厲害：比較時換算成自己出的力（體重−輔助）
const 是輔助 = l => l.alg === '輔助';
function 出力(l) { if (!是輔助(l)) return l.w || 0; const b = S.body.filter(x => x.weight != null).pop(); return Math.max(1, (b ? b.weight : 70) - (l.w || 0)); }
// 一個動作（同器材同算法）一天的表現
function perfOf(date, L) {
  const ok = L.filter(l => l.q !== '借力' && !(l.note || '').includes('不列入'));
  const bw = L[0].alg === '自體重', asst = 是輔助(L[0]);
  let top = null;
  ok.forEach(l => {
    const sc = bw ? l.r + (l.rir || 0) : 出力(l) * (1 + (l.r + (l.rir || 0)) / 30);
    if (!top || sc > top.sc || (sc === top.sc && (l.w || 0) > (top.w || 0))) top = { w:l.w, r:l.r, rir:l.rir, sc };
  });
  const rs = L.map(l => l.rest).filter(x => x != null && x >= 20 && x <= 600);
  return { date, L, ok, bw, asst, top, hardN:L.filter(l => l.hard === '是' || l.hard === '可能').length,
    rest:rs.length >= 2 ? rs.reduce((a, b) => a + b, 0) / rs.length : null, deep:L.some(l => l.q === '更深更慢'), cheat:L.some(l => l.q === '借力') };
}
let _sessCache = null;
function sessOf(k) {
  if (!_sessCache) {
    _sessCache = {};
    const by = {};
    S.logs.forEach(l => { if (l.type !== '正式' || !l.r) return; const kk = key(l); (by[kk] = by[kk] || {}); (by[kk][l.date] = by[kk][l.date] || []).push(l); });
    Object.entries(by).forEach(([kk, d]) => _sessCache[kk] = Object.keys(d).sort().map(x => perfOf(x, d[x])));
  }
  return _sessCache[k] || [];
}
// 跟以前比，這次在哪些面向進步
function gains(cur, prior) {
  const g = [];
  if (!cur.top || !prior.length) return g;
  const P = prior[prior.length - 1], allOk = prior.flatMap(s => s.ok);
  if (!allOk.length) return g;
  if (cur.bw) {
    const best = Math.max(...allOk.map(l => l.r));
    if (cur.top.r > best) g.push(['次數', `最多 ${cur.top.r} 下（之前 ${best}）`]);
  } else {
    const ws = allOk.map(l => l.w || 0), A = cur.asst ? '輔助 ' : '';
    const sameW = allOk.filter(l => l.w === cur.top.w);
    const curR = Math.max(...cur.ok.filter(l => l.w === cur.top.w).map(l => l.r));
    if (cur.asst ? cur.top.w < Math.min(...ws) : cur.top.w > Math.max(...ws)) g.push(['重量', cur.asst ? `輔助減到 ${fmtW(cur.top.w)}kg，做到 ${curR} 下` : `${fmtW(cur.top.w)}kg 第一次做到 ${curR} 下`]);
    else if (sameW.length && curR > Math.max(...sameW.map(l => l.r))) g.push(['次數', `${A}${fmtW(cur.top.w)}kg 做到 ${curR} 下（之前 ${Math.max(...sameW.map(l => l.r))}）`]);
    else {
      const wr = sameW.filter(l => l.r === cur.top.r && l.rir != null);
      if (cur.top.rir != null && wr.length) { const m = Math.max(...wr.map(l => l.rir)); if (cur.top.rir > m) g.push(['還能做', `${A}${fmtW(cur.top.w)}kg×${cur.top.r} 更輕鬆（還能做 ${cur.top.rir}，之前 ${m}）`]); }
    }
  }
  if (P && P.top) {
    if (cur.hardN > P.hardN && cur.top.sc >= P.top.sc * 0.97) g.push(['組數', `硬組 ${cur.hardN} 組（上次 ${P.hardN}）`]);
    if (cur.rest != null && P.rest != null && cur.rest <= P.rest * 0.85 && cur.top.sc >= P.top.sc * 0.98) g.push(['休息', `平均休息 ${fmtS(Math.round(cur.rest))}（上次 ${fmtS(Math.round(P.rest))}），表現沒掉`]);
    if (cur.deep && !cur.bw && P.top.w != null && (cur.asst ? cur.top.w <= P.top.w : cur.top.w >= P.top.w)) g.push(['品質', '同重量做得更深更慢']);
  }
  return g;
}
// 停滯：近 6 週練了 3 次以上，最近 3 次在任何面向都沒進步（借力的組不算）
function stuckOf(k, asOf) {
  const ss = sessOf(k).filter(s => s.date <= asOf && s.top);
  const recent = ss.filter(s => s.date >= addDays(asOf, -42));
  if (recent.length < 3) return false;
  const last3 = recent.slice(-3);
  if (daysBetween(last3[0].date, last3[2].date) < 10) return false;
  return last3.every(s => gains(s, ss.slice(0, ss.indexOf(s))).length === 0);
}
// 進步階梯：做標準 → 加次數 → 加重量 → 換刺激
const 階梯 = ['做標準', '加次數', '加重量', '換刺激'];
function ladderOf(k, name) {
  const ss = sessOf(k).filter(s => s.date < today() && s.top);
  if (!ss.length) return null;
  const last = ss[ss.length - 1], e = exOf(name), [lo, hi] = repsOf(name), [tl] = targetOf(name);
  if (stuckOf(k, today())) return { n:4, d:'連 3 次沒有任何面向進步：這次擇一改變 — 多做 1 組、休息縮短 15 秒、或換同部位的變化式' };
  if (last.bw) return { n:2, d:`上次最多 ${last.top.r} 下，這次目標 ${last.top.r + 1} 下` };
  const maxR = Math.max(...last.ok.filter(l => l.w === last.top.w).map(l => l.r));
  if (last.cheat && last.ok.length < last.L.length / 2) return { n:1, d:'上次有一半以上是借力的組，先用同重量把動作做完整' };
  if (last.asst) {
    const w = last.top.w || 0, nw = Math.max(0, w - stepOf(e.eq, name));
    if (maxR >= hi && (last.top.rir == null || last.top.rir >= tl)) return { n:3, d:`輔助 ${fmtW(w)}kg 已做到 ${maxR} 下，這次${nw ? `輔助減到 ${fmtW(nw)}kg` : '試試不用輔助'}，次數從 ${lo} 下開始` };
    return { n:2, d:`輔助同 ${fmtW(w)}kg，目標 ${Math.min(hi, maxR + 1)} 下（做到 ${hi} 下就減輔助）` };
  }
  if (maxR >= hi && (last.top.rir == null || last.top.rir >= tl)) return { n:3, d:`${fmtW(last.top.w)}kg 已做到 ${maxR} 下，這次試 ${fmtW(last.top.w + stepOf(e.eq, name))}kg，次數從 ${lo} 下開始` };
  return { n:2, d:`同 ${fmtW(last.top.w)}kg，目標 ${Math.min(hi, maxR + 1)} 下（做到 ${hi} 下就加重）` };
}
function ladderHTML(L) {
  if (!L) return '';
  return `<div class="ladder">${階梯.map((t, i) => `<span class="${i + 1 === L.n ? 'on' : i + 1 < L.n ? 'past' : ''}">${t}</span>`).join('<i>›</i>')}</div><div class="sub" style="margin-top:2px">${esc(L.d)}</div>`;
}
// 今天每個動作比以前進步了什麼
function todayGains(date) {
  const out = [];
  const keys = [...new Set(dayLogs(date).filter(l => l.type === '正式').map(key))];
  keys.forEach(k => {
    const ss = sessOf(k), i = ss.findIndex(s => s.date === date);
    if (i < 0) return;
    const cur = ss[i], prior = ss.slice(0, i);
    const g = gains(cur, prior);
    let note = '';
    if (!g.length && prior.length && cur.top && prior[prior.length - 1].top) {
      const p = prior[prior.length - 1].top;
      note = cur.top.sc < p.sc * 0.95 ? '比上次低，可能是疲勞、睡眠或休息不足' : '跟上次差不多';
    }
    out.push({ ex:cur.L[0].ex, g, note, first:!prior.length });
  });
  return out;
}
function gainsCard(date) {
  const G = todayGains(date);
  if (!G.length) return '';
  const n = G.reduce((a, x) => a + x.g.length, 0);
  return fold('gains', '比以前進步的地方', `${G.map(x => `<div style="margin:7px 0"><div>${esc(x.ex)}</div>${x.g.length ? x.g.map(g => `<div class="row" style="gap:6px;margin-top:3px"><span class="tag ok">${g[0]}</span><span class="sub">${esc(g[1])}</span></div>`).join('') : `<div class="sub">${x.first ? '第一次記錄這個動作' : esc(x.note)}</div>`}</div>`).join('')}<div class="sub" style="margin-top:4px">重量、次數、還能做、硬組數、休息、動作品質，任何一項比以前好都算進步</div>`, n ? `${n} 項` : '');
}
function gainCounts(from, to) {
  const c = {}; ['重量','次數','還能做','組數','休息','品質'].forEach(x => c[x] = 0);
  const keys = new Set(S.logs.filter(l => l.date >= from && l.date <= to && l.type === '正式').map(key));
  keys.forEach(k => { const ss = sessOf(k); ss.forEach((s, i) => { if (s.date < from || s.date > to) return; gains(s, ss.slice(0, i)).forEach(g => c[g[0]]++); }); });
  return c;
}
