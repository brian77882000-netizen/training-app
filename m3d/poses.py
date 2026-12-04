import numpy as np
from build3d import *
from parts3 import U
S_ = np.diag([-1., 1, 1])
def align(a, b):
    a = U(a); b = U(b); v = np.cross(a, b); c = a @ b
    if np.linalg.norm(v) < 1e-8: return np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K * (1 / (1 + c))

def solve(B, spec, extra=None, rel=None):
    """spec: 左邊骨頭 → 目標方向（世界座標）；右邊自動鏡像。extra: 骨頭 → 額外旋轉（左邊）"""
    R = {}; G = {}; RL = {}
    names = list(B.keys())
    full = {}
    for n, d in spec.items():
        if n.endswith('.L') and n[:-2] + '.R' not in spec: full[n[:-2] + '.R'] = S_ @ np.array(d, float)
    for n, d in spec.items():
        full[n] = np.array(d, float)
    rl = {}
    for n, d in (rel or {}).items():
        rl[n] = np.array(d, float)
        if n.endswith('.L'): rl[n[:-2] + '.R'] = S_ @ np.array(d, float)
    ex = {}
    E = extra or {}
    for n, (axr, ang) in E.items():
        if n.endswith('.R') and n in E: pass
        if isinstance(axr, str):
            ex[n] = (axr, ang)
            if n.endswith('.L') and n[:-2] + '.R' not in E: ex[n[:-2] + '.R'] = (axr, -ang)
            continue
        ex[n] = (np.array(axr, float), ang)
        if n.endswith('.L') and n[:-2] + '.R' not in E: ex[n[:-2] + '.R'] = (S_ @ np.array(axr, float), -ang)
    def glob(n):
        if n in G: return G[n]
        b = B[n]; Pg = glob(b['parent']) if b['parent'] else np.eye(4)
        Rl = np.eye(3)
        if n in ex and not isinstance(ex[n][0], str): Rl = rot(Pg[:3, :3] @ ex[n][0], ex[n][1])
        if n in full:
            cur = Pg[:3, :3] @ Rl @ (b['tail'] - b['head'])
            Rl = align(cur, full[n]) @ Rl
        if n in rl:                                    # 相對父骨頭的方向（手指用）
            cur = Pg[:3, :3] @ Rl @ (b['tail'] - b['head'])
            Rl = align(cur, Pg[:3, :3] @ rl[n]) @ Rl
        if n in ex and isinstance(ex[n][0], str):      # 繞自己的骨頭方向扭轉
            d = Pg[:3, :3] @ Rl @ (b['tail'] - b['head']); Rl = rot(d, ex[n][1]) @ Rl
        RL[n] = Rl
        # Rl 表示在「父骨頭轉完之後」的世界座標中繞自己的關節轉
        h = Pg[:3, :3] @ b['head'] + Pg[:3, 3]
        M = np.eye(4); M[:3, :3] = Rl; M[:3, 3] = h - Rl @ h
        G[n] = M @ Pg; return G[n]
    for n in names: glob(n)
    return G, RL

def skin(V, W, G):
    acc = np.zeros((len(V), 3)); ws = np.zeros(len(V)); Vh = np.c_[V, np.ones(len(V))]
    for n, lst in W.items():
        if n not in G: continue
        idx = np.array([x[0] for x in lst]); w = np.array([x[1] for x in lst])
        acc[idx] += w[:, None] * (Vh[idx] @ G[n].T)[:, :3]; ws[idx] += w
    out = V.copy(); m = ws > 0; out[m] = acc[m] / ws[m, None]; return out

def hand_frame(B):
    d = U(B['finger3-1.L']['head'] - B['wrist.L']['head'])
    a0 = B['finger2-1.L']['head'] - B['finger5-1.L']['head']
    pn = U(np.cross(d, a0)); a = U(np.cross(pn, d))       # 手指方向、橫向（往食指）、掌心方向
    return d, a, pn

