import numpy as np
from build3d import *

def ss(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)
def gt(x, a, w=0.12): return ss(a - w, a + w, x)
def lt(x, a, w=0.12): return 1 - ss(a - w, a + w, x)
def band(x, a, b, w=0.12): return gt(x, a, w) * lt(x, b, w)
def U(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def angdiff(a, b): return (a - b + 180) % 360 - 180
def aband(phi, a, b, w=12):
    """角度從 a 往增加方向到 b 之間，柔和邊界"""
    span = (b - a) % 360; c = a + span / 2
    d = np.abs(angdiff(phi, c))
    return lt(d, span / 2, w)

def seg(P, a, b):
    ab = b - a; L = np.linalg.norm(ab); A = ab / L
    t = (P - a) @ A; tc = np.clip(t, 0, L)
    d = np.linalg.norm(P - (a + tc[:, None] * A), axis=1)
    return t, d, A, L

def frame_phi(N, fwd, out):
    """法線在肢體橫截面的角度：前 0、外 -90、內 +90、後 180"""
    return np.degrees(np.arctan2(-(N @ out), N @ fwd))

def memberships(P, N, B):
    x, y, z = P.T; ax = np.abs(x); sx = np.where(x >= 0, 1, -1)
    Pm = P.copy(); Pm[:, 0] = ax
    Nm = N.copy(); Nm[:, 0] = N[:, 0] * sx
    nx, ny, nz = Nm.T
    j = lambda n, k: B[n][k] * np.array([1, 1, 1])
    S = B['upperarm01.L']['head']; E = B['lowerarm01.L']['head']; Wr = B['lowerarm02.L']['tail']
    H = B['upperleg01.L']['head']; K = B['lowerleg01.L']['head']; Ak = B['foot.L']['head']
    Z = np.array([0, 0, 1.])
    # 手臂
    tu, du, Au, Lu = seg(Pm, S, E)
    tf, df, Af, Lf = seg(Pm, E, Wr)
    Lout = U(np.cross(Z, Au))
    phiA = frame_phi(Nm, Z, Lout)           # 前 0、外 -90、內 +90、後 180
    arm = gt(ax, 1.18 + 0.15 * np.clip((y - 4.4) * 2, 0, 1), 0.1) * lt(du, 0.95, 0.15) * gt(tu, -0.9, 0.15)
    tEnd = 0.95 + 0.55 * np.clip(np.cos(np.radians(phiA + 90)), 0, 1)
    delt = arm * lt(tu, tEnd, 0.1) * (1 - aband(phiA, 45, 140, 15)) * lt(du, 0.9, 0.1)
    upper = arm * gt(tu, tEnd, 0.1) * lt(du, df - 0.02, 0.06) * lt(tu, 2.3, 0.1)
    M = {}
    # 三角肌三束：前（-35~25）、側（-35 往外到 -125）、後（其餘的後面）
    M['前三角'] = delt * aband(phiA, -40, 45, 12)
    M['側三角'] = delt * aband(phiA, -130, -40, 12)
    M['後三角'] = delt * aband(phiA, 140, 230, 12)
    M['二頭'] = upper * aband(phiA, -55, 95, 12)
    M['三頭'] = upper * aband(phiA, 120, 290, 12)
    M['前臂'] = gt(tf, 0.18, 0.08) * lt(tf, Lf - 0.15, 0.1) * lt(df, du - 0.02, 0.06) * lt(df, 0.8, 0.1)
    # 軀幹
    torso = lt(du, 0.5, 0.15) * 0 + (1 - arm) * (1 - gt(df, -1, 1) * 0)
    phiT = np.degrees(np.arctan2(nx, nz))   # 前 0、外 90、後 180
    yb = 3.42 + 0.6 * np.clip(ax / 1.45, 0, 1) ** 1.6           # 胸大肌下緣
    yi = 0.5 + 0.55 * np.clip(ax / 1.25, 0, 1.3)                # 鼠蹊韌帶
    ycl = 4.95 - 0.1 * ax                                       # 鎖骨
    phiLat = 95 + 45 * np.clip((3.8 - y) / 2.4, 0, 1)           # 背闊肌前緣
    trunk = (1 - arm) * lt(ax, 1.7, 0.15)
    M['胸'] = trunk * lt(phiT, 80, 12) * gt(y, yb, 0.07) * lt(y, ycl, 0.08) * gt(ax, 0.07, 0.04) * (1 - delt)
    M['腹'] = trunk * lt(phiT, phiLat, 12) * lt(y, np.minimum(yb - 0.05, 3.5), 0.07) * gt(y, yi, 0.08) * gt(y, 1.05 + 0.2 * np.clip(phiT / 90, 0, 2), 0.08) * lt(ax, 1.75, 0.1)
    back = trunk * gt(phiT, phiLat, 12) * gt(y, 1.2 - 0.25 * lt(ax, 0.5, 0.2), 0.08) * lt(y, 5.9, 0.12)
    traps_top = trunk * gt(ny, 0.45, 0.12) * gt(y, 4.65, 0.1) * lt(ax, 1.4, 0.12) * gt(phiT, 25, 15)
    M['背'] = np.maximum(back, traps_top) * (1 - delt) * lt(np.abs(angdiff(phiT, 0)), 150, 1) * (1 - lt(y, 5.95, 0.1) * gt(y, 5.6, 0.1) * lt(phiT, 120, 15))
    # 臀
    fold = -0.62 + 0.38 * np.clip((ax - 0.25) / 0.95, 0, 1)
    crest = 0.85 + 0.45 * np.clip(ax / 1.2, 0, 1)
    glute = gt(ax, 0.07, 0.04) * band(y, fold, crest, 0.08) * gt(phiT, 105, 15)
    gmed = band(y, 0.35, crest - 0.05, 0.1) * aband(phiT, 70, 115, 12)
    M['臀'] = np.maximum(glute, gmed) * (1 - arm)
    # 大腿
    tl, dl, Al, Ll = seg(Pm, H, K)
    Lo = U(np.cross(Z, Al)) * np.array([-1, -1, -1])
    Lo = U(np.array([1, 0, 0]) - (np.array([1, 0, 0]) @ Al) * Al)
    phiL = frame_phi(Nm, Z, Lo)              # 前 0、外 -90、內 +90、後 180
    u = np.clip((y + 3.35) / 3.6, 0, 1)
    thigh = lt(y, yi - 0.05, 0.08) * gt(y, -3.3, 0.1) * gt(ax, 0.12, 0.05) * (1 - M['臀']) * (1 - arm)
    phiMax = 75 - 55 * u
    M['股四頭'] = thigh * gt(phiL, -125, 12) * lt(phiL, phiMax, 12)
    M['腿後'] = thigh * lt(y, fold - 0.05, 0.08) * (gt(phiL, 150, 12) + lt(phiL, -130, 12))
    # 小腿
    ts, dsk, As, Ls = seg(Pm, K, Ak)
    low = -6.2 + 0.25 * np.cos(np.radians(phiL))
    M['小腿'] = band(y, low, -3.78, 0.08) * (gt(np.abs(phiL), 105, 12)) * gt(ax, 0.3, 0.1)
    out = np.stack([np.clip(M[p], 0, 1) for p in PARTS], 1)
    return out

def decor(P, N, M, B):
    """肌肉線條：回傳 4 個欄位，在 0 的地方畫細線（只在指定部位內）"""
    x, y, z = P.T; ax = np.abs(x)
    idx = {p: i for i, p in enumerate(PARTS)}
    def masked(f, mask):
        return f + np.sign(f + 1e-6) * 1.5 * (1 - mask)
    abs_m = (M[:, idx['腹']] > 0.3) * lt(ax, 0.85, 0.08)
    rect = lt(ax, 0.72, 0.05)
    f0 = masked(x, np.maximum(abs_m, (M[:, idx['背']] > 0.3) * lt(y, 4.8, 0.1) * gt(y, 1.3, 0.1)))       # 白線、脊椎溝
    f1 = masked((y - 2.95) * (y - 2.38) * (y - 1.82) * 6, abs_m * rect * gt(y, 1.6, 0.05))             # 腹直肌橫紋
    f2 = masked(ax - 0.74 - 0.05 * np.clip(2.6 - y, 0, 2), abs_m * gt(y, 1.0, 0.1) * lt(y, 3.3, 0.1))    # 腹直肌外緣
    q = M[:, idx['股四頭']] > 0.3
    f3 = masked(ax - (1.38 - 0.08 * np.clip(-y / 3, 0, 1)), q * lt(y, -0.2, 0.2) * gt(z, 0.2, 0.1))     # 股外側肌／股直肌
    return np.stack([f0, f1, f2, f3], 1)
