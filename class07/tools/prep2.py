# Lv2 새 펭귄 다시 고르기: SVM은 맞히고, 한쪽에 붙은 선은 틀리기 쉬운 실제 펭귄
import numpy as np, json, pandas as pd, sys
exec(open('prep.py').read().split('import sys')[0].replace("def level(", "def level_(").replace("    return dict(X=X", "    globals()['POOL']=R\n    return dict(X=X"))
L2 = level_('Adelie', 'Gentoo', seed=3)
X = np.array(L2['X']); y = np.array(L2['y']); w = np.array(L2['w']); b = L2['b']
P = POOL; Px = P[['bill_length_mm','bill_depth_mm']].values; Py = P.y.values
# 무작위 분리선
r = np.random.default_rng(0); cx, cy = X.mean(0); lines = []
for _ in range(30000):
    ang = r.uniform(-np.pi/2, np.pi/2); w2 = np.array([np.sin(ang), -np.cos(ang)]); px, py = cx + r.normal(0, 3), cy + r.normal(0, 2); b2 = -(w2 @ [px, py])
    for s in (1, -1):
        h, bad = margin(w2*s, b2*s, X, y)
        if bad == 0: lines.append((w2*s, b2*s, h))
print('separating lines', len(lines))
W = np.array([l[0] for l in lines]); B = np.array([l[1] for l in lines]); Hs = np.array([l[2] for l in lines])
ok = np.sign(Px @ W.T + B) == Py[:, None]      # pool x lines
fail = 1 - ok.mean(1)
P = P.assign(fail=fail)
print(P.sort_values('fail', ascending=False)[['bill_length_mm','bill_depth_mm','species','d','fail']].head(24).to_string())
k = int(sys.argv[1]) if len(sys.argv) > 1 else 0
pick = pd.concat([P[P.y == 1].sort_values('fail', ascending=False).iloc[k:k+5], P[P.y == -1].sort_values('fail', ascending=False).iloc[k:k+5]])
idx = [list(P.index).index(i) for i in pick.index]
acc = ok[idx].sum(0)
print('svm correct', (np.sign(pick[['bill_length_mm','bill_depth_mm']].values @ w + b) == pick.y.values).sum())
for q in (0, .25, .5, .75, .9): s = Hs >= q * L2['h']; print('h>=%d%% mean %.2f n=%d' % (q*100, acc[s].mean(), s.sum()))
print('h<25%', acc[Hs < .25*L2['h']].mean(), ' 25-50', acc[(Hs>=.25*L2['h'])&(Hs<.5*L2['h'])].mean())
json.dump({'new': pick[['bill_length_mm','bill_depth_mm']].values.tolist(), 'newy': pick.y.tolist()}, open('l2new.json', 'w'))
