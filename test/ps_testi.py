"""Photoshop köprüsü motor testi (Photoshop olmadan): bitmiş görüntü dışa aktarılır, 'Ctrl+S' benzetimi, görüntü olduğu gibi alınır."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "alan_testi.py"), encoding="utf-8").read().split("# 1) varsayılan")[0]
exec(src)
os.environ.setdefault("APPDATA", "/tmp/appdata")
from engine.api import Api
from engine import photoshop
from engine.formats import FORMATS
photoshop.ac = lambda ps, yol: "photoshop"
a = Api(); a._state = lambda j, fid, *x: {"ps_hazir": getattr(j, "hazir", None) is not None}
j = yeni(); j.id = "t1"
j.A = np.zeros((H, W), np.float32); cv2.ellipse(j.A, (250, 300), (170, 230), 0, 0, 360, 1.0, -1)
j.A = cv2.GaussianBlur(j.A, (0, 0), 2)
j.matted = True
j.bg = dict(J.DEFAULT_BG); j.bg["tip"] = "solid"; j.bg["renk"] = "#FFFFFF"
j.matte_params = dict(J.DEFAULT_MATTE); j._fg_cache = None; j.hazir = None
j._shape_key = None; j._shape_maps = None; j.omuz = 0.0
j.geom = dict(J.DEFAULT_GEOM); j.angle = 0.0; j.eye_mid = np.array([250.0, 250.0]); j.u_cx = 250.0
a._jobs["t1"] = j
fmt = FORMATS["bio56"]; j.retouch()

b = j.birlesik(fmt)
print("birleşik:", b.shape, "köşe", b[5, 5].tolist(), "yüz", b[300, 250].tolist())
assert b.shape == j.W.shape and b[5, 5].min() >= 250       # arka plan beyaz
assert abs(int(b[300, 250][0]) - int(j.Wr[300, 250][0])) < 6  # kişi korunmuş

r = a.ps_ac("t1", "bio56"); assert r["ok"], r
yol = os.path.join(photoshop.klasor(), "t1_bitmis.png")
exp = cv2.imread(yol); assert exp.shape == j.W.shape and exp[5, 5].min() >= 250
assert a.ps_kontrol("t1", "bio56")["degisti"] is False
time.sleep(0.05)
im2 = exp.copy(); cv2.circle(im2, (180, 380), 20, (0, 0, 255), -1)      # PS'te kırmızı daire
photoshop.yaz_png(yol, im2); os.utime(yol, None)
a.ps_kontrol("t1", "bio56"); assert a.ps_kontrol("t1", "bio56")["degisti"]
r = a.ps_al("t1", "bio56"); assert r["ok"] and r["ps_hazir"], r
assert j.hazir is not None and np.array_equal(j.hazir, im2)
# render: efekt uygulanmaz, görüntü olduğu gibi kadraja girer
out = j.render(fmt, preview=True)
ayni = cv2.warpAffine(im2, j.transform(fmt, 1)[0], (out.shape[1], out.shape[0]), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
print("render farkı:", float(np.abs(out.astype(int) - ayni.astype(int)).mean())); assert np.abs(out.astype(int) - ayni.astype(int)).mean() < 1.0
# rötuş/arka plan değişse bile sonuç sabit
j.retouch_params["yumusatma"] = 100; j.bg["renk"] = "#00FF00"
out2 = j.render(fmt, preview=True); assert np.abs(out2.astype(int) - out.astype(int)).mean() < 0.5
# boyut değişirse hata
photoshop.yaz_png(yol, cv2.resize(im2, (W // 2, H // 2))); os.utime(yol, None)
r = a.ps_al("t1", "bio56"); print("boyut hatası:", r.get("hata")); assert not r["ok"]
# şeffaf PNG beyaza yaslanır
al = np.ones((H, W), np.float32); al[:50] = 0
photoshop.yaz_png(yol, im2, al); os.utime(yol, None)
r = a.ps_al("t1", "bio56"); assert r["ok"]; assert j.hazir[10, 10].min() >= 254
# kaldır
r = a.ps_kaldir("t1", "bio56"); assert r["ok"] and not r["ps_hazir"] and j.hazir is None
out3 = j.render(fmt, preview=True); assert np.abs(out3.astype(int) - out.astype(int)).mean() > 0.5
a.ps_birak("t1"); assert not os.path.exists(yol)
print("PS TAMAM")
