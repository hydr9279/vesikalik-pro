"""Arka planda hazırlama testi (modelsiz): sahte iş; kilit, sessiz ilerleme, bekleme ve ayar kontrolü."""
import sys, os, time, threading
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("APPDATA", "/tmp/appdata")
import numpy as np
from engine.api import Api
from engine import perf, storage

class Sahte:
    name = "x.jpg"
    def __init__(s):
        s.analyzed = False; s.matted = False; s.Wr = np.zeros((4, 4, 3), np.uint8); s.orig = np.zeros((8, 8, 3), np.uint8)
        s.retouch_params = {}; s.matte_params = {"model": "auto"}; s.say = {"analyze": 0, "matte": 0}
    def analyze(s, p): time.sleep(0.4); s.say["analyze"] += 1; s.analyzed = True
    def matte(self, p, force=False):
        if self.matted and not force: return
        p(0.5, "x"); time.sleep(0.6); self.say["matte"] += 1; self.matted = True
    def rebuild_alpha(s): pass

a = Api(); a._state = lambda j, fid, *x: {"ok_state": True}
j = Sahte(); a._jobs["j2"] = j
storage.update_settings({"arka_hazirlik": True})
perf._ram_gb = lambda: 16.0; perf.bos_ram_gb = lambda: 8.0

# 1) ön işlem başlar, ilerleme çubuğu oynamaz
r = a.on_hazirla("j2", "bio56", "auto"); print("başla:", r); assert r["basladi"]
r2 = a.on_hazirla("j2", "bio56", "auto"); print("ikinci:", r2); assert not r2["basladi"] and r2["neden"] == "meşgul"
time.sleep(0.2); assert a._prog["aktif"] is False, "ilerleme çubuğu oynadı"
# 2) kullanıcı aynı anda analiz isterse bekler ve işi ikiye katlamaz
t0 = time.time(); st = a.analyze("j2", "bio56"); print("ön plan analiz bekledi:", round(time.time() - t0, 2), "sn", st.get("ok"))
a._onh.join(5); print("sonuç:", a._onh_sonuc, j.say); assert a._onh_sonuc["j2"] == "hazir" and j.say == {"analyze": 1, "matte": 1}
# 3) kullanıcı matte isterse yeniden çalışmaz
a.matte("j2", "bio56", {"model": "auto"}, False); assert j.say["matte"] == 1
# 4) ayar kapalı
storage.update_settings({"arka_hazirlik": False})
j3 = Sahte(); a._jobs["j3"] = j3
r = a.on_hazirla("j3", "bio56", "auto"); print("kapalı:", r); assert not r["basladi"] and r["neden"] == "kapalı"
storage.update_settings({"arka_hazirlik": True})
# 5) bellek yetersiz
perf.bos_ram_gb = lambda: 1.0
r = a.on_hazirla("j3", "bio56", "auto"); print("az bellek:", r); assert r["neden"] == "bellek"
perf.bos_ram_gb = lambda: 8.0
# 6) kullanıcı ağır işlem yaparken bekler
perf.AGIR = 1
r = a.on_hazirla("j3", "bio56", "auto"); assert r["basladi"]
time.sleep(1.0); print("meşgulken ilerleme:", j3.say); assert j3.say["analyze"] == 0
perf.AGIR = 0; a._onh.join(8); print("sonra:", j3.say, a._onh_sonuc["j3"]); assert a._onh_sonuc["j3"] == "hazir"
print("ONHAZIR TAMAM")
