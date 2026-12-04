import json, gzip, base64, numpy as np
from build3d import *; from parts4 import *; from poses import *
from scipy.spatial.transform import Rotation as Rot
import build3d as BD
from shapes import build_all
S = build_all()
V, F, FG, B, W, used, T, P, N, Mm = (S[k] for k in ('V', 'F', 'FG', 'B', 'W', 'used', 'T', 'P', 'N', 'Mm'))
Pmin = S['Vmin'][used]; Pmax = S['Vmax'][used]          # 最瘦（接近瘦皮猴）→ 最壯（健美選手）
Fd, Mk = decor(P, N, Mm, B)
Mk = smooth_field(Mk, T, 1)
# 骨頭（依父子順序）
order = []
def add(n):
    if n in order: return
    p = B[n]['parent']
    if p: add(p)
    order.append(n)
for n in B: add(n)
bi = {n: i for i, n in enumerate(order)}
# 每個頂點取最重的 4 根骨頭
remap = {o: i for i, o in enumerate(used)}
cand = [[] for _ in used]
for n, lst in W.items():
    if n not in bi: continue
    for vi, w in lst:
        if vi in remap: cand[remap[vi]].append((w, bi[n]))
SI = np.zeros((len(used), 4), np.uint8); SW = np.zeros((len(used), 4), np.uint8)
for i, c in enumerate(cand):
    c.sort(reverse=True); c = c[:4]; s = sum(w for w, _ in c) or 1
    ws = [round(w / s * 255) for w, _ in c]; ws[0] += 255 - sum(ws) if ws else 0
    for k, (w, b) in enumerate(c): SI[i, k] = b; SW[i, k] = ws[k]
# 姿勢與動畫：瘦（big=0）和壯（big=1）各算一套，App 依體型內插
import poses as PZ
def quats(RL):
    return {bi[n]: [round(v, 4) for v in Rot.from_matrix(R).as_quat()] for n, R in RL.items() if not np.allclose(R, np.eye(3), atol=1e-5)}
poses = {}
for big in (0, 1):
    spec, rel, extra = PZ.pose_specs(B, big)['放鬆']
    G, RL, tw = PZ.solve_palm(B, spec, extra, rel, (-1, 0, -0.1))
    poses.setdefault('站立', {})['thin' if big == 0 else 'big'] = quats(RL)
anims = {}
for name, g in PZ.GAIT.items():
    A = dict(period=g['period'], bob=[])
    for big in (0, 1):
        fr = []
        for f in range(24):
            sp, rel, ex, bob = PZ.gait_frame(B, g, f / 24, big)
            G, RL, tw = PZ.solve_palm(B, sp, ex, rel, g['palm'])
            fr.append(quats(RL))
            if big == 0: A['bob'].append(round(bob, 3))
        A['thin' if big == 0 else 'big'] = fr
    anims[name] = A
# 骨頭分組：1 手臂、2 腿、0 其他（內插用不同部位的等級）
def grp(n):
    if any(k in n for k in ('clavicle', 'shoulder', 'upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal')): return 1
    if any(k in n for k in ('upperleg', 'lowerleg', 'foot', 'toe', 'pelvis')): return 2
    return 0
# 打包
sc = 2000.0
pos = np.round(Pmin * sc).astype(np.int16); pos2 = np.round(Pmax * sc).astype(np.int16)
mem = np.round(Mm * 255).astype(np.uint8)
dcf = np.round(np.clip(Fd, -15, 15) * 2000).astype(np.int16)
dcm = np.round(np.clip(Mk, 0, 1) * 255).astype(np.uint8)
idx = T.astype(np.uint16)
parts = [pos.tobytes(), pos2.tobytes(), idx.tobytes(), mem.tobytes(), dcf.tobytes(), dcm.tobytes(), SI.tobytes(), SW.tobytes()]
blob = b''.join(parts)
gz = gzip.compress(blob, 9)
meta = dict(nv=len(P), nt=len(T), sc=sc, sizes=[len(p) for p in parts],
            bones=[dict(p=bi[B[n]['parent']] if B[n]['parent'] else -1, h=[round(v, 4) for v in B[n]['head']], g=grp(n)) for n in order],
            poses=poses, anims=anims)
open('web/model.js', 'w').write('window.MODEL=' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';window.MODEL_BIN="' + base64.b64encode(gz).decode() + '";')
print('raw', len(blob), 'gz', len(gz), 'b64', len(base64.b64encode(gz)), 'meta', len(json.dumps(meta)))
