import pandas as pd, numpy as np, json
from sklearn.svm import SVC
rng = np.random.default_rng(7)
tr = pd.read_csv('/home/claude/penguins/penguins_train.csv')
te = pd.read_csv('/home/claude/penguins/penguins_test.csv'); ans = pd.read_csv('/home/claude/penguins/penguins_test_answer_교사용.csv')
te = te.merge(ans, on='id') if 'id' in te.columns else te
allp = pd.concat([tr, te[['bill_length_mm','bill_depth_mm','species']]], ignore_index=True).dropna()
print(allp.species.value_counts())
def svm_line(X, y, C=1e6):
    m = SVC(kernel='linear', C=C).fit(X, y); w = m.coef_[0]; b = m.intercept_[0]
    return w, b, m
def margin(w, b, X, y):  # y in {+1,-1}; half width among correct
    d = (X @ w + b) / np.linalg.norm(w); ok = np.sign(d) == y
    return (np.min(np.abs(d[ok])) if ok.any() else 0), (~ok).sum()
def level(spA, spB, n=24, nnew=10, seed=1, C=1e6, want_sep=True):
    r = np.random.default_rng(seed)
    A = allp[allp.species == spA].sample(frac=1, random_state=seed); B = allp[allp.species == spB].sample(frac=1, random_state=seed)
    for tries in range(400):
        ia = r.choice(len(A), n, replace=False); ib = r.choice(len(B), n, replace=False)
        X = np.vstack([A.iloc[ia][['bill_length_mm','bill_depth_mm']].values, B.iloc[ib][['bill_length_mm','bill_depth_mm']].values])
        y = np.array([1]*n + [-1]*n)
        w, b, m = svm_line(X, y, C)
        h, bad = margin(w, b, X, y)
        if (bad == 0) == want_sep and h > (0.25 if want_sep else 0): break
    restA = A.drop(A.index[ia]); restB = B.drop(B.index[ib])
    R = pd.concat([restA.assign(y=1), restB.assign(y=-1)])
    Rx = R[['bill_length_mm','bill_depth_mm']].values; Ry = R.y.values
    d = (Rx @ w + b) / np.linalg.norm(w)
    R = R.assign(d=d)
    R = R[np.sign(R.d) == R.y]   # SVM이 맞히는 펭귄 중에서 경계에 가까운 것
    # 새 펭귄: 경계 가까이(|d| 작은 순), 종마다 nnew/2
    pick = pd.concat([R[R.y == 1].assign(ad=lambda t: t.d.abs()).sort_values('ad').iloc[1:12:2][:nnew//2],
                      R[R.y == -1].assign(ad=lambda t: t.d.abs()).sort_values('ad').iloc[1:12:2][:nnew//2]])
    return dict(X=X.tolist(), y=y.tolist(), new=pick[['bill_length_mm','bill_depth_mm']].values.tolist(), newy=pick.y.tolist(),
                w=w.tolist(), b=float(b), h=float(h), bad=int(bad))
def report(L, name):
    w, b = np.array(L['w']), L['b']; N = np.array(L['new']); ny = np.array(L['newy'])
    acc = (np.sign(N @ w + b) == ny).sum()
    print(name, 'svm margin', round(L['h'], 3), 'train bad', L['bad'], 'svm new correct', acc, '/', len(ny), 'line: y =', round(-w[0]/w[1], 3), 'x +', round(-b/w[1], 3))
    # 무작위로 훈련 데이터를 나누는 선들의 새 펭귄 정답 분포
    X = np.array(L['X']); y = np.array(L['y']); cx, cy = X.mean(0)
    accs = []; hs = []
    r = np.random.default_rng(0)
    for _ in range(20000):
        ang = r.uniform(-np.pi/2, np.pi/2); w2 = np.array([np.sin(ang), -np.cos(ang)]); px, py = cx + r.normal(0, 3), cy + r.normal(0, 2)
        b2 = -(w2 @ [px, py])
        for s in (1, -1):
            ww, bb = w2 * s, b2 * s
            h, bad = margin(ww, bb, X, y)
            if bad == 0: accs.append((np.sign(N @ ww + bb) == ny).sum()); hs.append(h)
    accs = np.array(accs); hs = np.array(hs)
    if len(accs):
        print('  separating random lines:', len(accs), 'new-correct dist', np.bincount(accs, minlength=11)[4:], 'corr(h,acc)=', round(np.corrcoef(hs, accs)[0, 1], 2))
        for q in (0.25, 0.5, 0.75, 0.9):
            sel = hs >= q * L['h']; print('   h>=%.0f%%: mean acc %.2f (n=%d)' % (q * 100, accs[sel].mean(), sel.sum()))
import sys
SEED3=int(sys.argv[1]) if len(sys.argv)>1 else 5
L2 = level('Adelie', 'Gentoo', seed=3); report(L2, 'Lv2')
L3 = level('Adelie', 'Chinstrap', seed=SEED3); report(L3, 'Lv3')
json.dump({'L2': L2, 'L3': L3}, open('real.json', 'w'))
