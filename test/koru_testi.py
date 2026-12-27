"""Koruma fırçası toplu uygulama: tek retouch çağrısı, tüm darbeler kayıtlı."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("APPDATA", "/tmp/appdata")
import numpy as np
from engine.api import Api
class J:
    W = np.zeros((100, 80, 3), np.uint8); retouch_params = {}; n = 0
    def transform(s, f, m): return None, (400, 500), 1.0, 1.0
    def retouch(s, p): s.n += 1
a = Api(); j = J(); a._jobs["j"] = j
a._fmt = lambda f: None; a._to_work = lambda j, f, x, y: (x * 80, y * 100, 1.0)
a._gecmis_yaz = lambda *x, **k: None; a._state = lambda j, f: {"ok_s": 1}
r = a.rotus_firca_toplu("j", "bio56", {"strokes": [{"pts": [[.1, .1], [.2, .2]], "r": .05}, {"pts": [[.5, .5]], "r": .03}], "val": 1, "hard": .4})
print(r, j.n, len(j.retouch_params["koruma_fircalar"]), j.retouch_params["koruma_fircalar"][0]["r"])
assert j.n == 1 and len(j.retouch_params["koruma_fircalar"]) == 2
print("KORU TAMAM")
