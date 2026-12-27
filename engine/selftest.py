"""Tam test: sistem + modeller + (seçilen fotoğrafla) tüm iş akışı. Sonuç tek zip.
Arşive/ayarlara yazmaz; fotoğraf yerine yalnızca küçük sonuç görüntüleri raporlanır."""
import os, sys, io, json, time, zipfile, platform, tempfile, shutil, threading, datetime, traceback
import cv2
import numpy as np

from . import models, storage
from .paths import VERSION
from .log import log, log_dir


def _bellek_mb():
    try:
        if os.name == "nt":
            import ctypes
            from ctypes import wintypes

            class PMC(ctypes.Structure):
                _fields_ = [("cb", wintypes.DWORD), ("PageFaultCount", wintypes.DWORD),
                            ("PeakWorkingSetSize", ctypes.c_size_t), ("WorkingSetSize", ctypes.c_size_t),
                            ("QuotaPeakPagedPoolUsage", ctypes.c_size_t), ("QuotaPagedPoolUsage", ctypes.c_size_t),
                            ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t), ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                            ("PagefileUsage", ctypes.c_size_t), ("PeakPagefileUsage", ctypes.c_size_t)]
            c = PMC(); c.cb = ctypes.sizeof(PMC)
            k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = wintypes.HANDLE
            ctypes.windll.psapi.GetProcessMemoryInfo(k.GetCurrentProcess(), ctypes.byref(c), c.cb)
            return round(c.WorkingSetSize / 1048576), round(c.PeakWorkingSetSize / 1048576)
        with open("/proc/self/status") as f:
            d = {l.split(":")[0]: l.split(":")[1].split()[0] for l in f if ":" in l}
        return round(int(d["VmRSS"]) / 1024), round(int(d["VmHWM"]) / 1024)
    except Exception:
        return None, None