def hand(B, kind):
    """手形：fist 握拳、relax 自然微彎、flat 張開。回傳相對方向（休息姿勢座標）"""
    d, a, pn = hand_frame(B)
    rel = {}
    def bend(v, deg): t = np.radians(deg); return U(np.cos(t) * v + np.sin(t) * np.cross(np.cross(d, pn), v) * 0 + 0 * v) if False else U(np.cos(t) * d + np.sin(t) * pn) if v is None else v
    def curl(deg): t = np.radians(deg); return U(np.cos(t) * d + np.sin(t) * pn)
    if kind == 'fist':
        for k in '2345':
            rel[f'finger{k}-1.L'] = curl(88)
            rel[f'finger{k}-2.L'] = curl(185)
            rel[f'finger{k}-3.L'] = curl(250)
        rel['finger1-1.L'] = U(0.55 * d + 0.55 * pn + 0.35 * a)
        rel['finger1-2.L'] = U(0.15 * d + 0.55 * pn - 0.8 * a)
        rel['finger1-3.L'] = U(-0.1 * d + 0.25 * pn - 1.0 * a)
    elif kind == 'run':
        for k in '2345':
            rel[f'finger{k}-1.L'] = curl(55); rel[f'finger{k}-2.L'] = curl(130); rel[f'finger{k}-3.L'] = curl(190)
        rel['finger1-2.L'] = U(0.5 * d + 0.5 * pn - 0.2 * a)
        rel['finger1-3.L'] = U(0.4 * d + 0.5 * pn - 0.5 * a)
    elif kind == 'relax':
        for k in '2345':
            rel[f'finger{k}-1.L'] = curl(8 + 3 * int(k))
            rel[f'finger{k}-2.L'] = curl(28 + 5 * int(k))
            rel[f'finger{k}-3.L'] = curl(45 + 5 * int(k))
        rel['finger1-2.L'] = U(0.7 * d + 0.35 * pn + 0.45 * a)
        rel['finger1-3.L'] = U(0.75 * d + 0.45 * pn + 0.3 * a)
    return rel

FOOT_FWD = U((0.0, -0.45, 0.89))
ARM_STAND = {'ua': (0.06, 0.27), 'fa': (0.02, 0.15)}

def pose_specs(B, big=0.0):
    """回傳 名稱 → (世界方向目標, 相對目標, 額外旋轉)"""
    S = B['upperarm01.L']['head']
    d, a, pn = hand_frame(B)
    def fore_to(ua_dir, target, L=2.37):
        el = S + L * U(ua_dir); return U(np.array(target) - el)
    def legs(spread=0.1, fwd=0.0):
        return {'upperleg01.L': (spread, -1, fwd), 'upperleg02.L': (spread, -1, fwd + 0.02)}
    P = {}
    # 放鬆站姿：手臂自然下垂、稍微離開身體，掌心朝大腿
    # 瘦的人手臂貼近身體；壯的人背闊肌和手臂太厚，手會自然張開、手肘微彎，雙腳也站得比較開
    L = lambda a, b: a + (b - a) * big
    ua = (L(*ARM_STAND['ua']), -1, L(-0.02, -0.06)); fa = (L(*ARM_STAND['fa']), -1, L(0.12, 0.22))
    sp = {'upperarm01.L': ua, 'upperarm02.L': ua, 'lowerarm01.L': fa, 'lowerarm02.L': fa}
    sp.update(legs(L(0.0, 0.15))); sp['lowerleg01.L'] = sp['lowerleg02.L'] = (L(0.0, 0.06), -1, 0.0); sp['foot.L'] = U((L(0.0, 0.12), FOOT_FWD[1], FOOT_FWD[2]))
    P['放鬆'] = (sp, hand(B, 'relax'), {})
    # 正面雙二頭：上臂略高於水平、前臂往頭的方向收、拳頭朝內轉、手腕往內扣、挺胸
    ua = U((1, 0.2, -0.1))
    sp = {'clavicle.L': (1, 0.06, -0.08), 'upperarm01.L': ua, 'upperarm02.L': ua,
          'lowerarm01.L': (-0.58, 0.8, -0.15), 'lowerarm02.L': (-0.58, 0.8, -0.15),
          'spine01': (0, 1, -0.08), 'neck01': (0, 1, 0.1)}
    sp.update(legs(0.14))
    hr = hand(B, 'fist'); hr['wrist.L'] = U(0.75 * d + 0.66 * pn)      # 手腕往內扣
    P['雙二頭'] = (sp, hr, {'lowerarm02.L': ('self', DB_TWIST)})
    # 背闊展開：拳頭卡在腰側、手肘往前外撐、肩胛往前張
    ua = U((0.62, -0.6, 0.5))
    tgt = (1.1, 2.05, -0.2)
    sp = {'clavicle.L': (1, 0.08, 0.3), 'upperarm01.L': ua, 'upperarm02.L': ua,
          'lowerarm01.L': fore_to(ua, tgt), 'lowerarm02.L': fore_to(ua, tgt), 'spine01': (0, 1, -0.04), 'neck01': (0, 1, 0.12)}
    sp.update(legs(0.14))
    P['背闊展開'] = (sp, hand(B, 'fist'), {'lowerarm02.L': ('self', LS_TWIST)})
    # 腹部與腿：雙手抱頭、手肘往外上、腹部微捲
    ua = U((0.78, 0.62, -0.1))
    tgt = (0.25, 7.0, -0.75)
    sp = {'clavicle.L': (1, 0.3, -0.05), 'upperarm01.L': ua, 'upperarm02.L': ua,
          'lowerarm01.L': fore_to(ua, tgt), 'lowerarm02.L': fore_to(ua, tgt), 'spine02': (0, 1, 0.12)}
    sp.update(legs(0.06))
    P['抱頭'] = (sp, hand(B, 'relax'), {})
    # 最強者：肩往前上聳、雙臂在腹前、拳頭相對、身體微前傾
    ua = U((0.5, -0.5, 0.7))
    tgt = (0.25, 2.3, 1.75)
    sp = {'clavicle.L': (1, 0.2, 0.4), 'upperarm01.L': ua, 'upperarm02.L': ua,
          'lowerarm01.L': fore_to(ua, tgt), 'lowerarm02.L': fore_to(ua, tgt), 'spine01': (0, 1, 0.22), 'neck01': (0, 1, 0.3)}
    sp.update(legs(0.16))
    P['最強者'] = (sp, hand(B, 'fist'), {'lowerarm02.L': ('self', MM_TWIST)})
    return P
