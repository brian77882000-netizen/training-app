import json, numpy as np, os
D = '/home/claude/m3d/mh/makehuman/data/'

def load_obj():
    V = []; F = []; grp = None; FG = []
    for line in open(D + '3dobjs/base.obj'):
        if line.startswith('v '):
            V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('g '):
            grp = line.split()[1]
        elif line.startswith('f '):
            idx = [int(t.split('/')[0]) - 1 for t in line.split()[1:]]
            F.append(idx); FG.append(grp)
    return np.array(V), F, FG

def load_target(name):
    t = {}
    path = D + 'targets/' + (name if '/' in name else 'macrodetails/' + name) + '.target'
    for line in open(path):
        if line[0] in '#\n': continue
        p = line.split(); t[int(p[0])] = [float(x) for x in p[1:4]]
    idx = np.array(list(t.keys())); d = np.array(list(t.values()))
    return idx, d

def apply(V, name, w):
    if w == 0: return
    idx, d = load_target(name)
    if len(idx): V[idx] += w * d

def body(muscle=0.75, weight=0.5):
    V, F, FG = load_obj()
    # 男性、年輕；肌肉量 0.5=一般、1=最大；體重 0.5=一般
    apply(V, 'asian-male-young', 1.0)
    mu = {'averagemuscle': 1 - abs(muscle - 0.5) * 2, 'maxmuscle': max(0, (muscle - 0.5) * 2), 'minmuscle': max(0, (0.5 - muscle) * 2)}
    we = {'averageweight': 1 - abs(weight - 0.5) * 2, 'maxweight': max(0, (weight - 0.5) * 2), 'minweight': max(0, (0.5 - weight) * 2)}
    for m, a in mu.items():
        for ww, b in we.items():
            if a * b > 0: apply(V, f'universal-male-young-{m}-{ww}', a * b)
    shape_mods(V, SHAPE)
    return V, F, FG
SHAPE = 1.0

def shape_mods(V, k):
    """k>0：肌肉比例加強（四肢肌肉、倒三角、腹部緊實、斜方肌）；k<0：四肢變細"""
    kind = 'incr' if k > 0 else 'decr'; a = abs(k)
    for side in 'lr':
        for part, w in (('upperarm-muscle', 1.0), ('upperarm-shoulder-muscle', 1.0), ('lowerarm-muscle', 0.8), ('upperleg-muscle', 1.0), ('lowerleg-muscle', 1.0)):
            apply(V, f'armslegs/{side}-{part}-{kind}', w * a)
    if k > 0:
        apply(V, 'bodyshapes/bodyshapes-elvs-man-invert-triangle', 0.7 * a)
        apply(V, 'stomach/stomach-tone-incr', 1.0 * a)
        apply(V, 'neck/neck-scale-horiz-incr', 0.35 * a)

def skeleton(V):
    sk = json.load(open(D + 'rigs/default.mhskel'))
    J = {k: V[v].mean(0) for k, v in sk['joints'].items()}
    B = {}
    for n, b in sk['bones'].items():
        B[n] = dict(head=J[b['head']], tail=J[b['tail']], parent=b['parent'])
    W = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
    return B, W

def rot(axis, deg):
    a = np.array(axis, float); a /= np.linalg.norm(a); t = np.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K

def pose_vertices(V, B, W, R):
    """R: bone -> 3x3 rotation in rest world frame about the bone head."""
    G = {}
    def glob(n):
        if n in G: return G[n]
        b = B[n]; M = np.eye(4)
        if n in R:
            h = b['head']; T1 = np.eye(4); T1[:3, 3] = h; T2 = np.eye(4); T2[:3, 3] = -h; Rm = np.eye(4); Rm[:3, :3] = R[n]
            M = T1 @ Rm @ T2
        P = glob(b['parent']) if b['parent'] else np.eye(4)
        G[n] = P @ M; return G[n]
    acc = np.zeros((len(V), 3)); ws = np.zeros(len(V))
    Vh = np.c_[V, np.ones(len(V))]
    for n, lst in W.items():
        if n not in B: continue
        M = glob(n)
        idx = np.array([x[0] for x in lst]); w = np.array([x[1] for x in lst])
        acc[idx] += w[:, None] * (Vh[idx] @ M.T)[:, :3]; ws[idx] += w
    out = V.copy(); m = ws > 0
    out[m] = acc[m] / ws[m, None]
    return out, G

PARTS = ['胸','背','前三角','側三角','後三角','二頭','三頭','前臂','腹','股四頭','腿後','臀','小腿']

def mesh_body(V, F, FG):
    bodyF = [f for f, g in zip(F, FG) if g == 'body']
    used = sorted(set(i for f in bodyF for i in f))
    remap = {o: i for i, o in enumerate(used)}
    tris = []
    for f in bodyF:
        q = [remap[i] for i in f]
        tris.append([q[0], q[1], q[2]])
        if len(q) == 4: tris.append([q[0], q[2], q[3]])
    return np.array(used), np.array(tris)

def normals(P, T):
    N = np.zeros_like(P)
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    for k in range(3): np.add.at(N, T[:, k], fn)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9)

def dominant(W, used, nV):
    best = np.full(nV, '', dtype=object); bw = np.zeros(nV)
    for n, lst in W.items():
        for vi, w in lst:
            if w > bw[vi]: bw[vi] = w; best[vi] = n
    return best[used]
