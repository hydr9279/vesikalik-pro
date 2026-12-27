"""Performans günlüğü: sistem bilgisi ve adım süreleri (fotoğraf içermez). Kayıt: hata_YYYY-MM-DD.log içinde "PERF" satırları."""
import functools
import os
import platform
import threading
import time

from .log import log
from .paths import VERSION

_tl = threading.local()
_bilgi_yazildi = False


AGIR = 0                      # şu an çalışan, kullanıcının başlattığı ağır işlem sayısı (arka plan hazırlığı bunları bekler)
_agir_kilit = threading.Lock()


def sessiz() -> bool:
    return bool(getattr(_tl, "sessiz", False))


def sessiz_yap(v: bool = True) -> None:
    _tl.sessiz = v


def bos_ram_gb() -> float:
    try:
        if os.name == "nt":
            import ctypes

            class MS(ctypes.Structure):
                _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong), ("ullTotalPhys", ctypes.c_ulonglong),
                            ("ullAvailPhys", ctypes.c_ulonglong), ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                            ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong), ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]
            m = MS(); m.dwLength = ctypes.sizeof(MS)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            return m.ullAvailPhys / 2 ** 30
        with open("/proc/meminfo") as f:
            for l in f:
                if l.startswith("MemAvailable"):
                    return int(l.split()[1]) / 2 ** 20
    except Exception:
        pass
    return 0.0


def model_suresi(key: str, sn: float) -> None:
    """models.run her çıkarımda çağırır: o anda çalışan adımın model sürelerine eklenir."""
    d = getattr(_tl, "modeller", None)
    if d is not None:
        a = d.setdefault(key, [0, 0.0])
        a[0] += 1
        a[1] += sn


def _ram_gb() -> float:
    try:
        if os.name == "nt":
            import ctypes

            class MS(ctypes.Structure):
                _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong), ("ullTotalPhys", ctypes.c_ulonglong),
                            ("ullAvailPhys", ctypes.c_ulonglong), ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                            ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong), ("ullAvailExtendedVirtual", ctypes.c_ulonglong)]
            m = MS(); m.dwLength = ctypes.sizeof(MS)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
            return m.ullTotalPhys / 2 ** 30
        with open("/proc/meminfo") as f:
            return int(f.readline().split()[1]) / 2 ** 20
    except Exception:
        return 0.0


def sistem_bilgisi() -> None:
    """Açılışta bir kez: işlemci, çekirdek, RAM, işletim sistemi, ekran kartı kullanımı."""
    global _bilgi_yazildi
    if _bilgi_yazildi:
        return
    _bilgi_yazildi = True
    try:
        from . import models
        kart = models.provider_info().get("name", "?")
    except Exception:
        kart = "?"
    try:
        import onnxruntime as ort
        prov = ",".join(x.replace("ExecutionProvider", "") for x in ort.get_available_providers())
    except Exception:
        prov = "?"
    cpu = os.environ.get("PROCESSOR_IDENTIFIER") or platform.processor() or platform.machine()
    log(f"PERF sistem | sürüm {VERSION} | {platform.system()} {platform.release()} | işlemci: {cpu} | mantıksal çekirdek: {os.cpu_count()} | RAM: {_ram_gb():.1f} GB | kullanılabilir hızlandırıcılar: {prov} | model donanımı: {kart}")


def olc(ad: str, esik: float = 0.25):
    """Api metodunu süreler. Süre eşikten uzunsa (veya kritik adımsa) PERF satırı yazar."""
    def dekor(fn):
        @functools.wraps(fn)
        def sar(*a, **k):
            global AGIR
            _tl.modeller = {}
            t0 = time.perf_counter()
            sayac = not sessiz()
            if sayac:
                with _agir_kilit:
                    AGIR += 1
            try:
                return fn(*a, **k)
            finally:
                if sayac:
                    with _agir_kilit:
                        AGIR -= 1
                sn = time.perf_counter() - t0
                d = getattr(_tl, "modeller", None) or {}
                _tl.modeller = None
                if sn >= esik:
                    mdl = ", ".join(f"{k} {v[0]}× {v[1]:.2f} sn" for k, v in d.items()) or "—"
                    log(f"PERF {ad} | toplam {sn:.2f} sn | modeller: {mdl}")
        return sar
    return dekor


def uygula(sinif, adlar, esik=0.25):
    for ad in adlar:
        fn = getattr(sinif, ad, None)
        if fn is not None:
            setattr(sinif, ad, olc(ad, esik)(fn))


class parca:
    """Bir adımın içindeki alt parçaların süresini günlüğe yazar:  with perf.parca("matte · guided filter"): ..."""
    def __init__(self, ad, esik=0.3):
        self.ad, self.esik = ad, esik

    def __enter__(self):
        self.t0 = time.perf_counter()
        return self

    def __exit__(self, *a):
        sn = time.perf_counter() - self.t0
        if sn >= self.esik:
            log(f"PERF    · {self.ad} | {sn:.2f} sn")
        return False
