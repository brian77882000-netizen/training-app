/**
 * 訓練記錄 — 伺服器端
 * 這個檔案負責讀寫試算表；畫面在 Index.html。
 * 頁面和試算表之間的溝通，全部集中在下面「api_」開頭的函式。
 */

const 分頁 = { 設定: '設定', 動作: '動作清單', 紀錄: '訓練紀錄', 有氧: '有氧紀錄', 身體: '身體數據', 驗證: '驗證', 場次: '場次', 範本: '範本' };
const 場次欄 = ['日期','開始','結束','備註','場'];   // 場：同一天第幾場（v6.22，空白＝1）
const 範本欄 = ['範本名稱','順序','動作','組數','次數範圍','目標類型','超級組','備註','啟用'];
// 第一次建立「範本」分頁時放進去的 6 個範本（名稱的第一個字 A／B／C 決定輪替順序）
const 初始範本 = [
  ['A 胸＋三頭＋三角（基礎）', [['上斜啞鈴臥推',4,'8-12','','從每顆 20 公斤開始'],['機械坐姿飛鳥',3,'12-15'],['啞鈴側平舉',3,'12-20','①'],['滑輪面拉',3,'12-20','①'],['呂小軍飛鳥',3,'12-20','②'],['啞鈴過頭三頭伸展',4,'10-15','②','最後 1 組單獨做']]],
  ['A 胸＋三頭＋三角（加量）', [['上斜啞鈴臥推',5,'8-12'],['機械坐姿飛鳥',4,'12-15'],['啞鈴側平舉',4,'12-20','①'],['滑輪面拉',4,'12-20','①'],['呂小軍飛鳥',4,'12-20','②'],['啞鈴過頭三頭伸展',6,'10-15','②','超級組 4 輪後單獨補 2 組']]],
  ['B 背＋二頭（基礎）', [['引體向上',0,'20','','組間休息 2 分鐘','累積次數'],['機械槓片下拉',2,'8-12'],['機械坐姿划船',4,'8-12'],['啞鈴上斜二頭彎舉',3,'8-12','①','每顆 10–12.5 公斤'],['啞鈴側平舉',3,'12-20','①'],['啞鈴槌型二頭彎舉',3,'10-12','','不要跟上斜二頭彎舉排成超級組']]],
  ['B 背＋二頭（加量）', [['引體向上',0,'20','','組間休息 2 分鐘','累積次數'],['機械槓片下拉',2,'8-12'],['機械坐姿划船',5,'8-12'],['啞鈴上斜二頭彎舉',4,'8-12','①'],['啞鈴側平舉',4,'12-20','①'],['啞鈴槌型二頭彎舉',4,'10-12']]],
  ['C 腿＋核心', [['槓鈴深蹲',4,'6-8','','每組留 1–2 下'],['羅馬尼亞硬舉',3,'8-10','','首次 50–60 公斤'],['機械腿部推舉',3,'10-12'],['站姿提踵',3,'12-20'],['槓片屈體',3,'12-15'],['俄羅斯轉體',3,'10-15','','選配，每邊 10–15','組數×次數','否']]]
];
const 紀錄欄 = ['編號','日期','時間','場次','動作','器材','算法','組序','類型','重量','次數','還能做','校準實際','推估極限','硬組','備註','來源','建立時間','休息秒','品質','估計還能做','單手'];
const 動作欄 = ['動作','分類','主要部位','次要部位','器材','算法','大小','休息秒','目標還能做','啟用','自訂','備註','次數範圍'];
const 身體欄 = ['日期','時間','方式','體重','骨骼肌','體脂肪','體脂率','除脂體重','內臟脂肪','左臂肌肉','右臂肌肉','軀幹肌肉','左腿肌肉','右腿肌肉','備註'];
const 驗證欄 = ['名稱','開始日','結束日','只改了什麼','觀察指標','備註'];

