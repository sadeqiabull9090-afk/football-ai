# Entscheidungsbäume als zweiter Chef. Aufruf: python3 baeume.py <ordner> <breite>
# Liest zeilen.bin (Zeit, Ausgang 0/1/2 oder -1 für kommende Spiele, 1 = Prüfspiel, Tore zusammen, Liga, Merkmale...),
# schreibt p.bin mit Heim, Remis, Gast und Über 2,5 Tore.
import sys
import numpy as np, lightgbm as lgb
d, w = sys.argv[1], int(sys.argv[2])
X = np.fromfile(f"{d}/zeilen.bin").reshape(-1, w)
t, y, pruef, tore, liga, F = X[:, 0], X[:, 1], X[:, 2] == 1, X[:, 3], X[:, 4], X[:, 5:]
P = np.full((len(X), 4), np.nan)
BASIS = dict(min_data_in_leaf=300, feature_fraction=.4, bagging_fraction=.7, bagging_freq=1, lambda_l2=20, max_bin=127, seed=0, verbose=-1)
def lernen(maske, ziel):
    if not ziel.any():
        return
    def baum(opt, runden, M=F, was=y, **k):
        return lgb.train({**BASIS, **opt}, lgb.Dataset(M[maske], was[maske], **k), runden).predict(M[ziel])
    drei = dict(objective="multiclass", num_class=3)
    # Drei verschiedene Lernarten zusammen waren im Test besser als jede allein
    u, n = np.unique(liga[maske], return_counts=True)
    nr = {k: i + 1 for i, k in enumerate(u[n > 300])}
    L = np.column_stack([F, [nr.get(k, 0) for k in liga], (t / 1440 / 365.25) % 1])
    p = baum(dict(drei, num_leaves=31, learning_rate=.04, cat_smooth=100, cat_l2=50), 250, L, categorical_feature=[F.shape[1]])
    p = p + baum(dict(drei, num_leaves=47, learning_rate=.04, extra_trees=True), 400)
    p = p + baum(dict(drei, num_leaves=7, learning_rate=.08), 350)
    P[ziel, :3] = p / 3
    P[ziel, 3] = baum(dict(objective="binary", num_leaves=15, learning_rate=.04), 200, was=(tore > 2.5).astype(float))
neu = y < 0
lernen(~neu & ~pruef, pruef)   # ehrliche Prüfung: Diese Spiele hat das Modell nie gesehen
lernen(~neu, neu)              # für die kommenden Spiele zählt alles
P.tofile(f"{d}/p.bin")
