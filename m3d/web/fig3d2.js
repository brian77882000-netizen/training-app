// ───── 3D 人物：骨架蒙皮在 JS 算（姿勢可以平順切換），肌群分區與線條在著色器畫 ─────
// 兩個調整入口：
//   FIG_BODY  身型（骨架）：壯版各部位的份量、鼓起要抹多順、壯的時候腳張多開
//   FIG_SKINS 皮膚：顏色、線條、明暗、材質；新增一款＝在這裡加一筆，FIG3D 的 setSkin(名稱) 換上
const FIG_BODY = {
  // 壯版肌肉份量（1＝原本 MakeHuman 健美體型）
  size:   { 胸:0.85, 背:1.0, 前三角:0.75, 側三角:0.8, 後三角:0.8, 二頭:0.8, 三頭:0.8, 前臂:0.85, 腹:0.9, 股四頭:0.85, 腿後:0.75, 臀:1.0, 小腿:0.95 },
  // 鼓起抹順程度（0＝不抹，1＝完全抹平成順的弧線）
  smooth: { 胸:0.3, 背:0.3, 前三角:0.45, 側三角:0.45, 後三角:0.45, 二頭:0.4, 三頭:0.4, 前臂:0.4, 腹:0.35, 股四頭:0.55, 腿後:0.55, 臀:0.35, 小腿:0.4 },
  smoothPasses: 30,
  legsTogether: 0.6,     // 壯的時候兩腳收攏多少（0＝原本張開，1＝跟瘦的時候一樣併攏）
  face: 'sculpt',        // 臉：'sculpt'＝人台頭（照平面稿：雞蛋臉，留鼻子、嘴唇、下巴、耳朵、眉骨，眼睛做成光滑眼窩）；'original'＝原本模型的五官
  eyeDepth: 0.09,        // 眼窩深度
  lips: 0.6,             // 嘴唇保留原本唇形的比例（0＝抹平，1＝原本）
  cheek: 0.05,           // 臉頰補平之後再往外鼓多少（數字越大臉越圓）
  headSmooth: 6,         // 整顆頭修順的次數
  innerLeg: 0.45,        // 大腿、膝蓋內側的鼓起保留多少（太大兩膝會碰在一起，看起來像 X 型腿）
  baseMuscle: 0.15,      // 基礎體型（完全沒練）也帶多少肌肉（0＝原本的瘦版，1＝跟壯版一樣）
  glute: { thin:0.1, big:0.28, y:0, fold:0.06, foldY:-0.55, side:0.05 },   // 臀：瘦／壯時圓頂鼓多少、圓頂中心高度、臀下橫紋深度與高度、側面凹窩
  waist: 0.12,           // V 形：練壯時腰收窄多少
  vshape: { lat:0.18, latY:3.5, delt:0.2, deltR:0.7 },   // 倒三角：練壯時闊背肌往兩側撐開多少（高度 latY）、肩膀圓頂鼓多少（半徑 deltR）
  handSmooth: 4,         // 手修順次數（指節、指甲抹平成人台手）
  bodyCavity: 0.6,       // 身體凹處（肌肉之間）加陰影的強度
  // 肌纖維細紋：每塊肌肉的纖維方向（右半身、站姿前的 A 字姿勢座標；x 往外、y 往上、z 往前，左邊自動鏡射）和紋路密度
  fiber: { density:12, nrm:{ 胸:[0,0,1], 背:[0,0,-1], 前三角:[0.5,0,1], 側三角:[1,0,0], 後三角:[0.5,0,-1], 二頭:[0,0,1], 三頭:[0,0,-1], 前臂:[0,1,0.2], 腹:[0,0,1], 股四頭:[0,0,1], 腿後:[0,0,-1], 臀:[0,0,-1], 小腿:[0,0,-1] },
    dir:{ 胸:[1,0.3,0], 背:[0.55,1,0], 前三角:[0.62,-0.78,0.1], 側三角:[0.62,-0.78,0], 後三角:[0.62,-0.78,-0.1], 二頭:[0.62,-0.78,0], 三頭:[0.62,-0.78,0],
    前臂:[0.55,-0.5,0.67], 腹:[0,1,0], 股四頭:[0.16,-1,0.05], 腿後:[0.16,-1,0], 臀:[1,-0.7,0], 小腿:[0.09,-1,0] } },
};
const FIG_MOTION = {
  footLock: { 走路:1, 跑步:0.6 },  // 腳踩地的程度（1＝著地的腳一定貼地；跑步留一點騰空）
  smoothBob: 6,                       // 上下起伏抹順的程度（一輪留幾個起伏；越小越平順，但腳可能微微離地或陷一點）
  twist:    { 走路:0.75, 跑步:0.55 }, // 骨盆、腰扭轉幅度（1＝原本）
  breathe: 1,                        // 站著時的呼吸起伏（0＝關掉）
  lean: { 站立:0, 走路:3, 跑步:7 },   // 整個人從腳踝往前傾幾度（重心往前）
  trunk: { 走路:3, 跑步:8 },          // 上半身（腰到胸）再往前彎幾度，頭會稍微抬回來看前面
  leanSpring: 0.35,                  // 換動作時重心晃回來的程度（越小越會晃；停下來時身體會先往後回擺一下）
};
// 動作示範（記組頁的部位圖跟著做動作）：每個模板＝一次動作過程，s 從 0（開始）到 1（做到最滿）再回 0；a＝左右交替用（-1～1）
//   指令（f 回傳一串）：
//     ['dir', 部位, [x,y,z]]   這段骨頭指向哪裡（世界座標：x 往外、y 往上、z 往前；寫右邊，左邊自動鏡射）
//     ['bdir', 部位, [x,y,z]]  同上，但跟著身體轉（身體座標＝站直時的方向；手跟胸口、腳跟骨盆）
//     ['keep', 部位]            維持站姿時的方向（腳掌踩平）
//     ['rot', 部位, 軸, 度]     繞世界座標軸轉（hip 上半身從髖部彎、spine 腰椎（分給幾節）、neck、clav 鎖骨、foot、hand；x 正＝往前彎／腳尖往下）
//     ['body', 軸, 度]          整個人轉（躺下：x -90 臉朝上；趴下：x 90）
//     ['palm'／'bpalm', [x,y,z]] 手掌朝向（世界／身體座標）
//     ['y', 數字]               整個人上下移（坐下 -3.6）；['grip', 0～1] 這一格手握多緊
//   部位：uarm 上臂、farm 前臂、hand 手、thigh 大腿、shin 小腿、foot 腳掌；後面加「右」「左」＝只動那邊（方向一樣寫成往外為正）
//     ['rot','chest',…]       胸椎（肩膀那一段）單獨前彎／挺胸
//   tr：軀幹跟著動（v6.27）——TR(髖前傾 開始→最滿, 胸椎 開始→最滿)，正＝往前彎、負＝挺胸往後；脖子自動補回來看前面。手用 bdir 的會跟著胸口走
//   其他欄：cam [繞身體轉幾弧度（0 正面、1.57 右側、3.14 背面）, 俯角]、zoom 放大、at 鏡頭上下、frame 'upper'／'lower' 只框上／下半身、
//   eq 器材（bar 槓鈴、db 啞鈴、handle 握把、rails 雙槓、plate 槓片（兩手中間一片）、goblet 直立的一顆啞鈴）、one 只有右手拿、noPlates、barLen、cable 繩索另一端 [x,y,z]、gw 握距（槓鈴才用：手離身體中線多遠，整下固定）、barAt [y,z] 槓放在胸口骨頭的哪裡（前蹲舉，不跟著手）、dn 先放下再出力（深蹲、硬舉、伏地挺身這類 s 從站直開始的）、props 椅子等 [['box', 中心, 大小, 繞 x 度]]、
//   lock 腳踩地（預設 1；躺、坐、吊的設 0）、anchor:'hands' 手不動身體動（引體向上、雙槓）、grip 握拳（預設 1）
// 兩個方向之間內插：照角度等速轉（直接拉直線的話，轉超過 90 度的動作中間會突然變快）；長度、單一數字照比例
const DV = (a, b, s) => {
  const lin = a.map((x, i) => x + (b[i] - x) * s); if (a.length !== 3) return lin;
  const la = Math.hypot(...a), lb = Math.hypot(...b), t = Math.acos(Math.max(-1, Math.min(1, (a[0]*b[0] + a[1]*b[1] + a[2]*b[2]) / (la * lb || 1))));
  if (t < 0.02 || t > 3.09) return lin;
  const L = la + (lb - la) * s, u = Math.sin((1 - s) * t) / Math.sin(t) / la, v = Math.sin(s * t) / Math.sin(t) / lb;
  return a.map((x, i) => L * (x * u + b[i] * v));
};
const FIG_DEMO = (() => {
  const T = {}, V = DV;
  // 常用的姿勢片段
  const SEAT = [['dir','thigh',[0.14,-0.05,1]], ['dir','shin',[0.06,-1,0.12]], ['keep','foot'], ['y',-3.6]];
  const SEATP = [['box',[0,-1.6,0.4],[3.4,0.7,3.6]]], BACKP = [['box',[0,2.3,-1.75],[3.2,7.4,0.5]]];
  const LIE = [['body','x',-90], ['dir','thigh',[0.3,-0.05,1]], ['dir','shin',[0.1,-1,0.12]], ['keep','foot']];
  const BENCH = [['box',[0,-0.85,-3.3],[2.6,0.6,10.4]], ['box',[0,-2.3,-3.3],[1.0,2.4,1.0]]];
  const INCL = a => [['body','x',a], ['dir','thigh',[0.22,-0.05,1]], ['dir','shin',[0.08,-1,0.12]], ['keep','foot'], ['y',-2.8]];
  const INCLP = a => { const r = a * Math.PI / 180, dy = 3.0, dz = -0.75; return [['box',[0, 0.21 + dy * Math.cos(r) - dz * Math.sin(r) - 0.3, -0.58 + dy * Math.sin(r) + dz * Math.cos(r)],[2.6,7.6,0.6], a + 0], ['box',[0,-1.5,0.4],[3.0,0.7,3.4]]]; };
  const HANG = [['dir','uarm',[0.15,-1,0.03]], ['dir','farm',[0.13,-1,0.05]]];
  const BEND = (h, kn = 0.3) => [['rot','hip','x',h], ['dir','thigh',[0.12,-0.95,kn]], ['dir','shin',[0.07,-1,-0.08]], ['keep','foot']];
  const HEAD = [['bdir','uarm',[0.85,0.5,0.15]], ['bdir','farm',[-0.97,0.3,-0.12]], ['grip',0.3]];   // 手抱頭
  const KNEEUP = [['dir','thigh',[0.15,0.72,0.68]], ['dir','shin',[0.05,-0.75,0.66]], ['keep','foot']];
  const PRESS = s => [['bdir','uarm',V([0.8,-0.15,-0.5],[0.22,-0.03,1],s)], ['bdir','farm',V([0.05,-0.05,1],[0.12,0,1],s)], ['bpalm',[0,-1,0]]];
  const pre = (ops, base) => (s, a) => [...ops, ...base(s, a)];
  const TR = (h0, h1, c0 = 0, c1 = 0) => s => { const h = h0 + (h1 - h0) * s, c = c0 + (c1 - c0) * s; return [['rot','hip','x',h], ['rot','chest','x',c], ['rot','neck','x',-(h + c) * 0.6]]; };
  const rad = d => d * Math.PI / 180;
  // 夾胸／反向飛鳥的弧線：上臂在身體的水平面上從 a0 度轉到 a1 度（0＝正側面、90＝正前方），手肘固定彎 e 度，全程不變（y0→y1＝上臂高低）
  const ARC = (a0, a1, e, y0 = 0, y1 = y0) => s => { const a = a0 + (a1 - a0) * s, y = y0 + (y1 - y0) * s; return [['bdir','uarm',[Math.cos(rad(a)), y, Math.sin(rad(a))]], ['bdir','farm',[Math.cos(rad(a + e)), y, Math.sin(rad(a + e))]]]; };
  // 往側面抬的弧線：手臂從垂下的 a0 度抬到 a1 度（90＝水平、180＝頭頂），z＝往前偏多少（肩胛面），手肘固定微彎 e 度
  const RAISE = (a0, a1, z, e) => s => { const a = rad(a0 + (a1 - a0) * s), k = Math.sin(a), b = Math.tan(rad(e)); return [['bdir','uarm',[k, -Math.cos(a), z]], ['bdir','farm',[k * 0.95, -Math.cos(a), z + b]]]; };
  const SOFT = [['dir','thigh',[0.13,-1,0.14]], ['dir','shin',[0.07,-1,-0.1]], ['keep','foot']];   // 站著膝蓋微彎
  // ── 胸 ──
  T.臥推 = { gw:3.7, cam:[0.7, 0.5], eq:'bar', lock:0, tr:TR(0,0,-7,-2), props:BENCH, f:pre(LIE, PRESS) };
  T.啞鈴臥推 = { ...T.臥推, eq:'db' };
  T.下斜推 = { ...T.臥推, props:[['box',[0,-1.41,-3.1],[2.6,0.6,10.4],-10], ['box',[0,-2.9,-3.1],[1.0,2.2,1.0]]], f:pre([['body','x',-100], ['dir','thigh',[0.2,0.1,1]], ['dir','shin',[0.08,-1,0.2]], ['keep','foot']], PRESS) };
  T.上斜推 = { gw:3.7, cam:[0.75, 0.4], eq:'bar', lock:0, tr:TR(0,0,-7,-2), props:INCLP(-60), f:pre(INCL(-60), PRESS) };
  T.上斜啞鈴推 = { ...T.上斜推, eq:'db' };
  T.機械推胸 = { cam:[1.0, 0.25], eq:'handle', lock:0, tr:TR(-3,0,-7,0), props:[...SEATP, ...BACKP], f:pre(SEAT, PRESS) };
  T.機械上斜推 = { ...T.機械推胸, f:pre(SEAT, s => [['bdir','uarm',V([0.8,0.05,-0.5],[0.22,0.45,0.9],s)], ['bdir','farm',V([0.05,0.35,0.95],[0.12,0.45,0.9],s)], ['bpalm',[0,-1,0]]]) };
  T.窄推 = { ...T.臥推, gw:2.8, f:pre(LIE, s => [['bdir','uarm',V([0.38,-0.25,-0.88],[0.12,-0.03,1],s)], ['bdir','farm',V([0.03,-0.1,1],[0.06,0,1],s)], ['bpalm',[0,-1,0]]]), barLen:5.5 };
  T.啞鈴窄推 = { ...T.窄推, eq:'db', f:pre(LIE, s => [['bdir','uarm',V([0.38,-0.25,-0.88],[0.12,-0.03,1],s)], ['bdir','farm',V([0.03,-0.1,1],[0.06,0,1],s)], ['bpalm',[-1,0,0]]]) };
  T.伏地挺身 = { dn:1, cam:[1.35, 0.25], grip:0, f:s => [['body','x',V([66],[80],s)[0]], ['dir','uarm',V([0.25,-1,0.05],[0.7,0.3,-0.6],s)], ['dir','farm',V([0.12,-1,0],[0.05,-1,0.1],s)], ['palm',[0,0,-1]], ['dir','hand',[-0.05,-0.12,1]]] };
  // 飛鳥：手肘從頭到尾固定微彎，只有肩膀在轉，兩手最後在胸口正前方合起來；打開時挺胸、合起來時胸口微收
  const FLY = (a0, a1, e, y0, y1) => s => [...ARC(a0, a1, e, y0, y1)(s), ['bpalm',V([0,0,1],[-1,0,0.1],Math.min(1, s * 1.1))]];
  T.機械飛鳥 = { cam:[0.5, 0.35], eq:'handle', lock:0, props:[...SEATP, ...BACKP], tr:TR(-4,1,-9,3), f:pre(SEAT, FLY(-14,84,32,-0.04)) };
  T.啞鈴飛鳥 = { cam:[0.75, 0.5], eq:'db', lock:0, props:BENCH, tr:TR(0,0,-8,0), f:pre(LIE, FLY(-12,80,28,0)) };
  T.上斜飛鳥 = { ...T.啞鈴飛鳥, cam:[0.75, 0.4], props:INCLP(-60), f:pre(INCL(-60), FLY(-12,80,28,0)) };
  const SPLIT = [['dir','thigh右',[0.12,-1,0.34]], ['dir','shin右',[0.06,-1,-0.06]], ['keep','foot右'], ['dir','thigh左',[0.12,-1,-0.2]], ['dir','shin左',[0.06,-1,-0.3]], ['rot','foot左','x',14]];   // 前後腳站
  T.滑輪飛鳥 = { cam:[0.6, 0.2], eq:'handle', cable:[7,8,-3], tr:TR(8,18,-8,6), f:pre(SPLIT, FLY(-10,82,28,0.22,-0.42)) };
  T.站姿夾胸 = { cam:[0.6, 0.15], eq:'db', frame:'upper', tr:TR(6,-1,2,-5), f:pre(SOFT, s => [['bdir','uarm',V([0.35,-1,0.3],[0.08,-0.22,1],s)], ['bdir','farm',V([0.28,-1,0.55],[-0.14,0.12,1],s)], ['bpalm',V([-0.3,0,1],[-0.3,0.95,0],s)]]) };   // 站姿啞鈴內旋：從大腿旁往前上方抬、夾到胸口前
  // ── 肩 ──
  const OHP = s => [['bdir','uarm',V([0.9,-0.3,0.25],[0.32,1,0.06],s)], ['bdir','farm',V([0.05,1,0.1],[0.12,1,0],s)], ['bpalm',[0,0,1]]];
  T.啞鈴肩推 = { cam:[0.55, 0.15], eq:'db', lock:0, tr:TR(-4,-1,-7,-2), props:[...SEATP, ...BACKP], frame:'upper', f:pre(SEAT, OHP) };
  T.機械肩推 = { ...T.啞鈴肩推, eq:'handle' };
  T.史密斯肩推 = { ...T.啞鈴肩推, gw:3.9, eq:'bar', noPlates:1, barLen:6, f:pre(SEAT, s => [['bdir','uarm',V([0.76,-0.35,0.68],[0.32,1,0.3],s)], ['bdir','farm',V([0.05,1,0.25],[0.12,1,0.05],s)], ['bpalm',[0,0,1]]]) };   // 槓從臉前面過
  T.阿諾肩推 = { ...T.啞鈴肩推, f:pre(SEAT, s => [['bdir','uarm',V([0.2,-0.6,0.75],[0.32,1,0.06],s)], ['bdir','farm',V([-0.05,1,0.12],[0.12,1,0],s)], ['bpalm',[-Math.sin(Math.PI * s),0,-Math.cos(Math.PI * s)]]]) };
  T.軍式推舉 = { gw:3.3, cam:[0.9, 0.15], eq:'bar', tr:TR(-5,2,-7,0), f:s => [['bdir','uarm',V([0.55,-0.5,0.65],[0.3,1,0.08],s)], ['bdir','farm',V([0.05,1,0.2],[0.1,1,0],s)], ['bpalm',[0,0,1]]] };
  // 側平舉：開始時身體微微前傾、手在大腿旁；往上抬時髖和胸口跟著打直、肩膀微聳，手肘固定微彎、手臂略偏前（肩胛面）
  const LAT = s => [...RAISE(12,92,0.28,16)(s), ['bpalm',V([-1,0,0.15],[0,-1,0.12],s)]];
  T.側平舉 = { cam:[0.5, 0.15], eq:'db', frame:'upper', tr:TR(11,1,6,-5), f:pre(SOFT, LAT) };
  T.坐姿側平舉 = { ...T.側平舉, lock:0, props:SEATP, tr:TR(12,2,6,-5), f:pre(SEAT, LAT) };
  T.機械側平舉 = { ...T.坐姿側平舉, eq:'handle', props:[...SEATP, ...BACKP], tr:TR(0,-2,3,-5) };
  T.滑輪側平舉 = { ...T.側平舉, eq:'handle', cable:[-3,-6,0.5] };
  // 呂小軍飛鳥：直臂從大腿旁往側面一路抬到頭頂，過了肩膀手掌轉向前／上
  T.呂小軍飛鳥 = { cam:[0.4, 0.12], eq:'db', frame:'upper', tr:TR(12,-2,6,-6), f:pre(SOFT, s => [...RAISE(12,168,0.2,8)(s), ['bpalm',s < 0.5 ? V([-1,0,0.15],[0,-0.6,0.8],s * 2) : V([0,-0.6,0.8],[-0.35,0,1],s * 2 - 1)]]) };
  const FRONT = s => [['bdir','uarm',V([0.12,-1,0.18],[0.14,0.12,1],s)], ['bdir','farm',V([0.1,-1,0.22],[0.12,0.12,1],s)], ['bpalm',V([0,0,-1],[0,-1,0],s)]];
  T.前平舉 = { cam:[1.2, 0.15], eq:'db', frame:'upper', tr:TR(8,-3,5,-5), f:pre(SOFT, FRONT) };
  T.槓片前平舉 = { ...T.前平舉, eq:'plate', f:s => [...SOFT, ['bdir','uarm',V([0.05,-1,0.2],[0.06,0.12,1],s)], ['bdir','farm',V([-0.2,-1,0.25],[-0.25,0.12,1],s)], ['bpalm',[-1,0,0]]] };
  T.直立划船 = { gw:1.6, cam:[0.5, 0.15], eq:'bar', frame:'upper', tr:TR(8,-1,5,-6), f:s => [...SOFT, ['bdir','uarm',V([0.12,-1,0.12],[0.95,0.25,0.1],s)], ['bdir','farm',V([-0.12,-1,0.12],[-0.9,-0.2,0.35],s)], ['bpalm',[0,0,-1]]] };
  // 反向飛鳥：一樣手肘固定微彎，往後打開時挺胸、肩胛夾起來，身體跟著抬一點
  const REV = (a0, a1, e, y0, y1, p0, p1) => s => [...ARC(a0, a1, e, y0, y1)(s), ['bpalm',V(p0,p1,s)]];
  T.俯身反向飛鳥 = { cam:[0.45, 0.35], eq:'db', frame:'upper', tr:TR(0,-7,6,-7), f:pre(BEND(62), REV(78,-6,18,-0.1,0.05,[-1,0,0],[0,0,1])) };
  T.機械反向飛鳥 = { cam:[2.5, 0.3], eq:'handle', lock:0, props:[...SEATP, ['box',[0,3.1,1.75],[2.2,3.4,0.4]]], frame:'upper', tr:TR(5,2,5,-6), f:pre(SEAT, REV(80,-6,16,0.03,0.03,[-1,0,0],[-0.2,0,1])) };
  T.滑輪反向飛鳥 = { cam:[2.5, 0.25], eq:'handle', cable:[-5,4.5,4], frame:'upper', tr:TR(6,0,6,-6), f:pre(SOFT, REV(98,-6,14,0.05,0.05,[-1,0,0],[0,0,1])) };
  T.面拉 = { cam:[0.7, 0.2], eq:'handle', cable:[0,5.5,10], frame:'upper', tr:TR(6,-6,6,-7), f:s => [...SOFT, ['bdir','uarm',V([0.18,0.15,1],[0.95,0.25,-0.15],s)], ['bdir','farm',V([0.12,0.15,1],[-0.1,0.75,0.65],s)], ['bpalm',V([-1,0,0],[0,0,1],s)]] };
  T.聳肩 = { cam:[0.3, 0.1], eq:'db', frame:'upper', zoom:1.1, tr:TR(7,3,4,-3), f:s => [...SOFT, ...HANG, ['palm',[-1,0,0]], ['rot','clav','z',V([-4],[34],s)[0]]] };
  // ── 手臂 ──
  const CURL = (p0, p1) => s => [['bdir','uarm',V([0.12,-1,0.02],[0.12,-1,0.12],s)], ['bdir','farm',V([0.12,-1,0.12],[0.03,0.6,0.8],s)], ['bpalm',V(p0,p1,s)]];
  T.彎舉 = { cam:[1.1, 0.1], eq:'db', frame:'upper', tr:TR(4,-3,3,-3), f:CURL([0,0,1],[0,0.83,-0.55]) };
  T.槓鈴彎舉 = { ...T.彎舉, gw:2.5, eq:'bar', barLen:4.5, f:CURL([0,0,1],[0,0.83,-0.55]) };
  T.槌式彎舉 = { ...T.彎舉, f:CURL([-1,0,0],[-1,0,0]) };
  T.滑輪彎舉 = { ...T.彎舉, eq:'handle', cable:[0,-7,5] };
  T.貝氏彎舉 = { ...T.彎舉, eq:'handle', cable:[0,-4,-8], f:s => [['bdir','uarm',[0.12,-1,-0.4]], ['bdir','farm',V([0.12,-1,-0.3],[0.03,0.75,0.6],s)], ['bpalm',V([0,0,1],[0,0.7,-0.7],s)]] };
  T.上斜彎舉 = { cam:[1.3, 0.15], eq:'db', lock:0, props:INCLP(-30), frame:'upper', f:pre(INCL(-30), s => [['dir','uarm',[0.14,-1,-0.12]], ['dir','farm',V([0.12,-1,-0.05],[0.05,0.72,0.68],s)], ['palm',V([0,0,1],[0,0.65,-0.75],s)]]) };
  T.牧師椅彎舉 = { cam:[1.3, 0.2], eq:'db', lock:0, props:[...SEATP, ['box',[0,2.55,1.5],[5,0.4,2.8],38]], frame:'upper', f:pre(SEAT, s => [['bdir','uarm',[0.2,-0.6,0.78]], ['bdir','farm',V([0.15,-0.45,0.88],[0.05,0.92,0.35],s)], ['bpalm',V([0,0.88,0.45],[0,0.35,-0.93],s)]]) };
  const WRIST = (up, ps) => s => [...SEAT, ['bdir','uarm',[0.22,-0.75,0.62]], ['bdir','farm',[0.08,-0.15,1]], ['palm',[0,up,0]], ['rot','hand','x',V([ps * 55],[-ps * 50],s)[0]]];
  T.腕彎舉 = { cam:[1.45, 0.2], eq:'db', lock:0, props:SEATP, zoom:2, frame:'upper', f:WRIST(1, 1) };
  T.反向腕彎舉 = { ...T.腕彎舉, f:WRIST(-1, -1) };
  T.握力 = { cam:[1.0, 0.2], frame:'upper', zoom:1.5, f:s => [['bdir','uarm',[0.15,-1,0.1]], ['bdir','farm',[0.1,-0.2,1]], ['bpalm',[-1,0,0]], ['grip',V([0.15],[1.1],s)[0]]] };
  T.三頭下壓 = { cam:[1.2, 0.15], eq:'handle', cable:[0,9,3], frame:'upper', tr:TR(8,13,0,5), f:s => [...SOFT, ['bdir','uarm',V([0.12,-1,0.15],[0.12,-1,0.06],s)], ['bdir','farm',V([0.05,0.3,1],[0.05,-1,0.1],s)], ['bpalm',V([0,-1,0],[0,0,-1],s)]] };
  T.單手下壓 = { ...T.三頭下壓, one:1, f:s => [...SOFT, ['bdir','uarm右',V([0.12,-1,0.15],[0.12,-1,0.06],s)], ['bdir','farm右',V([0.05,0.3,1],[0.05,-1,0.1],s)], ['bpalm',[-1,0,0]]] };
  const OHE = s => [['bdir','uarm',[0.15,1,0.06]], ['bdir','farm',V([-0.15,-0.6,-0.78],[0.05,1,0.05],s)], ['bpalm',[-1,0,0]]];
  T.過頭三頭 = { cam:[1.57, 0.15], eq:'goblet', frame:'upper', tr:TR(-3,1,-6,-1), f:pre(SOFT, OHE) };
  T.滑輪過頭三頭 = { ...T.過頭三頭, eq:'handle', cable:[0,-3,-7], tr:TR(8,16,0,3) };
  T.三頭後踢 = { cam:[1.45, 0.12], eq:'db', f:s => [...BEND(45), ['dir','uarm',[0.12,0.1,-1]], ['dir','farm',V([0.05,-1,0.05],[0.05,0.12,-1],s)], ['palm',[-1,0,0]]] };
  T.仰臥三頭 = { gw:2.5, cam:[1.3, 0.35], eq:'bar', barLen:4.5, lock:0, props:BENCH, f:pre(LIE, s => [['dir','uarm',[0.12,1,-0.3]], ['dir','farm',V([0.02,-0.2,-1],[0.1,1,-0.25],s)], ['palm',[0,0.3,1]]]) };
  T.雙槓 = { dn:1, cam:[1.2, 0.15], zoom:1.05, tr:TR(-6,12,-4,4), eq:'rails', lock:0, anchor:'hands', f:s => [['rot','hip','x',15], ['dir','uarm',V([0.25,-1,-0.1],[0.3,-0.3,-0.9],s)], ['dir','farm',[0.06,-1,0.05]], ['palm',[-1,0,0]], ['dir','thigh',[0.1,-1,0.15]], ['dir','shin',[0.05,-0.6,-0.8]]] };
  T.機械雙槓 = { cam:[1.3, 0.15], eq:'handle', lock:0, props:[...SEATP, ...BACKP], f:pre(SEAT, s => [['dir','uarm',V([0.3,-0.3,-0.9],[0.25,-1,-0.1],s)], ['dir','farm',[0.06,-1,0.05]], ['palm',[-1,0,0]]]) };
  // ── 背 ──
  const PULL = (p, end) => s => [['dir','uarm',V([0.42,1,0.3],end || [0.8,-0.5,0.2],s)], ['dir','farm',V([0.35,1,0.25],[-0.05,1,0.35],s)], ['bpalm',p]];
  T.引體向上 = { gw:4.2, cam:[2.6, 0.12], eq:'bar', noPlates:1, barLen:5.5, lock:0, anchor:'hands', tr:TR(-8,-16,0,-9), f:pre([['dir','thigh',[0.08,-1,0.05]], ['dir','shin',[0.04,-1,-0.3]]], PULL([0,0,1])) };
  T.反手引體 = { ...T.引體向上, gw:2.7, f:pre([['dir','thigh',[0.08,-1,0.05]], ['dir','shin',[0.04,-1,-0.3]]], s => [['dir','uarm',V([0.25,1,0.05],[0.2,-0.75,0.6],s)], ['dir','farm',V([0.2,1,0.05],[0.05,1,0.1],s)], ['bpalm',[0,0,-1]]]) };
  T.下拉 = { gw:4.2, cam:[2.6, 0.15], eq:'bar', noPlates:1, barLen:5.5, lock:0, props:SEATP, tr:TR(-14,-20,0,-9), f:pre(SEAT, PULL([0,0,1])) };
  T.站姿下拉 = { ...T.下拉, lock:1, props:null, tr:TR(-6,-12,0,-9), f:pre(SOFT, PULL([0,0,1])) };
  T.直臂下拉 = { gw:2.7, cam:[1.45, 0.1], eq:'bar', noPlates:1, barLen:3.5, cable:[0,9,7], tr:TR(30,10,4,-5), f:s => [...SOFT, ['dir','uarm',V([0.2,0.75,0.65],[0.15,-1,-0.1],s)], ['dir','farm',V([0.18,0.75,0.68],[0.12,-1,-0.05],s)], ['bpalm',[0,-1,0]]] };
  const ROW = p => s => [...BEND(56), ...TR(4,-6,6,-7)(s), ['dir','uarm',V([0.14,-1,0.08],[0.35,-0.25,-0.88],s)], ['dir','farm',V([0.12,-1,0.06],[0.05,-1,0.3],s)], ['palm',p]];
  T.槓鈴划船 = { gw:2.9, cam:[1.15, 0.2], eq:'bar', f:ROW([0,0,-1]) };
  T.啞鈴划船 = { ...T.槓鈴划船, eq:'db', f:ROW([-1,0,0]) };
  T.單手划船 = { ...T.槓鈴划船, eq:'db', one:1, props:[['box',[-2.2,-3.8,5.2],[2.2,0.5,4.6]], ['box',[-2.2,-6.2,5.2],[0.7,4.2,0.7]]], f:s => [...BEND(62), ...TR(1,0,1,-2)(s), ['rot','spine','y',V([3],[-8],s)[0]], ['dir','uarm右',V([0.14,-1,0.08],[0.35,-0.25,-0.88],s)], ['dir','farm右',V([0.12,-1,0.06],[0.05,-1,0.3],s)], ['dir','uarm左',[0.15,-1,0.35]], ['dir','farm左',[0.1,-1,0.3]], ['palm',[-1,0,0]]] };
  T.坐姿划船 = { cam:[1.45, 0.15], eq:'handle', lock:0, props:SEATP, tr:TR(16,-7,10,-7), f:pre(SEAT, s => [['bdir','uarm',V([0.12,-0.05,1],[0.33,-0.85,-0.42],s)], ['bdir','farm',V([0.1,-0.05,1],[-0.05,0.08,1],s)], ['bpalm',[-1,0,0]]]) };
  T.山羊挺身 = { cam:[1.5, 0.2], lock:0, grip:0.4, props:[['box',[0,-1.3,-2.6],[2.8,1.0,4.5]]], f:s => [['body','x',90], ['rot','hip','x',V([70],[0],s)[0]], ['bdir','uarm',[0.45,-0.55,0.7]], ['bdir','farm',[-0.95,0.25,0.15]]] };
  // ── 腿 ──
  const SQ = (h, arms) => s => [['rot','hip','x',V([0],[h],s)[0]], ['dir','thigh',V([0.18,-1,0.06],[0.36,-0.25,0.9],s)], ['dir','shin',V([0.06,-1,0],[0.17,-0.8,-0.58],s)], ['keep','foot'], ...arms];
  T.深蹲 = { dn:1, cam:[1.1, 0.15], eq:'bar', f:SQ(38, [['bdir','uarm',[0.55,-0.75,-0.55]], ['bdir','farm',[0.2,0.95,-0.05]], ['bpalm',[0,0,1]]]) };
  T.前蹲舉 = { ...T.深蹲, barAt:[5.3,1.35], f:SQ(22, [['bdir','uarm',[0.2,-0.48,0.87]], ['bdir','farm',[0.1,0.8,-0.6]], ['bpalm',[0,0.6,0.8]], ['bdir','hand',[0,0.6,-0.8]], ['grip',0.6]]) };
  T.高腳杯深蹲 = { ...T.深蹲, eq:'goblet', f:SQ(25, [['bdir','uarm',[0.3,-0.65,0.7]], ['bdir','farm',[-0.6,0.75,0.3]], ['bpalm',[-1,0,0]]]) };
  T.哈克深蹲 = { ...T.深蹲, eq:'handle', props:INCLP(-22).slice(0, 1), f:s => [['body','x',-22], ['rot','neck','x',10], ['dir','thigh',V([0.16,-0.9,0.42],[0.32,0.05,1],s)], ['dir','shin',V([0.06,-0.92,0.38],[0.14,-1,-0.12],s)], ['keep','foot'], ['bdir','uarm',[0.35,-0.85,0.35]], ['bdir','farm',[0.05,0.75,0.7]], ['bpalm',[-1,0,0]]] };
  // 後腳小腿的角度：算到腳尖剛好點在地上（大腿 3.24、小腿 3.93、腳掌 1.38 長）
  const backShin = s => { const c = v => -v[1] / Math.hypot(...v), up = 3.24 * (c(V([0.1,-1,0.22],[0.12,-0.12,1],s)) - c(V([0.1,-1,-0.3],[0.1,-1,0.05],s))) + 3.93 * c(V([0.05,-1,0],[0.05,-1,-0.22],s)) + 0.42 - 1.04, y = Math.min(0.98, up / 3.93); return [0.05, -y, -Math.sqrt(1 - y * y)]; };
  T.跨步蹲 = { dn:1, cam:[1.3, 0.12], eq:'db', tr:TR(2,8), f:s => [['dir','thigh右',V([0.1,-1,0.22],[0.12,-0.12,1],s)], ['dir','shin右',V([0.05,-1,0],[0.05,-1,-0.22],s)], ['keep','foot右'],
    ['dir','thigh左',V([0.1,-1,-0.3],[0.1,-1,0.05],s)], ['dir','shin左',backShin(s)], ['dir','foot左',[0.05,-0.75,0.65]], ...HANG, ['palm',[-1,0,0]]] };
  T.腿伸 = { cam:[1.5, 0.1], eq:'handle', lock:0, props:[...SEATP, ...BACKP], f:s => [...SEAT.filter(o => o[1] !== 'shin'), ['dir','shin',V([0.05,-1,0.15],[0.05,0.1,1],s)], ['dir','uarm',[0.3,-1,-0.1]], ['dir','farm',[0.1,-1,0.15]], ['palm',[-1,0,0]]] };
  T.腿推 = { cam:[1.45, 0.2], eq:'handle', lock:0, props:INCLP(-50), f:s => [['body','x',-50], ['y',-2.6], ['dir','thigh',V([0.2,0.95,0.25],[0.14,0.62,0.77],s)], ['dir','shin',V([0.06,0.1,1],[0.12,0.62,0.77],s)], ['dir','foot',[0.1,0.8,-0.6]], ['bdir','uarm',[0.2,-1,0.1]], ['bdir','farm',[0.1,-0.2,1]], ['bpalm',[-1,0,0]]] };
  const DL = (h, th, sh, arm) => s => [['rot','hip','x',V([0],[h],s)[0]], ['rot','spine','x',V([0],[8],s)[0]], ['dir','thigh',V([0.15,-1,0.05],th,s)], ['dir','shin',V([0.06,-1,0.05],sh,s)], ['keep','foot'], ['dir','uarm',arm || [0.14,-1,0.02]], ['dir','farm',arm || [0.14,-1,0.02]], ['palm',[0,0,-1]]];
  T.硬舉 = { dn:1, cam:[1.25, 0.15], eq:'bar', f:DL(62, [0.2,-0.72,0.66], [0.12,-0.92,-0.38]) };
  T.羅馬尼亞硬舉 = { ...T.硬舉, f:DL(72, [0.15,-1,0.18], [0.06,-1,-0.1]) };
  T.啞鈴羅馬尼亞 = { ...T.羅馬尼亞硬舉, eq:'db' };
  T.相撲硬舉 = { ...T.硬舉, cam:[0.7, 0.15], f:s => [['rot','hip','x',V([0],[40],s)[0]], ['dir','thigh',V([0.42,-1,0.12],[0.72,-0.55,0.42],s)], ['dir','shin',V([0.3,-1,0],[0.32,-0.92,-0.25],s)], ['keep','foot'], ['dir','uarm',[0.03,-1,0.02]], ['dir','farm',[0.02,-1,0.02]], ['palm',[0,0,-1]]] };
  T.臀推 = { cam:[1.2, 0.25], eq:'bar', lock:0, props:[['box',[0,-1.4,-4.9],[6,3.9,2.2]]], f:s => [['body','x',V([-62],[-88],s)[0]], ['y',V([-0.92],[0.9],s)[0]], ['dir','thigh',V([0.25,0.45,0.85],[0.25,0.02,1],s)], ['dir','shin',[0.05,-1,0.1]], ['keep','foot'], ['bdir','uarm',[0.42,-0.9,0.05]], ['bdir','farm',[-0.12,-0.95,0.32]], ['bpalm',[0,0,-1]]] };
  T.坐姿腿彎舉 = { cam:[1.5, 0.1], eq:'handle', lock:0, props:[...SEATP, ...BACKP], f:s => [...SEAT.filter(o => o[1] !== 'shin'), ['dir','shin',V([0.05,-0.05,1],[0.05,-0.85,-0.5],s)], ['dir','uarm',[0.3,-1,-0.1]], ['dir','farm',[0.1,-1,0.15]], ['palm',[-1,0,0]]] };
  T.俯臥腿彎舉 = { cam:[1.5, 0.25], eq:'handle', lock:0, props:[['box',[0,-1.4,-1.5],[2.8,0.8,10]]], f:s => [['body','x',90], ['dir','shin',V([0.06,0,-1],[0.06,0.95,-0.3],s)], ['bdir','uarm',[0.3,0.9,0.3]], ['bdir','farm',[0.1,0.3,0.95]], ['bpalm',[0,0,-1]]] };
  T.腿後踢 = { cam:[1.5, 0.12], eq:'handle', f:s => [['rot','hip','x',35], ['dir','thigh右',V([0.1,-0.95,0.3],[0.1,-0.5,-0.86],s)], ['dir','shin右',V([0.05,-1,0.05],[0.05,-0.55,-0.83],s)], ['bdir','uarm',[0.2,-0.6,0.8]], ['bdir','farm',[0.05,0,1]], ['bpalm',[-1,0,0]]] };
  T.腿外展 = { cam:[0, 0.6], lock:0, props:[...SEATP, ...BACKP], grip:0.5, f:s => [['dir','thigh',V([0.05,-0.05,1],[0.6,-0.05,0.8],s)], ['dir','shin',V([0.03,-1,0.1],[0.3,-1,0.1],s)], ['keep','foot'], ['y',-3.6], ['dir','uarm',[0.3,-1,-0.1]], ['dir','farm',[0.1,-1,0.15]]] };
  T.腿內收 = { ...T.腿外展, f:s => T.腿外展.f(1 - s) };
  T.提踵 = { cam:[1.5, 0.05], eq:'db', frame:'lower', zoom:1.2, f:s => [['rot','foot','x',V([0],[30],s)[0]], ...HANG, ['palm',[-1,0,0]]] };
  T.坐姿提踵 = { cam:[1.5, 0.1], lock:0, props:SEATP, frame:'lower', zoom:0.85, f:s => [...SEAT.filter(o => o[0] !== 'keep'), ['rot','foot','x',V([0],[28],s)[0]], ['rot','hip','x',12], ['bdir','uarm',[0.18,-0.88,0.45]], ['bdir','farm',[0.04,-0.85,0.5]]] };
  // ── 核心 ──
  T.捲腹 = { cam:[1.5, 0.2], f:s => [['body','x',-90], ...KNEEUP, ['rot','spine','x',V([0],[40],s)[0]], ['rot','neck','x',V([0],[10],s)[0]], ...HEAD] };
  T.槓片捲腹 = { ...T.捲腹, eq:'plate', f:s => [['body','x',-90], ...KNEEUP, ['rot','spine','x',V([0],[40],s)[0]], ['bdir','uarm',[0.35,-0.6,0.7]], ['bdir','farm',[-0.75,0.45,0.5]], ['bpalm',[0,0,-1]]] };
  T.機械捲腹 = { cam:[1.5, 0.1], eq:'handle', lock:0, props:SEATP, f:pre(SEAT, s => [['rot','spine','x',V([0],[35],s)[0]], ['bdir','uarm',[0.35,-0.55,0.75]], ['bdir','farm',[-0.3,0.9,0.3]], ['bpalm',[0,0,-1]]]) };
  T.跪姿捲腹 = { cam:[1.5, 0.12], eq:'handle', cable:[0,9,3], f:s => [['dir','thigh',[0.12,-1,0.05]], ['dir','shin',[0.05,-0.05,-1]], ['dir','foot',[0.05,-0.3,-1]], ['rot','hip','x',V([15],[45],s)[0]], ['rot','spine','x',V([0],[30],s)[0]], ['bdir','uarm',[0.3,0.6,0.75]], ['bdir','farm',[-0.5,0.85,-0.1]], ['bpalm',[-1,0,0]]] };
  T.單槓抬腿 = { cam:[1.3, 0.1], eq:'bar', noPlates:1, barLen:5.5, lock:0, f:s => [['dir','uarm',[0.32,1,0]], ['dir','farm',[0.3,1,0]], ['bpalm',[0,0,1]], ['dir','thigh',V([0.08,-1,0.05],[0.14,0.2,1],s)], ['dir','shin',V([0.04,-1,0.05],[0.06,-0.85,0.5],s)]] };
  T.撐體抬腿 = { ...T.單槓抬腿, eq:'handle', f:s => [['dir','uarm',[0.2,-1,-0.05]], ['dir','farm',[0.05,0,1]], ['palm',[-1,0,0]], ['dir','thigh',V([0.08,-1,0.05],[0.14,0.2,1],s)], ['dir','shin',V([0.04,-1,0.05],[0.06,-0.85,0.5],s)]] };
  T.空中腳踏車 = { cam:[1.2, 0.35], period:3.2, f:(s, a) => { const k = (a + 1) / 2; return [['body','x',-90], ['rot','spine','x',28], ['rot','spine','y',-25 * a], ...HEAD,
    ['dir','thigh右',V([0.12,0.25,1],[0.12,0.85,0.5],k)], ['dir','shin右',V([0.05,0.25,1],[0.05,-0.6,0.8],k)], ['dir','thigh左',V([0.12,0.25,1],[0.12,0.85,0.5],1 - k)], ['dir','shin左',V([0.05,0.25,1],[0.05,-0.6,0.8],1 - k)]]; } };
  T.轉體 = { cam:[0.4, 0.35], eq:'plate', period:3.2, f:(s, a) => [['rot','hip','x',-40], ['dir','thigh',[0.15,0.55,0.83]], ['dir','shin',[0.05,-0.3,0.95]], ['rot','spine','y',30 * a], ['bdir','uarm',[0.3,-0.8,0.55]], ['bdir','farm',[-0.6,0,0.8]], ['bpalm',[-1,0,0]]] };
  T.健腹輪 = { dn:1, cam:[1.5, 0.15], eq:'handle', f:s => [['dir','thigh',V([0.12,-1,0.1],[0.12,-0.55,-0.83],s)], ['dir','shin',[0.05,-0.05,-1]], ['dir','foot',[0.05,-0.3,-1]], ['rot','hip','x',V([70],[82],s)[0]], ['dir','uarm',V([0.15,-1,0.15],[0.12,-0.3,1],s)], ['dir','farm',V([0.15,-1,0.15],[0.12,-0.3,1],s)], ['palm',[0,-1,0]]] };
  T.棒式 = { cam:[1.4, 0.2], grip:0.5, tr:TR(0,0,-2,2), f:s => [['body','x',V([88],[85],s)[0]], ['dir','uarm',[0.15,-1,0]], ['dir','farm',[-0.1,0,1]], ['palm',[0,-1,0]]] };
  return { tempo:[0.95, 0.3, 1.35, 0.2], times:0, palmSign:-1, thumbDeg:40, sh:{ from:40, up:0.42, max:50, fwd:14, back:12, part:0.85, roll:0.45, twist:0.45 }, T };   // tempo＝一下的節奏（秒）：[出力, 頂點停一下, 放下, 換下一下前停一下]；模板有 period 的（左右輪流）照等速。sh＝肩帶跟手臂連動（度）；part＝上臂擺動在肩關節轉的比例（其餘在上臂，肩膀上緣才不會凹）、roll＝上臂自轉分給肩頭的比例、twist＝翻掌分給前臂前半段的比例   // times＝播幾次就自動縮起來（0＝一直播）
})();
const FIG_SKINS = {
  // light／dark：淺色、深色模式的顏色。paper＝底色、ink＝線、accent＝練得多的部位、rim＝邊緣反光
  // groove＝肌肉交界凹溝的深淺（預設 0.3，0＝不畫）；fiber＝肌纖維細紋的深淺（預設 0.3）
  基礎: { light:{ paper:0xffffff, ink:0x5a3a28, accent:0xa4552f, rim:0xfff1e4 }, dark:{ paper:0xe9e7e3, ink:0x2a1810, accent:0x9a4e2c, rim:0xffe6d0 },
          accentAmt:1, line:0.4, carve:0.5, carveW:2.0, shadow:0.66, toon:0.35, rim:0.2, outline:0.04, marble:0, metal:0.15 },
  線稿: { light:{ paper:0xffffff, ink:0x1f1f1d, accent:0x1f1f1d, rim:0xffffff }, dark:{ paper:0x2a2a29, ink:0xeeeeec, accent:0xeeeeec, rim:0x2a2a29 },
          accentAmt:0.62, line:0.7, carve:0.35, carveW:1.4, shadow:0.86, toon:0, rim:0, outline:0.05, marble:0, metal:0 , fiber:0.25 },
  雕像: { light:{ paper:0xffffff, ink:0x1f1f1d, accent:0xf29a62, rim:0xffffff }, dark:{ paper:0x4a4a48, ink:0xeeeeec, accent:0xe8925a, rim:0x9a9a96 },
          accentAmt:1, line:0.8, carve:0.7, carveW:2.4, shadow:0.68, toon:1, rim:0.35, outline:0.05, marble:0, metal:0 },
  大理石: { light:{ paper:0xeeebe4, ink:0x55606e, accent:0xd9c9a8, rim:0xffffff }, dark:{ paper:0xd8d4cc, ink:0x2c3440, accent:0xc4b08a, rim:0xffffff },
          accentAmt:0.8, line:0.45, carve:0.6, carveW:2.2, shadow:0.55, toon:0.3, rim:0.25, outline:0.035, marble:1, metal:0 , fiber:0.15 },
  青銅: { light:{ paper:0x8a5a2b, ink:0x2a1a0c, accent:0xc8923f, rim:0xf6d28a }, dark:{ paper:0x7a4f26, ink:0x1a0f06, accent:0xd9a04a, rim:0xf6d28a },
          accentAmt:0.7, line:0.55, carve:0.7, carveW:2.2, shadow:0.45, toon:0.5, rim:0.5, outline:0.04, marble:0, metal:1 },
  // 器材圖：像健身器材上的肌肉貼紙，米白人體＋深色細線勾肌肉分界，練得多的部位整塊亮橘黃，光影很平
  器材圖: { light:{ paper:0xf7f3ea, ink:0x2b2b2b, accent:0xf5a01a, rim:0xffffff }, dark:{ paper:0xe9e3d6, ink:0x1a1a1a, accent:0xf29a12, rim:0xffffff },
          accentAmt:2.4, line:0.9, carve:0.75, carveW:1.6, shadow:0.82, toon:1, rim:0, outline:0.05, marble:0, metal:0, cavity:0.15, groove:0.15 , fiber:0.25 },
  // 素描：單一暖棕褐（sepia）膚色、不分色塊，肌肉靠柔和明暗、凹處陰影、肌肉溝和暗面的細排線做出立體感（參考達文西風人體素描）
  素描: { light:{ paper:0xc8a47a, ink:0x3a2616, accent:0xa87a4e, rim:0xf6e4c4 }, dark:{ paper:0xbf9a6f, ink:0x2a1a0e, accent:0x9e7046, rim:0xf0dcb8 },
          accentAmt:0.22, line:0, carve:0.22, carveW:4.5, shadow:0.36, toon:0, rim:0.12, outline:0.025, marble:0, metal:0.22, cavity:0.85, groove:0.6, grooveW:0.24, hatch:0.8, form:0.55, lightDir:[-0.6, 0.65, 0.45] , fiber:0.4 },
};
const FIG3D = (() => {
  const PARTS = ['胸','背','前三角','側三角','後三角','二頭','三頭','前臂','腹','股四頭','腿後','臀','小腿'];
  async function load() {
    const bin = Uint8Array.from(atob(window.MODEL_BIN), c => c.charCodeAt(0));
    const buf = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const M = window.MODEL, sz = M.sizes; let o = 0; const take = n => { const b = buf.slice(o, o + n); o += n; return b; };
    return { M, pos: new Int16Array(take(sz[0])), pos2: new Int16Array(take(sz[1])), idx: new Uint16Array(take(sz[2])), mem: new Uint8Array(take(sz[3])),
      dcf: new Int16Array(take(sz[4])), dcm: new Uint8Array(take(sz[5])), si: new Uint8Array(take(sz[6])), sw: new Uint8Array(take(sz[7])) };
  }
  // 身型：把壯版跟瘦版的差距，依部位調大小、沿表面抹順（只動法線方向的鼓起，不會把四肢抹細）
  function shapeBody(D, pMin, pMax, B) {
    const n = D.M.nv, idx = D.idx, mem = D.mem;
    const fac = PARTS.map(p => B.size[p] ?? 1), smw = PARTS.map(p => B.smooth[p] ?? 0);
    const nb = Array.from({ length:n }, () => new Set());
    for (let t = 0; t < idx.length; t += 3) for (let a = 0; a < 3; a++) { const i = idx[t+a], j = idx[t+(a+1)%3]; nb[i].add(j); nb[j].add(i); }
    const NB = nb.map(x => Int32Array.from(x));
    const smooth = (X, it) => { let A = X; for (let k = 0; k < it; k++) { const Bf = new Float32Array(n);
      for (let v = 0; v < n; v++) { let s = 0; const l = NB[v]; for (let q = 0; q < l.length; q++) s += A[l[q]]; Bf[v] = 0.5 * A[v] + 0.5 * (l.length ? s / l.length : A[v]); } A = Bf; } return A; };
    const f = new Float32Array(n), w = new Float32Array(n);
    for (let v = 0; v < n; v++) { let s = 0, a = 0, b = 0; for (let p = 0; p < 13; p++) { const m = mem[v*13+p] / 255; s += m; a += m * fac[p]; b += m * smw[p]; }
      const k = Math.min(1, s); f[v] = s > 1e-3 ? k * a / s + (1 - k) : 1; w[v] = s > 1e-3 ? k * b / s : 0; }
    const fs = smooth(f, 6), ws = smooth(w, 6);
    const vn = new Float32Array(n * 3);
    for (let t = 0; t < idx.length; t += 3) { const i = idx[t]*3, j = idx[t+1]*3, k = idx[t+2]*3;
      const ux = pMin[j]-pMin[i], uy = pMin[j+1]-pMin[i+1], uz = pMin[j+2]-pMin[i+2], vx = pMin[k]-pMin[i], vy = pMin[k+1]-pMin[i+1], vz = pMin[k+2]-pMin[i+2];
      const cx = uy*vz-uz*vy, cy = uz*vx-ux*vz, cz = ux*vy-uy*vx; for (const q of [i, j, k]) { vn[q] += cx; vn[q+1] += cy; vn[q+2] += cz; } }
    const a = new Float32Array(n);
    for (let v = 0; v < n; v++) { const o = v*3, l = Math.hypot(vn[o], vn[o+1], vn[o+2]) || 1; vn[o] /= l; vn[o+1] /= l; vn[o+2] /= l;
      a[v] = (pMax[o]-pMin[o]) * vn[o] + (pMax[o+1]-pMin[o+1]) * vn[o+1] + (pMax[o+2]-pMin[o+2]) * vn[o+2]; }
    const as = smooth(a, B.smoothPasses || 0);
    const leg = [9, 10, 12].map(p => p), il = B.innerLeg ?? 1;
    for (let v = 0; v < n; v++) {
      let lg = 0; for (const p of leg) lg += mem[v*13+p] / 255;
      const o = v*3, x = pMin[o], med = x * vn[o] < 0 ? Math.min(1, -vn[o] * Math.sign(x) * 1.5) : 0;   // 法線朝身體中線＝內側
      const keep = 1 - (1 - il) * med * Math.min(1, lg * 1.5) * (pMin[o+1] < 0 ? 1 : 0);
      for (let c = 0; c < 3; c++) { const q = o + c, d = pMax[q] - pMin[q];
        pMax[q] = pMin[q] + (d + (as[v] - a[v]) * vn[q] * ws[v]) * fs[v] * keep; } }
    if (B.face === 'sculpt') {
      D.inner = faceInsideMemo(pMin, idx, n, B);   // 嘴巴、眼睛裡面的點不畫，開口補起來
      D.ear = new Uint8Array(n); for (let v = 0; v < n; v++) { const o = v*3; if (Math.abs(pMin[o]) > 0.7 && pMin[o+1] > 6.5 && pMin[o+1] < 7.25 && pMin[o+2] > 0.1 && pMin[o+2] < 0.75) D.ear[v] = 1; }   // 耳朵（量臉寬時不算）
      D.mouth = fillHoles(idx, pMin, n, D.inner);
      const F = D.mouth.tri.concat(D.mouth.cap), nf = Array.from({ length:n }, () => new Set());
      for (let t = 0; t < F.length; t += 3) for (let a = 0; a < 3; a++) { const i = F[t+a], j = F[t+(a+1)%3]; nf[i].add(j); nf[j].add(i); }
      for (let v = 0; v < n; v++) NB[v] = Int32Array.from(nf[v]);   // 之後的抹順改用補好洞的臉
      for (const P of [pMin, pMax]) sculptHead(P);
      for (let v = 0; v < n; v++) { const o = v*3, e = Math.min(1, Math.max(0, (pMin[o+1] - 5.85) / 0.15)); if (!e) continue;   // 頭不跟著練壯變形，壯版的頭直接用同一顆
        for (let a = 0; a < 3; a++) pMax[o+a] += (pMin[o+a] - pMax[o+a]) * e; }
    }
    // ── 身型修飾（只改形狀，不用重建模型）──
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // 臀：下半部做成圓頂、底下一條臀下橫紋、側面髖部後方微凹（瘦的時候小小的，練壯就明顯）
    const G = B.glute || {};
    for (const [P, amp] of [[pMin, G.thin ?? 0.1], [pMax, G.big ?? 0.28]]) for (let v = 0; v < n; v++) {
      const o = v*3, x = pMin[o], y = pMin[o+1], lx = Math.abs(x), nz = vn[o+2], nx = vn[o] * Math.sign(x || 1);
      if (y < -1.4 || y > 1.4 || lx > 1.9) continue;
      let lg = 0; for (const p of [9, 10, 12]) lg += mem[v*13+p] / 255; if (lg > 0.8 && y < -1) continue;
      const back = sm(0.15, 0.55, -nz), ry = y > (G.y ?? 0) ? 0.95 : 0.6, r2 = ((lx - 0.62) / 0.62) ** 2 + ((y - (G.y ?? 0)) / ry) ** 2;
      let d = r2 < 1 ? amp * (1 - r2) ** 2 * back : 0;
      d -= (G.fold ?? 0.06) * (amp / (G.big ?? 0.28)) * Math.exp(-(((y - (G.foldY ?? -0.55)) / 0.07) ** 2)) * back * (1 - sm(0.55, 1.1, lx)) * sm(0.04, 0.15, lx);   // 臀下橫紋
      d -= (G.side ?? 0.05) * (amp / (G.big ?? 0.28)) * Math.exp(-(((y - 0.1) / 0.3) ** 2)) * sm(0.45, 0.85, nx) * Math.exp(-(((pMin[o+2] + 0.25) / 0.35) ** 2));   // 側面凹窩
      if (d) for (let a = 0; a < 3; a++) P[o+a] += vn[o+a] * d; }
    // V 形：練壯時腰（肋骨下緣到骨盆上緣）往內收，肩背寬度不變
    if (B.waist) for (let v = 0; v < n; v++) { const o = v*3, y = pMin[o+1]; if (Math.abs(pMin[o]) > 1.9) continue;
      let ar = 0; for (const p of [5, 6, 7]) ar += mem[v*13+p] / 255; if (ar > 0.3) continue;
      pMax[o] *= 1 - B.waist * Math.exp(-(((y - 1.8) / 0.65) ** 2)); }
    // 倒三角：闊背肌往兩側撐開（腋下到肋骨，越往下越少，接到收窄的腰）、肩膀做成圓頂（圓肩），只加在壯版
    const VS = B.vshape;
    if (VS) for (let v = 0; v < n; v++) { const o = v*3, x = pMin[o], y = pMin[o+1], z = pMin[o+2], lx = Math.abs(x), sg = Math.sign(x || 1);
      const ar = (mem[v*13+5] + mem[v*13+6] + mem[v*13+7]) / 255, dl = (mem[v*13+2] + mem[v*13+3] + mem[v*13+4]) / 255;
      if (VS.lat && lx < 1.6 && ar < 0.3 && y > 2.2 && y < 4.6) {
        const nx = vn[o] * sg, w = sm(0.15, 0.6, nx) * sm(0.55, 1.0, lx) * Math.exp(-(((y - VS.latY) / (y < VS.latY ? 0.75 : 0.5)) ** 2)) * (1 - ar / 0.3) * sm(-0.2, 0.2, 0.6 - vn[o+2]);
        pMax[o] += sg * VS.lat * w; pMax[o+2] -= VS.lat * 0.3 * w; }
      if (VS.delt && dl > 0.05) { const R = VS.deltR || 0.6, r2 = ((lx - 2.1) ** 2 + (y - 4.55) ** 2 + (z - 0.12) ** 2) / (R * R);
        if (r2 < 1) { const d = VS.delt * (1 - r2) ** 2 * Math.min(1, dl * 2); for (let a = 0; a < 3; a++) pMax[o+a] += vn[o+a] * d; } } }
    // 手：指節、指甲修順，跟人台頭一樣光滑（手指形狀保留）
    if (B.handSmooth) { const hb = D.M.bones.map(b => b.g === 1 && Math.abs(b.h[0]) >= 4.5), H = [];
      for (let v = 0; v < n; v++) { let w = 0, t = 0; for (let k = 0; k < 4; k++) { const q = D.sw[v*4+k]; t += q; if (hb[D.si[v*4+k]]) w += q; } if (t && w / t > 0.5) H.push(v); }
      for (const P of [pMin, pMax]) for (let k = 0; k < B.handSmooth; k++) for (const wt of [0.5, -0.53]) { const Q = P.slice();
        for (const v of H) { const l = NB[v], o = v*3; if (!l.length) continue; let sx = 0, sy = 0, sz = 0;
          for (let q = 0; q < l.length; q++) { const p = l[q]*3; sx += Q[p]; sy += Q[p+1]; sz += Q[p+2]; }
          P[o] += (sx / l.length - Q[o]) * wt; P[o+1] += (sy / l.length - Q[o+1]) * wt; P[o+2] += (sz / l.length - Q[o+2]) * wt; } } }
    // 基礎體型：完全沒練也帶一點肌肉（瘦版往壯版靠一點；頭不變）
    if (B.baseMuscle) for (let i = 0; i < n * 3; i++) pMin[i] += (pMax[i] - pMin[i]) * B.baseMuscle;
    // 人台頭（照平面設計稿）：保留原本頭型、鼻子、嘴唇、下巴、耳朵、眉骨；眼睛做成光滑眼窩，正面收成雞蛋臉
    function sculptHead(P) {
      const relax = (R, it, w) => { for (let k = 0; k < it; k++) for (const v of R) { const l = NB[v], o = v*3; let sx = 0, sy = 0, sz = 0;
        for (let q = 0; q < l.length; q++) { const p = l[q]*3; sx += P[p]; sy += P[p+1]; sz += P[p+2]; }
        P[o] += (sx / l.length - P[o]) * w; P[o+1] += (sy / l.length - P[o+1]) * w; P[o+2] += (sz / l.length - P[o+2]) * w; } };
      const live = v => !D.inner[v] && NB[v].length > 0;
      // 眼窩：眼睛那一塊先攤平成一片膜（眼皮、眼縫都抹掉），再往內壓出淺凹
      for (const sx of [-1, 1]) { const R = [], rr = (x, y) => ((x - 0.31 * sx) / 0.3) ** 2 + ((y - 6.99) / 0.19) ** 2;
        for (let v = 0; v < n; v++) { const o = v*3; if (live(v) && P[o+2] > 0.9 && rr(P[o], P[o+1]) < 1) R.push(v); }
        relax(R, 250, 1);
        for (const v of R) { const o = v*3, r = Math.min(1, rr(P[o], P[o+1])); P[o+2] -= (B.eyeDepth ?? 0.09) * (1 - r) ** 2 * (1 + 2 * r); }   // 中間最深、邊緣平順接回臉
        relax(R, 6, 0.5); }
      // 嘴：補起來的唇縫附近抹順，嘴唇閉起來
      // 嘴：先把嘴巴那塊攤平，再只加回一部分原本的唇形（人台的嘴唇是淡淡的，不嘟出來）
      const Mo = []; for (let v = 0; v < n; v++) { const o = v*3; if (live(v) && P[o+2] > 1.05 && (P[o] / 0.3) ** 2 + ((P[o+1] - 6.25) / 0.17) ** 2 < 1) Mo.push(v); }
      const M0 = Mo.map(v => [P[v*3], P[v*3+1], P[v*3+2]]);
      relax(Mo, 200, 1);
      Mo.forEach((v, i) => { const o = v*3, r = (M0[i][0] / 0.3) ** 2 + ((M0[i][1] - 6.25) / 0.17) ** 2, k = (B.lips ?? 0.6) + (1 - (B.lips ?? 0.6)) * r * r;
        for (let a = 0; a < 3; a++) P[o+a] += (M0[i][a] - P[o+a]) * k; });
      relax(Mo, 4, 0.5);
      // 臉頰：顴骨下面到下顎原本是凹的（瘦臉），先在那塊拉一張平順的膜，凹下去的地方往外補到膜上
      for (const sx of [-1, 1]) { const R = [], rr = (x, y) => ((x - 0.42 * sx) / 0.34) ** 2 + ((y - 6.4) / 0.36) ** 2;
        for (let v = 0; v < n; v++) { const o = v*3; if (live(v) && !D.ear[v] && P[o+2] > 0.35 && Math.abs(P[o]) > 0.13 && rr(P[o], P[o+1]) < 1) R.push(v); }
        const P0 = R.map(v => [P[v*3], P[v*3+1], P[v*3+2]]);
        relax(R, 150, 1);
        R.forEach((v, i) => { const o = v*3, q = P0[i], r = rr(q[0], q[1]), nx = q[0], nz = q[2] - 0.35, nl = Math.hypot(nx, nz) || 1;
          const d = (Math.max(0, ((P[o] - q[0]) * nx + (P[o+2] - q[2]) * nz) / nl) + (B.cheek ?? 0.05)) * (1 - r) ** 2 * (1 + 2 * r);   // 補平之後再鼓一點點
          P[o] = q[0] + nx / nl * d; P[o+1] = q[1]; P[o+2] = q[2] + nz / nl * d; });
        relax(R, 3, 0.5); }
      // 雞蛋臉：下半臉（下巴、下顎）往中間收，上寬下窄
      const S = [[5.7, 1], [5.88, 0.8], [6.05, 0.72], [6.2, 0.8], [6.4, 0.92], [6.6, 0.97], [6.8, 1]];
      for (let v = 0; v < n; v++) { const o = v*3, y = P[o+1]; if (y <= 5.7 || y >= 6.8) continue; let i = 1; while (S[i][0] < y) i++;
        const t = (y - S[i-1][0]) / (S[i][0] - S[i-1][0]), sc = S[i-1][1] + (S[i][1] - S[i-1][1]) * t;
        const e = Math.min(1, Math.max(0, (P[o+2] - 0.45) / 0.45)), wz = e * e * (3 - 2 * e); P[o] *= 1 - (1 - sc) * wz; }
      // 正面輪廓：下巴到耳下超出蛋形的部分（下顎角往外翹的地方）往內收，脖子不動
      const egg = y => y >= 7.2 ? 0.72 : 0.72 * Math.sqrt(Math.max(0, 1 - ((7.2 - y) / 1.28) ** 2));
      for (let v = 0; v < n; v++) { const o = v*3, y = P[o+1]; if (y <= 5.85 || y >= 6.6 || D.inner[v]) continue;
        const T = Math.max(egg(y), 0.43), ax = Math.abs(P[o]); if (ax <= T) continue;
        const e = Math.min(1, (y - 5.85) / 0.15, (6.6 - y) / 0.15); P[o] = Math.sign(P[o]) * (ax - (ax - T) * 0.75 * e); }
      // 對齊平面稿：每個高度量一次臉寬（不算耳朵、脖子），照雞蛋臉的寬度放大或縮小，臉頰補回來
      const zt = y => y < 6.35 ? 0.75 : -9, ear = o => D.ear[o / 3];
      const Y0 = 6.0, dy = 0.1, nbnd = 13, wd = new Float32Array(nbnd);
      for (let v = 0; v < n; v++) { const o = v*3, b = Math.round((P[o+1] - Y0) / dy); if (b < 0 || b >= nbnd || !live(v) || P[o+2] < zt(P[o+1]) || ear(o)) continue; wd[b] = Math.max(wd[b], Math.abs(P[o])); }
      const kr = Array.from(wd, (w, b) => w > 0.1 ? Math.min(1.3, Math.max(0.85, egg(Y0 + b * dy) / w)) : 1);
      const ks = kr.map((k, b) => (kr[Math.max(0, b-1)] + 2 * k + kr[Math.min(nbnd-1, b+1)]) / 4);
      for (let v = 0; v < n; v++) { const o = v*3, y = P[o+1], t = (y - Y0) / dy; if (t < -1 || t > nbnd) continue;
        const b0 = Math.max(0, Math.min(nbnd - 1, Math.floor(t))), b1 = Math.min(nbnd - 1, b0 + 1), f = Math.min(1, Math.max(0, t - b0));
        let k = ks[b0] + (ks[b1] - ks[b0]) * f; const fade = Math.min(1, t + 1, nbnd - t); k = 1 + (k - 1) * Math.max(0, fade);
        const lo = y < 6.35 ? 0.45 : -0.6, e = Math.min(1, Math.max(0, (P[o+2] - lo) / 0.4)); P[o] *= 1 + (k - 1) * e * e * (3 - 2 * e); }
      // 整體修順成人台質感（λ/μ 交替，不會越抹越小）
      const Hd = []; for (let v = 0; v < n; v++) if (live(v) && P[v*3+1] > 5.95) Hd.push(v);
      for (let k = 0; k < (B.headSmooth ?? 6); k++) { relax(Hd, 1, 0.5); relax(Hd, 1, -0.53); }
      // 頭頂：原本的網格比較粗、有點凹凸，額頭以上慢慢貼到圓順的蛋殼上
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const v of Hd) { const o = v*3; if (P[o+1] < 6.55 || Math.abs(P[o]) > 0.75) continue; for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], P[o+a]); mx[a] = Math.max(mx[a], P[o+a]); } }
      const r = [(mx[0] - mn[0]) / 2, (mx[1] - 6.1) / 2, (mx[2] - mn[2]) / 2 * 0.97], c = [0, mx[1] - r[1], (mx[2] + mn[2]) / 2];
      for (const v of Hd) { const o = v*3, e = Math.min(1, Math.max(0, (P[o+1] - 7.3) / 0.35)); if (!e) continue; const k = e * e * (3 - 2 * e);
        const dx = (P[o] - c[0]) / r[0], dy = (P[o+1] - c[1]) / r[1], dz = (P[o+2] - c[2]) / r[2], d = (Math.hypot(dx, dz) ** 2.4 + Math.abs(dy) ** 2.4) ** (1 / 2.4) || 1;   // 頭頂圓一點、不尖
        for (let a = 0; a < 3; a++) P[o+a] += (c[a] + [dx, dy, dz][a] / d * r[a] - P[o+a]) * k; }
      relax(Hd.filter(v => P[v*3+1] > 7.1), 4, 0.5);
    }
  }
  // faceInside 是建人物最花時間的一步（每次結果都一樣），算一次存在手機，下次直接用；模型或身型設定變了就重算
  function faceInsideMemo(P, idx, n, B) {
    let h = 0; for (let i = 0; i < P.length; i += 7) h = (h * 31 + Math.round(P[i] * 1000)) | 0;
    const key = [n, idx.length, h, JSON.stringify(B)].join('|');
    try { const c = JSON.parse(localStorage.getItem('tl_fig_inner') || 'null'); if (c && c.key === key) { const a = new Uint8Array(n); c.v.forEach(v => a[v] = 1); return a; } } catch (e) {}
    const a = faceInside(P, idx, n);
    try { const v = []; a.forEach((x, i) => { if (x) v.push(i); }); localStorage.setItem('tl_fig_inner', JSON.stringify({ key, v })); } catch (e) {}
    return a;
  }
  // 臉裡面的點（口腔、牙齒、舌頭、眼皮後面）：從那個點往各方向看都會碰到臉，代表被包在臉裡面
  function faceInside(P, idx, n) {
    const T = [], bb = [];
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t]*3, b = idx[t+1]*3, c = idx[t+2]*3, cy = (P[a+1]+P[b+1]+P[c+1])/3, cx = (P[a]+P[b]+P[c])/3;
      if (cy > 5.6 && cy < 7.6 && Math.abs(cx) < 1.3) { T.push(a, b, c); bb.push(Math.min(P[a], P[b], P[c]), Math.max(P[a], P[b], P[c]), Math.min(P[a+1], P[b+1], P[c+1]), Math.max(P[a+1], P[b+1], P[c+1]), Math.min(P[a+2], P[b+2], P[c+2]), Math.max(P[a+2], P[b+2], P[c+2])); } }
    const DIRS = [[0,0,1],[0,-1,0],[1,0,0],[-1,0,0],[0,0.7071,0.7071],[0,-0.7071,0.7071]];
    const hit = (ox, oy, oz, d) => { for (let i = 0, j = 0; i < T.length; i += 3, j += 6) {
        if (!d[0] && (ox < bb[j] || ox > bb[j+1])) continue; if (!d[1] && (oy < bb[j+2] || oy > bb[j+3])) continue; if (!d[2] && (oz < bb[j+4] || oz > bb[j+5])) continue;
        const a = T[i], b = T[i+1], c = T[i+2];
        const e1x = P[b]-P[a], e1y = P[b+1]-P[a+1], e1z = P[b+2]-P[a+2], e2x = P[c]-P[a], e2y = P[c+1]-P[a+1], e2z = P[c+2]-P[a+2];
        const px = d[1]*e2z - d[2]*e2y, py = d[2]*e2x - d[0]*e2z, pz = d[0]*e2y - d[1]*e2x, det = e1x*px + e1y*py + e1z*pz; if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, tx = ox-P[a], ty = oy-P[a+1], tz = oz-P[a+2], u = (tx*px + ty*py + tz*pz) * inv; if (u < -1e-6 || u > 1+1e-6) continue;
        const qx = ty*e1z - tz*e1y, qy = tz*e1x - tx*e1z, qz = tx*e1y - ty*e1x, v = (d[0]*qx + d[1]*qy + d[2]*qz) * inv; if (v < -1e-6 || u+v > 1+1e-6) continue;
        if ((e2x*qx + e2y*qy + e2z*qz) * inv > 2e-3) return true; } return false; };
    const inn = new Uint8Array(n);
    for (let v = 0; v < n; v++) { const o = v*3, x = P[o], y = P[o+1], z = P[o+2]; if (y < 5.8 || y > 6.8 || Math.abs(x) > 0.7 || z < 0.3) continue;
      if (DIRS.every(d => hit(x, y, z, d))) inn[v] = 1; }
    // 眼睛：眼皮後面的凹洞（往左右上下、斜上斜下看都會碰到臉；正前方是眼縫，不算）
    const EYE = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0.5,0.866],[0,-0.5,0.866]];
    for (let v = 0; v < n; v++) { const o = v*3, x = P[o], y = P[o+1], z = P[o+2]; if (y < 6.85 || y > 7.2 || Math.abs(x) < 0.08 || Math.abs(x) > 0.6 || z < 0.8) continue;
      if (EYE.every(d => hit(x, y, z, d))) inn[v] = 1; }
    // 嘴唇往內捲的那一圈（法線朝後）也算嘴巴裡面，不然抹平後會疊在臉上翻面
    const vz = new Float32Array(n), vl = new Float32Array(n);
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t]*3, b = idx[t+1]*3, c = idx[t+2]*3;
      const ux = P[b]-P[a], uy = P[b+1]-P[a+1], uz = P[b+2]-P[a+2], wx = P[c]-P[a], wy = P[c+1]-P[a+1], wz = P[c+2]-P[a+2];
      const nx = uy*wz-uz*wy, ny = uz*wx-ux*wz, nz = ux*wy-uy*wx, l = Math.hypot(nx, ny, nz);
      for (const q of [idx[t], idx[t+1], idx[t+2]]) { vz[q] += nz; vl[q] += l; } }
    for (let v = 0; v < n; v++) { const o = v*3; if (P[o+1] > 6.15 && P[o+1] < 6.5 && Math.abs(P[o]) < 0.3 && P[o+2] > 0.8 && vz[v] < 0.2 * vl[v]) inn[v] = 1;
      if (P[o+1] > 6.88 && P[o+1] < 7.12 && Math.abs(P[o]) > 0.1 && Math.abs(P[o]) < 0.55 && P[o+2] > 0.9 && vz[v] < 0.2 * vl[v]) inn[v] = 1; }   // 眼皮內側
    return inn;
  }
  // 嘴巴、眼睛拿掉後留下的開口：用正面看（x、y）切成三角形補起來
  function fillHoles(idx0, P, n, inner) {
    const k1 = []; for (let t = 0; t < idx0.length; t += 3) if (!inner[idx0[t]] && !inner[idx0[t+1]] && !inner[idx0[t+2]]) k1.push(idx0[t], idx0[t+1], idx0[t+2]);
    const T = k1.length / 3, par = new Int32Array(T).map((_, i) => i), g = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, ed = new Map();
    for (let t = 0; t < T; t++) for (let a = 0; a < 3; a++) { const p = k1[t*3+a], q = k1[t*3+(a+1)%3], key = Math.min(p, q) * n + Math.max(p, q); if (ed.has(key)) par[g(t)] = g(ed.get(key)); else ed.set(key, t); }
    const cnt = new Map(); for (let t = 0; t < T; t++) { const r = g(t); cnt.set(r, (cnt.get(r) || 0) + 1); }
    let mr = -1, mb = 0; for (const [r, k] of cnt) if (k > mb) { mb = k; mr = r; }
    const tri = []; for (let t = 0; t < T; t++) if (g(t) === mr) tri.push(k1[t*3], k1[t*3+1], k1[t*3+2]);   // 斷開的碎片（口腔上緣）不要
    const E = new Set(); for (let t = 0; t < tri.length; t += 3) for (let a = 0; a < 3; a++) E.add(tri[t+a] * n + tri[t+(a+1)%3]);
    const nx = new Map(); for (let t = 0; t < tri.length; t += 3) for (let a = 0; a < 3; a++) { const p = tri[t+a], q = tri[t+(a+1)%3];
      if (!E.has(q * n + p) && P[p*3+1] > 5.7 && P[q*3+1] > 5.7) nx.set(q, p); }
    const cap = [], rim = new Set(), seen = new Set();
    for (const st of nx.keys()) { if (seen.has(st)) continue; const L = []; let v = st; while (v !== undefined && !seen.has(v)) { seen.add(v); L.push(v); rim.add(v); v = nx.get(v); }
      if (L.length < 3) continue;
      let area = 0; for (let i = 0; i < L.length; i++) { const a = L[i]*3, b = L[(i+1) % L.length]*3; area += P[a]*P[b+1] - P[b]*P[a+1]; }
      const sg = area >= 0 ? 1 : -1, R = L.slice(), cr = (a, b, c) => ((P[b]-P[a]) * (P[c+1]-P[a+1]) - (P[b+1]-P[a+1]) * (P[c]-P[a])) * sg;
      const push = (a, b, c) => cap.push(a, b, c);   // 照洞口的走向排，自然跟旁邊的面同一個方向
      let guard = 0;
      while (R.length > 3 && guard++ < 5000) { let done = false;
        for (let i = 0; i < R.length; i++) { const a = R[(i+R.length-1) % R.length]*3, b = R[i]*3, c = R[(i+1) % R.length]*3; if (cr(a, b, c) <= 0) continue;
          let ok = true; for (const w of R) { const p = w*3; if (p === a || p === b || p === c) continue; if (cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0) { ok = false; break; } }
          if (!ok) continue; push(a/3, b/3, c/3); R.splice(i, 1); done = true; break; }
        if (!done) { for (let i = 1; i + 1 < R.length; i++) push(R[0], R[i], R[i+1]); R.length = 0; } }
      if (R.length === 3) push(R[0], R[1], R[2]); }
    return { tri, cap, rim };
  }
  function build(D, THREE, body) {
    THREE.ColorManagement.enabled = false;   // 自訂著色器直接用色碼，不做線性轉換
    const n = D.M.nv, sc = D.M.sc;
    // 體型：每個頂點在「最瘦」與「最壯」之間，依所屬部位的等級內插
    const pMin = new Float32Array(n * 3), pMax = new Float32Array(n * 3), rest = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { pMin[i] = D.pos[i] / sc; pMax[i] = D.pos2[i] / sc; rest[i] = pMin[i]; }
    shapeBody(D, pMin, pMax, body || FIG_BODY);
    let levels = new Array(13).fill(0.3); let CV = null;
    function setLevels(L) {
      levels = L.slice(); const avg = L.reduce((a, b) => a + b, 0) / L.length;
      for (let v = 0; v < n; v++) {
        let sm = 0, acc = 0; for (let p = 0; p < 13; p++) { const m = D.mem[v*13 + p] / 255; sm += m; acc += m * L[p]; }
        const k = Math.min(1, sm), g = sm > 0.001 ? k * acc / sm + (1 - k) * avg : avg;
        for (let a = 0; a < 3; a++) rest[v*3+a] = pMin[v*3+a] + (pMax[v*3+a] - pMin[v*3+a]) * g;
        if (CV) CV.array[v] = CV.min[v] + (CV.max[v] - CV.min[v]) * g;
      }
      if (CV) CV.attr.needsUpdate = true;
      setWeights(L); ground = null;
      if (anim) anim.to = target(curName); else if (!play) { const t = target(curName); t.forEach((q, i) => cur[i].copy(q)); }
      skin(cur);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3)); g.setIndex(new THREE.BufferAttribute(D.mouth ? Uint32Array.from(D.mouth.tri.concat(D.mouth.cap)) : D.idx, 1));
    const m = [0, 1, 2, 3].map(() => new Float32Array(n * 4));
    for (let i = 0; i < n; i++) for (let p = 0; p < 13; p++) m[p >> 2][i * 4 + (p & 3)] = D.mem[i * 13 + p] / 255;
    m.forEach((a, k) => g.setAttribute('m' + k, new THREE.BufferAttribute(a, 4)));
    const df = new Float32Array(n * 4), dm = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) { df[i] = D.dcf[i] / 2000; dm[i] = D.dcm[i] / 255; }
    g.setAttribute('df', new THREE.BufferAttribute(df, 4)); g.setAttribute('dm', new THREE.BufferAttribute(dm, 4));
    g.computeVertexNormals();
    // 頭部的凹處（眼窩、鼻翼、嘴角、耳朵裡）加一點陰影，白色人台也看得出五官
    // 凹處加陰影：頭部（眼窩、鼻翼、嘴角、耳朵裡）＋身體（肌肉之間真的凹下去的地方，線條會照真實的肌肉形狀走）
    // 瘦、壯兩種體型各算一次，setLevels 時依等級混合
    const B0 = body || FIG_BODY, cav = new Float32Array(n), cavMin = new Float32Array(n), cavMax = new Float32Array(n);
    { const I = g.index.array, nb = Array.from({ length:n }, () => []);
      for (let t = 0; t < I.length; t += 3) for (let a = 0; a < 3; a++) { const i = I[t+a], j = I[t+(a+1)%3]; nb[i].push(j); nb[j].push(i); }
      const cavOf = (P, out) => { const N = new Float32Array(n * 3), c0 = new Float32Array(n);
        for (let t = 0; t < I.length; t += 3) { const i = I[t]*3, j = I[t+1]*3, k = I[t+2]*3;
          const ux = P[j]-P[i], uy = P[j+1]-P[i+1], uz = P[j+2]-P[i+2], vx = P[k]-P[i], vy = P[k+1]-P[i+1], vz = P[k+2]-P[i+2];
          const cx = uy*vz-uz*vy, cy = uz*vx-ux*vz, cz = ux*vy-uy*vx; for (const q of [i, j, k]) { N[q] += cx; N[q+1] += cy; N[q+2] += cz; } }
        for (let v = 0; v < n; v++) { const o = v*3, l = nb[v]; if (!l.length) continue; let sx = 0, sy = 0, sz = 0, e = 0;
          const nl = Math.hypot(N[o], N[o+1], N[o+2]) || 1;
          for (const q of l) { const p = q*3; sx += P[p]; sy += P[p+1]; sz += P[p+2]; e += Math.hypot(P[p]-P[o], P[p+1]-P[o+1], P[p+2]-P[o+2]); }
          c0[v] = ((sx/l.length - P[o]) * N[o] + (sy/l.length - P[o+1]) * N[o+1] + (sz/l.length - P[o+2]) * N[o+2]) / nl / (e / l.length || 1); }
        for (let k = 0; k < 2; k++) { const c1 = c0.slice(); for (let v = 0; v < n; v++) { const l = nb[v]; if (!l.length) continue; let s = 0; for (const q of l) s += c1[q]; c0[v] = 0.5 * c1[v] + 0.5 * s / l.length; } }
        for (let v = 0; v < n; v++) { const y = pMin[v*3+1], h = Math.min(1, Math.max(0, (y - 5.8) / 0.2)), hs = h * h * (3 - 2 * h);
          const head = D.mouth ? Math.min(1, Math.max(0, (c0[v] - 0.035) * 9)) : 0, bd = Math.min(1, Math.max(0, (c0[v] - (B0.bodyCavityFrom ?? 0.02)) * 12)) * (B0.bodyCavity ?? 0.6);
          out[v] = head * hs + bd * (1 - hs); } };
      cavOf(pMin, cavMin); cavOf(pMax, cavMax); cav.set(cavMin); }
    g.setAttribute('cav', new THREE.BufferAttribute(cav, 1));
    // 肌纖維：每塊肌肉一個「跨過纖維」的方向 P（纖維方向 × 那塊肌肉大致朝的方向），頂點的 fu＝位置在 P 上的投影（左右用 |x| 鏡射、交界依比例混合），
    // 著色器在 fu 每隔一段畫一條細線＝順著纖維的紋路。用瘦版站姿前的座標，動作、長壯都不會讓紋路滑動
    { const FB = B0.fiber || FIG_BODY.fiber, nz = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
      const PP = PARTS.map(p => { const d = nz((FB.dir || {})[p] || [0, 1, 0]), m = nz((FB.nrm || {})[p] || [0, 0, 1]); return nz([d[1]*m[2]-d[2]*m[1], d[2]*m[0]-d[0]*m[2], d[0]*m[1]-d[1]*m[0]]); });
      const fu = new Float32Array(n), fw = new Float32Array(n), I = g.index.array, N = new Float32Array(n * 3);
      for (let t = 0; t < I.length; t += 3) { const i = I[t]*3, j = I[t+1]*3, k = I[t+2]*3, P = pMin;
        const ux = P[j]-P[i], uy = P[j+1]-P[i+1], uz = P[j+2]-P[i+2], vx = P[k]-P[i], vy = P[k+1]-P[i+1], vz = P[k+2]-P[i+2];
        const cx = uy*vz-uz*vy, cy = uz*vx-ux*vz, cz = ux*vy-uy*vx; for (const q of [i, j, k]) { N[q] += cx; N[q+1] += cy; N[q+2] += cz; } }
      for (let v = 0; v < n; v++) { const o = v*3, x = Math.abs(pMin[o]), y = pMin[o+1], z = pMin[o+2]; let su = 0, sw = 0, sd = 0;
        const nl = Math.hypot(N[o], N[o+1], N[o+2]) || 1, nx = Math.abs(N[o]) / nl, ny = N[o+1] / nl, nz2 = N[o+2] / nl;
        for (let p = 0; p < 13; p++) { const w = (D.mem[v*13+p] / 255) ** 2; if (!w) continue; su += w * (x*PP[p][0] + y*PP[p][1] + z*PP[p][2]); sw += w; sd += w * Math.abs(nx*PP[p][0] + ny*PP[p][1] + nz2*PP[p][2]); }
        // 表面剛好朝著 P 的地方（例如胸肌上緣往下彎），等距線會繞成一圈圈像指紋，那裡淡掉
        const fd = sw > 1e-4 ? sd / sw : 1, fade = 1 - Math.min(1, Math.max(0, (fd - 0.3) / 0.3));
        fu[v] = sw > 1e-4 ? su / sw : 0; fw[v] = Math.min(1, sw) * fade * fade * (3 - 2 * fade); }
      g.setAttribute('fu', new THREE.BufferAttribute(fu, 1)); g.setAttribute('fw', new THREE.BufferAttribute(fw, 1)); }
    CV = { array:cav, min:cavMin, max:cavMax, attr:g.attributes.cav };
    const U = { shade:{ value:new Array(13).fill(0) }, grow:{ value:new Array(13).fill(0) }, L:{ value:new THREE.Vector3(0.45, 0.55, 0.9).normalize() },
      ink:{ value:new THREE.Color(0x1f1f1d) }, paper:{ value:new THREE.Color(0xffffff) }, outline:{ value:0.05 }, shadeAmt:{ value:0.62 },
      accent:{ value:new THREE.Color(0x1f1f1d) }, rimc:{ value:new THREE.Color(0xffffff) }, lineAmt:{ value:0.7 }, carveAmt:{ value:0.35 }, carveW:{ value:1.4 },
      shadow:{ value:0.86 }, toon:{ value:0 }, rimAmt:{ value:0 }, marble:{ value:0 }, metal:{ value:0 }, cavity:{ value:0.35 }, groove:{ value:0.3 }, hatch:{ value:0 }, form:{ value:0 }, grooveW:{ value:0.18 }, fiber:{ value:0 }, fiberD:{ value:30 } };
    const head = `attribute vec4 m0,m1,m2,m3;uniform float grow[13];
      float mm(int i){return i<4?m0[i]:i<8?m1[i-4]:i<12?m2[i-8]:m3[i-12];}
      vec3 disp(){float d=0.;for(int i=0;i<13;i++)d+=grow[i]*mm(i);return position+normal*d;}`;
    const mat = new THREE.ShaderMaterial({ uniforms:U, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:1,
      vertexShader: head + `attribute vec4 df,dm;attribute float cav;attribute float fu,fw;varying vec4 v0,v1,v2,v3,vf,vm;varying vec3 vn,vp;varying float vc,vfu,vfw;
        void main(){vfu=fu;vfw=fw;vc=cav;v0=m0;v1=m1;v2=m2;v3=m3;vf=df;vm=dm;vp=position;vn=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(disp(),1.);}`,
      fragmentShader: `uniform float shade[13];uniform float fiber,fiberD,grooveW,form,hatch,groove,shadeAmt,lineAmt,carveAmt,carveW,shadow,toon,rimAmt,marble,metal,cavity;uniform vec3 L,ink,paper,accent,rimc;
        varying vec4 v0,v1,v2,v3,vf,vm;varying vec3 vn,vp;varying float vc,vfu,vfw;
        void main(){float m[13];m[0]=v0.x;m[1]=v0.y;m[2]=v0.z;m[3]=v0.w;m[4]=v1.x;m[5]=v1.y;m[6]=v1.z;m[7]=v1.w;m[8]=v2.x;m[9]=v2.y;m[10]=v2.z;m[11]=v2.w;m[12]=v3.x;
          float a=0.,b=0.;int k=0;for(int i=0;i<13;i++){if(m[i]>a){b=a;a=m[i];k=i;}else if(m[i]>b)b=m[i];}
          float d=a-max(b,0.5);float fw=fwidth(d);
          float line=(1.-smoothstep(0.,1.4*fw,abs(d)))*step(0.3,a)*smoothstep(0.004,0.015,fw);   // 交界各占一半的地方不畫線（避免雜點）
          vec4 dl=(1.-smoothstep(vec4(0.),carveW*fwidth(vf),abs(vf)))*smoothstep(0.4,0.8,vm);
          float dec=max(max(dl.x,dl.y),max(dl.z,dl.w))*step(0.5,a);
          float sw=0.,ss=0.;for(int i=0;i<13;i++){float w=m[i]*m[i];sw+=w;ss+=w*shade[i];}float sh=sw>0.01?ss/sw:0.;sh=pow(sh,0.6)*smoothstep(0.1,0.5,a);   // 顏色：依各部位比例混合、邊緣淡出（不是一塊一塊切開）
          float gv=(1.-smoothstep(0.,grooveW,abs(d)))*step(0.3,a);   // 肌肉交界的凹溝
          vec3 N=normalize(vn)*(gl_FrontFacing?1.:-1.);float lam=dot(N,L);
          float soft=mix(shadow*0.8,1.0,smoothstep(-0.25,0.7,lam))*(0.93+0.07*N.y);   // 包覆光：暗面再暗一點、上亮下暗
          float hard=mix(shadow,0.93,smoothstep(-0.05,0.05,lam))+0.07*smoothstep(0.55,0.65,lam);
          float tone=mix(soft,hard,toon);tone*=1.-groove*gv*(0.35+0.65*min(1.,vc*4.));   // 真的凹下去的交界溝比較深，平的交界只淡淡一條
          vec3 base=mix(paper,accent,min(1.,sh*shadeAmt));
          if(marble>0.){vec3 p=vp*1.3;float n=sin(p.x*2.1+sin(p.y*1.7+p.z*2.3)*1.6+sin(p.z*3.1+p.x)*0.8);
            float vein=1.-smoothstep(0.0,0.08,abs(n));base=mix(base,ink,vein*0.35*marble);}
          tone*=mix(1.,0.45+0.55*smoothstep(-0.1,0.95,abs(N.z)),form);   // 轉離視線的邊緣變暗，圓柱、圓球的量感比較明顯
          vec3 c=base*tone*(1.-cavity*vc);
          if(fiber>0.&&a>0.3&&vfw>0.02){   // 肌纖維細紋：順著纖維方向的細線；太遠（線比像素還密）就淡掉；練得多的部位明顯一點
            float u=vfu*fiberD;float fw=fwidth(u);
            float ln=(1.-smoothstep(0.08,0.08+1.5*fw,abs(fract(u)-0.5)))*(1.-smoothstep(0.22,0.45,fw));
            c*=1.-fiber*ln*smoothstep(0.3,0.65,a)*vfw*(0.3+0.7*sh)*(0.4+0.6*smoothstep(0.2,0.9,tone));}
          if(metal>0.){vec3 H=normalize(L+vec3(0.,0.,1.));float sp=pow(max(dot(N,H),0.),28.);c+=rimc*sp*0.55*metal;}
          if(hatch>0.){float dk=clamp((1.-tone*(1.-cavity*vc))*1.6,0.,1.);   // 素描排線：貼在身體上（不會跟著畫面滑），越暗越密，太遠太細就淡掉
            float u1=dot(vp,vec3(0.7,0.7,0.2))*55.,u2=dot(vp,vec3(-0.7,0.6,0.3))*55.;float f1=fwidth(u1),f2=fwidth(u2);
            float h1=(1.-smoothstep(0.1,0.1+1.5*f1,abs(fract(u1)-0.5)))*(1.-smoothstep(0.25,0.5,f1));
            float h2=(1.-smoothstep(0.1,0.1+1.5*f2,abs(fract(u2)-0.5)))*(1.-smoothstep(0.25,0.5,f2));
            c=mix(c,ink,(h1*smoothstep(0.25,0.6,dk)+h2*smoothstep(0.5,0.85,dk))*0.22*hatch);}
          float rim=smoothstep(0.62,0.9,1.-abs(N.z));c=mix(c,rimc,rim*rimAmt);
          c=mix(c,ink,max(line*lineAmt,dec*carveAmt));gl_FragColor=vec4(c,1.);}` });
    const om = new THREE.ShaderMaterial({ uniforms:U, side:THREE.BackSide,
      vertexShader: head + `uniform float outline;void main(){vec4 p=modelViewMatrix*vec4(disp(),1.);vec3 n=normalize(normalMatrix*normal);float fc=smoothstep(5.9,6.2,position.y)*smoothstep(0.4,0.8,position.z);p.xyz+=n*outline*(1.-fc*0.85);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}` });
    const grp = new THREE.Group(); grp.add(new THREE.Mesh(g, mat)); grp.add(new THREE.Mesh(g, om));
    // 骨架
    const bones = D.M.bones, nb = bones.length;
    const G = new Float32Array(nb * 12), cur = [], quat = new THREE.Quaternion(), mtx = new THREE.Matrix4();
    for (let i = 0; i < nb; i++) cur.push(new THREE.Quaternion());
    const out = g.attributes.position.array;
    function fk(qs) {   // 只算骨頭位置（G），不動皮膚
      for (let i = 0; i < nb; i++) {
        const b = bones[i], P = b.p >= 0 ? G.subarray(b.p * 12, b.p * 12 + 12) : null;
        const hx = b.h[0], hy = b.h[1], hz = b.h[2];
        let px = hx, py = hy, pz = hz;
        if (P) { px = P[0]*hx+P[1]*hy+P[2]*hz+P[3]; py = P[4]*hx+P[5]*hy+P[6]*hz+P[7]; pz = P[8]*hx+P[9]*hy+P[10]*hz+P[11]; }
        mtx.makeRotationFromQuaternion(qs[i]); const e = mtx.elements;   // 欄優先
        const R = [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]];
        const tx = px - (R[0]*px+R[1]*py+R[2]*pz), ty = py - (R[3]*px+R[4]*py+R[5]*pz), tz = pz - (R[6]*px+R[7]*py+R[8]*pz);
        const o = i * 12;
        if (P) {
          for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) G[o + r*4 + c] = R[r*3]*P[c] + R[r*3+1]*P[4+c] + R[r*3+2]*P[8+c] + (c === 3 ? [tx, ty, tz][r] : 0);
        } else { for (let r = 0; r < 3; r++) { G[o+r*4] = R[r*3]; G[o+r*4+1] = R[r*3+1]; G[o+r*4+2] = R[r*3+2]; G[o+r*4+3] = [tx, ty, tz][r]; } }
      }
    }
    function skin(qs) {
      fk(qs);
      for (let v = 0; v < n; v++) {
        const x = rest[v*3], y = rest[v*3+1], z = rest[v*3+2]; let ox = 0, oy = 0, oz = 0, ws = 0;
        for (let k = 0; k < 4; k++) { const w = D.sw[v*4+k]; if (!w) continue; const o = D.si[v*4+k] * 12;
          ox += w * (G[o]*x+G[o+1]*y+G[o+2]*z+G[o+3]); oy += w * (G[o+4]*x+G[o+5]*y+G[o+6]*z+G[o+7]); oz += w * (G[o+8]*x+G[o+9]*y+G[o+10]*z+G[o+11]); ws += w; }
        if (ws) { out[v*3] = ox/ws; out[v*3+1] = oy/ws; out[v*3+2] = oz/ws; }
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    }
    // 體型影響姿勢：手臂骨頭看上半身的等級、腿看下半身的等級（瘦的手貼身體，壯的手張開、腳站開）
    let bw = bones.map(() => 0.3);
    function setWeights(L) {
      const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
      const up = avg([0,1,2,3,4,5,6,7].map(i => L[i])), lo = avg([9,10,11,12].map(i => L[i])), all = avg(L);
      bw = bones.map(b => b.g === 1 ? up : b.g === 2 ? lo : all);
    }
    const toQ = (o, i) => o && o[i] ? new THREE.Quaternion(o[i][0], o[i][1], o[i][2], o[i][3]) : new THREE.Quaternion();
    const LT = (body || FIG_BODY).legsTogether || 0;
    const bigQ = (t, b, i) => bones[i].g === 2 && LT ? toQ(b, i).slerp(toQ(t, i), LT) : toQ(b, i);   // 壯的時候腳收攏
    const mixQ = (a, b) => bones.map((_, i) => toQ(a, i).slerp(bigQ(a, b, i), bw[i]));
    let curName = '站立';
    const target = name => { curName = name; const P0 = D.M.poses[name] || {}; return mixQ(P0.thin, P0.big); };
    // 用力：擺姿勢時，出力的部位再鼓起來一點
    let base = new Array(13).fill(0), flex = new Array(13).fill(0);
    const flexOf = name => { const f = (D.M.flex || {})[name] || {}; return PARTS.map((_, i) => f[i] || 0); };
    const applyGrow = () => { U.grow.value = base.map((b, i) => b + flex[i] * 0.08); };
    function setBase(arr) { base = arr.slice(); applyGrow(); }
    let anim = null;
    function setPose(name, ms = 700) {
      if (D.M.anims && D.M.anims[name]) return startAnim(name);
      if (play) { play = null; eqG.visible = false; }
      animY = baseY;
      anim = { from:cur.map(q => q.clone()), to:target(name), f0:flex.slice(), f1:flexOf(name), t0:performance.now(), ms };
    }
    let animY = 0;
    // 重心：整個人以腳底為支點往前傾，用彈簧追目標角度（開始跑會先多傾一點、停下會先往後回擺）
    let baseY = 0, baseZ = 0, lean = 0, lv = 0, lt = 0;
    function applyLean() { const g = ground ?? -8.3, c = Math.cos(lean), s = Math.sin(lean);
      grp.rotation.x = lean; grp.position.y = baseY + g - g * c; grp.position.z = baseZ - g * s; }
    function setY(y, z = 0) { baseY = y; baseZ = z; applyLean(); }
    function leanStep(now) {
      const dt = lt ? Math.min(0.05, (now - lt) / 1000) : 0; lt = now;
      const tg = (FIG_MOTION.lean[curName] || 0) * Math.PI / 180;   // 人物面向 +z，往前傾是正角度
      if (Math.abs(tg - lean) < 2e-4 && Math.abs(lv) < 2e-4) return false;
      const k = 40, c = 2 * (FIG_MOTION.leanSpring ?? 0.35) * Math.sqrt(k);
      lv += (k * (tg - lean) - c * lv) * dt; lean += lv * dt; return true;
    }
    function tick(now) { const m = leanStep(now), r = tick0(now); if (m) applyLean(); return r || m; }
    function tick0(now) {
      if (play) return animTick(now);
      if (!anim) return curName === '站立' ? breathe(now) : false;
      const k = Math.min(1, (now - anim.t0) / anim.ms), e = k < 0.5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2;
      for (let i = 0; i < nb; i++) cur[i].slerpQuaternions(anim.from[i], anim.to[i], e);
      flex = anim.f0.map((a, i) => a + (anim.f1[i] - a) * e); applyGrow(); setY(animY * (1 - e));
      skin(cur); if (k >= 1) anim = null; return true;
    }
    // 動作示範（v6.22 重寫）：用站姿當底，模板指定「手腳每一段要指向哪個方向」（世界座標或身體座標），
    // 算出每根骨頭的轉動，做成跟走路一樣的循環動畫；手握拳、加槓鈴／啞鈴／椅子等簡單器材，鏡頭跟著模板。
    const sideOf = i => bones.findIndex((b, j) => j !== i && Math.abs(b.h[0] + bones[i].h[0]) < 0.02 && Math.abs(b.h[1] - bones[i].h[1]) < 0.02 && Math.abs(b.h[2] - bones[i].h[2]) < 0.02);
    const near = (g, x, y, z) => { let k = -1, d = 1e9; bones.forEach((b, i) => { if (b.g !== g || b.h[0] < 0) return; const e = (b.h[0] - x) ** 2 + (b.h[1] - y) ** 2 + (z == null ? 0 : (b.h[2] - z) ** 2); if (e < d) { d = e; k = i; } }); return k; };
    const V3 = a => new THREE.Vector3(a[0], a[1], a[2]), hv = i => V3(bones[i].h), MX = v => new THREE.Vector3(-v.x, v.y, v.z);
    let JR = null;
    function joints() {
      if (JR) return JR;
      const R = { clav:near(1, 1.01, 5.08), uarm:near(1, 2.28, 4.2), farm:near(1, 3.33, 2.87), hand:near(1, 4.58, 1.69, 1.84), thigh:near(2, 0.91, -0.42), shin:near(2, 1.44, -3.61), foot:near(2, 1.8, -7.52) };
      const kid = (i, x, y, z) => near(bones[i].g, x, y, z);
      // 每段骨頭的方向（右半身、原始姿勢座標）：上臂＝肩→肘、前臂＝肘→腕、手＝腕→中指根、大腿＝髖→膝、小腿＝膝→踝、腳＝踝→腳尖
      const mid = near(1, 5.03, 1.18, 2.66), idx = near(1, 4.86, 1.31, 2.83), pky = near(1, 5.13, 1.0, 2.28), toe = near(2, 2.08, -7.94, 1.29);
      const seg = { clav:hv(R.uarm).sub(hv(R.clav)), uarm:hv(R.farm).sub(hv(R.uarm)), farm:hv(R.hand).sub(hv(R.farm)), hand:hv(mid).sub(hv(R.hand)),
        thigh:hv(R.shin).sub(hv(R.thigh)), shin:hv(R.foot).sub(hv(R.shin)), foot:hv(toe).sub(hv(R.foot)) };
      JR = { seg }; for (const k in R) JR[k] = [R[k], sideOf(R[k])];
      JR.sh = [bones[R.uarm].p, sideOf(bones[R.uarm].p)];   // 肩頭骨（上臂的上一節）
      JR.low = JR.farm.map(f => bones.findIndex(b => b.p === f));   // 前臂後半段
      JR.hinge = new THREE.Vector3().crossVectors(JR.seg.uarm, JR.seg.farm).normalize();   // 手肘的轉軸（右手）
      JR.root = [0]; JR.hip = [bones.findIndex(b => b.g === 0 && b.p === 0 && Math.abs(b.h[0]) < 1e-3 && b.h[1] > 0.2 && b.h[1] < 0.6)];
      JR.spine = core.filter(i => bones[i].h[1] > 1 && bones[i].h[1] < 2.6); JR.neck = neck; JR.chest = core.filter(i => bones[i].h[1] > 3).pop();
      // 手：指節軸（食指根→小指根）、手掌朝向（FIG_DEMO.palmSign 決定正負）；握拳要彎的指節（每指 3 節）
      const knA = hv(pky).sub(hv(idx)).normalize(); JR.knA = knA;
      JR.palmN = new THREE.Vector3().crossVectors(seg.hand.clone().normalize(), knA).normalize().multiplyScalar(FIG_DEMO.palmSign);
      const fing = [], HH = [R.hand, sideOf(R.hand)]; for (let i = 0; i < nb; i++) { let p = bones[i].p, d = 0; while (p >= 0 && !HH.includes(p)) { p = bones[p].p; d++; } if (HH.includes(p) && d >= 1 && d <= 3) fing.push([i, d]); }
      const tb = near(1, 4.58, 1.63, 2.3), TB = [tb, sideOf(tb)], inThumb = i => { let p = i; while (p >= 0 && !TB.includes(p)) p = bones[p].p; return p >= 0; };
      JR.fing = fing.filter(([i]) => !inThumb(i)); JR.thumb = fing.filter(([i]) => inThumb(i));
      JR.grip = hv(R.hand).lerp(hv(mid), 0.62);
      return JR;
    }
    const qAx = (ax, deg) => new THREE.Quaternion().setFromAxisAngle(ax.clone().normalize(), deg * Math.PI / 180);
    const AX = { x:new THREE.Vector3(1, 0, 0), y:new THREE.Vector3(0, 1, 0), z:new THREE.Vector3(0, 0, 1) };
    // 一格姿勢：Q＝站姿四元數表、ops＝模板這一格的指令；回傳每根骨頭的轉動（skin 用的格式）
    function demoPose(Q, ops, grip, arm) {
      const J = joints(), Rs = bones.map((_, i) => toQ(Q, i)), Gs = [], Gn = [], R = [];
      for (let i = 0; i < nb; i++) { const p = bones[i].p; Gs[i] = p >= 0 ? Rs[i].clone().multiply(Gs[p]) : Rs[i].clone(); }
      // 指令整理到骨頭上：每根骨頭一串 [種類, 值, 左邊?]
      const per = new Map(), add = (bi, o) => { if (bi == null || bi < 0) return; if (!per.has(bi)) per.set(bi, []); per.get(bi).push(o); };
      let palmT = null;
      for (const op of ops) {
        const kind = op[0], part0 = typeof op[1] === 'string' ? op[1] : '', side = part0 && part0.endsWith('右') ? 1 : part0 && part0.endsWith('左') ? 2 : 0, part = part0 ? part0.replace(/[右左]$/, '') : part0;
        if (kind === 'body') { add(0, { k:'rot', ax:AX[op[1]], deg:op[2] }); continue; }
        if (kind === 'palm' || kind === 'bpalm') { palmT = { v:V3(op[1]), body:kind === 'bpalm' }; continue; }
        const list = J[part]; if (list == null) continue;
        if (part === 'spine' || part === 'neck') { list.forEach(bi => add(bi, { k:'rot', ax:AX[op[2]], deg:op[3] / list.length })); continue; }
        if (part === 'chest') { add(J.chest, { k:'rot', ax:AX[op[2]], deg:op[3] }); continue; }
        if (part === 'hip' || part === 'root') { add(list[0], { k:'rot', ax:AX[op[2]], deg:op[3] }); continue; }
        list.forEach((bi, s) => { if (side && s !== side - 1) return; const L = s === 1;
          if (kind === 'rot') { const ax = L ? MX(AX[op[2]]) : AX[op[2]]; add(bi, { k:'rot', ax, deg:L ? -op[3] : op[3] }); }
          else if (kind === 'dir' || kind === 'bdir' || kind === 'keep') add(bi, { k:kind, seg:part, v:kind === 'keep' ? null : (L ? MX(V3(op[2])) : V3(op[2])), L }); });
      }
      J.hand.forEach((bi, s) => { if (!(per.get(bi) || []).length) add(bi, { k:'align', L:s === 1 }); });   // 手腕打直（跟前臂同方向；模板有轉手腕就不動）
      const go = ops.find(o => o[0] === 'grip'); if (go) grip = go[1];
      if (palmT) J.farm.forEach((bi, s) => add(bi, { k:'palm', v:s ? MX(palmT.v) : palmT.v.clone(), body:palmT.body, L:s === 1 }));
      const hands = new Set(J.hand), fingL = new Map(J.fing.map(([i, d]) => [i, d])), thumbL = new Map(J.thumb.map(([i, d]) => [i, d]));
      const chg = i => Gn[i].clone().multiply(Gs[i].clone().invert());   // 這根骨頭從站姿轉了多少
      // 肩帶連動（v6.23）：看上臂這格要指向哪（換成身體座標），抬過 FIG_DEMO.sh.from 度後鎖骨跟著抬（比例 up）、
      // 手往前（推、夾胸）鎖骨往前送、手往後（划船、下拉收尾）往後夾。模板自己轉了鎖骨（聳肩）就不自動。
      function shoulder(L, G) {
        const ua = J.uarm[L ? 1 : 0], o = (per.get(ua) || []).find(o => o.k === 'dir' || o.k === 'bdir'); if (!o) return G;
        const body = chg(J.chest), d = o.v.clone().normalize(); if (o.k === 'dir') d.applyQuaternion(body.clone().invert());
        if (L) d.x = -d.x;   // 換成右邊來算
        const S = FIG_DEMO.sh, el = Math.acos(Math.max(-1, Math.min(1, -d.y))) * 180 / Math.PI;
        const up = Math.min(S.max, Math.max(0, el - S.from) * S.up), fw = Math.max(-1, Math.min(1, d.z)) * (d.z > 0 ? S.fwd : S.back);
        const az = AX.z.clone().applyQuaternion(body), ay = AX.y.clone().applyQuaternion(body), k = L ? -1 : 1;
        return qAx(ay, -k * fw).multiply(qAx(az, k * up)).multiply(G);
      }
      // 手臂（v6.30）：真正的肩關節是肩頭骨，上臂的擺動全部在這裡轉；再繞上臂自己的軸轉（roll），
      // 讓手肘的彎曲方向對準前臂要去的方向。roll 分給肩頭骨 FIG_DEMO.sh.roll、剩下的給上臂骨。
      const dirOf = (bi, body) => { const o = (per.get(bi) || []).find(o => o.k === 'dir' || o.k === 'bdir'); if (!o) return null; const t = o.v.clone().normalize(); return o.k === 'bdir' ? t.applyQuaternion(body).normalize() : t; };
      const armS = [null, null], armT = [0, 0];
      function shSwing(L, i, G) {
        const e = L ? 1 : 0, body = chg(J.chest), t = dirOf(J.uarm[e], body); if (!t) return G;
        const P = Gn[bones[i].p], d0 = (L ? MX(J.seg.uarm) : J.seg.uarm.clone()).applyQuaternion(P).normalize();
        let S = new THREE.Quaternion().setFromUnitVectors(d0, t).multiply(P);   // 從骨架原始姿勢直接擺過去，不經過站姿（站姿的扭轉不會留下來）
        const ft = dirOf(J.farm[e], body); let a = 0, w = 0;
        if (ft) {
          const h = new THREE.Vector3().crossVectors(t, ft), c = (L ? MX(J.hinge).negate() : J.hinge.clone()).applyQuaternion(S);
          w = h.length(); c.sub(t.clone().multiplyScalar(c.dot(t))).normalize();
          if (w > 1e-4) { h.normalize(); a = Math.atan2(t.dot(new THREE.Vector3().crossVectors(c, h)), c.dot(h)); if (L) a = -a; }
          if (t.dot(ft) < 0) w = Math.max(w, 0.3);
        }
        if (arm && arm.rec) arm.rec.roll[e] = [a, w]; if (arm && arm.roll) a = arm.roll[e];
        const k = L ? -1 : 1;
        armS[e] = new THREE.Quaternion().setFromAxisAngle(t, k * a).multiply(S);   // 上臂最後的方向
        const H = new THREE.Quaternion().setFromAxisAngle(t, k * a * FIG_DEMO.sh.roll).multiply(S), pt = FIG_DEMO.sh.part;
        return pt < 1 ? P.clone().slerp(H, pt) : H;
      }
      for (let i = 0; i < nb; i++) {
        const p = bones[i].p;
        let G = p >= 0 ? Gn[p].clone().multiply(Gs[p].clone().invert()).multiply(Gs[i]) : Gs[i].clone();   // 先跟著上一節走
        const cs = J.clav.indexOf(i);
        if (cs >= 0 && !(per.get(i) || []).length) G = shoulder(cs === 1, G);
        const ps = J.sh.indexOf(i);
        if (ps >= 0 && !(per.get(i) || []).length) G = shSwing(ps === 1, i, G);   // 肩帶跟著手臂：抬手肩膀跟著上來、往前推肩膀往前送、往後拉肩胛往後夾
        const us = J.uarm.indexOf(i), ls = J.low.indexOf(i);
        if (us >= 0 && armS[us]) G = armS[us].clone();
        if (J.farm.includes(i) && dirOf(i, chg(J.chest)) && dirOf(J.uarm[J.farm.indexOf(i)], chg(J.chest))) G = Gn[p].clone();   // 前臂從上臂接著彎（不帶站姿的扭轉）
        if (ls >= 0 && palmT) {   // 翻掌：前臂後半段
          const L = ls === 1, ax = (L ? MX(J.seg.farm) : J.seg.farm.clone()).applyQuaternion(Gn[p]).normalize();
          G = new THREE.Quaternion().setFromAxisAngle(ax, (L ? -1 : 1) * armT[ls] * (1 - FIG_DEMO.sh.twist)).multiply(Gn[p]);
        }
        for (const o of per.get(i) || []) {
          if (o.k === 'rot') G = qAx(o.ax, o.deg).multiply(G);
          else if (o.k === 'dir' || o.k === 'bdir' || o.k === 'keep') {
            const d0 = J.seg[o.seg].clone(), cur = (o.L ? MX(d0) : d0).applyQuaternion(G).normalize();
            let t = o.k === 'keep' ? (o.L ? MX(d0) : d0).applyQuaternion(Gs[i]).normalize() : o.v.clone().normalize();
            if (o.k === 'bdir') t.applyQuaternion(chg(/arm|clav/.test(o.seg) ? J.chest : 0)).normalize();
            G = new THREE.Quaternion().setFromUnitVectors(cur, t).multiply(G);
          } else if (o.k === 'align') {
            const pr = J.farm[o.L ? 1 : 0], t = (o.L ? MX(J.seg.farm) : J.seg.farm.clone()).applyQuaternion(Gn[pr]).normalize(), cur = (o.L ? MX(J.seg.hand) : J.seg.hand.clone()).applyQuaternion(G).normalize();
            G = new THREE.Quaternion().setFromUnitVectors(cur, t).multiply(G);
          } else if (o.k === 'palm') {
            // 翻掌（繞前臂轉）：0＝虎口朝上的中立位置、±90 度是人做得到的範圍，用角度算，整段動作連續、不會突然翻面
            const e = o.L ? 1 : 0, ax = (o.L ? MX(J.seg.farm) : J.seg.farm.clone()).applyQuaternion(G).normalize();
            const flat = v => v.sub(ax.clone().multiplyScalar(v.dot(ax))), ang = (a, b) => Math.atan2(ax.dot(new THREE.Vector3().crossVectors(a, b)), a.dot(b)) * (o.L ? -1 : 1);
            const hg = flat((o.L ? MX(J.hinge) : J.hinge.clone()).applyQuaternion(G)).normalize(), pn = flat((o.L ? MX(J.palmN) : J.palmN.clone()).applyQuaternion(G)).normalize();
            const tv = o.v.clone(); if (o.body) tv.applyQuaternion(chg(J.chest)); flat(tv);
            const w = tv.length(); let a = w > 1e-4 ? ang(hg, tv.normalize()) : 0;
            if (arm && arm.palm) a = arm.palm[e]; else if (arm && arm.rec) arm.rec.palm[e] = [a, w];
            armT[e] = a - ang(hg, pn);
            armT[e] = Math.atan2(Math.sin(armT[e]), Math.cos(armT[e]));
            G = new THREE.Quaternion().setFromAxisAngle(ax, (o.L ? -1 : 1) * armT[e] * FIG_DEMO.sh.twist).multiply(G);
          }
        }
        // 握拳：手指每節繞指節軸彎；大拇指往掌心收
        if (grip && (fingL.has(i) || thumbL.has(i))) {
          let h = i; while (h >= 0 && !hands.has(h)) h = bones[h].p; const L = h === J.hand[1];
          const ax = (L ? MX(J.knA) : J.knA.clone()).applyQuaternion(Gn[h]).normalize();
          if (fingL.has(i)) G = qAx(ax, (L ? -1 : 1) * grip * [0, 72, 88, 55][fingL.get(i)]).multiply(G);
          else { const fw = (L ? MX(J.seg.hand) : J.seg.hand.clone()).applyQuaternion(Gn[h]).normalize(); G = qAx(fw, (L ? -1 : 1) * grip * FIG_DEMO.thumbDeg * (thumbL.get(i) === 1 ? 1 : 0.6)).multiply(G); }
        }
        Gn[i] = G; R[i] = p >= 0 ? G.clone().multiply(Gn[p].clone().invert()) : G;
      }
      return R;
    }
    // 器材：槓鈴、啞鈴、握把、繩索、椅子（簡單幾何，顏色跟線條色）
    const eqG = new THREE.Group(); eqG.visible = false; grp.add(eqG);
    const eqMat = new THREE.MeshBasicMaterial({ color:0x333333 }), eqMat2 = new THREE.MeshBasicMaterial({ color:0x888888, transparent:true, opacity:0.55 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14), box = new THREE.BoxGeometry(1, 1, 1);
    const mk = (geo, m) => { const o = new THREE.Mesh(geo, m); o.visible = false; eqG.add(o); return o; };
    const EQ = { bar:mk(cyl, eqMat), pl:[mk(cyl, eqMat), mk(cyl, eqMat)], db:[0, 1].map(() => [mk(cyl, eqMat), mk(cyl, eqMat), mk(cyl, eqMat)]), cab:[mk(cyl, eqMat), mk(cyl, eqMat)], props:[] };
    const Y1 = new THREE.Vector3(0, 1, 0);
    function rod(o, a, b, r) { const d = b.clone().sub(a), L = d.length(); if (L < 1e-4) { o.visible = false; return; } o.visible = true; o.position.copy(a).add(b).multiplyScalar(0.5); o.scale.set(r, L, r); o.quaternion.setFromUnitVectors(Y1, d.divideScalar(L)); }
    const bpt = (bi, v) => { const o = bi * 12; return new THREE.Vector3(G[o]*v.x+G[o+1]*v.y+G[o+2]*v.z+G[o+3], G[o+4]*v.x+G[o+5]*v.y+G[o+6]*v.z+G[o+7], G[o+8]*v.x+G[o+9]*v.y+G[o+10]*v.z+G[o+11]); };
    const bdirW = (bi, v) => { const o = bi * 12; return new THREE.Vector3(G[o]*v.x+G[o+1]*v.y+G[o+2]*v.z, G[o+4]*v.x+G[o+5]*v.y+G[o+6]*v.z, G[o+8]*v.x+G[o+9]*v.y+G[o+10]*v.z).normalize(); };
    function hands() { const J = joints(), gR = JR.grip.clone().add(JR.palmN.clone().multiplyScalar(0.18)), gL = MX(gR);
      return { R:bpt(J.hand[0], gR), L:bpt(J.hand[1], gL), aR:bdirW(J.hand[0], J.knA), aL:bdirW(J.hand[1], MX(J.knA)) }; }
    let eqT = null;
    function eqUpdate() {
      if (!eqT || !play || !play.name.startsWith('示範:')) { eqG.visible = false; return; }
      eqG.visible = true; eqMat.color.copy(U.ink.value); eqMat2.color.copy(U.ink.value);
      const H = hands(), J0 = joints(), e = eqT.eq || '', all = [EQ.bar, ...EQ.pl, ...EQ.db.flat(), ...EQ.cab]; all.forEach(o => { o.visible = false; });
      if (e === 'bar') { const c = eqT.barAt ? bpt(J0.chest, new THREE.Vector3(0, ...eqT.barAt)) : H.R.clone().add(H.L).multiplyScalar(0.5), d = H.R.clone().sub(H.L).normalize(), half = eqT.barLen || 6.5;
        rod(EQ.bar, c.clone().addScaledVector(d, -half), c.clone().addScaledVector(d, half), 0.1);
        if (!eqT.noPlates) [-1, 1].forEach((k, j) => rod(EQ.pl[j], c.clone().addScaledVector(d, k * (half - 1.1)), c.clone().addScaledVector(d, k * (half - 0.6)), 1.0)); }
      if (e === 'db' || e === 'handle') [[H.R, H.aR], [H.L, H.aL]].forEach(([p, a], j) => { if (j && eqT.one) return; const D = EQ.db[j], w = e === 'db' ? 0.62 : 0.5;
        rod(D[0], p.clone().addScaledVector(a, -w), p.clone().addScaledVector(a, w), 0.09);
        if (e === 'db') { rod(D[1], p.clone().addScaledVector(a, -w - 0.55), p.clone().addScaledVector(a, -w + 0.05), 0.42); rod(D[2], p.clone().addScaledVector(a, w - 0.05), p.clone().addScaledVector(a, w + 0.55), 0.42); } });
      if (e === 'plate' || e === 'goblet') { const c = H.R.clone().add(H.L).multiplyScalar(0.5), d = H.R.clone().sub(H.L).normalize(), fw = bdirW(J0.farm[0], J0.seg.farm).add(bdirW(J0.farm[1], MX(J0.seg.farm))).normalize();
        // 槓片：兩手扶著兩側，盤面朝手的前後；直立啞鈴：握柄跟前臂差不多方向，頭尾各一塊
        if (e === 'plate') { const up = new THREE.Vector3().crossVectors(d, fw).normalize(); rod(EQ.pl[0], c.clone().addScaledVector(up, -0.14), c.clone().addScaledVector(up, 0.14), 1.0); }
        else { const D = EQ.db[0]; rod(D[0], c.clone().addScaledVector(fw, -0.6), c.clone().addScaledVector(fw, 0.6), 0.12); rod(D[1], c.clone().addScaledVector(fw, -1.0), c.clone().addScaledVector(fw, -0.45), 0.55); rod(D[2], c.clone().addScaledVector(fw, 0.45), c.clone().addScaledVector(fw, 1.0), 0.55); } }
      if (eqT.cable) { const P = V3(eqT.cable); [[H.R, P], [H.L, MX(P)]].forEach(([h, a], j) => (j && eqT.one) || rod(EQ.cab[j], h, a, 0.035)); }
      if (e === 'rails') [[H.R, 0], [H.L, 1]].forEach(([h, j]) => rod(EQ.db[j][0], h.clone().add(new THREE.Vector3(0, -0.05, 2.6)), h.clone().add(new THREE.Vector3(0, -0.05, -3.2)), 0.16));
    }
    // 椅子、槓、地板墊這類固定的東西：模板的 props＝[[種類, 中心 x,y,z, 大小 x,y,z, 繞 x 轉幾度]]（座標＝人物、做到一半那格）
    function setProps(T) {
      EQ.props.forEach(o => eqG.remove(o)); EQ.props = [];
      for (const [k, c, s, rx] of T.props || []) { const o = new THREE.Mesh(k === 'rod' ? cyl : box, k === 'rod' ? eqMat : eqMat2);
        o.position.set(...c); o.scale.set(...s); if (rx) o.rotation.x = rx * Math.PI / 180; if (k === 'rod') o.rotation.z = Math.PI / 2; eqG.add(o); EQ.props.push(o); }
    }
    // 一輪的角度（度數 [弧度, 可信度]）抹順：不可信的格子用附近的補，全部都不可信＝0
    function armSmooth(v, lo, hi) {
      const N = v.length, W = v.map(([, w]) => { const k = Math.min(1, Math.max(0, (w - lo) / (hi - lo))); return k * k * (3 - 2 * k); });
      if (Math.max(...W) < 0.02) return v.map(() => 0);
      return v.map((_, f) => { let a = 0, b = 0; for (let j = 0; j < N; j++) { let d = Math.abs(j - f); d = Math.min(d, N - d); const g = W[j] * (Math.exp(-d * d / 4.5) + 1e-4 * Math.exp(-d / 2)); a += g * v[j][0]; b += g; } return a / b; });
    }
    let demoBox = null;
    function demo(kind, fix) {   // fix＝停在動作的哪個位置（0～1，0.5＝做到最滿），測試截圖用
      if (D.M.anims[kind] && !FIG_DEMO.T[kind]) { eqT = null; demoBox = null; startAnim(kind); if (fix != null) play.fix = fix; return true; }   // 跑步之類：直接播
      const nm = '示範:' + kind, T = FIG_DEMO.T[kind];
      if (!T) return false;
      if (!D.M.anims[nm]) {
        const P0 = D.M.poses['站立'] || {}, N = 24, keep = cur.map(q => q.clone());
        const opsAt = f => { const s = (1 - Math.cos(2 * Math.PI * f / N)) / 2, a = Math.sin(2 * Math.PI * f / N); return T.tr ? [...T.f(s, a), ...T.tr(s, a)] : T.f(s, a); };
        // 上臂自轉（roll）、翻掌（palm）先整輪算一遍，角度抹順後再套用：方向不明確的那幾格（手臂快打直、手掌目標剛好沿著前臂）用前後格補
        const frames = Q => { const O = Array.from({ length:N }, (_, f) => opsAt(f)), pass = arm => O.map((ops, f) => { const rec = { roll:[], palm:[] }, a = arm(f); a.rec = rec; return { R:demoPose(Q, ops, T.grip ?? 1, a), rec }; });
          const sm = (P, key, lo, hi) => [0, 1].map(e => armSmooth(P.map(x => x.rec[key][e] || [0, 0]), lo, hi));
          const ro = sm(pass(() => ({})), 'roll', 0.08, 0.35), ra = f => [ro[0][f], ro[1][f]];
          const P1 = pass(f => ({ roll:ra(f) })), over = sm(P1, 'palm', 0.15, 0.6).map(a => a.map(x => x - Math.max(-1.6, Math.min(1.6, x))));   // 手臂快打直時，翻掌超過前臂的範圍（90 度）就由上臂自轉分擔
          over.forEach((a, e) => a.forEach((x, f) => { ro[e][f] += x * (1 - Math.min(1, ((P1[f].rec.roll[e] || [0, 0])[1]) / 0.5)); }));
          const pa = sm(pass(f => ({ roll:ra(f) })), 'palm', 0.15, 0.6); A0.roll = ro; A0.palm = pa;
          // 握槓：兩手距離固定（gw＝手離身體中線多遠），用前臂往內往外的角度補，手才不會在槓上滑
          if (T.gw && T.eq === 'bar') for (let it = 0; it < 4; it++) pass(f => ({ roll:ra(f), palm:[pa[0][f], pa[1][f]] })).forEach((x, f) => {
            fk(x.R); const h = hands(), e = (T.gw - (h.R.x - h.L.x) / 2) / 3; O[f] = O[f].map(o => { if (o[1] !== 'farm') return o;
              const l = Math.hypot(...o[2]), v = o[2].map(q => q / l), nx = Math.max(-0.95, Math.min(0.95, v[0] + e)), k = Math.sqrt((1 - nx * nx) / (1 - v[0] * v[0] || 1)); return [o[0], o[1], [nx, v[1] * k, v[2] * k]]; }); });
          return pass(f => ({ roll:ra(f), palm:[pa[0][f], pa[1][f]] })).map(x => x.R.map(q => [q.x, q.y, q.z, q.w])); };
        const A0 = {};
        const A = { arm:A0, thin:frames(P0.thin), big:frames(P0.big), period:T.period || FIG_DEMO.tempo.reduce((a, b) => a + b, 0), pace:T.period ? null : (([u, h, d, w]) => T.dn ? [d, w, u, h] : [u, h, d, w])(FIG_DEMO.tempo) };
        // 上下：模板的 y（坐下、躺下）；anchor:'hands'＝手抓的位置不動（引體向上、雙槓），身體上下
        const bob = [], bobz = [], footZ = () => bpt(JR.foot[0], V3(bones[JR.foot[0]].h)).z; let fz0 = null; const gy = groundOf(), box = { mn:[1e9, 1e9, 1e9], mx:[-1e9, -1e9, -1e9] }; let h0 = null;
        for (let f = 0; f < N; f++) {
          A.thin[f].forEach((q, i) => cur[i].set(q[0], q[1], q[2], q[3])); skin(cur);
          let y = (opsAt(f).find(o => o[0] === 'y') || [0, 0])[1];
          if ((T.lock ?? 1) && T.anchor !== 'hands') y = gy - minY();
          if (T.anchor === 'hands') { const H = hands(), hy = (H.R.y + H.L.y) / 2; if (h0 == null) h0 = hy; y -= hy - h0; }
          let z = 0; if ((T.lock ?? 1) && T.anchor !== 'hands' && !T.free) { const fz = footZ(); if (fz0 == null) fz0 = fz; z = fz0 - fz; }   // 腳站在原地：蹲下、彎腰時是屁股往後，不是腳往前滑
          bob.push(y); bobz.push(z);
          const fr = T.frame === 'upper' ? (v => rest[v*3+1] > -0.8) : T.frame === 'lower' ? (v => rest[v*3+1] < 1.2) : null;
          if (f % 6 === 0) for (let v = 0; v < n; v++) if (!fr || fr(v)) for (let a = 0; a < 3; a++) { const q = out[v*3 + a] + (a === 1 ? y : a === 2 ? z : 0); if (q < box.mn[a]) box.mn[a] = q; if (q > box.mx[a]) box.mx[a] = q; }
        }
        keep.forEach((q, i) => cur[i].copy(q)); skin(cur);
        A.bob = bob; A.bobz = bobz; A.box = box; D.M.anims[nm] = A;
        FIG_MOTION.footLock[nm] = T.lock ?? 1;
      }
      eqT = T; setProps(T); demoBox = D.M.anims[nm].box;
      startAnim(nm); if (fix != null) play.fix = fix; return true;
    }
    function snap(name) { play = null; eqG.visible = false; setY(0); const t = target(name); t.forEach((q, i) => cur[i].copy(q)); flex = flexOf(name); applyGrow(); skin(cur); }
    // 走路、跑步：循環動畫，切換時 0.4 秒淡入
    let play = null;
    
    // 骨盆和腰（骨架中線、非手腳的骨頭）的擺動往平均姿勢收：s＝保留比例
    const core = bones.map((b, i) => b.g === 0 && Math.abs(b.h[0]) < 1e-3 && b.h[1] < 4.5 ? i : -1).filter(i => i >= 0);
    function calm(Fs, s) {
      for (const i of core) {
        const m = new THREE.Quaternion(0, 0, 0, 0), r = Fs[0][i];
        for (const f of Fs) { const q = f[i], k = (q.x*r.x + q.y*r.y + q.z*r.z + q.w*r.w) < 0 ? -1 : 1; m.x += q.x*k; m.y += q.y*k; m.z += q.z*k; m.w += q.w*k; }
        m.normalize(); for (const f of Fs) f[i] = m.clone().slerp(f[i], s);
      }
    }
    // 腳貼地：算出最低點，讓著地的腳剛好踩在地上（原本會陷進地板或飄起來）
    const minY = () => { let m = 1e9; for (let v = 1; v < n * 3; v += 3) if (out[v] < m) m = out[v]; return m; };
    let ground = null;
    const groundOf = () => { if (ground === null) { const keep = cur.map(q => q.clone()), cn = curName, t = target('站立'); curName = cn; t.forEach((q, i) => cur[i].copy(q)); skin(cur); ground = minY(); keep.forEach((q, i) => cur[i].copy(q)); skin(cur); } return ground; };
    // 呼吸：站著時胸口和肩膀微微起伏（約 4 秒一次）
    const dq = new THREE.Quaternion(), ax = new THREE.Vector3(), breathQ = cur.map(() => new THREE.Quaternion());
    let lastBreath = 0, sh0 = core.length ? core[core.length - 1] : -1;
    const clav = bones.map((b, i) => b.g === 1 && Math.abs(b.h[0]) < 0.5 && b.h[1] > 4.5 ? i : -1).filter(i => i >= 0);
    function breathe(now) {
      if (!FIG_MOTION.breathe || now - lastBreath < 50) return false; lastBreath = now;
      const b = Math.sin(now / 1000 * Math.PI * 2 / 4.2) * FIG_MOTION.breathe;
      for (let i = 0; i < nb; i++) breathQ[i].copy(cur[i]);
      if (sh0 >= 0) { dq.setFromAxisAngle(ax.set(1, 0, 0), -0.012 * b); breathQ[sh0].premultiply(dq); }
      for (const i of clav) { dq.setFromAxisAngle(ax.set(0, 0, 1), (bones[i].h[0] > 0 ? 1 : -1) * 0.012 * (b + 1) / 2); breathQ[i].premultiply(dq); }
      skin(breathQ); return true;
    }
    const spine = core.filter(i => bones[i].h[1] > 1 && bones[i].h[1] < 2.6), neck = bones.map((b, i) => b.g === 0 && Math.abs(b.h[0]) < 1e-3 && b.h[1] > 5.5 && b.h[1] < 6 ? i : -1).filter(i => i >= 0);
    function startAnim(name) {
      const A = D.M.anims[name]; if (!A) return;
      if (!A.qt) { A.qt = A.thin.map(fq => bones.map((_, i) => toQ(fq, i))); A.qb = A.big.map((fq, f) => bones.map((_, i) => bigQ(A.thin[f], fq, i)));
        const tw = FIG_MOTION.twist[name] ?? 1; if (tw !== 1) for (const Fs of [A.qt, A.qb]) calm(Fs, tw); }
      curName = name;
      anim = null; play = { A, name, t0:performance.now(), from:cur.map(q => q.clone()), y0:baseY, z0:baseZ };
    }
    // 節奏：時間（秒）→ 一輪裡的位置 0～1。pace＝[去程, 停, 回程, 停]；去、回本身是餘弦，頭尾速度都是 0，所以接起來不會頓
    function paceAt(A, sec) { const t = sec % A.period; if (!A.pace) return t / A.period; const [a, b, c] = A.pace;
      return t < a ? t / a / 2 : t < a + b ? 0.5 : t < a + b + c ? 0.5 + (t - a - b) / c / 2 : 0; }
    // 示範：兩種體型先混好存起來（體型沒變就不用重算），格子之間走平滑曲線（四點），不是一段一段的直線
    function mixed(A) { const key = bw.join(','); if (A.mx && A.mx.key === key) return A.mx.f;
      const f = A.qt.map((q, f) => q.map((a, i) => new THREE.Quaternion().slerpQuaternions(a, A.qb[f][i], bw[i])));
      f.forEach((q, j) => j && q.forEach((a, i) => { if (a.dot(f[j - 1][i]) < 0) a.set(-a.x, -a.y, -a.z, -a.w); }));
      A.mx = { key, f }; return f; }
    const cr = (a, b, c, d, k) => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)));
    function cubic(o, a, b, c, d, k) { const s = a.dot(b) < 0 ? -1 : 1, u = c.dot(b) < 0 ? -1 : 1, v = d.dot(c) * u < 0 ? -1 : 1;
      return o.set(cr(a.x*s, b.x, c.x*u, d.x*v, k), cr(a.y*s, b.y, c.y*u, d.y*v, k), cr(a.z*s, b.z, c.z*u, d.z*v, k), cr(a.w*s, b.w, c.w*u, d.w*v, k)).normalize(); }
    const tmpA = new THREE.Quaternion(), tq0 = new THREE.Quaternion(), tq1 = new THREE.Quaternion();
    function animTick(now) {
      const A = play.A, n = A.qt.length, el = play.fix != null ? 1e6 : Math.max(0, now - play.t0), ph = play.fix != null ? play.fix * n : paceAt(A, el / 1000) * n;
      const f0 = Math.floor(ph) % n, f1 = (f0 + 1) % n, k = ph - Math.floor(ph);
      const w = Math.min(1, el / 400), e = w * w * (3 - 2 * w);
      const dm = A.arm ? mixed(A) : null, fp = (f0 + n - 1) % n, fn = (f0 + 2) % n;
      if (dm) for (let i = 0; i < nb; i++) { cubic(tmpA, dm[fp][i], dm[f0][i], dm[f1][i], dm[fn][i], k); if (e < 1) cur[i].slerpQuaternions(play.from[i], tmpA, e); else cur[i].copy(tmpA); }
      else for (let i = 0; i < nb; i++) {
        tq0.slerpQuaternions(A.qt[f0][i], A.qb[f0][i], bw[i]); tq1.slerpQuaternions(A.qt[f1][i], A.qb[f1][i], bw[i]);
        tmpA.slerpQuaternions(tq0, tq1, k); cur[i].slerpQuaternions(play.from[i], tmpA, e); }
      const tk = (FIG_MOTION.trunk?.[play.name] || 0) * Math.PI / 180 * e;   // 上半身前彎：分給腰椎幾節，脖子回一點
      if (tk) { for (const i of spine) { dq.setFromAxisAngle(ax.set(1, 0, 0), tk / spine.length); cur[i].premultiply(dq); }
        for (const i of neck) { dq.setFromAxisAngle(ax.set(1, 0, 0), -tk * 0.5 / neck.length); cur[i].premultiply(dq); } }
      const Y = heightOf(play.name, A); skin(cur); eqUpdate();
      const zz = A.bobz ? cr(A.bobz[(f0 + n - 1) % n], A.bobz[f0], A.bobz[f1], A.bobz[(f0 + 2) % n], k) : 0;
      setY(play.y0 + (Y(ph / n) - play.y0) * e, play.z0 + (zz - play.z0) * e);
      return true;
    }
    // 腳貼地的高度：先算好一輪每一格要抬多少，再抹成平順的曲線（逐格追最低點會一頓一頓地抖）
    function heightOf(name, A) {
      const key = bw.join(',');
      if (A.hy && A.hy.key === key) return A.hy.f;
      const n = A.qt.length, g0 = groundOf(), lock = FIG_MOTION.footLock[name] ?? 0, keep = cur.map(q => q.clone()), y = [];
      if (lock) {
        const raw = [];
        for (let f = 0; f < n; f++) { for (let i = 0; i < nb; i++) cur[i].slerpQuaternions(A.qt[f][i], A.qb[f][i], bw[i]); skin(cur); raw.push(minY()); }
        const top = Math.min(...raw.map((lo, f) => lo + A.bob[f]));
        raw.forEach((lo, f) => y.push(g0 - lo + (1 - lock) * Math.max(0, lo + A.bob[f] - top)));
        keep.forEach((q, i) => cur[i].copy(q));
      } else for (let f = 0; f < n; f++) y.push(A.bob[f]);
      // 只留低頻（每步最多 3 個起伏），用傅立葉級數算任意時間點的高度
      const H = Math.min(FIG_MOTION.smoothBob ?? 6, Math.floor(n / 2)), C = [];
      for (let h = 0; h <= H; h++) { let a = 0, b = 0; y.forEach((v, f) => { const t = 2 * Math.PI * h * f / n; a += v * Math.cos(t); b += v * Math.sin(t); }); C.push([a / n * (h ? 2 : 1), b / n * 2]); }
      const fn = u => { let s = 0; for (let h = 0; h <= H; h++) { const t = 2 * Math.PI * h * u; s += C[h][0] * Math.cos(t) + C[h][1] * Math.sin(t); } return s; };
      A.hy = { key, f:fn }; return fn;
    }
    // 某幾個部位目前的範圍（動作頁特寫用）；side：1 只取左邊（+x）、-1 右邊、0 兩邊
    function bbox(parts, side) {
      const ids = parts.map(p => PARTS.indexOf(p)).filter(i => i >= 0);
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let c = 0;
      for (let v = 0; v < n; v++) {
        let ok = false; for (const i of ids) if (D.mem[v*13 + i] > 140) { ok = true; break; }
        if (!ok) continue; const x = out[v*3]; if (side && x * side < 0) continue;
        for (let a = 0; a < 3; a++) { const q = out[v*3 + a]; if (q < mn[a]) mn[a] = q; if (q > mx[a]) mx[a] = q; } c++;
      }
      return c ? { mn, mx } : null;
    }
    // 換皮膚：name＝FIG_SKINS 的名稱，dark＝深色模式
    let skinName = '線稿', fiberOn = 1;
    function setSkin(name, dark, fib) { if (fib != null) fiberOn = fib ? 1 : 0;
      const S = FIG_SKINS[name] || FIG_SKINS['線稿']; skinName = FIG_SKINS[name] ? name : '線稿'; const C = dark ? S.dark : S.light;
      U.paper.value.set(C.paper); U.ink.value.set(C.ink); U.accent.value.set(C.accent); U.rimc.value.set(C.rim);
      U.shadeAmt.value = S.accentAmt; U.lineAmt.value = S.line; U.carveAmt.value = S.carve; U.carveW.value = S.carveW; U.shadow.value = S.shadow;
      U.toon.value = S.toon; U.rimAmt.value = S.rim; U.outline.value = S.outline; U.marble.value = S.marble; U.metal.value = S.metal; U.cavity.value = S.cavity ?? 0.35; U.groove.value = S.groove ?? 0.3; U.hatch.value = S.hatch ?? 0; U.form.value = S.form ?? 0; U.fiber.value = (S.fiber ?? 0.3) * fiberOn; U.fiberD.value = (body || FIG_BODY).fiber?.density ?? 12; U.grooveW.value = S.grooveW ?? 0.18; U.L.value.set(...(S.lightDir || [0.45, 0.55, 0.9])).normalize();
    }
    return { group:grp, U, setPose, tick, snap, demo, get demoBox() { return demoBox; }, get demoT() { return eqT; }, hands, setBase, bbox, setLevels, setSkin, get skin() { return skinName; }, get playing() { return play ? play.name : null; }, PARTS };
  }
  return { load, build, PARTS, SKINS:FIG_SKINS, BODY:FIG_BODY, DEMO:FIG_DEMO };
})();