function doGet() {
  // 「任何人都能存取」的那個部署是給秒開版讀資料用的：沒登入 Google 的人打開，不給看 App
  if (!Session.getActiveUser().getEmail()) return HtmlService.createHtmlOutput('<p style="font:16px sans-serif;padding:24px">這個網址是給「訓練記錄」秒開版讀寫資料用的，請用 App 打開。</p>');
  // 標題先看快取，不用每次開 App 都先讀一次試算表（改名稱時 api_saveSetting 會清掉快取）
  const c = CacheService.getScriptCache();
  let 名稱 = c.get('名稱');
  if (!名稱) { 名稱 = 讀設定_()['名稱'] || '訓練記錄'; c.put('名稱', 名稱, 21600); }
  // Index 裡沒有 <? ?>，直接讀檔，不用每次編譯樣板
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(名稱)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .addMetaTag('apple-mobile-web-app-capable', 'yes')
    .addMetaTag('mobile-web-app-capable', 'yes');
}

/** 把另一個 HTML 檔放進頁面 */
function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/**
 * 3D 人物模型（Model.html，約 680 KB）。不再跟著頁面一起送，開 App 才不會卡在下載它。
 * 手機會把模型存起來；have＝手機上那份的版本，一樣就只回版本，不同才把整份送過去。
 */
function api_model(have) {
  const text = HtmlService.createHtmlOutputFromFile('Model').getContent();
  const v = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, text, Utilities.Charset.UTF_8));
  return JSON.stringify(v === have ? { v: v } : { v: v, text: text });
}

/** 第一次使用時執行一次：補齊分頁與表頭、把日期時間欄設成文字。 */
function 安裝() {
  const ss = SpreadsheetApp.getActive();
  確保分頁_(ss, 分頁.設定, ['項目','值','說明']);
  ss.getSheetByName(分頁.設定).getRange('B:B').setNumberFormat('@');
  確保分頁_(ss, 分頁.動作, 動作欄);
  確保分頁_(ss, 分頁.紀錄, 紀錄欄);
  確保分頁_(ss, 分頁.有氧, ['日期','時間','項目','數值','單位','來源']);
  確保分頁_(ss, 分頁.身體, 身體欄);
  確保分頁_(ss, 分頁.驗證, 驗證欄);
  確保範本_(ss);
  const 紀錄 = ss.getSheetByName(分頁.紀錄);
  紀錄.getRange('A:D').setNumberFormat('@');
  紀錄.getRange('R:R').setNumberFormat('@');
  ss.getSheetByName(分頁.驗證).getRange('B:C').setNumberFormat('@');
  ss.getSheetByName(分頁.身體).getRange('A:B').setNumberFormat('@');
  升級欄位_();
  const 設定 = ss.getSheetByName(分頁.設定);
  const 預設 = {'名稱':'訓練記錄','還能做選項':'5級','硬組門檻':'3','大動作休息秒':'120','小動作休息秒':'90','目標還能做':'1-2','週起始':'一','自動結算分鐘':'20','目標組數':'10'};
  const 已有 = 讀設定_();
  Object.keys(預設).forEach(k => { if (!(k in 已有)) 設定.appendRow([k, 預設[k], '']); });
  ss.toast('安裝完成，可以部署了');
}

/** 給別人用：複製一份只留動作清單和設定的空白試算表（程式會一起複製）。 */
function 建立空白範本() {
  const ss = SpreadsheetApp.getActive();
  const 檔 = DriveApp.getFileById(ss.getId()).makeCopy('訓練記錄（空白範本）');
  const 新 = SpreadsheetApp.openById(檔.getId());
  [分頁.紀錄, 分頁.有氧, 分頁.身體, 分頁.驗證, 分頁.場次, '匯入對照'].forEach(n => {
    const sh = 新.getSheetByName(n);
    if (!sh) return;
    if (n === '匯入對照') { 新.deleteSheet(sh); return; }
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).clearContent();
  });
  Logger.log('空白範本：' + 新.getUrl());
  return 新.getUrl();
}

