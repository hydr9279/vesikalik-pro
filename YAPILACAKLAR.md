# Yapılacaklar (sonraki sürümler)

## Öğrenen asistan (kullanıcı istedi, unutulmayacak)
1. **Ayarları öğrenme:** Her fotoğrafta çubuk değerleri + fotoğraf özellikleri (ten parlaklığı, gözlük, ışık) yerelde kaydedilir; ~30–50 fotoğraftan sonra yeni fotoğrafa kişisel başlangıç ayarı önerilir.
2. **Leke/fırça alışkanlığı:** "geri aldım / ekledim" kararlarından leke hassasiyeti kişiselleştirilir.
3. Gerçek model eğitimi (LaMa / rötuş ağı ince ayarı): şimdilik önerilmedi.
- Veri yalnızca kullanıcının bilgisayarında, müşteri fotoğrafı kaydedilmez (yalnız ayar sayıları); açıp kapatma ve silme seçeneği olacak.

## Arayüz toplu iş (onay bekliyor)
Açılır/kapanır paneller, Kamera klasörünü kaldırma, üst bar sadeleştirme, fare oku aracı (basılı tut = orijinal), ileri/geri okları + bilgi satırı, tuş geri bildirimi, ön ayar kaydet, otomatik beyaz dengesi çubukları, leke noktaları (kırmızı/yeşil, sağ tık ayarları).


## 1.4.6 ile yapılanlar
- Arayüz toplu işi (ekran01–11) tamamlandı. Öğrenme günlüğü (ogrenme.jsonl, yalnız sayılar) eklendi; öneri arayüzü sonraki sürüm.
- Not: yeşil leke işaretine sağ tık anında siler ve bölgeyi eski haline döndürür (ayrı "tekrar Uygula" gerekmez).

## Photoshop köprüsü
- İPTAL (27.11.2026): Kullanıcı vazgeçti. Eklenti dosyaları silindi.

## 1.5.0 (27.12.2026)
- Photoshop köprüsü eklendi (eklentisiz, PNG gidiş-dönüş): engine/photoshop.py, Api.ps_*; Windows'ta gerçek Photoshop ile denenmedi.
- Frekans ayırma paneli (Job._frekans, "frekans" ayarı).
- Tam test (engine/selftest.py, Ayarlar → Hata kaydı).
- Sıradaki: arka planda sıradaki fotoğrafı hazırlama; PERF günlüklerine göre hız çalışması; aşırı rötuş eşiklerini doku_kalan verisiyle ayarlama.

## 2027.1 (27.12.2026)
- Sıradaki fotoğrafı arka planda hazırlama (Api.on_hazirla, perf.AGIR bekleme, iş başına kilit, Ayarlar → Genel anahtarı).
- Ertelenen: frekans ayırma fırçalı sürüm; PSD (katmanlı) Photoshop çıktısı; aşırı rötuş eşiklerini doku_kalan verisiyle ayarlama; arka plandaki guided filter hızlandırma (yavaş PC 7,6 sn); model yenileme hatırlatması.

## 2027.2
- Koruma fırçası toplu uygulama (Uygula düğmesi); alt çubuk Geri/İleri sağa.
