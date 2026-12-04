import numpy as np
from build3d import *
from parts3 import ss, gt, lt, band, U, angdiff, aband, seg

def limb_phi(Pm, a, b, fwd, out):
    """位置繞肢體軸的角度：前 0、外 -90、內 +90、後 180（用位置，不用法線，邊界才平順）"""
    ab = b - a; A = ab / np.linalg.norm(ab)
    t = (Pm - a) @ A
    v = Pm - (a + t[:, None] * A)
    f = U(fwd - (fwd @ A) * A); o = U(out - (out @ A) * A)
    return np.degrees(np.arctan2(-(v @ o), v @ f))

def smooth_field(F, T, it=3):
    """在網格上把欄位做幾次平均，讓邊界更順"""
    n = F.shape[0]
    nb = [[] for _ in range(n)]
    for t in T:
        for i in range(3):
            nb[t[i]].append(t[(i + 1) % 3]); nb[t[i]].append(t[(i + 2) % 3])
    deg = np.array([len(x) for x in nb])
    rows = np.repeat(np.arange(n), deg); cols = np.concatenate(nb)
    for _ in range(it):
        acc = np.zeros_like(F); np.add.at(acc, rows, F[cols])
        F = 0.5 * F + 0.5 * acc / deg[:, None]
    return F

def memberships(P, N, B):
    x, y, z = P.T; ax = np.abs(x)
    Pm = P.copy(); Pm[:, 0] = ax
    Nm = N.copy(); Nm[:, 0] = N[:, 0] * np.where(x >= 0, 1, -1)
    ny = Nm[:, 1]
    S = B['upperarm01.L']['head']; E = B['lowerarm01.L']['head']; Wr = B['lowerarm02.L']['tail']
    H = B['upperleg01.L']['head']; K = B['lowerleg01.L']['head']; Ak = B['foot.L']['head']
    Z = np.array([0, 0, 1.]); X = np.array([1., 0, 0])
    M = {}
    # ── 手臂 ──
    tu, du, Au, Lu = seg(Pm, S, E)
    tf, df, Af, Lf = seg(Pm, E, Wr)
    Lout = U(np.cross(Z, Au))
    phiA = limb_phi(Pm, S, E, Z, Lout)
    phiF = limb_phi(Pm, E, Wr, np.array([0, 1., 0]), Lout)
    arm = gt(ax, 1.2 + 0.25 * np.clip((y - 4.3) * 1.5, 0, 1), 0.08) * lt(du, 0.95, 0.12) * gt(tu, -0.9, 0.12)
    arm = np.maximum(arm, lt(df, 0.9, 0.1) * gt(tf, -0.2, 0.1))
    tEnd = 0.9 + 0.6 * np.clip(np.cos(np.radians(phiA + 90)), 0, 1) ** 1.5
    delt = arm * lt(tu, tEnd, 0.08) * (1 - aband(phiA, 40, 145, 15)) * lt(du, df + 0.3, 0.1)
    upper = arm * gt(tu, tEnd, 0.08) * lt(du, df - 0.02, 0.05) * lt(tu, Lu - 0.12, 0.08)
    M['前三角'] = delt * aband(phiA, -35, 40, 12)
    M['側三角'] = delt * aband(phiA, -135, -35, 12)
    M['後三角'] = delt * aband(phiA, 145, 225, 12)
    M['二頭'] = upper * aband(phiA, -50, 100, 12)
    M['三頭'] = upper * aband(phiA, 125, 285, 12)
    M['前臂'] = gt(tf, 0.2, 0.08) * lt(tf, Lf - 0.25, 0.1) * lt(df, du - 0.02, 0.05) * lt(df, 0.75, 0.1)
    # ── 軀幹 ──（位置角度：前 0、側 90、後 180）
    zc = -0.05 + 0.25 * np.clip((y - 1.0) / 3.0, -1, 1)
    phiT = np.degrees(np.arctan2(ax / 1.35, (z - zc) / 0.95))
    trunk = (1 - arm) * gt(y, 0.2, 0.1) * lt(y, 5.75, 0.1) * lt(ax, 1.9, 0.1)
    yb = 3.42 + 0.62 * np.clip(ax / 1.45, 0, 1) ** 1.6          # 胸大肌下緣
    yi = 0.5 + 0.55 * np.clip(ax / 1.25, 0, 1.3)               # 鼠蹊韌帶
    ycl = 4.98 - 0.12 * ax                                     # 鎖骨
    phiLat = 92 + 48 * np.clip((3.9 - y) / 2.5, 0, 1)          # 背闊肌前緣
    M['胸'] = trunk * lt(phiT, 78, 10) * gt(y, yb, 0.06) * lt(y, ycl, 0.06) * gt(ax, 0.08, 0.04) * (1 - delt)
    crest = 0.85 + 0.45 * np.clip(ax / 1.2, 0, 1)
    M['腹'] = trunk * lt(phiT, phiLat, 10) * lt(y, np.minimum(yb, 3.6), 0.06) * gt(y, np.where(phiT < 60, yi, crest - 0.1), 0.07)
    neck_ok = gt(ax, 0.42 + 0.0 * y, 0.08)
    back = trunk * gt(phiT, phiLat, 10) * gt(y, 1.15 - 0.3 * lt(ax, 0.45, 0.15), 0.07)
    traps_top = trunk * gt(ny, 0.4, 0.12) * gt(y, 4.6, 0.08) * lt(ax, 1.45, 0.1) * gt(phiT, 30, 15) * neck_ok
    traps_neck = (1 - arm) * gt(phiT, 120, 15) * band(y, 4.5, 5.95, 0.08)
    M['背'] = np.maximum(np.maximum(back * (1 - lt(y, 5.75, 0.01) * 0), traps_top), traps_neck) * (1 - delt)
    # ── 臀 ──
    fold = -0.62 + 0.38 * np.clip((ax - 0.25) / 0.95, 0, 1)
    glute = gt(ax, 0.07, 0.04) * band(y, fold, crest, 0.07) * gt(phiT, 112 - 22 * np.clip(1 - ((y - 0.35) / 0.8) ** 2, 0, 1), 12)
    gmed = band(y, 0.45, crest - 0.05, 0.08) * aband(phiT, 72, 120, 12)
    M['臀'] = np.maximum(glute, gmed) * (1 - arm) * lt(y, 1.6, 0.1) * lt(ax, 1.9, 0.1)
    # ── 大腿 ──
    phiL = limb_phi(Pm, H, K, Z, X)
    u = np.clip((y + 3.35) / 3.6, 0, 1)
    thigh = lt(y, yi - 0.05, 0.07) * gt(y, -3.3, 0.08) * gt(ax, 0.12, 0.05) * (1 - M['臀']) * (1 - arm) * lt(ax, 2.3, 0.1)   # 不含手
    phiMax = 78 - 58 * u
    M['股四頭'] = thigh * gt(phiL, -128, 12) * lt(phiL, phiMax, 12)
    M['腿後'] = thigh * lt(y, fold - 0.05, 0.07) * np.maximum(gt(phiL, 125, 12), lt(phiL, -130, 12))
    # ── 小腿 ──
    phiS = limb_phi(Pm, K, Ak, Z, X)
    low = -6.15 + 0.3 * np.cos(np.radians(phiS))
    M['小腿'] = band(y, low, -3.8, 0.08) * gt(np.abs(phiS), 100, 12) * gt(ax, 0.3, 0.1) * lt(ax, 2.4, 0.1)
    return np.stack([np.clip(M[p], 0, 1) for p in PARTS], 1)