// ───────── 秒開版（PWA）：畫面放在 GitHub Pages，資料透過這裡讀寫 ─────────
// 只開放下面這幾個函式，而且要帶對密碼（密碼存在指令碼屬性「秒開密碼」，舊 App 設定頁產生）
const 秒開可用 = ['api_init', 'api_saveSets', 'api_deleteSet', 'api_saveExercise', 'api_saveSetting', 'api_saveSession', 'api_saveBody', 'api_saveTest', 'api_saveTemplates', 'api_editBody', 'api_editTest'];
function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    const k = PropertiesService.getScriptProperties().getProperty('秒開密碼');
    if (!k || q.key !== k) out = { err: '密碼不對' };
    else if (秒開可用.indexOf(q.fn) < 0) out = { err: '沒有這個功能' };
    else out = { ok: globalThis[q.fn].apply(null, q.args || []) };
  } catch (err) { out = { err: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** 舊 App 設定頁用：拿秒開版的密碼（沒有就產生一組）。只能從登入的舊 App 呼叫，doPost 不開放。 */
function api_pwaKey(renew) {
  const pr = PropertiesService.getScriptProperties();
  let k = pr.getProperty('秒開密碼');
  if (!k || renew) { k = Utilities.getUuid().replace(/-/g, ''); pr.setProperty('秒開密碼', k); }
  return JSON.stringify({ key: k });
}

// ───────── API：頁面透過這幾個函式讀寫 ─────────

function api_init(opt) {
  if (typeof opt === 'string') { try { opt = JSON.parse(opt); } catch (e) { opt = null; } }
  opt = opt || {};
  // 欄位檢查只在程式改版（欄位清單變了）時做一次，平常開 App 省下這幾次讀試算表
  const 欄位版 = 分頁.場次 + 場次欄.join() + 紀錄欄.join() + 動作欄.join() + 範本欄.join();
  const pr = PropertiesService.getScriptProperties();
  if (pr.getProperty('欄位版') !== 欄位版) { 升級欄位_(); pr.setProperty('欄位版', 欄位版); }
  // 紀錄只在有變的時候才傳：用整份紀錄的 MD5 當版本，跟手機上存的一樣就不傳（紀錄越多越省；在試算表手動改也會被發現）
  const logs = 讀紀錄_(), logsKey = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(logs), Utilities.Charset.UTF_8));
  const same = opt.logsKey && opt.logsKey === logsKey;
  return JSON.stringify({
    settings: 讀設定_(),
    exercises: 讀動作_(),
    logs: same ? null : logs,
    logsKey: logsKey,
    tests: 讀驗證_(),
    body: 讀身體_(),
    sessions: 讀場次_(),
    templates: 讀範本_()
  });
}

/** 新增或修改多組（離線補送也走這裡）。list: [{id,date,time,session,ex,eq,alg,idx,type,w,r,rir,cal,note}] */
function api_saveSets(list) {
  if (typeof list === 'string') list = JSON.parse(list);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.紀錄);
    const 門檻 = Number(讀設定_()['硬組門檻'] || 3);
    const 位置 = 編號位置_(sh);
    const 新增 = [];
    const 完成 = [];
    list.forEach(s => {
      const row = 組成列_(s, 門檻);
      if (位置[s.id]) sh.getRange(位置[s.id], 1, 1, row.length).setValues([row]);
      else 新增.push(row);
      完成.push(s.id);
    });
    if (新增.length) {
      const start = sh.getLastRow() + 1;
      sh.getRange(start, 1, 新增.length, 4).setNumberFormat('@');
      sh.getRange(start, 1, 新增.length, 新增[0].length).setValues(新增);
    }
    return JSON.stringify({ ok: true, ids: 完成 });
  });
}

function api_deleteSet(id) {
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.紀錄);
    const 位置 = 編號位置_(sh);
    if (位置[id]) sh.deleteRow(位置[id]);
    return JSON.stringify({ ok: true });
  });
}

