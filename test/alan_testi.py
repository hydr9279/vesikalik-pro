"""Çalışma alanı (Hazırlık) motor testi — gerçek model gerektirmez: yapay yüz + yapay etiketler."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import numpy as np, cv2
from engine import job as J
from engine import face as F

H, W = 600, 500
rng = np.random.default_rng(1)
img = np.zeros((H, W, 3), np.uint8); img[:] = (120, 150, 200)            # ten (BGR)
img = np.clip(img.astype(np.int16) + rng.normal(0, 9, img.shape), 0, 255).astype(np.uint8)   # doku/gürültü
L = np.zeros((H, W), np.uint8)
cv2.ellipse(L, (250, 300), (170, 230), 0, 0, 360, F.SKIN, -1)
cv2.circle(L, (180, 250), 22, F.LEYE, -1); cv2.circle(L, (320, 250), 22, F.REYE, -1)
cv2.ellipse(L, (180, 215), (40, 8), 0, 0, 360, F.LBROW, -1); cv2.ellipse(L, (320, 215), (40, 8), 0, 0, 360, F.RBROW, -1)

def yeni():
    j = J.Job.__new__(J.Job)
    j.W = img.copy(); j.labels = L.copy(); j.iod = 140.0
    j.u_eye_y = 250.0; j.u_chin = 520.0; j.u_crown = 70.0
    j.analyzed = True; j.matted = False
    j.retouch_params = json.loads(json.dumps(J.DEFAULT_RETOUCH))
    j.retouch_params.update({"leke": 0, "gozalti": 0, "parlama": 0, "yumusatma": 60})
    j.manuel_rgb = j.manuel_m = None
    j.Wr = None; j._retouch_key = None; j._pre_key = None; j._pre_out = None; j._pre_skin = None
    j.shape_ops = []; j.spots_found = []; j.omuz = 0.0; j.edits = []
    j.suspicious = []
    return j

def fark(a, b, kutu):
    x0, y0, x1, y1 = kutu
    return float(np.abs(a[y0:y1, x0:x1].astype(np.int16) - b[y0:y1, x0:x1].astype(np.int16)).mean())

# 1) varsayılan: alan yok -> yumuşatma cildin her yerinde
j = yeni(); assert j.alan_maskesi() is None
j.retouch(); base = j.Wr.copy()
sol = (110, 330, 230, 420); sag = (270, 330, 390, 420)
print("varsayılan fark sol/sağ:", round(fark(base, img, sol), 2), round(fark(base, img, sag), 2))
assert fark(base, img, sol) > 1.0 and fark(base, img, sag) > 1.0

# 2) sağ yanağı ÇIKAR (fırça) -> orada değişim ~0, solda sürer
j = yeni()
j.retouch_params["alan"] = [{"t": "firca", "mod": "cikar", "pts": [[0.68, 0.62], [0.74, 0.7], [0.78, 0.66]], "r": 0.09, "hard": 0.6, "val": 1.0}]
j.retouch(); r2 = j.Wr.copy()
print("çıkar sağ yanak fark sol/sağ:", round(fark(r2, img, sol), 2), round(fark(r2, img, sag), 2))
assert fark(r2, img, sag) < 0.5 * fark(base, img, sag) and fark(r2, img, sol) > 1.0

# 3) taban 'boş' + serbest seçim (sol yanak) -> yalnız seçilen yerde değişim
j = yeni(); j.retouch_params["alan_taban"] = "bos"
j.retouch_params["alan"] = [{"t": "poly", "mod": "ekle", "pts": [[0.2, 0.5], [0.46, 0.5], [0.46, 0.75], [0.2, 0.75]]}]
j.retouch(); r3 = j.Wr.copy()
print("boş+seçim fark sol/sağ:", round(fark(r3, img, sol), 2), round(fark(r3, img, sag), 2))
assert fark(r3, img, sol) > 1.0 and fark(r3, img, sag) < 0.3

# 4) taban 'boş', hiç seçim yok -> hiçbir yerde rötuş yok
j = yeni(); j.retouch_params["alan_taban"] = "bos"; j.retouch(); r4 = j.Wr
print("boş,seçimsiz fark:", round(fark(r4, img, (0, 0, W, H)), 3)); assert fark(r4, img, (0, 0, W, H)) < 0.05
print("TAMAM")

# 5) aşırı rötuş ölçümü
j = yeni(); j.retouch_params["yumusatma"] = 0; j.retouch_params["doku"] = 100; j.retouch(); a0 = j.asiri_rotus()
j2 = yeni(); j2.retouch_params.update({"yumusatma": 100, "doku": 0, "guvenli": False}); j2.retouch(); a1 = j2.asiri_rotus()
print("hafif:", a0, "| güçlü:", a1)
assert a0["durum"] == "ok" and a1["kalan"] < a0["kalan"]
print("ASIRI TAMAM")
