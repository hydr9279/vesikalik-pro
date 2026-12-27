"""Photoshop köprüsü motor testi (Photoshop olmadan): dosyayı kendimiz değiştirip 'Ctrl+S' benzetimi."""
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "alan_testi.py"), encoding="utf-8").read().split("# 1) varsayılan")[0]
exec(src)
os.environ.setdefault("APPDATA", "/tmp/appdata")
from engine.api import Api
from engine import photoshop
photoshop.ac = lambda ps, yol: "photoshop"
a = Api(); a._state = lambda j, fid, *x: {}
j = yeni(); j.id = "t1"; j.A = np.ones((H, W), np.float32) * 0.0; cv2.ellipse(j.A, (250, 300), (170, 230), 0, 0, 360, 1.0, -1)
j.manuel_A = j.manuel_Am = None; j.rebuild_alpha = lambda: None
j.matted = True
a._jobs["t1"] = j

# --- rötuş
r = a.ps_ac("t1", "bio56", "rotus"); assert r["ok"], r
yol = os.path.join(photoshop.klasor(), "t1_rotus.png")
base = j.Wr.copy()
assert a.ps_kontrol("t1", "bio56")["degisti"] is False
time.sleep(0.05)
im = cv2.imread(yol); im2 = im.copy(); cv2.circle(im2, (180, 380), 20, (0, 0, 255), -1)       # PS'te sol yanağa kırmızı daire
photoshop.yaz_png(yol, im2)
os.utime(yol, None)
k1 = a.ps_kontrol("t1", "bio56"); k2 = a.ps_kontrol("t1", "bio56"); print("kontrol:", k1, k2); assert k2["degisti"]
r = a.ps_al("t1", "bio56"); assert r["ok"], r; print("alındı: değişen %", r["ps_degisen"])
d = fark(j.Wr, base, (160, 360, 200, 400)); dis = fark(j.Wr, base, (300, 360, 400, 440))
print("daire içi fark", round(d, 1), "dışı", round(dis, 2)); assert d > 40 and dis < 0.5
assert a.ps_kontrol("t1", "bio56")["degisti"] is False
r = a.ps_geri_al("t1", "bio56"); assert r["ok"], r
assert fark(j.Wr, base, (160, 360, 200, 400)) < 0.5; print("geri al tamam")
# --- boyut değişirse hata
photoshop.yaz_png(yol, cv2.resize(im2, (W // 2, H // 2))); os.utime(yol, None)
r = a.ps_al("t1", "bio56"); print("boyut hatası:", r.get("hata")); assert not r["ok"]

# --- arka plan (alfa)
r = a.ps_ac("t1", "bio56", "arkaplan"); assert r["ok"], r
yol2 = os.path.join(photoshop.klasor(), "t1_arkaplan.png")
bgr, al = photoshop.oku_png(yol2); assert al is not None and abs(al - j.A).max() < 0.01
al2 = al.copy(); cv2.circle(al2, (60, 60), 30, 1.0, -1)       # köşede yeni opak daire
photoshop.yaz_png(yol2, bgr, al2); os.utime(yol2, None)
a.ps_kontrol("t1", "bio56"); a.ps_kontrol("t1", "bio56")
r = a.ps_al("t1", "bio56"); assert r["ok"], r
print("manuel_A daire:", float(j.manuel_A[60, 60]), "dış:", float(j.manuel_Am[300, 250]), float(j.manuel_Am.mean()))
assert j.manuel_Am[60, 60] and not j.manuel_Am[300, 250]
# alfa yoksa
photoshop.yaz_png(yol2, bgr); os.utime(yol2, None)
r = a.ps_al("t1", "bio56"); print("alfa yok:", r.get("hata")); assert not r["ok"]
a.ps_birak("t1"); assert not os.path.exists(yol2)
print("PS TAMAM")