/** 新增自訂動作，或記住某動作的器材、算法、休息秒、目標。 */
function api_saveExercise(obj) {
  if (typeof obj === 'string') obj = JSON.parse(obj);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.動作);
    const v = sh.getDataRange().getValues();
    let r = -1;
    for (let i = 1; i < v.length; i++) if (String(v[i][0]) === obj.name) { r = i + 1; break; }
    const row = [obj.name, obj.group || '', obj.primary || '', obj.secondary || '', obj.eq || '', obj.alg || '',
      obj.size || '小', obj.rest || '', obj.target || '', '是', obj.custom ? '是' : '否', obj.note || '', obj.reps || ''];
    if (r > 0) {
      const old = v[r - 1];
      for (let c = 0; c < row.length; c++) if (row[c] === '' && c !== 7 && c !== 8) row[c] = old[c] === undefined ? '' : old[c];
      if (!obj.custom) row[10] = old[10] || '否';
      sh.getRange(r, 1, 1, row.length).setValues([row]);
    } else sh.appendRow(row);
    return JSON.stringify({ ok: true });
  });
}

function api_saveSetting(key, value) {
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.設定);
    const v = sh.getDataRange().getValues();
    let r = -1;
    for (let i = 1; i < v.length; i++) if (String(v[i][0]) === key) { r = i + 1; break; }
    if (r < 0) r = sh.getLastRow() + 1;
    // 先設成純文字，免得「2026-12-02」這種值被試算表自動轉成日期
    sh.getRange(r, 1, 1, 2).setNumberFormat('@').setValues([[key, String(value)]]);
    if (key === '名稱') CacheService.getScriptCache().remove('名稱');
    return JSON.stringify({ ok: true });
  });
}

/** 記錄某一天某一場的開始／結束時間（同一天同一場覆蓋；n＝第幾場，沒給＝1） */
function api_saveSession(obj) {
  if (typeof obj === 'string') obj = JSON.parse(obj);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.場次);
    const v = sh.getDataRange().getValues();
    let r = -1;
    const n = Number(obj.n) || 1;
    for (let i = 1; i < v.length; i++) if (日期字_(v[i][0]) === obj.date && (Number(v[i][4]) || 1) === n) { r = i + 1; break; }
    const old = r > 0 ? v[r - 1] : ['', '', '', '', ''];
    const row = [obj.date, obj.start || 時間字_(old[1]) || '', 'end' in obj ? (obj.end || '') : (時間字_(old[2]) || ''), obj.note || old[3] || '', n];
    if (r < 0) r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, 3).setNumberFormat('@');
    sh.getRange(r, 1, 1, 5).setValues([row]);
    return JSON.stringify({ ok: true });
  });
}

/** 修改或刪除一筆身體數據：match＝{date, time} 找那一列（從下往上找第一筆），data＝新的值；data 是 null 就刪掉那列。 */
function api_editBody(obj) {
  if (typeof obj === 'string') obj = JSON.parse(obj);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.身體);
    const v = sh.getDataRange().getValues(), m = obj.match || {};
    for (let i = v.length - 1; i >= 1; i--) {
      if (日期字_(v[i][0]) !== m.date || (時間字_(v[i][1]) || '') !== (m.time || '')) continue;
      if (!obj.data) { sh.deleteRow(i + 1); return JSON.stringify({ ok: true }); }
      const o = obj.data, n = k => o[k] == null || o[k] === '' ? '' : Number(o[k]);
      sh.getRange(i + 1, 1, 1, 2).setNumberFormat('@');
      sh.getRange(i + 1, 1, 1, 15).setValues([[o.date, o.time || '', o.how || v[i][2] || 'InBody', n('weight'), n('smm'), n('fat'), n('pbf'), n('ffm'), n('vf'),
        n('la'), n('ra'), n('trunk'), n('ll'), n('rl'), o.note || '']]);
      return JSON.stringify({ ok: true });
    }
    return JSON.stringify({ ok: true, miss: true });
  });
}