DB_TWIST = -70; LS_TWIST = 40; MM_TWIST = 40

# 每個姿勢「用力」的部位（肌肉會再鼓起來一點）
FLEX = {
 '放鬆': {},
 '雙二頭': {'二頭': 1.0, '前三角': 0.5, '側三角': 0.6, '前臂': 0.5, '背': 0.4, '股四頭': 0.5, '腹': 0.3},
 '背闊展開': {'背': 1.0, '後三角': 0.5, '側三角': 0.5, '胸': 0.3, '股四頭': 0.5, '三頭': 0.3},
 '抱頭': {'腹': 1.0, '股四頭': 0.7, '背': 0.3, '三頭': 0.3},
 '最強者': {'胸': 0.9, '前三角': 0.7, '背': 0.6, '前臂': 0.6, '二頭': 0.4, '三頭': 0.6, '股四頭': 0.4},
}


# ───── 走路、跑步（關節角度參考一般步態研究的典型曲線，0～100% 為一個步態週期）─────
def curve(pts, t):
    t = (t % 1) * 100; xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return float(np.interp(t, xs, ys))
GAIT = {
 '走路': dict(hip=[(0,28),(12,22),(30,8),(50,-11),(60,-6),(75,18),(87,30),(100,28)],
             knee=[(0,4),(15,18),(30,9),(42,5),(60,38),(72,60),(85,28),(97,4),(100,4)],
             ankle=[(0,0),(8,-6),(30,4),(45,10),(55,0),(62,-16),(72,-3),(85,2),(100,0)],
             arm=(-3, 16), elbow=(20, 8), cross=0.05, narrow=-0.055, narrow_big=0.09, abd=(0.08, 0.32), bob=0.17, lean=3, pelvis=5, palm=(-1, 0, -0.25), hand='relax', period=1.1),
 '跑步': dict(hip=[(0,32),(15,18),(40,-12),(55,6),(75,44),(90,47),(100,32)],
             knee=[(0,20),(15,40),(40,16),(55,62),(70,100),(85,62),(95,26),(100,20)],
             ankle=[(0,4),(15,20),(40,-22),(55,-10),(75,4),(100,4)],
             arm=(-12, 30), elbow=(88, 14), cross=0.35, narrow=-0.09, narrow_big=0.05, abd=(0.09, 0.3), bob=0.33, lean=9, pelvis=9, palm=(-1, 0.05, 0.1), hand='run', period=0.72),
}
def gait_frame(B, g, t, big=0.0):
    """t：左腳的週期位置（0＝左腳跟著地）；右腳差半個週期"""
    rx = lambda deg, v: rot((1, 0, 0), deg) @ np.array(v, float)
    foot_rest = U(B['foot.L']['tail'] - B['foot.L']['head'])
    L = lambda a, b: a + (b - a) * big
    narrow = L(g['narrow'], g['narrow_big']); abd = L(g['abd'][0], g['abd'][1]); cross = L(g['cross'], g['cross'] * 0.3)
    sp = {}
    for side, ph in (('L', 0.0), ('R', 0.5)):
        sx = 1 if side == 'L' else -1
        tt = t + ph
        hip, knee, ank = curve(g['hip'], tt), curve(g['knee'], tt), curve(g['ankle'], tt)
        down = np.array([narrow * sx, -1, 0])          # 大腿往內收，腳落在身體中線附近
        sp[f'upperleg01.{side}'] = sp[f'upperleg02.{side}'] = rx(-hip, down)
        sp[f'lowerleg01.{side}'] = sp[f'lowerleg02.{side}'] = rx(-hip + knee, (narrow * 0.3 * sx, -1, 0))
        fr = U(np.array([L(0.0, 0.08) * sx, FOOT_FWD[1], FOOT_FWD[2]]))      # 腳尖朝正前方（壯的人微微外開）
        sp[f'foot.{side}'] = rx(-hip + knee - ank, fr)
        # 手臂跟同側腳相反
        c = -np.cos(2 * np.pi * tt)                     # +1＝手在最前面
        sh = g['arm'][0] + g['arm'][1] * c
        el = g['elbow'][0] + L(0, 10) + g['elbow'][1] * c
        adown = np.array([abd * sx, -1, 0])
        sp[f'upperarm01.{side}'] = sp[f'upperarm02.{side}'] = rx(-sh, adown)
        fx = (abd * 0.6 - cross * max(0, c)) * sx        # 往前擺時手往中線收
        sp[f'lowerarm01.{side}'] = sp[f'lowerarm02.{side}'] = U(rx(-sh - el, (fx, -1, 0)))
    sp['spine05'] = rx(g['lean'], (0, 1, 0)) if False else None
    sp.pop('spine05')
    sp['spine04'] = rx(g['lean'] * 0.6, B['spine04']['tail'] - B['spine04']['head'])
    sp['spine02'] = rx(g['lean'] * 0.4, B['spine02']['tail'] - B['spine02']['head'])
    sp['neck01'] = rx(-g['lean'] * 0.8, B['neck01']['tail'] - B['neck01']['head'])
    rel = hand(B, 'relax') if g['hand'] == 'relax' else hand(B, 'run')
    pv = -g['pelvis'] * np.cos(2 * np.pi * t)        # 骨盆跟著前腳轉，胸口反向轉
    bob = -g['bob'] * np.cos(4 * np.pi * (t - (0.15 if g['hand'] == 'run' else 0.25))) * (1 if g['hand'] == 'run' else -1)
    ex = {'root': ((0, 1, 0), pv), 'spine02': ((0, 1, 0), -pv * 1.4), 'neck01': ((0, 1, 0), -pv * 0.0)}
    return sp, rel, ex, bob


