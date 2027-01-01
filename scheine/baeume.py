# Entscheidungsbäume als zweiter Chef. Aufruf: python3 baeume.py <ordner> <breite>
# Liest zeilen.bin (Zeit, Ausgang 0/1/2 oder -1 für kommende Spiele, 1 = Prüfspiel, Merkmale...), schreibt p.bin mit Heim, Remis, Gast.
import sys
import numpy as np, lightgbm as lgb
d, w = sys.argv[1], int(sys.argv[2])
X = np.fromfile(f"{d}/zeilen.bin").reshape(-1, w)
y, pruef, F = X[:, 1], X[:, 2] == 1, X[:, 3:]
alt, neu = (y >= 0) & ~pruef, y < 0
P = np.full((len(X), 3), np.nan)
def lernen(maske, ziel):
    if not ziel.any():
        return
    p = 0
    for s, (blaetter, tempo) in enumerate([(31, .04), (15, .06)]):
        o = dict(objective="multiclass", num_class=3, num_leaves=blaetter, learning_rate=tempo, min_data_in_leaf=300, feature_fraction=.4,
                 bagging_fraction=.7, bagging_freq=1, lambda_l2=20, max_bin=127, seed=s, verbose=-1)
        p = p + lgb.train(o, lgb.Dataset(F[maske], y[maske]), 300).predict(F[ziel]) / 2
    P[ziel] = p
lernen(alt, pruef)      # ehrliche Prüfung: Diese Spiele hat das Modell nie gesehen
lernen(y >= 0, neu)     # für die kommenden Spiele zählt alles
P.tofile(f"{d}/p.bin")