/** 修改或刪除一筆驗證：match＝{name, start}，data 是 null 就刪掉。 */
function api_editTest(obj) {
  if (typeof obj === 'string') obj = JSON.parse(obj);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.驗證);
    const v = sh.getDataRange().getValues(), m = obj.match || {};
    for (let i = v.length - 1; i >= 1; i--) {
      if (String(v[i][0]) !== m.name || 日期字_(v[i][1]) !== m.start) continue;
      if (!obj.data) { sh.deleteRow(i + 1); return JSON.stringify({ ok: true }); }
      const o = obj.data;
      sh.getRange(i + 1, 2, 1, 2).setNumberFormat('@');
      sh.getRange(i + 1, 1, 1, 6).setValues([[o.name, o.start, o.end, o.change || '', o.metric || '', o.note || v[i][5] || '']]);
      return JSON.stringify({ ok: true });
    }
    return JSON.stringify({ ok: true, miss: true });
  });
}

/** 新增一筆身體數據（InBody 或手動量）。 */
function api_saveBody(obj) {
  if (typeof obj === 'string') obj = JSON.parse(obj);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.身體);
    const v = k => obj[k] == null || obj[k] === '' ? '' : Number(obj[k]);
    const row = [obj.date, obj.time || '', obj.how || 'InBody', v('weight'), v('smm'), v('fat'), v('pbf'), v('ffm'), v('vf'),
      v('la'), v('ra'), v('trunk'), v('ll'), v('rl'), obj.note || ''];
    if (剛存過_(sh, row)) return JSON.stringify({ ok: true });
    const r = sh.getLastRow() + 1;
    sh.getRange(r, 1, 1, 2).setNumberFormat('@');
    sh.getRange(r, 1, 1, 15).setValues([row]);
    return JSON.stringify({ ok: true });
  });
}

function api_saveTest(obj) {
  if (typeof obj === 'string') obj = JSON.parse(obj);
  return 加鎖_(() => {
    const sh = SpreadsheetApp.getActive().getSheetByName(分頁.驗證);
    const row = [obj.name, obj.start, obj.end, obj.change || '', obj.metric || '', obj.note || ''];
    if (剛存過_(sh, row)) return JSON.stringify({ ok: true });
    const r = sh.getLastRow() + 1;
    sh.getRange(r, 2, 1, 2).setNumberFormat('@');
    sh.getRange(r, 1, 1, 6).setValues([row]);
    return JSON.stringify({ ok: true });
  });
}

// ───────── 內部工具 ─────────

/** 網路斷在回應的時候手機會再送一次：最後 5 列裡已經有一模一樣的，就不要再加。 */
function 剛存過_(sh, row) {
  const last = sh.getLastRow(), n = Math.min(5, last - 1); if (n < 1) return false;
  const 字 = r => JSON.stringify(r.map(x => String(x == null ? '' : x)));
  return sh.getRange(last - n + 1, 1, n, row.length).getValues().some(r => 字(r) === 字(row));
}

function 推估極限_(w, r, rir, eq, alg) {
  w = Number(w); r = Number(r);
  if (!w || !r || eq === '自體重') return '';
  const n = r + (rir === '' || rir == null ? 0 : Number(rir));
  if (n > 15) return '';
  return Math.round(w * (1 + n / 30) * 10) / 10;
}

function 硬組_(type, rir, 門檻, est) {
  if (type !== '正式') return '否';
  if (rir === '' || rir == null) {
    if (est === '' || est == null) return '可能';
    return Number(est) <= 門檻 ? '是' : '否';      // 沒填還能做時，用系統估計值判斷
  }
  return Number(rir) <= 門檻 ? '是' : '否';
}