def palm_world(B, G, side):
    d, a, pn = hand_frame(B)
    if side == 'R': pn = S_ @ pn
    return U(G['wrist.' + side][:3, :3] @ pn)

def solve_palm(B, sp, ex, rel, targetL):
    """找前臂扭轉角度，讓掌心朝向目標（左右分開找）"""
    ex = dict(ex); best = {}
    for side in ('L', 'R'):
        tgt = np.array(targetL, float) * (np.array([1, 1, 1]) if side == 'L' else np.array([-1, 1, 1]))
        tgt = U(tgt); bt, bv = 0, -9
        for rng in (range(-180, 180, 15), None):
            cands = rng if rng is not None else [bt + k for k in range(-14, 15, 2)]
            for tw in cands:
                e2 = dict(ex); e2['lowerarm02.L'] = ('self', best.get('L', tw if side == 'L' else 0)); e2['lowerarm02.R'] = ('self', tw if side == 'R' else 0)
                if side == 'L': e2['lowerarm02.L'] = ('self', tw)
                G, RL = solve(B, sp, e2, rel)
                v = palm_world(B, G, side) @ tgt
                if v > bv: bv, bt = v, tw
        best[side] = bt
    e2 = dict(ex); e2['lowerarm02.L'] = ('self', best['L']); e2['lowerarm02.R'] = ('self', best['R'])
    G, RL = solve(B, sp, e2, rel)
    return G, RL, best