def decor(P, N, M, B):
    """肌肉線條：4 個欄位（0 的位置畫線）＋ 4 個遮罩（只在遮罩內畫）"""
    x, y, z = P.T; ax = np.abs(x)
    idx = {p: i for i, p in enumerate(PARTS)}
    inabs = gt(M[:, idx['腹']], 0.5, 0.1) * lt(ax, 0.9, 0.08) * gt(z, 0.3, 0.1)
    inback = gt(M[:, idx['背']], 0.5, 0.1) * band(y, 1.3, 4.7, 0.1) * lt(z, -0.2, 0.1)
    rect = lt(ax, 0.68, 0.04)
    q = gt(M[:, idx['股四頭']], 0.5, 0.1)
    F = np.stack([
        x,                                                         # 白線、脊椎溝
        (y - 2.95) * (y - 2.4) * (y - 1.85) * 5,                    # 腹直肌橫紋
        ax - 0.72 - 0.06 * np.clip(2.6 - y, 0, 2),                  # 腹直肌外緣
        ax - (1.36 - 0.06 * np.clip(-y / 3, 0, 1)),                 # 股外側肌／股直肌
    ], 1)
    Mk = np.stack([
        np.maximum(inabs * lt(y, 3.45, 0.05), inback),
        inabs * rect * gt(y, 1.6, 0.05),
        inabs * band(y, 1.1, 3.3, 0.1),
        q * band(y, -3.0, -0.3, 0.2) * gt(z, 0.25, 0.1),
    ], 1)
    return F, Mk