function 組成列_(s, 門檻) {
  const rir = (s.rir === null || s.rir === undefined) ? '' : s.rir;
  const cal = (s.cal === null || s.cal === undefined) ? '' : s.cal;
  const e1 = s.type === '正式' ? 推估極限_(s.w, s.r, rir, s.eq, s.alg) : '';
  return [s.id, s.date, s.time, s.session || s.date, s.ex, s.eq, s.alg, s.idx, s.type,
    s.w === null || s.w === undefined ? '' : s.w, s.r, rir, cal, e1, 硬組_(s.type, rir, 門檻, s.est),
    s.note || '', s.src || '手動', s.created || 格式_(new Date(), 'yyyy-MM-dd HH:mm:ss'),
    s.rest == null ? '' : s.rest, s.q || '', s.est == null ? '' : s.est, s.side || ''];
}

function 編號位置_(sh) {
  const n = sh.getLastRow();
  const map = {};
  if (n < 2) return map;
  sh.getRange(2, 1, n - 1, 1).getValues().forEach((v, i) => { map[String(v[0])] = i + 2; });
  return map;
}

function 加鎖_(fn) {
  const lock = LockService.getDocumentLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function 格式_(d, p) { return Utilities.formatDate(d, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), p); }
function 日期字_(v) {
  if (v instanceof Date) return 格式_(v, 'yyyy-MM-dd');
  const s = String(v || '').trim().replace(/\//g, '-');
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : s;
}
function 時間字_(v) {
  if (v instanceof Date) return 格式_(v, 'HH:mm');
  const s = String(v || '').trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : s;
}
function 數_(v) { return v === '' || v === null || v === undefined ? null : Number(v); }

/** 舊版試算表自動補上新欄位與新分頁（不動既有資料）。 */
function 升級欄位_() {
  const ss = SpreadsheetApp.getActive();
  確保範本_(ss);
  if (!ss.getSheetByName(分頁.場次)) { 確保分頁_(ss, 分頁.場次, 場次欄); ss.getSheetByName(分頁.場次).getRange('A:C').setNumberFormat('@'); }
  [[分頁.紀錄, 紀錄欄], [分頁.動作, 動作欄], [分頁.場次, 場次欄]].forEach(([n, head]) => {
    const sh = ss.getSheetByName(n);
    if (!sh || sh.getLastRow() === 0) return;
    if (sh.getMaxColumns() < head.length) sh.insertColumnsAfter(sh.getMaxColumns(), head.length - sh.getMaxColumns());
    const cur = sh.getRange(1, 1, 1, head.length).getValues()[0];
    const miss = head.some((h, i) => String(cur[i]) !== h && String(cur[i]) === '');
    if (miss) sh.getRange(1, 1, 1, head.length).setValues([head.map((h, i) => String(cur[i]) || h)]);
  });
}

/** 沒有「範本」分頁就建一個，放進初始範本。 */
function 確保範本_(ss) {
  if (ss.getSheetByName(分頁.範本)) return;
  const sh = ss.insertSheet(分頁.範本);
  sh.appendRow(範本欄);
  sh.getRange('E:E').setNumberFormat('@');   // 次數範圍「8-12」不要被當成日期
  const rows = [];
  初始範本.forEach(([名稱, list]) => list.forEach((x, i) => rows.push([名稱, i + 1, x[0], x[1] || '', x[2] || '', x[5] || '組數×次數', x[3] || '', x[4] || '', x[6] || '是'])));
  sh.getRange(2, 1, rows.length, 範本欄.length).setValues(rows);
}

function 讀範本_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.範本);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 範本欄.length).getValues().filter(r => r[0] !== '' && r[2] !== '').map(r => ({
    name: String(r[0]), ord: Number(r[1]) || 0, ex: String(r[2]), sets: 數_(r[3]), reps: r[4] instanceof Date ? '' : String(r[4]), kind: String(r[5] || '組數×次數'),
    ss: String(r[6] || ''), note: String(r[7] || ''), on: String(r[8]) !== '否'
  }));
}

