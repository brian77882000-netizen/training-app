# 共用：中間體型（骨架、分區）＋最瘦／最壯兩個網格
import numpy as np, build3d as BD
from build3d import *; from parts4 import *
def build_all():
    BD.SHAPE = 1.0
    V, F, FG = body(1.0, 0.55); B, W = skeleton(V)
    used, T = mesh_body(V, F, FG); P = V[used]; N = normals(P, T)
    Mm = smooth_field(memberships(P, N, B), T, 8)          # 多平滑幾次，分界線比較不會鋸齒
    from cmp_shape import bake
    BD.SHAPE = -0.8; Vmin = body(0.0, 0.15)[0]
    BD.SHAPE = 1.35; Vmax = body(1.0, 0.6)[0]
    disp = smooth_field((bake(Mm, T) * 1.8)[:, None], T, 10)[:, 0]   # 肌腹鼓起再抹順，膝蓋、關節不會突然變細
    Pmax = Vmax[used]; Pmax = Pmax + normals(Pmax, T) * disp[:, None]; Vmax = Vmax.copy(); Vmax[used] = Pmax
    for VV in (V, Vmin, Vmax): soften_face(VV, used, T, W)
    BD.SHAPE = 1.0
    return dict(V=V, F=F, FG=FG, B=B, W=W, used=used, T=T, P=P, N=N, Mm=Mm, Vmin=Vmin, Vmax=Vmax)

def soften_face(V, used, T, W, it=40):
    """臉部五官抹平成光滑的頭型，線稿風格只留輪廓（耳朵保留）"""
    P = V[used]
    hw = np.zeros(len(V))
    for n, lst in W.items():
        if n == 'head' or any(k in n for k in ('eye', 'jaw', 'oris', 'orbicularis', 'levator', 'risorius', 'temporalis', 'special', 'lid', 'tongue', 'oculi')):
            for vi, w in lst: hw[vi] += w
    m = np.clip(hw[used], 0, 1) * (P[:, 2] > 0.05) * (P[:, 1] > 6.0)
    m = smooth_field(m[:, None], T, 3)[:, 0]
    Q = smooth_field(P.copy(), T, it)
    # 平滑會讓頭縮小，補回原本到頭中心的距離
    c = np.array([0, 7.15, 0.25]); r0 = np.linalg.norm(P - c, axis=1); r1 = np.linalg.norm(Q - c, axis=1) + 1e-9
    Q = c + (Q - c) * (r0 / r1)[:, None]
    V[used] = P + (Q - P) * m[:, None]
