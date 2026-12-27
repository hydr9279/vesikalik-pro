"""Photoshop köprüsü: görüntüyü PNG olarak dışa aktarır, Photoshop'ta açar; kaydedilince farkı içe alır.
Eklenti gerektirmez: yalnızca dosya ve dosya değişikliği izleme."""
import os, glob, io, subprocess, tempfile, time
import cv2
import numpy as np


def bul() -> str:
    """Kurulu Photoshop'u bulur (en yeni sürüm). Bulamazsa ''."""
    adaylar = []
    for kok in (os.environ.get("ProgramFiles", r"C:\Program Files"), os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")):
        adaylar += glob.glob(os.path.join(kok, "Adobe", "Adobe Photoshop*", "Photoshop.exe"))
    adaylar = [a for a in adaylar if os.path.isfile(a)]
    return sorted(adaylar)[-1] if adaylar else ""


def klasor() -> str:
    d = os.path.join(tempfile.gettempdir(), "vp_photoshop")
    os.makedirs(d, exist_ok=True)
    return d


def _srgb_icc():
    try:
        from PIL import ImageCms
        return ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
    except Exception:
        return None


def yaz_png(yol: str, bgr: np.ndarray, alfa: np.ndarray | None = None) -> None:
    """sRGB profilli PNG (Photoshop 'profil uyuşmazlığı' sormasın). alfa: float 0..1 veya None."""
    from PIL import Image
    rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    if alfa is not None:
        a8 = (np.clip(alfa, 0, 1) * 255 + 0.5).astype(np.uint8)
        im = Image.fromarray(np.dstack([rgb, a8]), "RGBA")
    else:
        im = Image.fromarray(rgb, "RGB")
    icc = _srgb_icc()
    kw = {"icc_profile": icc} if icc else {}
    im.save(yol, "PNG", compress_level=1, **kw)


def oku_png(yol: str):
    """(bgr uint8, alfa float32|None). 16 bit ve gri dosyaları da kabul eder."""
    ham = np.fromfile(yol, np.uint8)
    im = cv2.imdecode(ham, cv2.IMREAD_UNCHANGED)
    if im is None:
        raise ValueError("Photoshop dosyası okunamadı (PNG olarak kaydedin).")
    if im.dtype == np.uint16:
        im = (im / 257.0 + 0.5).astype(np.uint8)
    if im.ndim == 2:
        im = cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    if im.shape[2] == 4:
        return im[..., :3].copy(), im[..., 3].astype(np.float32) / 255.0
    return im[..., :3].copy(), None


def ac(photoshop: str, dosya: str) -> str:
    """Dosyayı Photoshop'ta açar. Dönüş: 'photoshop' | 'varsayilan'."""
    if photoshop and os.path.isfile(photoshop):
        subprocess.Popen([photoshop, dosya])
        return "photoshop"
    try:
        os.startfile(dosya)           # Windows: PNG için varsayılan uygulama
    except Exception:
        subprocess.Popen(["xdg-open", dosya])
    return "varsayilan"


def rotus_farki(yeni: np.ndarray, ref: np.ndarray, esik: int = 3):
    """Değişen piksellerin maskesi (bool) ve değişen oran."""
    d = np.abs(yeni.astype(np.int16) - ref.astype(np.int16)).max(axis=2)
    m = (d >= esik).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    return m > 0, float(m.mean())


def alfa_farki(yeni: np.ndarray, ref: np.ndarray, esik: float = 0.01):
    m = (np.abs(yeni - ref) >= esik).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    return m > 0, float(m.mean())