/** 範本整份覆寫（範本很小，新增、改名、刪除、排序都直接整份存）。list: [{name, ex, sets, reps, kind, ss, note, on}]，照陣列順序。 */
function api_saveTemplates(list) {
  if (typeof list === 'string') list = JSON.parse(list);
  return 加鎖_(() => {
    const ss = SpreadsheetApp.getActive();
    確保範本_(ss);
    const sh = ss.getSheetByName(分頁.範本);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 範本欄.length).clearContent();
    const cnt = {};
    const rows = list.map(x => { cnt[x.name] = (cnt[x.name] || 0) + 1; return [x.name, cnt[x.name], x.ex, x.sets == null ? '' : x.sets, x.reps || '', x.kind || '組數×次數', x.ss || '', x.note || '', x.on === false ? '否' : '是']; });
    if (rows.length) { sh.getRange(2, 5, rows.length, 1).setNumberFormat('@'); sh.getRange(2, 1, rows.length, 範本欄.length).setValues(rows); }
    return JSON.stringify({ ok: true });
  });
}

function 確保分頁_(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) sh.appendRow(head);
}

function 讀設定_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.設定);
  const o = {};
  if (!sh) return o;
  sh.getDataRange().getValues().slice(1).forEach(r => { if (r[0] !== '') o[String(r[0])] = r[1] instanceof Date ? 格式_(r[1], 'yyyy-MM-dd') : String(r[1]); });
  return o;
}

function 讀動作_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.動作);
  return sh.getDataRange().getValues().slice(1).filter(r => r[0] !== '' && r[9] !== '否').map(r => ({
    name: String(r[0]), group: String(r[1]), primary: String(r[2]), secondary: String(r[3]),
    eq: String(r[4]), alg: String(r[5]), size: String(r[6] || '小'), rest: 數_(r[7]),
    target: String(r[8] || ''), custom: r[10] === '是', reps: String(r[12] || '')
  }));
}

/** 回傳精簡陣列，省傳輸量：[編號,日期,時間,動作,器材,算法,組序,類型,重量,次數,還能做,校準實際,推估極限,硬組,備註,休息秒,品質,估計還能做,單手] */
function 讀紀錄_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.紀錄);
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 22).getValues().filter(r => r[0] !== '').map(r => [
    String(r[0]), 日期字_(r[1]), 時間字_(r[2]), String(r[4]), String(r[5]), String(r[6]), 數_(r[7]), String(r[8]),
    數_(r[9]), 數_(r[10]), 數_(r[11]), 數_(r[12]), 數_(r[13]), String(r[14]), String(r[15] || ''), 數_(r[18]), String(r[19] || ''), 數_(r[20]), String(r[21] || '')
  ]);
}

function 讀驗證_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.驗證);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getDataRange().getValues().slice(1).filter(r => r[0] !== '').map(r => ({
    name: String(r[0]), start: 日期字_(r[1]), end: 日期字_(r[2]), change: String(r[3]), metric: String(r[4])
  }));
}

function 讀場次_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.場次);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getDataRange().getValues().slice(1).filter(r => r[0] !== '').map(r => ({ date: 日期字_(r[0]), start: 時間字_(r[1]), end: 時間字_(r[2]), note: String(r[3] || ''), n: Number(r[4]) || 1 }));
}

function 讀身體_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(分頁.身體);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getDataRange().getValues().slice(1).filter(r => r[0] !== '').map(r => ({
    date: 日期字_(r[0]), time: 時間字_(r[1]), how: String(r[2]), weight: 數_(r[3]), smm: 數_(r[4]), fat: 數_(r[5]), pbf: 數_(r[6]),
    ffm: 數_(r[7]), vf: 數_(r[8]), la: 數_(r[9]), ra: 數_(r[10]), trunk: 數_(r[11]), ll: 數_(r[12]), rl: 數_(r[13]), note: String(r[14] || '')
  })).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
}