class Rapor:
    def __init__(self):
        self.satirlar = []   # {ad, durum, sn, not, bellek}
        self.gorseller = {}  # ad -> png bytes
        self.ayrinti = {}
        self.atla = False

    def adim(self, ad, fn, kritik=False):
        if self.atla and not kritik:
            self.satirlar.append({"adim": ad, "durum": "ATLANDI", "sn": 0, "not": "yüz analizi başarısız olduğu için denenmedi", "bellek_mb": None, "tepe_mb": None})
            return "ATLANDI"
        t0 = time.perf_counter()
        durum, not_ = "OK", ""
        try:
            r = fn()
            if isinstance(r, tuple):
                durum, not_ = r
            elif isinstance(r, str):
                not_ = r
        except Exception as e:
            durum = "HATA"
            not_ = f"{type(e).__name__}: {e}"
            self.ayrinti[ad] = traceback.format_exc()
        sn = round(time.perf_counter() - t0, 2)
        mb, tepe = _bellek_mb()
        self.satirlar.append({"adim": ad, "durum": durum, "sn": sn, "not": not_, "bellek_mb": mb, "tepe_mb": tepe})
        log(f"TAMTEST {ad} | {durum} | {sn} sn | {not_}", "INFO" if durum != "HATA" else "ERROR")
        return durum

    def resim(self, ad, bgr, px=360):
        try:
            h, w = bgr.shape[:2]
            s = px / max(h, w)
            k = cv2.resize(bgr, (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_AREA)
            ok, b = cv2.imencode(".jpg", k, [cv2.IMWRITE_JPEG_QUALITY, 80])
            if ok:
                self.gorseller[ad] = b.tobytes()
        except Exception:
            pass


def _ozet_metni(r: Rapor, sistem: dict, foto_var: bool) -> str:
    hata = [s for s in r.satirlar if s["durum"] == "HATA"]
    uyari = [s for s in r.satirlar if s["durum"] == "UYARI"]
    toplam = round(sum(s["sn"] for s in r.satirlar), 1)
    yavas = sorted(r.satirlar, key=lambda s: -s["sn"])[:5]
    L = [f"HAYAL MEDYA VESİKALIK PRO {VERSION} — TAM TEST RAPORU",
         f"Tarih: {datetime.datetime.now():%Y-%m-%d %H:%M}   Toplam süre: {toplam} sn",
         f"Sonuç: {len(hata)} hata, {len(uyari)} uyarı, {len(r.satirlar)} adım" + ("" if foto_var else "   (fotoğraf seçilmedi: iş akışı adımları atlandı)"),
         "", "SİSTEM"]
    L += [f"  {k}: {v}" for k, v in sistem.items()]
    L += ["", "ADIMLAR", f"  {'durum':6} {'sn':>7}  adım — not"]
    for s in r.satirlar:
        L.append(f"  {s['durum']:6} {s['sn']:>7}  {s['adim']} — {s['not']}")
    L += ["", "EN YAVAŞ 5 ADIM"] + [f"  {s['sn']:>7} sn  {s['adim']}" for s in yavas]
    return "\n".join(L)


def calistir(api, foto, ilerleme, cikti_klasoru):
    """api: Api örneği, foto: yol veya '' ; ilerleme(yuzde, mesaj). Dönüş: zip yolu."""
    r = Rapor()
    sistem = {}

    def ilr(p, m):
        try:
            ilerleme(p, m)
        except Exception:
            pass

    ilr(0.02, "Sistem bilgisi")

    def sis():
        import ctypes
        sistem.update({"sürüm": VERSION, "işletim sistemi": platform.platform(), "python": platform.python_version(),
                       "işlemci": os.environ.get("PROCESSOR_IDENTIFIER", platform.processor() or "?"),
                       "mantıksal çekirdek": os.cpu_count(), "donanım": models.provider_info(),
                       "sağlayıcılar": ", ".join(models.available_providers())})
        try:
            from . import perf
            sistem["RAM"] = perf._ram_gb() if hasattr(perf, "_ram_gb") else "?"
        except Exception:
            pass
        return ""
    r.adim("Sistem bilgisi", sis)

    def kayit():
        d = storage.app_data() if hasattr(storage, "app_data") else None
        t = tempfile.mkdtemp(prefix="vp_test_")
        open(os.path.join(t, "x.txt"), "w").write("x"); shutil.rmtree(t)
        return "geçici klasöre yazılabiliyor"
    r.adim("Dosya yazma", kayit)

    def mdl():
        eksik = [k for k in models.MODELS if not models.has_model(k)]
        return ("UYARI", "eksik modeller: " + ", ".join(eksik)) if eksik else ("OK", f"{len(models.MODELS)} model dosyası var")
    r.adim("Model dosyaları", mdl)
    if "eksik" in r.satirlar[-1]["not"]:
        r.satirlar[-1]["durum"] = "UYARI"

    def bicim():
        from . import formats  # noqa
        import PIL
        notlar = []
        try:
            import pillow_heif; notlar.append("HEIC var")
        except Exception:
            notlar.append("HEIC YOK")
        try:
            import rawpy; notlar.append("RAW var")
        except Exception:
            notlar.append("RAW yok")
        return ("UYARI" if "HEIC YOK" in notlar else "OK", ", ".join(notlar))
    r.adim("Girdi biçimleri", bicim)

    def yazici():
        from . import printing
        ls = printing.list_printers() if hasattr(printing, "list_printers") else []
        return f"{len(ls)} yazıcı bulundu (yazdırma denenmez)"
    r.adim("Yazıcı listesi", yazici)

    foto_var = bool(foto and os.path.isfile(foto))
    if foto_var:
        ctx = {}
        fid = "bio56"
        yuk = api.add_files([foto])
        if not yuk or "hata" in yuk[0]:
            r.adim("Fotoğraf açma", lambda: (_ for _ in ()).throw(RuntimeError(yuk[0].get("hata") if yuk else "açılamadı")))
        else:
            jid = yuk[0]["id"]
            j = api._jobs[jid]
            r.adim("Fotoğraf açma", lambda: f"{j.orig.shape[1]}×{j.orig.shape[0]} px")

            def gerekli(sonuc):
                if not (isinstance(sonuc, dict) and sonuc.get("ok", True)):
                    raise RuntimeError(str((sonuc or {}).get("hata", sonuc)))
                return sonuc

            ilr(0.15, "Yüz analizi")
            if r.adim("Yüz bulma ve ayrıştırma", lambda: (gerekli(api.analyze(jid, fid)), f"yüz bulundu, iod={getattr(j, 'iod', 0):.0f}px")[1], kritik=True) == "HATA":
                r.atla = True
            ilr(0.35, "Arka plan")
            r.adim("Arka plan çıkarma", lambda: (gerekli(api.matte(jid, fid)), "")[1])
            if getattr(j, "W", None) is not None:
                r.resim("1_yuz_alani", j.W)
            ilr(0.50, "Hazırlık alanı")

            def hazirlik():
                gerekli(api.alan_durum(jid, fid))
                gerekli(api.alan_islem(jid, fid, {"t": "firca", "mod": "cikar", "pts": [[0.5, 0.5], [0.52, 0.52]], "r": 0.05, "hard": 0.5}))
                gerekli(api.alan_geri(jid, fid))
                return ""
            r.adim("Hazırlık alan fırçası ve geri al", hazirlik)

            from .job import DEFAULT_RETOUCH
            yog = {"Hafif": dict(leke=40, yumusatma=12, doku=80, parlama=25, gozalti=8),
                   "Orta": dict(leke=55, yumusatma=25, doku=70, parlama=40, gozalti=15),
                   "Güçlü": dict(leke=70, yumusatma=45, doku=60, parlama=55, gozalti=25)}
            for i, (ad, d) in enumerate(yog.items()):
                ilr(0.55 + i * 0.08, f"Rötuş: {ad}")

                def rot(d=d, ad=ad):
                    p = {k: v for k, v in DEFAULT_RETOUCH.items() if k not in ("spots", "geri_al", "fircalar", "koruma_fircalar", "klon", "alan", "pro")}
                    p.update(d)
                    st = gerekli(api.retouch(jid, fid, p))
                    a = st.get("asiri") or {}
                    if j.Wr is not None:
                        r.resim(f"2_rotus_{ad}", j.Wr)
                    return ("UYARI" if a.get("durum") in ("warn", "bad") else "OK",
                            f"doku kalan: {a.get('kalan')} ({a.get('durum')})")
                r.adim(f"Rötuş {ad}", rot)

            def hizli():
                st = gerekli(api.retouch(jid, fid, {k: v for k, v in DEFAULT_RETOUCH.items() if k not in ("spots", "geri_al", "fircalar", "koruma_fircalar", "klon", "alan", "pro")}))
                return ""
            r.adim("Rötuş (varsayılan, tekrar)", hizli)

            ilr(0.85, "Ölçekleme ve sayfa")

            def olcek():
                from .formats import FORMATS
                from .layout import sheet_for
                fmt = FORMATS[fid]
                photo = j.render(fmt, preview=False)
                sh = sheet_for(fid, fmt, photo, 4)
                r.resim("3_son_fotograf", photo)
                return f"fotoğraf {photo.shape[1]}×{photo.shape[0]}, sayfa {sh.shape[1]}×{sh.shape[0]}"
            r.adim("Ölçekleme ve baskı sayfası", olcek)

            def kaydet():
                from .imgutil import save_jpeg
                from .layout import sheet_for
                from .formats import FORMATS
                t = tempfile.mkdtemp(prefix="vp_test_")
                try:
                    fmt = FORMATS[fid]
                    photo = j.render(fmt, preview=False)
                    p = os.path.join(t, "t.jpg"); save_jpeg(photo, p, 100)
                    return f"JPEG yazıldı ({os.path.getsize(p) // 1024} KB)"
                finally:
                    shutil.rmtree(t, ignore_errors=True)
            r.adim("JPEG kaydetme", kaydet)
            api._jobs.pop(jid, None)

    ilr(0.95, "Rapor yazılıyor")
    os.makedirs(cikti_klasoru, exist_ok=True)
    yol = os.path.join(cikti_klasoru, f"VesikalikPro_tam_test_{datetime.datetime.now():%Y%m%d_%H%M}.zip")
    ozet = _ozet_metni(r, sistem, foto_var)
    with zipfile.ZipFile(yol, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("OZET.txt", ozet)
        z.writestr("sonuclar.json", json.dumps({"surum": VERSION, "sistem": sistem, "adimlar": r.satirlar}, ensure_ascii=False, indent=2, default=str))
        if r.ayrinti:
            z.writestr("hata_ayrintilari.txt", "\n\n".join(f"## {k}\n{v}" for k, v in r.ayrinti.items()))
        for ad, b in r.gorseller.items():
            z.writestr(f"gorseller/{ad}.jpg", b)
        try:
            z.writestr("ayarlar.json", json.dumps(storage.public_settings(), ensure_ascii=False, indent=2, default=str))
        except Exception:
            pass
        ld = log_dir()
        if os.path.isdir(ld):
            for f in sorted(os.listdir(ld))[-5:]:
                fp = os.path.join(ld, f)
                if os.path.isfile(fp):
                    z.write(fp, "kayitlar/" + f)
    ilr(1.0, "Bitti")
    return yol, ozet
