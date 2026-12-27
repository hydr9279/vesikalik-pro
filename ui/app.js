/* Hayal Medya Vesikalık Pro — arayüz */
"use strict";

// ------------------------------------------------------------------ köprü
const api = new Proxy({}, {
  get: (_, name) => (...args) => {
    if (window.pywebview && window.pywebview.api) return window.pywebview.api[name](...args);
    return fetch("/api/" + name, {method: "POST", body: JSON.stringify(args)}).then(r => r.json());
  }
});
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
window.onerror = (m, s, l) => { try { api.log_js_error(`${m} @${l}`); } catch (e) {} };

const ADIMLAR = ["Başlangıç", "Arka Plan", "Rötuş", "Ölçekleme", "Baskı ve Kayıt"];
const S = {
  init: null, fmt: {}, fid: "bio56", adim: 0, isler: [], cur: null, st: null, gorunum: "sonuc", arac: "sam+",
  firca: 40, bilgi: {musteri: "", no: "", adet: 4}, ayar: {}, karsilastir: 50, lekeArac: false, sayfa: null, rArac: "k", sGuc: 60, rVal: 70, kHard: 40, kVal: 100, kSrc: null, rGor: "sonuc", seciliLeke: -1, bLeke: {}, bKoru: {},
};

// ------------------------------------------------------------------ meşgul / ilerleme
let mesgul = 0, pollT = null;
async function cagir(name, ...args) {
  mesgul++;
  const showT = setTimeout(() => { if (mesgul) { $("#ilerleme").classList.remove("gizli"); } }, 350);
  if (!pollT) pollT = setInterval(async () => {
    const p = await api.progress();
    $("#ilMesaj").textContent = p.mesaj || "Çalışıyor…";
    $("#ilCubuk").style.width = Math.round((p.yuzde || 0.03) * 100) + "%";
    $("#ilYuzde").textContent = "%" + Math.round((p.yuzde || 0) * 100);
    $("#ilKalan").textContent = p.kalan ? `yaklaşık ${Math.ceil(p.kalan)} sn kaldı` : "";
  }, 300);
  try {
    const r = await api[name](...args);
    if (r && r.ok === false) { bildir(r.hata || "Bir hata oluştu", true); }
    return r;
  } catch (e) { bildir("Hata: " + e, true); return {ok: false}; }
  finally {
    clearTimeout(showT);
    mesgul--;
    if (!mesgul) { $("#ilerleme").classList.add("gizli"); clearInterval(pollT); pollT = null; }
  }
}
function bildir(msg, hata = false, eylem = null) {
  const b = $("#bildirim");
  b.className = "bildirim" + (hata ? " hata" : "");
  b.innerHTML = `<span>${esc(msg)}</span>`;
  if (eylem) { const k = h(`<button class="btn kucuk">${esc(eylem.ad)}</button>`); k.onclick = eylem.fn; b.append(k); }
  clearTimeout(b._t); b._t = setTimeout(() => b.classList.add("gizli"), hata ? 7000 : 5000);
}

// ------------------------------------------------------------------ başlat
let basladi = false;
async function baslat() {
  if (basladi) return; basladi = true;
  S.init = await api.init();
  try { const ml = await api.model_listesi(); S.modeller = ml.modeller || []; } catch (e) { S.modeller = []; }
  S.init.formatlar.forEach(f => S.fmt[f.id] = f);
  S.ayar = S.init.ayarlar;
  $("#surum").textContent = S.init.surum;
  temaUygula(S.ayar.tema || "koyu");
  S.fid = "bio56";
  ciz();
}
window.addEventListener("pywebviewready", baslat);
// Geliştirme sunucusu (tarayıcı) için: pywebview yoksa doğrudan başla
window.addEventListener("load", () => setTimeout(() => { if (!window.pywebview && !basladi) baslat(); }, 1500));

function temaUygula(t) {
  document.documentElement.dataset.tema = t;
  $$(".simge").forEach(i => i.src = "assets/app_icon.png");
}

// ------------------------------------------------------------------ çizim
function ciz() { adimlarCiz(); siraCiz(); sahneCiz(); panelCiz(); altCiz(); }

function adimlarCiz() {
  const n = $("#adimlar"); n.innerHTML = "";
  ADIMLAR.forEach((a, i) => {
    const ok = S.st && i < S.adim;
    const b = h(`<button class="adim ${i === S.adim ? "aktif" : ""} ${ok ? "bitti" : ""}"><span class="no">${ok ? "✓" : i + 1}</span>${a}</button>`);
    b.disabled = !gidilebilir(i);
    b.onclick = () => adimaGit(i);
    n.append(b);
    if (i < ADIMLAR.length - 1) n.append(h(`<span class="adim-cizgi" style="${ok ? "background:var(--iyi)" : ""}"></span>`));
  });
}
function gidilebilir(i) {
  if (i === 0) return true;
  if (!S.cur || !S.st) return false;
  const j = isBul(S.cur);
  if (i === 1) return !!j.analizli;
  return !!j.maskeli;
}
function isBul(id) { return S.isler.find(x => x.id === id); }

function siraCiz() {
  const l = $("#siraListe"); l.innerHTML = "";
  $("#siraSay").textContent = S.isler.length;
  S.isler.forEach(j => {
    const durum = j.durum || "";
    const e = h(`<div class="sira-oge ${j.id === S.cur ? "secili" : ""}" title="${esc(j.ad)}"><img src="${j.kucuk}" alt=""><div><div class="ad">${esc(j.ad)}</div><div class="alt-y">${j.kayit && j.kayit.adim > 0 ? `<b>${ADIM_AD[j.kayit.adim]}</b> · ` : ""}${esc(j.not || "Bekliyor")}</div></div><span class="nokta ${durum}"></span><button class="sil" title="Sıradan çıkar">✕</button></div>`);
    e.onclick = (ev) => { if (ev.target.classList.contains("sil")) return; isSec(j.id); };
    $(".sil", e).onclick = async () => { await api.remove_job(j.id); S.isler = S.isler.filter(x => x !== j); if (S.cur === j.id) { S.cur = null; S.st = null; S.adim = 0; } ciz(); };
    l.append(e);
  });
}

function altCiz() {
  const geri = $("#btnGeri"), ileri = $("#btnIleri");
  geri.textContent = S.adim === 0 ? "Fotoğraf ekle" : "Geri";
  geri.onclick = S.adim === 0 ? dosyaEkle : () => adimaGit(S.adim - 1);
  const son = S.adim === 4;
  ileri.textContent = son ? "Sıradaki fotoğraf" : `İleri: ${ADIMLAR[S.adim + 1]}`;
  ileri.disabled = son ? !S.isler.some(x => x.id !== S.cur && !x.kaydedildi) : !S.cur;
  ileri.onclick = son ? siradaki : () => adimaGit(S.adim + 1);
  if (S.adim === 2 && S.hazirlik) { ileri.textContent = S.hzIlk ? "Rötuşu başlat" : "Alanı uygula"; ileri.disabled = false; ileri.onclick = hazirlikBitir; }
  const psB = $("#btnPs"), uyari = $("#altUyari");
  const rotusEkrani = S.adim === 2 && !S.hazirlik && !!S.cur && !S.ana;
  psB.hidden = !rotusEkrani; uyari.hidden = !rotusEkrani;
  if (rotusEkrani) {
    psB.textContent = PS.t && PS.jid === S.cur ? "Photoshop bekleniyor…" : "Photoshop ile aç";
    psB.onclick = psAc;
    uyari.innerHTML = S.st && S.st.ps_hazir
      ? `<b>Photoshop sonucu kullanılıyor.</b> Bu fotoğrafta rötuş ve arka plan ayarları uygulanmaz.<button class="btn kucuk" id="psKaldirB">Photoshop sonucunu kaldır</button>`
      : `<b>Bu sayfadaki işiniz bittiyse İleri ile Ölçekleme'ye geçin.</b> Photoshop'a geçmeden önce ayarlarınızı bitirin: <b>Ctrl+S</b> yapınca program görüntüyü olduğu gibi alır, efekt uygulamaz ve Ölçekleme'ye geçer.`;
    const kb = $("#psKaldirB"); if (kb) kb.onclick = psKaldir;
  }
  $("#donanim").textContent = "Donanım: " + (S.st?.donanim || "—");
  const j = S.cur && isBul(S.cur);
  $("#dosyaBilgi").textContent = j ? `${j.ad} · ${S.fmt[S.fid].ad}` : "";
}

// ------------------------------------------------------------------ dosyalar
async function dosyaEkle() {
  const yollar = await api.pick_files();
  if (yollar && yollar.length) await yollaEkle(yollar);
}
async function yollaEkle(yollar) {
  const r = await cagir("add_files", yollar);
  ekle(r);
}
function ekle(r) {
  if (!Array.isArray(r)) return;
  r.forEach(x => { if (x.hata) bildir(x.hata, true); else S.isler.push({...x, durum: "", not: "Bekliyor"}); });
  if (!S.cur && S.isler.length) isSec(S.isler[0].id); else ciz();
}
const ADIM_AD = ["Başlangıç", "Arka plan", "Rötuş", "Ölçekleme", "Baskı"];
function kayitAl() {   // fotoğrafın ekrandaki yerini sakla: listeden dönünce kaldığı adımdan devam etsin
  const j = isBul(S.cur);
  if (j && S.st && !S.ana && S.adim > 0) j.kayit = {adim: S.adim, fid: S.fid, bilgi: {...S.bilgi}, rArac: S.rArac, arac: S.arac};
}
async function isSec(id) {
  kayitAl();
  S.hazirlik = false;
  const j = isBul(id);
  if (j && j.analizli && j.kayit && S.cur !== null) {
    const k = j.kayit;
    S.ana = false; S.cur = id; S.sayfa = null; S.fid = k.fid; S.bilgi = {...k.bilgi}; S.rArac = k.rArac; S.arac = k.arac; S.gorunum = "sonuc";
    const r = await cagir("durum_al", id, S.fid);
    if (r.ok) {
      S.st = r; S.adim = k.adim; durumGuncelle();
      if (S.adim === 2 && !j.rotuslu && !S.ayar.hizli_mod) { await adimaGit(2); return; }   // rötuş henüz yapılmadıysa Hazırlık'a dön
      if (S.adim === 1 || S.adim === 3) await gorunumYenile("sonuc");
      ciz();
      if (S.adim === 4) await sayfaHazirla();
      return;
    }
  }
  S.ana = false; S.cur = id; S.adim = 0; S.st = null; S.sayfa = null;
  ciz();
  await analiz();
}
// ------------------------------------------------------------------ sıradaki fotoğrafı arka planda hazırla
const ONH = {t: null, bekle: 0};
async function siradakiHazirla() {
  try {
    if (S.ayar.arka_hazirlik === false || Date.now() < ONH.bekle) return;
    const i = S.isler.findIndex(x => x.id === S.cur);
    if (i < 0) return;
    const sira = S.isler.slice(i + 1).concat(S.isler.slice(0, i));
    if (sira.some(x => x.onh === "calisiyor")) return;
    const aday = sira.find(x => !x.analizli && !x.kaydedildi && !x.onh);
    if (!aday) return;
    const r = await api.on_hazirla(aday.id, S.fid, S.ayar.model || "auto");
    if (r && r.ok && r.basladi) {
      aday.onh = "calisiyor"; aday.not = "Arka planda hazırlanıyor…"; siraCiz(); onhIzle();
    } else if (r && r.neden === "bellek") ONH.bekle = Date.now() + 60000;
    else if (r && r.neden === "meşgul") ONH.bekle = Date.now() + 5000;
  } catch (e) { /* hazırlık isteğe bağlıdır; hata sessizce geçilir */ }
}
function onhIzle() {
  if (ONH.t) return;
  ONH.t = setInterval(async () => {
    try {
      const r = await api.on_hazir_durum();
      let calisan = false, yeni = false;
      for (const j of S.isler) {
        const d = r.durum && r.durum[j.id];
        if (!d) continue;
        if (d === "calisiyor") calisan = true;
        else if (j.onh === "calisiyor") {
          j.onh = d;
          if (d === "hazir") { if (!j.analizli) j.not = "Hazır (arka planda hazırlandı)"; yeni = true; }
          else { j.not = "Bekliyor"; }
          siraCiz();
        }
      }
      if (!calisan) { clearInterval(ONH.t); ONH.t = null; if (yeni) siradakiHazirla(); }
    } catch (e) { clearInterval(ONH.t); ONH.t = null; }
  }, 2500);
}
async function analiz() {
  const j = isBul(S.cur);
  const r = await cagir("analyze", S.cur, S.fid);
  if (!r.ok) { j.durum = "kotu"; j.not = "Yüz bulunamadı"; ciz(); return; }
  S.st = r; j.analizli = true; j.orijinal = r.orijinal;
  siradakiHazirla();
  if (!S.bilgi.no || S.bilgi._oto) { S.bilgi.no = String(r.arsiv_no); S.bilgi._oto = true; }
  durumGuncelle();
  ciz();
  if (S.ayar.hizli_mod && !r.uygunluk.some(c => c.durum === "bad")) await hizliMod();
}
function durumGuncelle() {
  const j = isBul(S.cur); if (!j || !S.st?.uygunluk) return;
  const bad = S.st.uygunluk.filter(c => c.durum === "bad").length, warn = S.st.uygunluk.filter(c => c.durum === "warn").length;
  j.durum = bad ? "kotu" : warn ? "uyari" : "iyi";
  j.not = bad ? `${bad} sorun` : warn ? `${warn} uyarı` : "Uygun";
}
async function hizliMod() {
  bildir("Hızlı mod: tüm adımlar otomatik uygulanıyor");
  if (!(await maskeHazirla())) return;
  await rotusUygula();
  S.adim = 4; ciz(); sayfaHazirla();
}

// ------------------------------------------------------------------ adım geçişleri
async function adimaGit(i) {
  if (i > 0 && !S.cur) return;
  S.ana = false;
  if (i >= 1 && !isBul(S.cur).maskeli) { if (!(await maskeHazirla())) return; }
  S.hazirlik = false;
  if (i === 2 && !isBul(S.cur).rotuslu && !S.ayar.hizli_mod) {   // rötuştan önce Hazırlık: çalışma alanını kontrol et
    const r = await cagir("alan_durum", S.cur, S.fid);
    if (r.ok) { S.hz = {...(S.hz || {}), ...r}; S.hazirlik = true; S.hzIlk = true; S.adim = 2; ciz(); return; }
  }
  if (i >= 2 && !isBul(S.cur).rotuslu) await rotusUygula();
  S.adim = i;
  if (i === 1 || i === 3) await gorunumYenile("sonuc");
  if (i === 4) { ciz(); return sayfaHazirla(); }
  ciz();
}
async function hazirlikBitir() {
  if (mesgul) return;
  S.hazirlik = false;
  const r = await rotusUygula();
  if (!r.ok) { S.hazirlik = true; }
  ciz();
}
async function hazirlikAc() {   // rötuş yapıldıktan sonra alanı yeniden düzenle
  const r = await cagir("alan_durum", S.cur, S.fid);
  if (r.ok) { S.hz = {...(S.hz || {}), ...r}; S.hazirlik = true; S.hzIlk = false; ciz(); }
}
async function hzYap(ad, ...a) {
  const r = await cagir(ad, S.cur, S.fid, ...a);
  if (r.ok) { S.hz = {...(S.hz || {}), ...r}; sahneCiz(); panelCiz(); }
  return r;
}
async function maskeHazirla(force = false) {
  const j = isBul(S.cur);
  const r = await cagir("matte", S.cur, S.fid, {model: S.ayar.model || "auto"}, force);
  if (!r.ok) return false;
  S.st = r; j.maskeli = true; durumGuncelle();
  siradakiHazirla();
  return true;
}
async function rotusUygula(p = {}) {
  const j = isBul(S.cur);
  const r = await cagir("retouch", S.cur, S.fid, {...(S.st?.rotus || {}), ...p});
  if (r.ok) { S.st = r; j.rotuslu = true; durumGuncelle(); }
  return r;
}
// ------------------------------------------------------------------ Photoshop köprüsü (yalnız Rötuş ekranı)
// Bitmiş görüntü (rötuş + seçili arka plan) PNG olarak açılır; Ctrl+S ile kaydedilince program görüntüyü
// OLDUĞU GİBİ alır (hiçbir efekt yeniden uygulanmaz) ve Ölçekleme adımına geçer.
const PS = {t: null, jid: null, mesgul: false};
function psBitir(temiz = true) {
  clearInterval(PS.t); PS.t = null;
  if (temiz && PS.jid) api.ps_birak(PS.jid);
  PS.jid = null;
  altCiz();
}
async function psAc() {
  if (PS.t) psBitir();
  const r = await cagir("ps_ac", S.cur, S.fid);
  if (!r.ok) { bildir("Photoshop açılamadı: " + (r.hata || ""), true); return; }
  PS.jid = S.cur;
  bildir(r.aciklayan === "photoshop" ? "Photoshop'ta açıldı. İşiniz bitince Ctrl+S yapın." : "Photoshop yolu bulunamadı; dosya varsayılan uygulamayla açıldı (Ayarlar → Genel'den yol verin).");
  PS.t = setInterval(async () => {
    if (PS.mesgul || !PS.jid || S.cur !== PS.jid) return;
    PS.mesgul = true;
    try {
      const k = await api.ps_kontrol(PS.jid, S.fid);
      if (k && k.degisti) {
        const ilk = !(S.st && S.st.ps_hazir);
        const q = await cagir("ps_al", PS.jid, S.fid);
        if (q.ok) {
          S.st = {...q, gorsel_once: S.st.gorsel_once};
          if (S.adim === 2 && ilk) { bildir("Photoshop sonucu alındı. Ölçekleme adımına geçiliyor."); await adimaGit(3); }
          else { ciz(); bildir("Photoshop sonucu güncellendi"); }
        } else bildir(q.hata || "Photoshop dosyası alınamadı", true);
      }
    } finally { PS.mesgul = false; }
  }, 1200);
  altCiz();
}
async function psKaldir() {
  const q = await cagir("ps_kaldir", S.cur, S.fid);
  if (q.ok) { S.st = {...q, gorsel_once: S.st.gorsel_once}; ciz(); bildir("Photoshop sonucu kaldırıldı; otomatik görüntüye dönüldü"); }
}
async function gorunumYenile(mode) {
  S.gorunum = mode;
  if (mode === "sonuc") return;
  const r = await cagir("view", S.cur, S.fid, mode);
  if (r.ok) S.st.gorsel_alt = r.gorsel;
}
function siradaki() {
  const n = S.isler.find(x => x.id !== S.cur && !x.kaydedildi);
  if (n) { S.bilgi = {musteri: "", no: "", adet: S.bilgi.adet, _oto: true}; isSec(n.id); }
}

// ------------------------------------------------------------------ ortak yardımcılar
(function basiliGeriBildirim() {
  // basılan her düğme kısa süre renk değiştirir: basıldığı anlaşılsın
  document.addEventListener("pointerdown", (e) => { const b = e.target.closest && e.target.closest("button"); if (!b || b.disabled) return; b.classList.add("bas"); setTimeout(() => b.classList.remove("bas"), 260); }, true);
})();
async function onceResmi() {
  if (!S.st.gorsel_once) { const r = await cagir("view", S.cur, S.fid, "once"); if (r.ok) S.st.gorsel_once = r.gorsel; }
  return S.st.gorsel_once;
}
// Fare oku aracı: fotoğrafa basılı tutunca orijinal, bırakınca işlemli hâli gösterir
function orijinalTut(alan, getImg) {
  let acik = null;
  alan.addEventListener("mousedown", async (e) => {
    if (e.button !== 0 || bosluk) return;
    const im = getImg(); if (!im) return;
    const sonuc = im.src; const o = await onceResmi(); if (!o) return;
    im.src = o; acik = {im, sonuc};
  });
  const geri = () => { if (acik) { acik.im.src = acik.sonuc; acik = null; } };
  window.addEventListener("mouseup", geri); alan.addEventListener("mouseleave", geri);
}
// Fotoğraf altında ortada: geri / ileri okları + hangi işlem geri/ileri alınacağını söyleyen bilgi satırı
function gecmisOk(sh, kapsam) {
  const g = (S.st.gecmis || {})[kapsam] || {};
  const kutu = h(`<div class="gecmis-ok"><div class="gecmis-dugme"><button class="ikon" id="gOkGeri" ${g.geri ? "" : "disabled"} aria-label="Geri al" title="Geri al — Son işlemi geri alır (Ctrl+Z)"><svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 010 11H11"/></svg></button><button class="ikon" id="gOkIleri" ${g.ileri ? "" : "disabled"} aria-label="İleri al" title="İleri al — Geri alınan işlemi tekrar yapar (Ctrl+Y)"><svg viewBox="0 0 24 24"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 000 11H13"/></svg></button></div><div class="gecmis-bilgi">${g.geri ? `Geri al: <b>${esc(g.geri)}</b>` : `<span class="soluk">Geri alınacak işlem yok</span>`}${g.ileri ? ` · İleri al: <b>${esc(g.ileri)}</b>` : ""}</div></div>`);
  const yap = async (ad) => { if (mesgul) return; const r = await cagir(ad, S.cur, S.fid, kapsam); if (r.ok) { S.st = {...r, gorsel_once: S.st.gorsel_once, gorsel_koruma: null}; S.gorunum === "sonuc" || await gorunumYenile(S.gorunum); sahneCiz(); panelCiz(); } };
  $("#gOkGeri", kutu).onclick = () => yap("genel_geri_al"); $("#gOkIleri", kutu).onclick = () => yap("genel_ileri_al");
  S.gecmisYap = yap;
  sh.append(kutu);
}

// ------------------------------------------------------------------ sahne
function sahneCiz() {
  const sh = $("#sahne"); sh.innerHTML = "";
  if (S.adim === 0) return girisCiz(sh);
  if (S.adim === 1) return tuvalCiz(sh, "arkaplan");
  if (S.adim === 2) return tuvalCiz(sh, "rotus");
  if (S.adim === 3) return tuvalCiz(sh, "olcek");
  if (S.adim === 4) return baskiCiz(sh);
}

function girisCiz(sh) {
  const g = h(`<div class="giris"></div>`);
  if (S.cur && S.st && !S.ana) {
    const j = isBul(S.cur);
    g.append(h(`<div class="satir" style="gap:24px;align-items:flex-start;height:100%">
      <img src="${S.st.orijinal}" style="max-height:100%;max-width:60%;border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.4)">
      <div style="display:flex;flex-direction:column;gap:12px;min-width:260px">
        <h1 style="font-size:20px">${esc(j.ad)}</h1>
        <div class="not">Tür: <b>${esc(S.fmt[S.fid].ad)}</b> · Değiştirmek için aşağıdan seçin.</div>
        <div class="ciplar" id="turCip"></div>
        <div class="not">Sağdaki bilgileri doldurup <b>İleri</b> ile arka plan adımına geçin. Program arka planı en kaliteli modelle ayıracak.</div>
      </div></div>`));
    sh.append(g);
    const c = $("#turCip", g);
    S.init.formatlar.forEach(f => { const b = h(`<button class="cip ${f.id === S.fid ? "secili" : ""}">${esc(f.ad)}</button>`); b.onclick = () => turSec(f.id); c.append(b); });
    return;
  }
  g.append(h(`<div><h1>Yeni çekim</h1><div class="not" style="margin-top:6px;font-size:14px">Fotoğraf türünü seçin ve fotoğrafı bırakın. Kurallar ve ayarlar türe göre otomatik gelir.</div></div>`));
  const k = h(`<div class="kartlar"></div>`);
  const kart = (id, k1, k2, k3) => { const e = h(`<button class="kart ${S.fid === id ? "secili" : ""}"><span class="k1">${k1}</span><span class="k2">${k2}</span><span class="k3">${k3}</span></button>`); e.onclick = () => turSec(id); return e; };
  k.append(kart("bio56", "BİYOMETRİK", "5 × 6 cm", "Pasaport · Kimlik · Ehliyet"));
  k.append(kart("bio55", "BİYOMETRİK", "5 × 5 cm", "Kare biyometrik"));
  k.append(kart("ves45", "VESİKALIK", "4,5 × 6 cm", "Orijinal fon veya 12 degrade"));
  g.append(k);
  const vz = h(`<div><div class="not" style="font-weight:600;letter-spacing:.08em;margin-bottom:8px">VİZE ÖLÇÜLERİ</div><div class="ciplar"></div></div>`);
  S.init.formatlar.filter(f => f.grup === "vize").forEach(f => { const b = h(`<button class="cip ${S.fid === f.id ? "secili" : ""}">${esc(f.ad)}</button>`); b.onclick = () => turSec(f.id); $(".ciplar", vz).append(b); });
  g.append(vz);
  const mod = h(`<div class="kartlar"><button class="kart" id="kPol"><span class="k1">POLAROID</span><span class="k2" style="font-size:18px">Instax Square</span><span class="k3">10x15'e 2 kart · kırpmasız</span></button><button class="kart" id="kSer"><span class="k1">SERBEST BASKI</span><span class="k2" style="font-size:18px">10x15 · 13x18 · 15x21</span><span class="k3">Adet ve pozlama ayarlı</span></button></div>`);
  $("#kPol", mod).onclick = () => modulAc("polaroid");
  $("#kSer", mod).onclick = () => modulAc("serbest");
  g.append(mod);
  const b = h(`<div class="birak"><span class="daire"><svg viewBox="0 0 24 24"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/></svg></span><b style="color:var(--yazi);font-size:15px">Fotoğrafları buraya bırakın</b><span>JPG, PNG, HEIC, WebP, TIFF, RAW · Klasör de bırakabilirsiniz</span><div class="satir"><button class="btn kucuk" id="bDosya">Dosya seç</button><button class="btn kucuk" id="bKlasor">Klasör seç</button></div></div>`);
  $("#bDosya", b).onclick = dosyaEkle;
  $("#bKlasor", b).onclick = async () => { const k = await api.pick_folder(); if (k) yollaEkle([k]); };
  g.append(b);
  sh.append(g);
}
async function turSec(id) {
  S.ana = false;
  S.fid = id;
  const f = S.fmt[id];
  if (!f.adetler.includes(S.bilgi.adet)) S.bilgi.adet = f.adetler[0];
  if (S.cur && S.st) {
    const r = await cagir("set_bg", S.cur, S.fid, {tip: "auto"});
    if (r.ok) Object.assign(S.st, r, {orijinal: S.st.orijinal});
    durumGuncelle();
  }
  ciz();
}

// ------------------------------------------------------------------ tuval (arka plan, rötuş, ölçek)
let V = {zoom: 1, panX: 0, panY: 0};
function tuvalCiz(sh, tur) {
  const f = S.fmt[S.fid];
  const asp = f.gen_mm / f.yuk_mm;
  const alan = h(`<div class="tuval-alan"></div>`);
  const ic = h(`<div class="tuval-ic ${tur === "arkaplan" ? "dama" : ""}"></div>`);
  const ana = h(`<img alt="Önizleme">`);
  let src = S.st.gorsel;
  if (tur === "arkaplan" && S.gorunum !== "sonuc" && S.st.gorsel_alt) src = S.st.gorsel_alt;
  if (tur === "rotus" && S.hazirlik && S.hz && S.hz.gorsel) src = S.hz.gorsel;
  ana.src = src;
  ic.append(ana);
  const kat = h(`<div class="ust-katman"></div>`);
  ic.append(kat);
  alan.append(ic);
  sh.append(alan);
  const yerlestir = () => {
    const r = alan.getBoundingClientRect();
    let H0 = r.height - 130, W0 = H0 * asp;
    if (W0 > r.width - 160) { W0 = r.width - 160; H0 = W0 / asp; }
    const H = H0 * V.zoom, W = W0 * V.zoom;
    ic.style.width = W + "px"; ic.style.height = H + "px";
    ic.style.transform = `translate(${-W / 2 + V.panX}px, ${-H / 2 + V.panY + 6}px)`;
    const z = $(".yakinlik span", sh); if (z) z.textContent = Math.round(V.zoom * 100) + "%";
  };
  requestAnimationFrame(yerlestir);
  window.onresize = yerlestir;
  // yakınlaştırma
  const yk = h(`<div class="yakinlik"><button class="ikon kucuk" aria-label="Uzaklaştır">−</button><span>100%</span><button class="ikon kucuk" aria-label="Yakınlaştır">+</button><button class="ikon kucuk" title="Sığdır" aria-label="Sığdır">⤢</button></div>`);
  const [bz1, bz2, bz3] = $$("button", yk);
  bz1.onclick = () => { V.zoom = Math.max(0.4, V.zoom / 1.2); yerlestir(); };
  bz2.onclick = () => { V.zoom = Math.min(6, V.zoom * 1.2); yerlestir(); };
  bz3.onclick = () => { V = {zoom: 1, panX: 0, panY: 0}; yerlestir(); };
  sh.append(yk);
  alan.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (tur === "olcek" && !e.ctrlKey) { geomDegis({zoom: +(S.st.geom.zoom * (e.deltaY < 0 ? 1.01 : 0.99)).toFixed(4)}); return; }
    V.zoom = Math.min(6, Math.max(0.4, V.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); yerlestir();
  }, {passive: false});
  // kaydırma (orta tuş / boşluk + sürükle / Kaydır aracı)
  let pan = null;
  alan.addEventListener("mousedown", (e) => {
    if (e.button === 1 || bosluk || S.arac === "kaydir") { pan = {x: e.clientX, y: e.clientY, px: V.panX, py: V.panY}; e.preventDefault(); }
  });
  window.onmousemove = (e) => { if (pan) { V.panX = pan.px + e.clientX - pan.x; V.panY = pan.py + e.clientY - pan.y; yerlestir(); } };
  window.onmouseup = () => { pan = null; };
  const norm = (e) => { const r = ic.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };

  if (tur === "arkaplan") arkaplanTuval(sh, alan, ic, kat, norm);
  if (tur === "rotus") (S.hazirlik ? hazirlikTuval(sh, alan, ic, kat, norm, ana) : rotusTuval(sh, alan, ic, kat, norm, ana));
  if (tur === "olcek") olcekTuval(sh, alan, ic, kat, norm);
}
let bosluk = false;

// ------------------------------------------------------------------ rötuş Hazırlık (çalışma alanı)
function hazirlikTuval(sh, alan, ic, kat, norm, ana) {
  const svgNS = "http://www.w3.org/2000/svg";
  const IK = {
    ef: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-9 9H5v-6z"/><path d="M19 17v4M17 19h4"/></svg>',
    cf: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-9 9H5v-6z"/><path d="M17 19h4"/></svg>',
    es: '<svg viewBox="0 0 24 24"><path d="M5 8l7-4 7 5-2 9-9 2z" stroke-dasharray="3 2"/><path d="M19 3v4M17 5h4"/></svg>',
    cs: '<svg viewBox="0 0 24 24"><path d="M5 8l7-4 7 5-2 9-9 2z" stroke-dasharray="3 2"/><path d="M17 5h4"/></svg>',
    ky: '<svg viewBox="0 0 24 24"><path d="M8 11V5a1.5 1.5 0 013 0v5m0 0V4a1.5 1.5 0 013 0v6m0 0V6a1.5 1.5 0 013 0v8c0 4-2.5 7-6 7s-5-2-6.5-5L4 13a1.5 1.5 0 012.5-1.5L8 13"/></svg>'};
  const T = S.hzArac || "cikar-f";
  const hz = S.hz || {};
  const D = (k, ik, ad, ip) => `<button class="arac-d ${T === k ? "secili" : ""}" data-a="${k}" title="${esc(ad + " — " + ip)}"><span>${ik}</span><small>${ad}</small></button>`;
  const ar = h(`<div class="dikey-arac">
    ${D("ekle-f", "🖌", "Alan +", "Boyadığınız yer rötuş alanına katılır (örneğin boyun, kulak)")}
    ${D("cikar-f", "🧽", "Alan −", "Boyadığınız yerde rötuş yapılmaz (kaş, kirpik, sakal, bıyık)")}
    <i></i>
    ${D("ekle-s", "⬚", "Seçim +", "Fareyle çevreleyin, bırakınca seçilen yer rötuş alanına katılır")}
    ${D("cikar-s", "⬚", "Seçim −", "Fareyle çevreleyin, bırakınca seçilen yerde rötuş yapılmaz")}
    <i></i>
    ${D("kaydir", "✋", "Kaydır", "Fotoğrafı sürükleyerek yerini değiştirir (Boşluk)")}
    <i></i>
    <button class="arac-d" id="hzGeri" title="Son alan işlemini geri al (Ctrl+Z)" ${hz.alan_sayisi ? "" : "disabled"}><span>↶</span><small>Geri al</small></button>
  </div>`);
  $$(".arac-d[data-a]", ar).forEach(b => { b.onclick = () => { S.hzArac = b.dataset.a; S.arac = b.dataset.a === "kaydir" ? "kaydir" : ""; sahneCiz(); }; });
  $("#hzGeri", ar).onclick = () => hzYap("alan_geri");
  sh.append(ar);
  const brush = T.endsWith("-f");
  const ab = h(`<div class="araclar alt-y">${brush ? `<label>Fırça boyutu <input type="range" min="6" max="160" value="${S.firca}" id="hzFb"> <b>${S.firca}</b></label>` : `<span class="not" style="margin:0">Fareyle bölgeyi <b>çevreleyin</b>, bırakınca seçim uygulanır</span>`}<label>Kenar yumuşatma <input type="range" min="0" max="100" value="${hz.alan_yumusak ?? 40}" id="hzYu"> <b>${hz.alan_yumusak ?? 40}</b></label></div>`);
  if ($("#hzFb", ab)) $("#hzFb", ab).oninput = (e) => { S.firca = +e.target.value; $("b", e.target.parentNode).textContent = S.firca; };
  $("#hzYu", ab).onchange = (e) => hzYap("alan_ayar", null, +e.target.value);
  $("#hzYu", ab).oninput = (e) => { $("b", e.target.parentNode).textContent = e.target.value; };
  sh.append(ab);
  sh.append(h(`<div class="efsane"><span><b style="color:#5fd66a">Yeşil</b>: rötuş yapılacak alan · <b style="color:#ffc83a">Sarı</b>: korunan ince detaylar · Tekerlek: yakınlaştır</span></div>`));
  // çizim
  const im = h(`<div class="firca-imlec" style="display:none"></div>`); alan.append(im);
  let cizim = null;
  alan.addEventListener("mousemove", (e) => {
    if (brush && T !== "kaydir") {
      const r = alan.getBoundingClientRect(), d = S.firca;
      Object.assign(im.style, {display: "block", width: d + "px", height: d + "px", left: (e.clientX - r.left - d / 2) + "px", top: (e.clientY - r.top - d / 2) + "px"});
    } else im.style.display = "none";
    if (cizim) { const q = norm(e); cizim.pts.push(q); cizim.path.setAttribute("d", cizim.path.getAttribute("d") + ` L${q[0] * 1000} ${q[1] * 1000}`); }
  });
  alan.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || bosluk || T === "kaydir") return;
    const [x, y] = norm(e); if (x < 0 || y < 0 || x > 1 || y > 1) return;
    const cikar = T.startsWith("cikar");
    const svg = document.createElementNS(svgNS, "svg"); svg.setAttribute("viewBox", "0 0 1000 1000"); svg.setAttribute("preserveAspectRatio", "none");
    Object.assign(svg.style, {position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none"});
    const path = document.createElementNS(svgNS, "path"); path.setAttribute("d", `M${x * 1000} ${y * 1000}`);
    const rr = ic.getBoundingClientRect();
    path.setAttribute("stroke", cikar ? "rgba(255,122,122,.75)" : "rgba(61,214,140,.75)"); path.setAttribute("fill", brush ? "none" : (cikar ? "rgba(255,122,122,.18)" : "rgba(61,214,140,.18)"));
    path.setAttribute("stroke-width", brush ? S.firca / rr.width * 1000 : 3); path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
    if (!brush) path.setAttribute("stroke-dasharray", "10 6");
    svg.append(path); kat.append(svg);
    cizim = {pts: [[x, y]], path, w: rr.width, cikar};
  });
  alan.addEventListener("mouseup", async () => {
    if (!cizim) return;
    const c = cizim; cizim = null;
    let pts = c.pts;
    if (pts.length > 400) pts = pts.filter((_, i) => i % Math.ceil(pts.length / 400) === 0 || i === pts.length - 1);
    const mod = c.cikar ? "cikar" : "ekle";
    if (brush) await hzYap("alan_islem", {t: "firca", mod, pts, r: S.firca / 2 / c.w, hard: 0.6});
    else if (pts.length >= 3) await hzYap("alan_islem", {t: "poly", mod, pts});
    else sahneCiz();
  });
}
function panelHazirlik(p) {
  const hz = S.hz || {};
  const b = bolum("HAZIRLIK · RÖTUŞ ALANI");
  b.append(h(`<div class="not">${S.hzIlk ? "Rötuş başlamadan önce kontrol edin: program yüzü <b>yeşil</b> gösterir. Yanlış yer varsa fırça veya seçimle düzeltin." : "Rötuşun çalışacağı alanı düzenleyin, bitince <b>Alanı uygula</b>."}</div>`));
  b.append(h(`<div class="not"><b style="color:#5fd66a">Yeşil</b>: rötuş yapılacak alan<br><b style="color:#ffc83a">Sarı</b>: otomatik korunan yerler (kaş, kirpik, dudak, sakal…)</div>`));
  const sec = h(`<div class="alan"><label for="hzTb">Başlangıç alanı</label><select id="hzTb"><option value="yuz">Algılanan yüz ve cilt</option><option value="bos">Boş (yalnızca çizdiğim yerler)</option></select></div>`);
  $("#hzTb", sec).value = hz.alan_taban || "yuz";
  $("#hzTb", sec).onchange = (e) => hzYap("alan_ayar", e.target.value);
  b.append(sec);
  b.append(h(`<div class="not">${hz.alan_sayisi || 0} düzeltme yapıldı</div>`));
  const tm = h(`<button class="btn kucuk genis" ${hz.alan_sayisi ? "" : "disabled"}>Düzeltmeleri temizle</button>`);
  tm.onclick = () => hzYap("alan_ayar", "yuz", null, true);
  b.append(tm);
  const go = h(`<button class="btn genis ana" style="margin-top:10px">${S.hzIlk ? "Rötuşu başlat" : "Alanı uygula"}</button>`);
  go.onclick = hazirlikBitir;
  b.append(go);
  p.append(b);
}

function arkaplanTuval(sh, alan, ic, kat, norm) {
  const IK = {
    isaret: '<svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2 4 7-3 1.5-4-7-5 4z"/></svg>',
    ekle: '<svg viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0113 0"/><path d="M19 5v6M16 8h6"/></svg>',
    fon: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 12h8"/></svg>',
    fircaEkle: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-9 9H5v-6z"/><path d="M19 17v4M17 19h4"/></svg>',
    fircaSil: '<svg viewBox="0 0 24 24"><path d="M14 4l6 6-9 9H5v-6z"/><path d="M17 19h4"/></svg>',
    kaydir: '<svg viewBox="0 0 24 24"><path d="M8 11V5a1.5 1.5 0 013 0v5m0 0V4a1.5 1.5 0 013 0v6m0 0V6a1.5 1.5 0 013 0v8c0 4-2.5 7-6 7s-5-2-6.5-5L4 13a1.5 1.5 0 012.5-1.5L8 13"/></svg>'};
  const ar = h(`<div class="araclar">
    <button class="arac" data-a="isaret" title="Seç — Araç kapalı. Fotoğrafa basılı tutarsanız orijinal hâli görünür, bırakınca işlemli hâli döner (V)">${IK.isaret}<span>Seç</span></button>
    <span class="arac-ayrac"></span>
    <button class="arac" data-a="sam+" title="Kişi ekle — Kişi olduğu hâlde silinmiş bir yere tıklayın; program orayı kişiye ekler (A)">${IK.ekle}<span>Kişi ekle</span></button>
    <button class="arac" data-a="sam-" title="Fonu çıkar — Fondan kalmış bir yere tıklayın; orası arka plan sayılır ve silinir (S)">${IK.fon}<span>Fonu çıkar</span></button>
    <button class="arac" data-a="firca+" title="Boyayarak ekle — Fırçayla boyadığınız yer kişiye eklenir, örneğin eksik saç (B)">${IK.fircaEkle}<span>Boya +</span></button>
    <button class="arac" data-a="firca-" title="Boyayarak sil — Fırçayla boyadığınız yer silinir, örneğin kalan fon (E)">${IK.fircaSil}<span>Boya −</span></button>
    <span class="arac-ayrac"></span>
    <button class="arac" data-a="kaydir" title="Kaydır — Fotoğrafı sürükleyerek yerini değiştirir (H veya Boşluk)">${IK.kaydir}<span>Kaydır</span></button>
    <span class="arac-ayrac"></span>
    <div class="seg" id="gor"><button data-g="sonuc" title="Sonuç — Arka plan değişmiş son görünüm">Sonuç</button><button data-g="maske" title="Maske — Kişi bölgesi beyaz, fon siyah olarak görünür (M)">Maske</button><button data-g="once" title="Önce — Hiç işlem yapılmamış orijinal fotoğraf">Önce</button></div></div>`);
  $$(".arac", ar).forEach(b => { b.classList.toggle("secili", b.dataset.a === S.arac); b.onclick = () => { S.arac = b.dataset.a; sahneCiz(); }; });
  $$("#gor button", ar).forEach(b => { b.classList.toggle("secili", b.dataset.g === S.gorunum); b.onclick = async () => { await gorunumYenile(b.dataset.g); sahneCiz(); }; });
  sh.append(ar);
  gecmisOk(sh, "arkaplan");
  if (S.arac === "isaret") orijinalTut(alan, () => $("img", ic));
  sh.append(h(`<div class="efsane"><span>Sol tık: seçili araç · Fare tekerleği: yakınlaştır · Boşluk+sürükle: kaydır</span></div>`));
  (S.st.supheli || []).filter(b => b.w < 0.7 && b.h < 0.6).forEach(b => kat.append(h(`<div class="supheli" style="left:${b.x * 100}%;top:${b.y * 100}%;width:${b.w * 100}%;height:${b.h * 100}%"><span>${esc(b.ad)} · kontrol edin</span></div>`)));
  // fırça imleci
  const im = h(`<div class="firca-imlec"></div>`); alan.append(im);
  const svgNS = "http://www.w3.org/2000/svg";
  let cizim = null;
  alan.addEventListener("mousemove", (e) => {
    if (S.arac.startsWith("firca")) {
      const r = alan.getBoundingClientRect(); const d = S.firca;
      Object.assign(im.style, {display: "block", width: d + "px", height: d + "px", left: (e.clientX - r.left - d / 2) + "px", top: (e.clientY - r.top - d / 2) + "px"});
    } else im.style.display = "none";
    if (cizim) { cizim.pts.push(norm(e)); const [x, y] = cizim.pts.at(-1); cizim.path.setAttribute("d", cizim.path.getAttribute("d") + ` L${x * 1000} ${y * 1000}`); }
  });
  alan.addEventListener("mousedown", async (e) => {
    if (e.button !== 0 || bosluk || S.arac === "kaydir" || S.arac === "isaret") return;
    if (S.arac.startsWith("sam")) {
      const [x, y] = norm(e); if (x < 0 || y < 0 || x > 1 || y > 1) return;
      const pos = S.arac === "sam+";
      kat.append(h(`<div class="isaret" style="left:${x * 100}%;top:${y * 100}%;background:${pos ? "var(--iyi)" : "var(--kotu)"}">${pos ? "+" : "−"}</div>`));
      const r = await cagir("edit", S.cur, S.fid, {t: "sam", x, y, pos});
      if (r.ok) { S.st = r; S.gorunum === "sonuc" || await gorunumYenile(S.gorunum); sahneCiz(); panelCiz(); }
    } else if (S.arac.startsWith("firca")) {
      const svg = document.createElementNS(svgNS, "svg"); svg.setAttribute("viewBox", "0 0 1000 1000"); svg.setAttribute("preserveAspectRatio", "none");
      Object.assign(svg.style, {position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible"});
      const path = document.createElementNS(svgNS, "path"); const [x, y] = norm(e);
      path.setAttribute("d", `M${x * 1000} ${y * 1000}`);
      const rr = ic.getBoundingClientRect();
      path.setAttribute("stroke", S.arac === "firca+" ? "rgba(61,214,140,.6)" : "rgba(255,122,122,.6)");
      path.setAttribute("stroke-width", S.firca / rr.width * 1000); path.setAttribute("fill", "none"); path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("vector-effect", "none");
      svg.append(path); kat.append(svg);
      cizim = {pts: [[x, y]], path, w: rr.width};
    }
  });
  alan.addEventListener("mouseup", async () => {
    if (!cizim) return;
    const c = cizim; cizim = null;
    const r = await cagir("edit", S.cur, S.fid, {t: "brush", pts: c.pts, r: S.firca / 2 / c.w, add: S.arac === "firca+", hard: 0.6});
    if (r.ok) { S.st = r; S.gorunum === "sonuc" || await gorunumYenile(S.gorunum); }
    sahneCiz(); panelCiz();
  });
}

function rotusTuval(sh, alan, ic, kat, norm, ana) {
  const svgNS = "http://www.w3.org/2000/svg";
  const A = S.rArac || "k";
  const T = (k, ik, ad, ip) => `<button class="arac-d ${A === k ? "secili" : ""}" data-a="${k}" title="${esc(ad + " — " + ip)}"><span>${ik}</span><small>${ad}</small></button>`;
  const fs = S.st.firca_sayisi || [0, 0];
  const bl = (S.bLeke[S.cur] || []).length;
  const ar = h(`<div class="dikey-arac">${T("o", "➤", "Seç", "Araç kapalı: fotoğrafa basılı tutarsanız orijinal hâli görünür, bırakınca işlemli hâli döner (V)")}<i></i>${T("k", "◧", "Karşılaştır", "Önce / sonra sürgüsü: fotoğrafın önceki ve sonraki hâlini yan yana kaydırarak görün")}<i></i>${T("l", "✦", "Leke", "Lekelerin üzerine tıklayarak nokta ekleyin, sonra Uygula ile hepsini birlikte temizleyin (L)")}${T("g", "↺", "Geri al", "Yaptığınız her işlemi fırçayla, opaklık ayarı kadar siler; fotoğraf orijinale döner (G)")}${T("p", "◈", "Koruma", "Fırçayla boyanan yer rötuştan korunur (P)")}<i></i>${T("n", "◎", "Klon", "Alt + tıkla: kaynak seç, sonra boyayarak kopyala (S)")}${T("t", "◉", "Ten örneği", "Gelişmiş portre rötuşu için ten rengi örneği seç (T)")}<i></i>${T("m", "↔", "İt / çek", "Omuz ve giysi kenarını fırçayla it (M). Yüz kilitlidir")}${T("b", "⊕", "Şişir", "Fırçanın altını büyüt (B). Yüz kilitlidir")}${T("z", "⊖", "Küçült", "Fırçanın altını küçült (Z). Yüz kilitlidir")}<i></i><button class="arac-d ${S.lekeGoster ? "secili" : ""}" data-a="x" title="Lekeleri göster — Bulunan lekeleri nokta olarak göster/gizle"><span>◌</span><small>Lekeleri göster</small></button><button class="arac-d ${S.rGor === "koruma" ? "secili" : ""}" data-a="v" title="Koruma haritası — Rötuşun dokunmadığı bölgeleri yeşil gösterir (K)"><span>▦</span><small>Koruma haritası</small></button><i></i><button class="arac-d" data-a="u" title="Fırça geri al — Son fırça darbesini geri al"><span>↶</span><small>Fırça${fs[0] ? " (" + fs[0] + ")" : ""}</small></button><button class="arac-d" data-a="us" title="Şekil geri al — Son şekillendirme darbesini geri al"><span>↶</span><small>Şekil${S.st.sekil_sayisi ? " (" + S.st.sekil_sayisi + ")" : ""}</small></button><button class="arac-d" data-a="uk" title="Klon geri al — Son klon darbesini geri al"><span>↶</span><small>Klon${S.st.klon_sayisi ? " (" + S.st.klon_sayisi + ")" : ""}</small></button></div>`);
  $$(".arac-d", ar).forEach(b => b.onclick = async () => {
    const a = b.dataset.a;
    if (a === "x") S.lekeGoster = !S.lekeGoster;
    else if (a === "v") { S.rGor = S.rGor === "koruma" ? "sonuc" : "koruma"; S.st.gorsel_koruma = null; }
    else if (a === "us") { const r = await cagir("sekil_geri_al", S.cur, S.fid); if (r.ok) { S.st = {...r, gorsel_once: S.st.gorsel_once}; } }
    else if (a === "uk") { const r = await cagir("klon_geri_al", S.cur, S.fid); if (r.ok) { S.st = {...r, gorsel_once: S.st.gorsel_once}; } }
    else if (a === "u") { const t = (S.rArac === "p") ? "koru" : "geri"; const r = await cagir("rotus_firca_geri_al", S.cur, S.fid, t); if (r.ok) { S.st = {...r, gorsel_once: S.st.gorsel_once}; } }
    else S.rArac = a;
    sahneCiz();
  });
  sh.append(ar);
  gecmisOk(sh, "rotus");
  if (A === "o") orijinalTut(alan, () => ana);
  if (A === "g" || A === "p") {
    const ab = h(`<div class="araclar alt-y"><label>Fırça boyutu <input type="range" min="6" max="160" value="${S.firca}" id="rfb"> <b>${S.firca}</b></label>${A === "p" ? `<span class="not" style="margin:0">Korunacak yerleri <b>boyayın</b> (birden fazla darbe), bitince <b>Uygula</b></span><b id="kSay">${(S.bKoru[S.cur] || []).length} darbe</b><button class="btn kucuk" id="kGeri" ${(S.bKoru[S.cur] || []).length ? "" : "disabled"} title="Son darbeyi kaldır">↶ Son darbeyi sil</button><button class="btn kucuk" id="kTemiz" ${(S.bKoru[S.cur] || []).length ? "" : "disabled"} title="Bekleyen tüm darbeleri kaldır">Temizle</button><button class="btn kucuk ana" id="kUygula" ${(S.bKoru[S.cur] || []).length ? "" : "disabled"}>Uygula</button>` : ""}${A === "g" ? `<label>Opaklık <input type="range" min="5" max="100" value="${S.rVal}" id="rfv"> <b>%${S.rVal}</b></label><span class="not" style="margin:0">Fırçayla geçtiğiniz yerde yapılan işlemler bu oranda silinir</span>` : ""}</div>`);
    $("#rfb", ab).oninput = (e) => { S.firca = +e.target.value; $("b", e.target.parentNode).textContent = S.firca; };
    if ($("#rfv", ab)) $("#rfv", ab).oninput = (e) => { S.rVal = +e.target.value; $("b", e.target.parentNode).textContent = "%" + S.rVal; };
    if (A === "p") {
      $("#kGeri", ab).onclick = () => { S.bKoru[S.cur].pop(); sahneCiz(); };
      $("#kTemiz", ab).onclick = () => { S.bKoru[S.cur] = []; sahneCiz(); };
      $("#kUygula", ab).onclick = async () => { const st = S.bKoru[S.cur] || []; if (!st.length) return; const r = await cagir("rotus_firca_toplu", S.cur, S.fid, {strokes: st, val: 1, hard: 0.4}); if (r.ok) { S.bKoru[S.cur] = []; S.st = {...r, gorsel_once: S.st.gorsel_once, gorsel_koruma: null}; sahneCiz(); panelCiz(); } };
    }
    sh.append(ab);
  }
  if (A === "l") {
    const ab = h(`<div class="araclar alt-y"><span class="not" style="margin:0">Lekelerin üzerine <b>tıklayarak nokta ekleyin</b>, bitince <b>Uygula</b></span><b id="lSay">${bl} nokta</b><button class="btn kucuk" id="lGeri" ${bl ? "" : "disabled"} title="Son eklenen noktayı kaldır">↶ Son noktayı sil</button><button class="btn kucuk" id="lTemiz" ${bl ? "" : "disabled"} title="Eklenen tüm noktaları kaldır">Temizle</button><button class="btn ana kucuk" id="lUygula" ${bl ? "" : "disabled"} title="Eklenen tüm noktaları birlikte temizle">Uygula (${bl})</button></div>`);
    $("#lGeri", ab).onclick = () => { S.bLeke[S.cur].pop(); sahneCiz(); };
    $("#lTemiz", ab).onclick = () => { S.bLeke[S.cur] = []; sahneCiz(); };
    $("#lUygula", ab).onclick = async () => { const pts = S.bLeke[S.cur] || []; if (!pts.length) return; const r = await cagir("spot_toplu", S.cur, S.fid, pts); if (r.ok) { S.bLeke[S.cur] = []; S.st = {...r, gorsel_once: S.st.gorsel_once, gorsel_koruma: null}; sahneCiz(); panelCiz(); } };
    sh.append(ab);
  }
  if (A === "p" && (S.bKoru[S.cur] || []).length) {
    const svgNS2 = "http://www.w3.org/2000/svg", sv = document.createElementNS(svgNS2, "svg");
    sv.setAttribute("viewBox", "0 0 1000 1000"); sv.setAttribute("preserveAspectRatio", "none");
    Object.assign(sv.style, {position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none"});
    S.bKoru[S.cur].forEach(st => {
      const pa = document.createElementNS(svgNS2, "path");
      pa.setAttribute("d", "M" + st.pts.map(([x, y]) => `${x * 1000} ${y * 1000}`).join(" L"));
      pa.setAttribute("stroke", "rgba(61,214,140,.55)"); pa.setAttribute("stroke-width", st.r * 2000); pa.setAttribute("fill", "none");
      pa.setAttribute("stroke-linecap", "round"); pa.setAttribute("stroke-linejoin", "round"); sv.append(pa);
    });
    kat.append(sv);
  }
  S.lekeVar = S.lekeVar || {r: 0.012, y: 0};
  (S.bLeke[S.cur] || []).forEach(([x, y, r, yu], i) => {
    const m = h(`<span class="leke-bekleyen" style="left:${x * 100}%;top:${y * 100}%;width:${(r || S.lekeVar.r) * 200}%;aspect-ratio:1;margin:0;transform:translate(-50%,-50%);${(yu ?? S.lekeVar.y) > 0 ? `box-shadow:0 0 ${Math.round((yu ?? S.lekeVar.y) * 14)}px rgba(255,80,80,.8)` : ""}" title="Henüz işlenmedi — Sağ tık: boyut ve kenar yumuşaklığı ayarı. Uygula ile işlenir ve yeşile döner"></span>`);
    m.onmousedown = (e) => e.stopPropagation();
    m.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); lekeAyarKutusu(e, i); };
    kat.append(m);
  });
  function lekeAyarKutusu(e, i) {
    $$(".leke-ayar").forEach(z => z.remove());
    const n = S.bLeke[S.cur][i]; n[2] = n[2] || S.lekeVar.r; n[3] = n[3] ?? S.lekeVar.y;
    const k = h(`<div class="leke-ayar"><b>Nokta ayarı</b><label>Boyut <input type="range" min="4" max="60" value="${Math.round(n[2] * 1000)}" id="laB"><span>${Math.round(n[2] * 1000)}</span></label><label>Kenar yumuşaklığı <input type="range" min="0" max="100" value="${Math.round(n[3] * 100)}" id="laY"><span>%${Math.round(n[3] * 100)}</span></label><div><button class="btn kucuk" id="laSil">Noktayı sil</button><button class="btn ana kucuk" id="laTamam">Tamam</button></div></div>`);
    const r = alan.getBoundingClientRect();
    k.style.left = Math.min(e.clientX - r.left, r.width - 250) + "px"; k.style.top = Math.min(e.clientY - r.top, r.height - 170) + "px";
    const yenile = () => { S.lekeVar = {r: n[2], y: n[3]}; const el = $$(".leke-bekleyen", kat)[i]; if (el) { el.style.width = n[2] * 200 + "%"; el.style.boxShadow = n[3] > 0 ? `0 0 ${Math.round(n[3] * 14)}px rgba(255,80,80,.8)` : ""; } };
    $("#laB", k).oninput = (ev) => { n[2] = +ev.target.value / 1000; $("span", ev.target.parentNode).textContent = ev.target.value; yenile(); };
    $("#laY", k).oninput = (ev) => { n[3] = +ev.target.value / 100; $("span", ev.target.parentNode).textContent = "%" + ev.target.value; yenile(); };
    $("#laSil", k).onclick = () => { S.bLeke[S.cur].splice(i, 1); sahneCiz(); };
    $("#laTamam", k).onclick = () => k.remove();
    k.onmousedown = (ev) => ev.stopPropagation(); k.oncontextmenu = (ev) => ev.stopPropagation();
    alan.append(k);
  }
  if (A === "n") {
    const nb = h(`<div class="araclar alt-y"><label>Fırça boyutu <input type="range" min="6" max="200" value="${S.firca}" id="nfb"> <b>${S.firca}</b></label><label>Kenar yumuşaklığı <input type="range" min="0" max="100" value="${100 - S.kHard}" id="nfy"> <b>%${100 - S.kHard}</b></label><label>Opaklık <input type="range" min="5" max="100" value="${S.kVal}" id="nfo"> <b>%${S.kVal}</b></label><span class="not" style="margin:0">${S.kSrc ? "Kaynak seçili ✓" : "Önce <b>Alt + tıkla</b> ile kaynağı seçin"}</span></div>`);
    $("#nfb", nb).oninput = (e) => { S.firca = +e.target.value; $("b", e.target.parentNode).textContent = S.firca; };
    $("#nfy", nb).oninput = (e) => { S.kHard = 100 - +e.target.value; $("b", e.target.parentNode).textContent = "%" + e.target.value; };
    $("#nfo", nb).oninput = (e) => { S.kVal = +e.target.value; $("b", e.target.parentNode).textContent = "%" + S.kVal; };
    sh.append(nb);
  }
  if (A === "m" || A === "b" || A === "z") {
    const sb = h(`<div class="araclar alt-y"><label>Fırça boyutu <input type="range" min="20" max="260" value="${S.firca}" id="sfb"> <b>${S.firca}</b></label><label>Güç <input type="range" min="10" max="100" value="${S.sGuc}" id="sfg"> <b>%${S.sGuc}</b></label><span class="not" style="margin:0">${A === "m" ? "Omuz kenarından <b>içe/dışa sürükleyin</b>" : "Bölgenin üzerinde <b>tıklayıp basılı tutun</b> ya da gezdirin"}. Yüz kilitli.</span></div>`);
    $("#sfb", sb).oninput = (e) => { S.firca = +e.target.value; $("b", e.target.parentNode).textContent = S.firca; };
    $("#sfg", sb).oninput = (e) => { S.sGuc = +e.target.value; $("b", e.target.parentNode).textContent = "%" + S.sGuc; };
    sh.append(sb);
  }
  if (A === "t") sh.append(h(`<div class="araclar alt-y"><span class="not" style="margin:0">Yüzde <b>ten renginde</b> 1-4 noktaya tıklayın (yanak, alın). Gelişmiş yumuşatma yalnız bu renge benzeyen yerlere uygulanır.</span></div>`));
  (S.st.pro_ornekler || []).forEach(([x, y]) => kat.append(h(`<span class="ornek-isaret" style="left:${x * 100}%;top:${y * 100}%"></span>`)));
  if (S.rGor === "koruma") {
    if (!S.st.gorsel_koruma) cagir("view", S.cur, S.fid, "koruma").then(r => { if (r.ok) { S.st.gorsel_koruma = r.gorsel; sahneCiz(); } });
    else ana.src = S.st.gorsel_koruma;
  }
  if (!S.st.gorsel_once) cagir("view", S.cur, S.fid, "once").then(r => { if (r.ok) { S.st.gorsel_once = r.gorsel; sahneCiz(); } });
  if (S.st.gorsel_once && A === "k" && S.rGor !== "koruma") {
    const kap = h(`<div style="position:absolute;inset:0;overflow:hidden;width:${S.karsilastir}%"><img src="${S.st.gorsel_once}" style="width:${10000 / S.karsilastir}%;height:100%;max-width:none;box-shadow:none"></div>`);
    ic.insertBefore(kap, kat);
    const ay = h(`<div class="ayir" style="left:${S.karsilastir}%"></div>`);
    kat.append(ay, h(`<span class="etiket" style="left:10px">ÖNCE</span>`), h(`<span class="etiket" style="right:10px">SONRA</span>`));
    let sur = false;
    ay.onmousedown = (e) => { sur = true; e.stopPropagation(); };
    alan.addEventListener("mousemove", (e) => { if (!sur) return; const [x] = norm(e); S.karsilastir = Math.max(2, Math.min(98, x * 100)); kap.style.width = S.karsilastir + "%"; $("img", kap).style.width = (10000 / S.karsilastir) + "%"; ay.style.left = S.karsilastir + "%"; });
    window.addEventListener("mouseup", () => sur = false);
  }
  const guncelle = (r) => { S.st = {...r, gorsel_once: S.st.gorsel_once, gorsel_koruma: null}; sahneCiz(); panelCiz(); };
  const sil = async (i) => { S.seciliLeke = -1; const r = await cagir("leke_sil", S.cur, S.fid, i); if (r.ok) guncelle(r); };
  S.silLeke = () => { if (S.seciliLeke >= 0) sil(S.seciliLeke); };
  if (S.lekeGoster || A === "l") (S.st.lekeler || []).forEach(([x, y, t], i) => {
    const m = h(`<span class="leke-isaret ${t ? "elle" : ""} ${S.seciliLeke === i ? "sec" : ""}" style="left:${x * 100}%;top:${y * 100}%" title="İşlendi — Sağ tık: bu işareti sil ve bölgeyi eski hâline döndür"></span>`);
    m.onmousedown = (e) => { e.stopPropagation(); if (e.button === 2) return; if (A === "l") { sil(i); return; } S.seciliLeke = i; $$(".leke-isaret", kat).forEach(z => z.classList.remove("sec")); m.classList.add("sec"); };
    m.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); sil(i); };
    kat.append(m);
  });
  // leke ekleme (yalnızca Leke fırçası aracında, boş yere tıklayınca)
  if (A === "l") alan.addEventListener("mousedown", (e) => {   // yalnız nokta ekler; işlem "Uygula" ile toplu yapılır
    if (e.button !== 0 || bosluk) return;
    const [x, y] = norm(e); if (x < 0 || y < 0 || x > 1 || y > 1) return;
    $$(".leke-ayar").forEach(z => z.remove()); (S.bLeke[S.cur] = S.bLeke[S.cur] || []).push([x, y, S.lekeVar.r, S.lekeVar.y]); sahneCiz();
  });
  if (A === "t") alan.addEventListener("mousedown", async (e) => {
    if (e.button !== 0 || bosluk) return;
    const [x, y] = norm(e);
    const r = await cagir("pro_ornek", S.cur, S.fid, x, y);
    if (r.ok) guncelle(r);
  });
  // geri al / koruma / klon fırçaları
  if (A === "g" || A === "p" || A === "n" || A === "m" || A === "b" || A === "z") {
    let cizim = null;
    const im = h(`<div class="firca-imlec" style="display:none"></div>`); alan.append(im);
    alan.addEventListener("mousemove", (e) => {
      const r = alan.getBoundingClientRect(), d = S.firca;
      Object.assign(im.style, {display: "block", width: d + "px", height: d + "px", left: (e.clientX - r.left - d / 2) + "px", top: (e.clientY - r.top - d / 2) + "px"});
      if (cizim) {
        cizim.pts.push(norm(e)); const [x, y] = cizim.pts.at(-1); cizim.path.setAttribute("d", cizim.path.getAttribute("d") + ` L${x * 1000} ${y * 1000}`);
        if (A === "m" || A === "b" || A === "z") {   // şekillendir: fırçayı sürüklerken sonucu canlı göster
          cizim.path.style.opacity = 0.18;
          const c = cizim, pts = c.pts.length > 160 ? c.pts.filter((_, i) => i % Math.ceil(c.pts.length / 160) === 0 || i === c.pts.length - 1) : c.pts.slice();
          canliCalistir(() => api.sekil_onizle(S.cur, S.fid, {tur: A === "m" ? "it" : A === "b" ? "sis" : "kuc", pts, r: S.firca / 2 / c.w, guc: S.sGuc / 100}), (g) => { const im = sahneResmi(); if (im) im.src = g; });
        }
      }
    });
    alan.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || bosluk) return;
      if (A === "n" && e.altKey) { S.kSrc = norm(e); S.kOfs = null; bildir("Klon kaynağı seçildi"); panelCiz(); sahneCiz(); return; }
      if (A === "n" && !S.kSrc) { bildir("Önce Alt + tıklayarak kaynağı seçin"); return; }
      const svg = document.createElementNS(svgNS, "svg"); svg.setAttribute("viewBox", "0 0 1000 1000"); svg.setAttribute("preserveAspectRatio", "none");
      Object.assign(svg.style, {position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none"});
      const path = document.createElementNS(svgNS, "path"); const [x, y] = norm(e);
      path.setAttribute("d", `M${x * 1000} ${y * 1000}`);
      const rr = ic.getBoundingClientRect();
      path.setAttribute("stroke", A === "g" ? "rgba(255,190,80,.55)" : (A === "m" || A === "b" || A === "z") ? "rgba(255,120,200,.45)" : A === "n" ? "rgba(120,170,255,.5)" : "rgba(61,214,140,.55)");
      path.setAttribute("stroke-width", S.firca / rr.width * 1000); path.setAttribute("fill", "none"); path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
      svg.append(path); kat.append(svg);
      cizim = {pts: [[x, y]], path, w: rr.width};
    });
    alan.addEventListener("mouseup", async () => {
      if (!cizim) return;
      const c = cizim; cizim = null; canliIptal();
      if (A === "m" || A === "b" || A === "z") {
        const r = await cagir("sekil_firca", S.cur, S.fid, {tur: A === "m" ? "it" : A === "b" ? "sis" : "kuc", pts: c.pts, r: S.firca / 2 / c.w, guc: S.sGuc / 100});
        if (r.ok) guncelle(r);
        return;
      }
      if (A === "n") {
        if (!S.kOfs) S.kOfs = [S.kSrc[0] - c.pts[0][0], S.kSrc[1] - c.pts[0][1]];   // hizalı: kaynak–hedef farkı vuruşlar arasında sabit
        const k0 = [c.pts[0][0] + S.kOfs[0], c.pts[0][1] + S.kOfs[1]];
        const r = await cagir("klon_firca", S.cur, S.fid, {pts: c.pts, src: k0, r: S.firca / 2 / c.w, val: S.kVal / 100, hard: S.kHard / 100});
        if (r.ok) guncelle(r);
        return;
      }
      if (A === "p") {   // koruma: darbe sıraya alınır, Uygula'ya basınca hepsi birlikte işlenir
        (S.bKoru[S.cur] = S.bKoru[S.cur] || []).push({pts: c.pts, r: S.firca / 2 / c.w});
        sahneCiz(); return;
      }
      const r = await cagir("rotus_firca", S.cur, S.fid, {pts: c.pts, r: S.firca / 2 / c.w, val: A === "g" ? S.rVal / 100 : 1, tur: A === "g" ? "geri" : "koru", hard: 0.4});
      if (r.ok) guncelle(r);
    });
  }
  sh.append(h(`<div class="efsane"><span><span style="display:inline-block;width:10px;height:10px;border:2px solid var(--iyi);border-radius:5px"></span> Onarılan leke: ${(S.st.lekeler || []).length} · Geri al fırçası: ${fs[0]} · Koruma fırçası: ${fs[1]}</span></div>`));
}

function olcekTuval(sh, alan, ic, kat, norm) {
  const f = S.fmt[S.fid];
  const o = S.st.olcu || {};
  const mm = (v, ax) => (ax === "x" ? v / f.gen_mm : v / f.yuk_mm) * 100 + "%";
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", `0 0 ${f.gen_mm} ${f.yuk_mm}`); svg.setAttribute("preserveAspectRatio", "none");
  Object.assign(svg.style, {position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible"});
  const headT = f.chin_mm - (f.chin_mm - f.eye_mm) * 2.05;
  const lw = 0.18;
  let s = "";
  if (S.ayar.sablon_goster !== false) {
    // şablon: baş oval + omuz hattı
    const hh = f.chin_mm - headT, hw = hh * 0.74, cx = f.gen_mm / 2, cy = headT + hh / 2;
    s += `<ellipse cx="${cx}" cy="${cy}" rx="${hw / 2}" ry="${hh / 2}" fill="rgba(90,160,255,.10)" stroke="rgba(90,160,255,.85)" stroke-width="${lw}" stroke-dasharray="1 .6"/>`;
    const sy = f.chin_mm + hh * 0.22;
    s += `<path d="M${cx - hw * 1.25} ${f.yuk_mm} C ${cx - hw * 1.25} ${sy + 3}, ${cx - hw * 0.6} ${sy}, ${cx - hw * 0.28} ${f.chin_mm + 1.2} M${cx + hw * 1.25} ${f.yuk_mm} C ${cx + hw * 1.25} ${sy + 3}, ${cx + hw * 0.6} ${sy}, ${cx + hw * 0.28} ${f.chin_mm + 1.2}" fill="none" stroke="rgba(90,160,255,.7)" stroke-width="${lw}" stroke-dasharray="1 .6"/>`;
  }
  // kılavuzlar: göz hattı, çene, baş aralığı, orta
  s += `<line x1="0" x2="${f.gen_mm}" y1="${f.eye_mm}" y2="${f.eye_mm}" stroke="#5AA0FF" stroke-width="${lw}" stroke-dasharray=".8 .5"/>`;
  s += `<line x1="0" x2="${f.gen_mm}" y1="${f.chin_mm}" y2="${f.chin_mm}" stroke="#FF6B6B" stroke-width="${lw}" stroke-dasharray=".8 .5"/>`;
  s += `<rect x="0" width="${f.gen_mm}" y="${f.chin_mm - f.head_max}" height="${Math.max(0.1, f.head_max - f.head_min)}" fill="rgba(255,107,107,.10)" stroke="none"/>`;
  s += `<line x1="${f.gen_mm / 2}" x2="${f.gen_mm / 2}" y1="0" y2="${f.yuk_mm}" stroke="#5AA0FF" stroke-width="${lw * 0.8}" stroke-dasharray=".3 .5"/>`;
  if (o.tepe_mm != null) {
    s += `<line x1="${f.gen_mm * 0.25}" x2="${f.gen_mm * 0.75}" y1="${o.tepe_mm}" y2="${o.tepe_mm}" stroke="#3DD68C" stroke-width="${lw * 2}"/>`;
    s += `<line x1="${f.gen_mm * 0.3}" x2="${f.gen_mm * 0.7}" y1="${o.cene_mm}" y2="${o.cene_mm}" stroke="#3DD68C" stroke-width="${lw * 2}"/>`;
  }
  svg.innerHTML = s;
  kat.append(svg);
  // cetvel etiketleri
  kat.append(h(`<span class="etiket" style="left:calc(100% + 8px);top:${mm(f.eye_mm)};transform:translateY(-50%);background:#5AA0FF">Göz ${f.eye_mm} mm</span>`));
  kat.append(h(`<span class="etiket" style="left:calc(100% + 8px);top:${mm(f.chin_mm)};transform:translateY(-50%);background:#FF6B6B">Çene ${f.chin_mm} mm</span>`));
  if (o.bas_mm != null) kat.append(h(`<span class="etiket" style="right:calc(100% + 8px);left:auto;top:${mm((o.tepe_mm + o.cene_mm) / 2)};transform:translateY(-50%);background:var(--iyi);color:#0E1014">Baş ${o.bas_mm} mm</span>`));
  const ar = h(`<div class="araclar"><button class="arac" data-k="-">Küçült</button><button class="arac" data-k="+">Büyüt</button><button class="arac" data-k="sol">↺ Eğim</button><button class="arac" data-k="sag">↻ Eğim</button><button class="arac secili" data-k="tasi">Sürükle: taşı</button><span class="arac-ayrac"></span><button class="arac" data-k="sifir">Sıfırla</button></div>`);
  $$(".arac", ar).forEach(b => b.onclick = () => {
    const g = S.st.geom;
    ({"-": () => geomDegis({zoom: +(g.zoom * 0.99).toFixed(4)}), "+": () => geomDegis({zoom: +(g.zoom * 1.01).toFixed(4)}),
      "sol": () => geomDegis({rot: +(g.rot - 0.5).toFixed(2)}), "sag": () => geomDegis({rot: +(g.rot + 0.5).toFixed(2)}),
      "sifir": async () => { const r = await cagir("reset_geom", S.cur, S.fid); if (r.ok) { S.st = r; ciz(); } }}[b.dataset.k] || (() => {}))();
  });
  sh.append(ar);
  sh.append(h(`<div class="efsane"><span>Sürükle: taşı · Tekerlek: ölçek · Ok tuşları: 0,1 mm · [ ]: eğim · Ctrl+tekerlek: ekran yakınlığı</span></div>`));
  let sur = null;
  const surBitir = () => {
    if (!sur) return;
    const x = sur; sur = null;
    ic.querySelector("img")?.style && (ic.querySelector("img").style.cursor = "");
    if (x.nx != null) geomDegis({dx: +x.nx.toFixed(2), dy: +x.ny.toFixed(2)});
  };
  alan.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || bosluk) return;
    const r = ic.getBoundingClientRect();
    sur = {x: e.clientX, y: e.clientY, dx: S.st.geom.dx, dy: S.st.geom.dy, k: f.gen_mm / r.width, id: e.pointerId};
    try { alan.setPointerCapture(e.pointerId); } catch (_) {}   // fare alandan çıksa bile bırakma yakalanır
  });
  alan.addEventListener("pointermove", (e) => {
    if (!sur) return;
    if (e.buttons === 0) { surBitir(); return; }   // düğme zaten bırakılmışsa sürüklemeyi bitir
    const nx = sur.dx + (e.clientX - sur.x) * sur.k, ny = sur.dy + (e.clientY - sur.y) * sur.k;
    ic.querySelector("img").style.transform = `translate(${(nx - S.st.geom.dx) / f.gen_mm * 100}%, ${(ny - S.st.geom.dy) / f.yuk_mm * 100}%)`;
    sur.nx = nx; sur.ny = ny;
  });
  alan.addEventListener("pointerup", surBitir);
  alan.addEventListener("pointercancel", surBitir);
  alan.addEventListener("lostpointercapture", surBitir);
}
let geomT = null, geomBekleyen = {};
// Canlı önizleme: istekler üst üste binmez, her zaman en son değer işlenir; eski yanıtlar atılır
const CANLI = {busy: false, bekle: null, jeton: 0};
async function canliCalistir(istek, uygula) {
  const jeton = CANLI.jeton; CANLI.bekle = {istek, uygula, jeton};
  if (CANLI.busy) return;
  CANLI.busy = true;
  try {
    while (CANLI.bekle) {
      const b = CANLI.bekle; CANLI.bekle = null;
      const r = await b.istek();
      if (r && r.ok && r.gorsel && b.jeton === CANLI.jeton) b.uygula(r.gorsel);
    }
  } finally { CANLI.busy = false; }
}
const canliIptal = () => { CANLI.jeton++; CANLI.bekle = null; };
const sahneCanli = (g) => { if (S.adim === 1 && S.gorunum !== "sonuc") return; const im = sahneResmi(); if (im) im.src = g; };
const canliBg = (d) => canliCalistir(() => api.bg_onizle(S.cur, S.fid, d), sahneCanli);
const canliMatte = (d) => canliCalistir(() => api.matte_onizle(S.cur, S.fid, d), sahneCanli);
// Işık/renk çubukları: sürüklerken anlık (tarayıcıda yaklaşık süzgeç), bırakınca motor tam hesaplar
const TON = {};
function tonCanli(k, v) {
  const r = S.st.rotus || {}, ot = (S.st.oto && S.st.oto.etkin) || [0, 0, 0];
  const y = Object.assign({sicaklik: r.sicaklik || 0, pozlama: r.pozlama || 0, kontrast: r.kontrast || 0, oto0: ot[0], oto1: ot[1], oto2: ot[2]}, TON, {[k]: v});
  Object.assign(TON, {[k]: v});
  let svg = document.getElementById("tonSvg");
  if (!svg) { document.body.insertAdjacentHTML("beforeend", `<svg id="tonSvg" width="0" height="0" style="position:absolute"><filter id="tonF" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR id="tonR" type="table" tableValues="0 1"/><feFuncG id="tonG" type="table" tableValues="0 1"/><feFuncB id="tonB" type="table" tableValues="0 1"/></feComponentTransfer></filter></svg>`); }
  const gain = (yeni, eski, kat) => (1 + kat * yeni / 100) / (1 + kat * eski / 100);
  const gp = Math.pow(2, (y.pozlama - (r.pozlama || 0)) / 100), gs = (y.sicaklik - (r.sicaklik || 0)) / 100;
  const dc = (y.kontrast - (r.kontrast || 0)) / 100;
  const tablo = (g) => { const a = []; for (let i = 0; i <= 64; i++) { let x = Math.min(1, i / 64 * g); if (dc) { const sm = x * x * (3 - 2 * x); x = Math.min(1, Math.max(0, x + (sm - x) * dc * 1.5)); } a.push(x.toFixed(4)); } return a.join(" "); };
  const oto = (i) => (1 + y["oto" + i] / 100) / (1 + ot[i] / 100);
  document.getElementById("tonR").setAttribute("tableValues", tablo(gp * oto(0) * (1 + 0.08 * (y.sicaklik / 100)) / (1 + 0.08 * ((r.sicaklik || 0) / 100))));
  document.getElementById("tonG").setAttribute("tableValues", tablo(gp * oto(1)));
  document.getElementById("tonB").setAttribute("tableValues", tablo(gp * oto(2) * (1 - 0.08 * (y.sicaklik / 100)) / (1 - 0.08 * ((r.sicaklik || 0) / 100))));
  const im = sahneResmi(); if (im) im.style.filter = "url(#tonF)";
}
const canliRotus = (d) => canliCalistir(() => api.rotus_onizle(S.cur, S.fid, {...(S.st?.rotus || {}), ...d}), sahneCanli);
const sahneResmi = () => document.querySelector("#sahne .tuval-ic > img");
function geomAnlik(d) {
  Object.assign(S.st.geom, d); Object.assign(geomBekleyen, d);
  const gonder = Object.assign({}, geomBekleyen);
  canliCalistir(() => api.geom_onizle(S.cur, S.fid, gonder), (g) => { const im = sahneResmi(); if (im) im.src = g; });
}
function geomDegis(d) {
  canliIptal();
  Object.assign(S.st.geom, d); Object.assign(geomBekleyen, d);
  clearTimeout(geomT);
  geomT = setTimeout(async () => {
    const g = geomBekleyen; geomBekleyen = {};
    while (CANLI.busy) await new Promise(res => setTimeout(res, 15));   // süren canlı önizleme bitsin, son değer en sonda işlensin
    const r = await api.set_geom(S.cur, S.fid, g);
    if (r.ok) { S.st = r; durumGuncelle(); sahneCiz(); panelCiz(); siraCiz(); }
  }, 90);
  panelCiz();
}

// ------------------------------------------------------------------ baskı
async function sayfaHazirla() {
  const r = await cagir("sheet", S.cur, S.fid, S.bilgi.adet);
  if (r.ok) { S.sayfa = r; sahneCiz(); }
}
function baskiCiz(sh) {
  if (!S.sayfa) { sh.append(h(`<div class="bos">Baskı sayfası hazırlanıyor…</div>`)); return; }
  sh.append(h(`<div class="sayfa-on"><img src="${S.sayfa.sayfa}" alt="10x15 baskı önizlemesi"><div style="display:flex;flex-direction:column;gap:10px;align-items:center"><img src="${S.sayfa.tekli}" style="max-height:260px;max-width:200px;box-shadow:0 8px 24px rgba(0,0,0,.4)"><span class="not">Tekli · ${esc(S.fmt[S.fid].ad)} · 300 DPI</span><button class="btn kucuk" id="tamBoy">Gerçek boyutlu önizleme</button></div></div>`));
  const tb = $("#tamBoy", sh); if (tb) tb.onclick = () => { const px = 100 / 25.4 * 96; modal("Gerçek boyutlu önizleme (10×15 cm)", h(`<div class="modal-ic"><div class="not">Ekranınızda yaklaşık gerçek ölçüdedir (96 DPI varsayımıyla). Cetvelle ekranı ölçerek kontrol edebilirsiniz.</div><div style="overflow:auto;max-height:70vh;text-align:center"><img src="${S.sayfa.sayfa}" style="width:${px}px;background:#fff;box-shadow:0 4px 20px rgba(0,0,0,.4)"></div></div>`), true); };
}

// ------------------------------------------------------------------ panel
function kaydirici(ad, etiket, deger, min, max, adim, birim, degisti, bilgi = "", anlik = null) {
  const e = h(`<div class="kaydirici" title="${esc(bilgi)}"><div class="ust-s"><label for="k_${ad}">${etiket}</label><span class="deger">${deger}${birim}</span></div><div class="cubuk"><button type="button" class="ok" aria-label="Azalt">◄</button><input id="k_${ad}" type="range" min="${min}" max="${max}" step="${adim}" value="${deger}"><button type="button" class="ok" aria-label="Artır">►</button></div></div>`);
  const inp = $("input", e), [sol, sag] = $$("button.ok", e);
  const nd = (adim + "").includes(".") ? (adim + "").split(".")[1].length : 0;
  inp.oninput = () => { $(".deger", e).textContent = inp.value + birim; if (anlik) anlik(+inp.value); };   // anlik: çubuk sürüklenirken canlı etki
  inp.onchange = async () => { if (anlik) { canliIptal(); while (CANLI.busy) await new Promise(res => setTimeout(res, 15)); } degisti(+inp.value); };
  // ok düğmeleri: tek tık = bir adım, basılı tutunca tekrar, Shift = 10 adım; art arda basışlar tek işleme birleşir
  let bekle = null;
  const git = (yon, ev) => {
    const kat = ev && ev.shiftKey ? 10 : 1;
    let v = +inp.value + yon * adim * kat;
    v = Math.min(+max, Math.max(+min, +v.toFixed(nd)));
    inp.value = v; $(".deger", e).textContent = inp.value + birim; if (anlik) anlik(+inp.value);
    clearTimeout(bekle); bekle = setTimeout(() => degisti(+inp.value), 350);
  };
  [[sol, -1], [sag, 1]].forEach(([b, yon]) => {
    let t1 = null, t2 = null;
    const dur = () => { clearTimeout(t1); clearInterval(t2); };
    b.onpointerdown = (ev) => { ev.preventDefault(); git(yon, ev); t1 = setTimeout(() => { t2 = setInterval(() => git(yon, ev), 70); }, 400); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = dur;
    b.onkeydown = (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); git(yon, ev); } };
  });
  return e;
}
// Açılır/kapanır bölüm (Camera Raw gibi). Durum hatırlanır; varsayılan: yalnızca iş başındaki bölümler açık.
const ACIK_VARSAYILAN = new Set(["HAZIRLIK · RÖTUŞ ALANI", "BİLGİLER", "YAPAY ZEKA MODELİ", "KONTROL EDİLMESİ GEREKENLER", "LEKE VE SİVİLCE · LaMa", "STANDART", "İNCE AYAR", "UYGUNLUK RAPORU", "KAĞIT", "KAYIT", "YAZICI", "ONAY", "HIZLI ÖN KONTROL", "KADRAJ KONTROLÜ", "OTOMATİK", "FON"]);
function panelDurum(ad, yeni) {
  let m = {};
  try { m = JSON.parse(localStorage.getItem("hm_paneller") || "{}"); } catch (e) {}
  if (yeni === undefined) return ad in m ? m[ad] : ACIK_VARSAYILAN.has(ad);
  m[ad] = yeni; try { localStorage.setItem("hm_paneller", JSON.stringify(m)); } catch (e) {}
  return yeni;
}
function bolum(baslik, sag = "") {
  const e = h(`<section class="bolum"><h3 class="bolum-bas" role="button" tabindex="0" aria-expanded="true"><span class="ok-ic">▾</span><span class="bolum-ad">${baslik}</span><span class="bolum-sag">${sag}</span></h3></section>`);
  const bas = $("h3", e);
  const uygula = () => { const ac = panelDurum(baslik); e.classList.toggle("kapali", !ac); bas.setAttribute("aria-expanded", ac); $(".ok-ic", e).textContent = ac ? "▾" : "▸"; };
  uygula();
  bas.onclick = (ev) => { if (ev.target.closest("a")) return; panelDurum(baslik, !panelDurum(baslik)); uygula(); };
  bas.onkeydown = (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); bas.click(); } };
  return e;
}
function secim(ad, etiket, deger, degisti, bilgi = "") {
  const e = h(`<label class="secim" title="${esc(bilgi)}">${etiket}<input type="checkbox" ${deger ? "checked" : ""}></label>`);
  $("input", e).onchange = (ev) => degisti(ev.target.checked);
  return e;
}

function panelCiz() {
  const p = $("#panel"); p.innerHTML = "";
  if (S.adim === 0) return panelBaslangic(p);
  if (S.adim === 1) return panelArkaplan(p);
  if (S.adim === 2) return panelRotus(p);
  if (S.adim === 3) return panelOlcek(p);
  if (S.adim === 4) return panelBaski(p);
}

function uygunlukListe(liste) {
  const ul = h(`<ul class="uyg"></ul>`);
  (liste || []).forEach(c => ul.append(h(`<li><span class="d ${c.durum}">${c.durum === "ok" ? "✓" : "!"}</span><span class="a">${esc(c.ad)}</span><span class="v">${esc(c.deger)}</span></li>`)));
  return ul;
}
function uygunlukOzet(liste) {
  const bad = (liste || []).filter(c => c.durum === "bad").length, warn = (liste || []).filter(c => c.durum === "warn").length;
  const renk = bad ? "var(--kotu)" : warn ? "var(--uyari)" : "var(--iyi)";
  const yazi = bad ? `${bad} sorun var` : warn ? `Uygun · ${warn} uyarı` : "Uygun";
  return h(`<div class="ozet"><span class="b" style="background:${renk}">${bad ? "!" : "✓"}</span><div><div style="font-weight:700">${yazi}</div><div class="not">${(liste || []).length} kontrol</div></div></div>`);
}

function panelBaslangic(p) {
  const f = S.fmt[S.fid];
  const b = bolum("BİLGİLER");
  b.append(h(`<div class="alan"><label for="mAd">Müşteri adı (isteğe bağlı)</label><input type="text" id="mAd" value="${esc(S.bilgi.musteri)}" placeholder="Ad Soyad"></div>`));
  b.append(h(`<div class="alan"><label for="mNo">Arşiv numarası</label><input type="text" id="mNo" value="${esc(S.bilgi.no)}"></div>`));
  const ad = h(`<div class="alan"><label>Tür ve adet</label><div class="satir"><span class="cip secili" style="display:inline-flex;align-items:center">${esc(f.ad)}</span><div class="seg" id="adetSeg"></div></div></div>`);
  f.adetler.forEach(n => { const k = h(`<button class="${S.bilgi.adet === n ? "secili" : ""}">${n} adet</button>`); k.onclick = () => { S.bilgi.adet = n; panelCiz(); }; $("#adetSeg", ad).append(k); });
  b.append(ad);
  b.append(h(`<div class="not">Dosya adı: <b id="dAd"></b></div>`));
  p.append(b);
  const guncelAd = () => { const m = $("#mAd").value.trim(); S.bilgi.musteri = m; S.bilgi.no = $("#mNo").value.trim(); S.bilgi._oto = false;
    $("#dAd").textContent = `${S.bilgi.no || "?"} ${S.bilgi.adet}_${f.kisa}${m ? "_" + m : ""}_….jpg`; };
  $("#mAd").oninput = guncelAd; $("#mNo").oninput = guncelAd;
  $("#mAd").onchange = async () => {
    const ad = $("#mAd").value.trim(); if (!ad || !S.cur) return;
    const r = await api.musteri_ayar(S.cur, S.fid, ad, false);
    if (r && r.bulundu) bildir(`${ad} için önceki ayarlar bulundu`, false, {ad: "Uygula", fn: async () => { const x = await cagir("musteri_ayar", S.cur, S.fid, ad, true); if (x.ok && x.bulundu) { S.st = x; isBul(S.cur).rotuslu = true; ciz(); bildir("Önceki rötuş, fon ve saç ayarları uygulandı"); } }});
  };
  if (S.isler.length > 1) {
    const tb = h(`<div class="satir"><button class="btn kucuk genis">Sıradaki tüm fotoğrafları otomatik işle (toplu)</button></div>`);
    $("button", tb).onclick = async () => {
      const ids = S.isler.filter(x => !x.rotuslu).map(x => x.id);
      const r = await cagir("toplu_isle", ids, S.fid);
      if (!r.ok) return;
      r.sonuc.forEach(o => { const j = isBul(o.id); if (!j) return; if (o.ok) { j.analizli = j.maskeli = j.rotuslu = true; j.durum = o.sorun ? "kotu" : "iyi"; j.not = o.sorun ? `${o.sorun} sorun` : "İşlendi"; } else { j.durum = "kotu"; j.not = "Hata"; } });
      siraCiz(); bildir(`Toplu işlem bitti: ${r.sonuc.filter(o => o.ok && !o.sorun).length} uygun, ${r.sonuc.filter(o => !o.ok || o.sorun).length} kontrol gerekli`);
    };
    p.append(tb);
  }
  setTimeout(() => { const m = S.bilgi.musteri; $("#dAd").textContent = `${S.bilgi.no || "?"} ${S.bilgi.adet}_${f.kisa}${m ? "_" + m : ""}_….jpg`; });
  if (S.st?.uygunluk) {
    const k = bolum("HIZLI ÖN KONTROL");
    k.append(uygunlukOzet(S.st.uygunluk));
    k.append(h(`<div class="not">Sorun varsa müşteri hâlâ buradayken yeniden çekebilirsiniz.</div>`));
    k.append(uygunlukListe(S.st.uygunluk.filter(c => ["Tek yüz", "Gözler açık", "Ağız kapalı", "Baş dönüklüğü", "Gözlük", "Işık dengesi", "Netlik"].includes(c.ad))));
    p.append(k);
  }
  const kd = S.st?.kadraj;
  if (kd && kd.sorun) {
    const yon = {alt: "alt", ust: "üst", sol: "sol", sag: "sağ"};
    const eks = Object.entries(kd.eksik).filter(([, v]) => v > 0.02).map(([k]) => yon[k]);
    const kb = bolum("KADRAJ KONTROLÜ");
    kb.append(h(`<div class="uyari-kutu"><b>Fotoğraf bu ebat için yetersiz olabilir.</b>${eks.length ? `<div>${eks.join(", ")} tarafta fotoğraf kadrajı karşılamıyor; program eksik yeri otomatik tamamlayacak.</div>` : ""}${kd.buyutme > 1.2 ? `<div>Çözünürlük düşük: fotoğraf %${Math.round((kd.buyutme - 1) * 100)} büyütülerek basılacak, keskinlik azalabilir.</div>` : ""}</div>`));
    const bt = h(`<div class="satir" style="flex-wrap:wrap;gap:6px"><button class="btn kucuk ana" id="kdYak" title="Ölçeklemede olabildiğince yakınlaştır — Baş ölçüsü sınırını aşmadan fotoğrafı büyütüp eksik kenarları kapatmaya çalışır">Yakınlaştır</button><button class="btn kucuk" id="kdDev" title="Yine de devam et — Eksik yerler olduğu gibi tamamlanır">Yine de devam</button><button class="btn kucuk" id="kdCik" title="Bastırma — Bu fotoğrafı sıradan çıkarır">Bu fotoğrafı çıkar</button></div>`);
    $("#kdYak", bt).onclick = async () => { const r = await cagir("kadraj_doldur", S.cur, S.fid); if (r.ok) { S.st = {...S.st, ...r}; bildir(r.doldur.tamam ? "Eksik kenarlar kapatıldı" : "Baş ölçüsü sınırına kadar yakınlaştırıldı; bir kısım eksik kaldı"); ciz(); } };
    $("#kdDev", bt).onclick = () => { S.st.kadraj = {...kd, sorun: false}; ciz(); };
    $("#kdCik", bt).onclick = async () => { const j = isBul(S.cur); await api.remove_job(j.id); S.isler = S.isler.filter(x => x !== j); S.cur = null; S.st = null; S.adim = 0; ciz(); bildir("Fotoğraf listeden çıkarıldı"); };
    kb.append(bt); p.prepend(kb);
  }
  const o = bolum("OTOMATİK");
  o.append(secim("hm", "Hızlı mod (sorun yoksa tüm adımlar otomatik)", S.ayar.hizli_mod, async v => { S.ayar.hizli_mod = v; await api.update_settings({hizli_mod: v}); }));
  p.append(o);
}

function panelArkaplan(p) {
  const st = S.st, m = st.matte, f = S.fmt[S.fid];
  const b1 = bolum("YAPAY ZEKA MODELİ");
  const ML = (S.modeller || []).filter(x => x.var && !x.kapali && x.key !== "vitmatte");
  const modeller = [["auto", "Otomatik (en kaliteli)"], ...(ML.length ? ML : [{key: "birefnet", ad: "BiRefNet Portre"}, {key: "isnet", ad: "ISNet"}, {key: "u2net", ad: "U²-Net"}]).map(x => [x.key, x.ad + (x.ticari === false ? " · ticari değil" : "")])];
  const sel = h(`<select aria-label="Model"></select>`);
  modeller.forEach(([k, a]) => sel.append(h(`<option value="${k}" ${(m.model || "auto") === k ? "selected" : ""}>${a}</option>`)));
  sel.onchange = async () => { const r = await cagir("matte", S.cur, S.fid, {model: sel.value}, true); if (r.ok) { S.st = r; ciz(); } };
  b1.append(sel);
  const lab = h(`<button class="btn kucuk genis ana">Model Laboratuvarı · modelleri karşılaştır…</button>`);
  lab.onclick = modelLab;
  const mdk = h(`<button class="btn kucuk genis" title="Saç ve kenarı fırçayla elle düzeltin: her dokunuş anında görünür, otomatik işlem yoktur">✎ Manuel dekupe · saç düzenle${st.manuel_var && st.manuel_var[1] ? " ●" : ""}</button>`);
  mdk.onclick = () => manuelAc("dekupe");
  if (S.st.ps_hazir) b1.append(h(`<div class="uyari-kutu"><b>Photoshop sonucu kullanılıyor</b>Bu fotoğrafta arka plan ayarları uygulanmaz. Değiştirmek için Rötuş ekranındaki "Photoshop sonucunu kaldır"a basın.</div>`));
  b1.append(lab, mdk);
  if ((S.modeller || []).some(x => x.key === "vitmatte" && x.var && !x.kapali))
    b1.append(secim("vm", "ViTMatte ile kenar rafine et (ticari değil)", !!m.vitmatte, async v => { const r = await cagir("matte", S.cur, S.fid, {vitmatte: v}, true); if (r.ok) { S.st = r; ciz(); } }, "Saç kenarındaki belirsiz bandı ince ayarlar; yavaştır"));
  b1.append(h(`<div class="not">Kullanılan: <b>${esc(((S.modeller || []).find(x => x.key === st.model) || {}).ad || st.model)}</b> · ${esc(st.donanim)}</div>`));
  const yb = h(`<div class="satir"><button class="btn kucuk genis" id="bYen">Yeniden hesapla</button><button class="btn kucuk genis" id="bGeri">Son düzeltmeyi geri al</button></div>`);
  $("#bYen", yb).onclick = async () => { const r = await cagir("matte", S.cur, S.fid, null, true); if (r.ok) { S.st = r; ciz(); } };
  $("#bGeri", yb).onclick = geriAl;
  $("#bGeri", yb).disabled = !st.duzeltme_sayisi;
  b1.append(yb);
  p.append(b1);
  if ((st.supheli || []).length) {
    const b = bolum("KONTROL EDİLMESİ GEREKENLER");
    b.append(h(`<div class="not">Sarı kesikli alanlara bakın. Hatalı yerde <b>＋ Kişiye ekle</b> veya <b>− Fon say</b> ile tıklayın; ince ayar için fırçayı kullanın.</div>`));
    st.supheli.forEach(x => b.append(h(`<div class="satir" style="font-size:13px"><span style="color:var(--uyari)">▲</span>${esc(x.ad)}</div>`)));
    p.append(b);
  }
  const bh = bolum("SAÇ TİPİ");
  const modlar = {otomatik: "Otomatik", kivircik: "Kıvırcık / çok saçlı", dalgali: "Dalgalı", duz: "Düz / ince saç", az: "Kısa / az saç / kel", ortulu: "Örtülü (başörtüsü, şapka)"};
  const hs = h(`<select aria-label="Saç tipi">${Object.entries(modlar).map(([k, v]) => `<option value="${k}" ${m.sac_modu === k ? "selected" : ""}>${v}</option>`).join("")}</select>`);
  hs.onchange = async () => { const r = await cagir("sac_modu", S.cur, S.fid, hs.value); if (r.ok) { S.st = r; sahneCiz(); panelCiz(); } };
  bh.append(hs);
  const yk2 = h(`<div class="satir"><button class="btn kucuk genis">Saça yakınlaş (kenarı fırçayla düzelt)</button></div>`);
  $("button", yk2).onclick = () => { V.zoom = 3; V.panX = 0; V.panY = 260; sahneCiz(); };
  bh.append(yk2);
  bh.append(h(`<div class="not">Saç tipi, kenar ince ayarlarını o saç yapısına göre hazırlar. Sonra aşağıdan değiştirebilirsiniz.</div>`));
  p.append(bh);
  const b2 = bolum("KENAR İNCE AYARI", `<a id="oner">Önerilene dön</a>`);
  const manl = (k) => (v) => canliMatte({[k]: v});
  const mset = (k) => async (v) => { const r = await cagir("set_matte", S.cur, S.fid, {[k]: v}); if (r.ok) { S.st = r; sahneCiz(); } };
  b2.append(kaydirici("fa", "Gri hale temizliği", m.fon_ayikla, 0, 100, 1, "", mset("fon_ayikla"), "Saç kenarında kalan eski fon rengini temizler", manl("fon_ayikla")));
  b2.append(kaydirici("sd", "Saç detayı", m.sac_detay, 0, 100, 1, "", mset("sac_detay"), "", manl("sac_detay")));
  b2.append(kaydirici("yu", "Kenar yumuşaklığı", m.yumusaklik, 0, 100, 1, "", mset("yumusaklik"), "", manl("yumusaklik")));
  b2.append(kaydirici("da", "Kenar daraltma", m.daraltma, 0, 4, 1, " px", mset("daraltma"), "", manl("daraltma")));
  b2.append(kaydirici("ta", "Renk taşması temizleme", m.tasma, 0, 100, 1, "", mset("tasma"), "", manl("tasma")));
  b2.append(kaydirici("st", "Uçuşan saç temizleme", m.sac_temizle, 0, 100, 1, "", mset("sac_temizle"), "Fona taşan tek tek saç tellerini siler", manl("sac_temizle")));
  b2.append(kaydirici("fb", "Fırça boyutu", S.firca, 6, 160, 1, " px", v => { S.firca = v; }));
  p.append(b2);
  $("#oner", b2).onclick = async () => { const d = S.init.varsayilanlar.matte; const r = await cagir("set_matte", S.cur, S.fid, {...d, model: m.model}); if (r.ok) { S.st = r; ciz(); } };
  p.append(fonPaneli(f));
}

function fonPaneli(f) {
  const bg = S.st.bg;
  const b = bolum("FON");
  const tip = bg.tip === "auto" ? (f.fon === "original" ? "original" : "solid") : bg.tip;
  const set = async (d) => { const r = await cagir("set_bg", S.cur, S.fid, d); if (r.ok) { S.st = r; sahneCiz(); panelCiz(); } };
  if (f.grup !== "vesikalik") {
    b.append(h(`<div class="not">${f.grup === "biyometrik" ? "Biyometrikte" : "Vizede"} fon kurala göre: <b>${f.fon === "lightgray" ? "açık gri" : "beyaz"}</b>.</div>`));
    const s = h(`<div class="seg"><button data-r="#FFFFFF">Beyaz</button><button data-r="#EEEEEE">Açık gri</button><button data-r="#F6F4EF">Kırık beyaz</button></div>`);
    $$("button", s).forEach(k => { k.classList.toggle("secili", (bg.tip === "auto" && k.dataset.r === (f.fon === "lightgray" ? "#EEEEEE" : "#FFFFFF")) || (bg.tip === "solid" && bg.renk === k.dataset.r)); k.onclick = () => set({tip: "solid", renk: k.dataset.r}); });
    b.append(s);
    return b;
  }
  const seg = h(`<div class="seg"><button data-t="original">Orijinal fon</button><button data-t="gradient">Degrade</button><button data-t="solid">Düz renk</button></div>`);
  $$("button", seg).forEach(k => { k.classList.toggle("secili", tip === k.dataset.t); k.onclick = () => set({tip: k.dataset.t}); });
  b.append(seg);
  if (tip === "original") {
    b.append(h(`<div class="not">Kişi kesilmez; stüdyo fonu korunur.</div>`));
    b.append(kaydirici("fa2", "Fonu aydınlat", bg.fon_aydinlat, 0, 100, 1, "", v => set({fon_aydinlat: v}), "", v => canliBg({fon_aydinlat: v})));
    b.append(kaydirici("ft", "Fon lekelerini temizle", bg.fon_temizle, 0, 100, 1, "", v => set({fon_temizle: v}), "", v => canliBg({fon_temizle: v})));
  } else if (tip === "gradient") {
    const g = h(`<div class="fonlar"></div>`);
    S.init.degradeler.forEach(d => { const k = h(`<button class="fon ${+bg.degrade === d.no ? "secili" : ""}" title="${d.no}. ${esc(d.ad)}" style="background-image:url(assets/degrade_${d.no}.png)"><span>${d.no}</span></button>`); k.onclick = () => set({degrade: d.no, ic: null, dis: null}); g.append(k); });
    b.append(g);
    const cur = S.init.degradeler.find(d => d.no === +bg.degrade) || S.init.degradeler[0];
    b.append(h(`<div class="not"><b>${cur.no}. ${esc(cur.ad)}</b></div>`));
    b.append(kaydirici("mx", "Işık merkezi (yatay)", Math.round(bg.merkez_x * 100), 0, 100, 1, "%", v => set({merkez_x: v / 100}), "", v => canliBg({merkez_x: v / 100})));
    b.append(kaydirici("my", "Işık merkezi (dikey)", Math.round(bg.merkez_y * 100), 0, 100, 1, "%", v => set({merkez_y: v / 100}), "", v => canliBg({merkez_y: v / 100})));
    b.append(kaydirici("ya", "Yayılma", Math.round(bg.yayilma * 100), 20, 150, 1, "%", v => set({yayilma: v / 100}), "", v => canliBg({yayilma: v / 100})));
    b.append(kaydirici("se", "Kenar koyuluğu (sertlik)", Math.round(bg.sertlik * 10) / 10, 0.5, 3, 0.1, "", v => set({sertlik: v}), "", v => canliBg({sertlik: v})));
    const rk = h(`<div class="satir"><div class="alan" style="flex:1"><label>İç renk</label><input type="color" class="renk-sec" value="${bg.ic || cur.ic}"></div><div class="alan" style="flex:1"><label>Dış renk</label><input type="color" class="renk-sec" value="${bg.dis || cur.dis}"></div></div>`);
    const [ri, rd] = $$("input", rk);
    ri.onchange = () => set({ic: ri.value}); rd.onchange = () => set({dis: rd.value});
    const tk = h(`<button type="button" class="takas" title="İç ve dış rengi değiştir" aria-label="İç ve dış rengi değiştir">⇄</button>`);
    tk.onclick = () => { const a = ri.value; ri.value = rd.value; rd.value = a; set({ic: ri.value, dis: rd.value}); };
    rk.insertBefore(tk, rk.children[1]);
    b.append(rk);
  } else {
    const rk = h(`<div class="satir"><input type="color" class="renk-sec" value="${bg.renk || "#FFFFFF"}" aria-label="Fon rengi"></div>`);
    $("input", rk).onchange = (e) => set({tip: "solid", renk: e.target.value});
    b.append(rk);
  }
  return b;
}

const YOGUNLUK = {
  hafif: {ad: "Hafif", ip: "Doğala yakın: az yumuşatma, doku korunur", d: {leke: 40, yumusatma: 12, doku: 80, parlama: 25, gozalti: 8}},
  orta: {ad: "Orta", ip: "Varsayılan, çoğu fotoğraf için", d: {leke: 55, yumusatma: 25, doku: 70, parlama: 40, gozalti: 15}},
  guclu: {ad: "Güçlü", ip: "Belirgin yumuşatma (vesikalık için)", d: {leke: 70, yumusatma: 45, doku: 60, parlama: 55, gozalti: 25}},
};
function yogunlukDurum(r) {
  for (const [k, v] of Object.entries(YOGUNLUK)) if (Object.entries(v.d).every(([a, b]) => r[a] === b)) return k;
  return "ozel";
}
function panelRotus(p) {
  if (S.hazirlik) return panelHazirlik(p);
  const r = S.st.rotus, f = S.fmt[S.fid];
  const set = (k) => async (v) => { const x = await rotusUygula({[k]: v}); delete TON[k]; if (x.ok) { S.st.gorsel_once = S.st.gorsel_once; sahneCiz(); panelCiz(); } };
  const pr = h(`<section class="bolum"></section>`);
  if (S.st.ps_hazir) pr.append(h(`<div class="uyari-kutu"><b>Photoshop sonucu kullanılıyor</b>Bu fotoğrafta rötuş ayarları uygulanmaz. Değiştirmek için alttaki "Photoshop sonucunu kaldır"a basın.</div>`));
  const as_ = S.st.asiri;
  if (as_ && as_.durum !== "ok") pr.append(h(`<div class="uyari-kutu ${as_.durum === "bad" ? "kotu" : ""}"><b>${as_.durum === "bad" ? "Rötuş çok fazla" : "Rötuş belirgin"}</b>${esc(as_.metin)}</div>`));
  const yg = yogunlukDurum(r);
  const ygK = h(`<div class="alan"><label>Rötuş yoğunluğu</label><div class="seg" id="yog">${Object.entries(YOGUNLUK).map(([k, v]) => `<button data-y="${k}" class="${yg === k ? "secili" : ""}" title="${esc(v.ip)}">${v.ad}</button>`).join("")}</div>${yg === "ozel" ? `<div class="not" style="margin-top:4px">Özel ayar kullanılıyor (aşağıdaki sürgüler değiştirilmiş)</div>` : ""}</div>`);
  $$("#yog button", ygK).forEach(b => b.onclick = async () => { const x = await rotusUygula({...YOGUNLUK[b.dataset.y].d}); if (x.ok) { sahneCiz(); panelCiz(); } });
  pr.append(ygK);
  const mrt = h(`<button class="btn genis ana manuel-buyuk" title="Photoshop benzeri klon damgası, yama, iyileştirme, parlama gider ve daha fazlası: her vuruş anında etki eder"><span style="font-size:22px">✎</span><span style="display:flex;flex-direction:column;align-items:flex-start;line-height:1.2"><b style="font-size:15px">Manuel rötuş ekranı</b><small style="font-weight:500;opacity:.85">Photoshop benzeri araçlar${S.st.manuel_var && S.st.manuel_var[0] ? " · düzenleme var ●" : ""}</small></span></button>`);
  mrt.onclick = () => manuelAc("rotus");
  pr.append(mrt);
  const ab_ = h(`<button class="btn kucuk genis" style="margin-top:6px" title="Rötuşun çalışacağı alanı fırça veya serbest seçimle düzenleyin">Rötuş alanını düzenle${S.st.alan_sayisi ? ` (${S.st.alan_sayisi})` : ""}</button>`);
  ab_.onclick = hazirlikAc;
  pr.append(ab_);
  p.append(pr);
  const l = bolum("LEKE VE SİVİLCE · LaMa");
  l.append(kaydirici("le", "Hassasiyet (0 = kapalı)", r.leke, 0, 100, 1, "", set("leke")));
  l.append(h(`<div class="not">${(S.st.lekeler || []).length} leke bulundu. <b>Leke fırçası</b> ile tıklayarak ekleyin veya bulunanı geri alın.</div>`));
  l.append(kaydirici("go", "Gözlük yansıması temizleme", r.gozluk, 0, 100, 1, "", set("gozluk"), "Camdaki flaş parlaması ve renkli yansımayı onarır"));
  p.append(l);
  const c = bolum("CİLT");
  c.append(kaydirici("yu2", "Yumuşatma", r.yumusatma, 0, 100, 1, "", set("yumusatma")));
  c.append(kaydirici("do", "Doku koruma", r.doku, 0, 100, 1, "", set("doku")));
  c.append(kaydirici("pa", "Parlama azaltma", r.parlama, 0, 100, 1, "", set("parlama")));
  c.append(kaydirici("ga", "Göz altı aydınlatma", r.gozalti, 0, 100, 1, "", set("gozalti")));
  p.append(c);
  const sp = (k) => async (v) => { const x = await rotusUygula({pro: {...(S.st.rotus.pro || {}), [k]: v}}); if (x.ok) { sahneCiz(); panelCiz(); } };
  const pro = r.pro || {};
  const gp = bolum("GELİŞMİŞ PORTRE RÖTUŞU");
  gp.append(secim("pa1", "Açık (ten örneğine göre profesyonel yumuşatma)", !!pro.acik, sp("acik"), "Imagenomic benzeri 3 ölçekli yumuşatma"));
  if (pro.acik) {
    gp.append(kaydirici("pm", "Genel miktar", pro.miktar ?? 60, 0, 100, 1, "", sp("miktar")));
    gp.append(kaydirici("pi", "İnce gözenek", pro.ince ?? 4, 0, 10, 1, "", sp("ince")));
    gp.append(kaydirici("po2", "Orta leke ve düzensizlik", pro.orta ?? 5, 0, 10, 1, "", sp("orta")));
    gp.append(kaydirici("pk", "Kaba ton geçişi", pro.kaba ?? 3, 0, 10, 1, "", sp("kaba")));
    gp.append(kaydirici("pe", "Detay koruma eşiği", pro.esik ?? 55, 10, 100, 1, "", sp("esik"), "Yüksek: belirgin çizgiler (kırışık, kaş) korunur"));
    gp.append(kaydirici("pt", "Ten benzerliği toleransı", pro.tolerans ?? 24, 8, 60, 1, "", sp("tolerans"), "Seçilen ten örneğine ne kadar benzeyen yerler etkilensin"));
    gp.append(kaydirici("py", "Etki alanı", pro.yayilma ?? 100, 0, 100, 1, "%", sp("yayilma")));
    const gb = h(`<div class="satir"><button class="btn kucuk">Ten örneği seç</button><button class="btn kucuk">Örnekleri temizle (${(S.st.pro_ornekler || []).length})</button></div>`);
    const [b1, b2] = $$("button", gb);
    b1.onclick = () => { S.rArac = "t"; sahneCiz(); };
    b2.onclick = async () => { const x = await cagir("pro_ornek", S.cur, S.fid, null, null, true); if (x.ok) { S.st = {...x, gorsel_once: S.st.gorsel_once}; sahneCiz(); panelCiz(); } };
    gp.append(gb);
  }
  p.append(gp);
  const ks = r.keskin || {};
  const sk = (k) => async (v) => { const x = await rotusUygula({keskin: {...(S.st.rotus.keskin || {}), [k]: v}}); if (x.ok) { sahneCiz(); panelCiz(); } };
  const fr = {renk: 0, ton: 0, doku: 0, yaricap: 50, ...(r.frekans || {})};
  const sf = (k) => async (v) => { const x = await rotusUygula({frekans: {...fr, [k]: v}}); if (x.ok) { sahneCiz(); panelCiz(); } };
  const gf = bolum("FREKANS AYIRMA (düşük: renk/ton · yüksek: doku)");
  gf.append(h(`<div class="not">Cildi iki katmana ayırır: <b>düşük frekans</b> (renk ve ton lekeleri) ile <b>yüksek frekans</b> (gözenek, doku). Yalnızca cilt alanında ve koruma haritasına uyarak çalışır.</div>`));
  gf.append(kaydirici("fr1", "Renk eşitleme (düşük frekans)", fr.renk, 0, 100, 1, "", sf("renk"), "Kızarıklık, sarı/mor leke gibi renk dalgalanmalarını dengeler; doku kalır"));
  gf.append(kaydirici("fr2", "Ton eşitleme (düşük frekans)", fr.ton, 0, 100, 1, "", sf("ton"), "Aydınlık/koyu yama farklarını dengeler; gözenek kalır"));
  gf.append(kaydirici("fr3", "Doku miktarı (yüksek frekans)", fr.doku, -100, 100, 1, "", sf("doku"), "0 = değişmez · eksi: pürüzsüz · artı: dokuyu güçlendirir. Çok eksi değer aşırı rötuş uyarısı verir"));
  gf.append(kaydirici("fr4", "Ayrım yarıçapı", fr.yaricap, 10, 100, 1, "", sf("yaricap"), "Küçük: yalnız ince doku yüksek frekans sayılır · büyük: daha geniş lekeler de eşitlenir"));
  const gfb = h(`<button class="btn kucuk">Frekans ayarlarını sıfırla</button>`);
  gfb.onclick = async () => { const x = await rotusUygula({frekans: {renk: 0, ton: 0, doku: 0, yaricap: 50}}); if (x.ok) { sahneCiz(); panelCiz(); } };
  gf.append(gfb);
  p.append(gf);
  const gk = bolum("KESKİNLEŞTİRME (Unsharp Mask)");
  gk.append(kaydirici("km", "Miktar", ks.miktar ?? 50, 0, 150, 1, "%", sk("miktar")));
  gk.append(kaydirici("kya", "Yarıçap", ks.yaricap ?? 1.0, 0.3, 5, 0.1, " px", sk("yaricap")));
  gk.append(kaydirici("ke", "Eşik", ks.esik ?? 0, 0, 20, 1, "", sk("esik"), "Düşük kontrastlı yerleri (gürültü, cilt) keskinleştirme"));
  gk.append(secim("kc", "Cildi koru (yüzde daha az keskinlik)", ks.cilt_koru !== false, sk("cilt_koru")));
  p.append(gk);
  const gs = bolum("ŞEKİLLENDİR (omuz ve duruş)");
  gs.append(kaydirici("om", "Otomatik omuz hizalama", Math.round((S.st.omuz || 0) * 100), 0, 100, 1, "%", async v => { const x = await cagir("sekil_omuz", S.cur, S.fid, v / 100); if (x.ok) { S.st = {...x, gorsel_once: S.st.gorsel_once}; sahneCiz(); panelCiz(); } }, "Omuz hattı farkını (yüzü değiştirmeden) giderir", v => canliCalistir(() => api.omuz_onizle(S.cur, S.fid, v / 100), sahneCanli)));
  gs.append(h(`<div class="not">${S.st.omuz_fark == null ? "Omuz farkı ölçülemedi." : Math.abs(S.st.omuz_fark) < 6 ? "Omuzlar zaten dengeli." : `Ölçülen omuz farkı: <b>${Math.abs(S.st.omuz_fark).toFixed(0)} px</b> (${S.st.omuz_fark > 0 ? "sol" : "sağ"} omuz daha aşağıda).`} Elle düzeltmek için araç çubuğundan <b>İt / çek</b>, <b>Şişir</b>, <b>Küçült</b>. Yüz bölgesi kilitlidir.</div>`));
  const gsb = h(`<button class="btn kucuk">Şekillendirmeyi sıfırla</button>`);
  gsb.onclick = async () => { const x = await cagir("sekil_geri_al", S.cur, S.fid, true); if (x.ok) { S.st = {...x, gorsel_once: S.st.gorsel_once}; sahneCiz(); panelCiz(); } };
  gs.append(gsb);
  p.append(gs);
  const kb = bolum("DETAY KORUMA");
  kb.append(kaydirici("kr", "Koruma gücü (kirpik, kaş, bıyık, sakal, burun delikleri)", r.koruma, 0, 100, 1, "", set("koruma"), "Bu bölgelere rötuş dokunmaz. Yeşil harita için K tuşu"));
  kb.append(secim("gv", "Güvenli sınır (kişiye ait kırışık/ben/sakal korunur)", r.guvenli, set("guvenli")));
  kb.append(h(`<div class="not">Fırçalar: <b>G</b> geri al (yüzdelik), <b>P</b> koru, <b>L</b> leke, <b>S</b> klon, <b>T</b> ten örneği. Leke işaretini silmek için tıklayıp <b>Delete</b> veya sağ tık.</div>`));
  p.append(kb);
  const gd = bolum("GÖZ VE DİŞ");
  if (f.grup === "vesikalik") {
    gd.append(kaydirici("gb", "Göz beyazlatma", r.goz_beyaz, 0, 100, 1, "", set("goz_beyaz")));
    gd.append(kaydirici("db", "Diş beyazlatma", r.dis_beyaz, 0, 100, 1, "", set("dis_beyaz")));
  } else gd.append(h(`<div class="not">Biyometrik ve vize fotoğraflarında kapalıdır (yüz hatları değiştirilmez).</div>`));
  p.append(gd);
  const t = bolum("IŞIK VE RENK");
  t.append(secim("ob", "Otomatik beyaz dengesi (fona göre)", r.oto_beyaz, set("oto_beyaz")));
  if (r.oto_beyaz && S.st.oto) {
    t.append(h(`<div class="not">Program fona bakarak kanalları şu kadar değiştirdi. Çubukları oynatarak ince ayar yapabilirsiniz.</div>`));
    const oto = S.st.oto, ofs = r.oto_ofs || [0, 0, 0];
    [["Kırmızı", 0], ["Yeşil", 1], ["Mavi", 2]].forEach(([ad, i]) => {
      t.append(kaydirici("oto" + i, ad + " kanalı", Math.round(oto.etkin[i] * 10) / 10, -30, 30, 0.5, " %", async v => { const n = [...ofs]; n[i] = v - oto.auto[i]; delete TON["oto" + i]; const x = await rotusUygula({oto_ofs: n}); if (x.ok) { sahneCiz(); panelCiz(); } }, "Otomatik beyaz dengesinin bu renk kanalına uyguladığı değişim", v => tonCanli("oto" + i, v)));
    });
  }
  t.append(kaydirici("po", "Pozlama", r.pozlama, -100, 100, 1, "", set("pozlama"), "", v => tonCanli("pozlama", v)));
  t.append(kaydirici("ko", "Kontrast", r.kontrast, -100, 100, 1, "", set("kontrast"), "", v => tonCanli("kontrast", v)));
  t.append(kaydirici("si", "Sıcaklık", r.sicaklik, -100, 100, 1, "", set("sicaklik"), "", v => tonCanli("sicaklik", v)));
  p.append(t);
  // ÖN AYAR: isim vererek kaydet, listeden seç
  const oa = bolum("ÖN AYAR KAYDET");
  const profiller = S.ayar.rotus_profilleri || {};
  const hazir = {__dogal: {leke: 55, yumusatma: 25, doku: 70, parlama: 40, gozalti: 15, goz_beyaz: 0, dis_beyaz: 0},
    __belirgin: {leke: 70, yumusatma: 45, doku: 60, parlama: 55, gozalti: 30, goz_beyaz: 30, dis_beyaz: 20}};
  const sel = h(`<select aria-label="Ön ayar seç"><option value="">— Kayıtlı ön ayar seç —</option><option value="__dogal">Biyometrik · Doğal (önerilen)</option><option value="__belirgin">Vesikalık · Belirgin</option>${Object.keys(profiller).map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join("")}</select>`);
  sel.onchange = async () => { const v = hazir[sel.value] || profiller[sel.value]; if (!v) return; const x = await rotusUygula(v); if (x.ok) { sahneCiz(); panelCiz(); bildir("Ön ayar uygulandı"); } };
  oa.append(sel);
  const ad = h(`<div class="satir"><input type="text" id="onAyarAd" placeholder="Ön ayara bir ad verin" maxlength="40"><button class="btn kucuk ana" id="onAyarKaydet" title="Şu anki tüm rötuş çubuk ayarlarını bu adla kaydeder">Kaydet</button></div>`);
  $("#onAyarKaydet", ad).onclick = async () => {
    const a = $("#onAyarAd", ad).value.trim(); if (!a) { bildir("Önce ön ayara bir ad yazın"); return; }
    profiller[a] = {...r}; S.ayar.rotus_profilleri = profiller; await api.update_settings({rotus_profilleri: profiller}); bildir("Ön ayar kaydedildi: " + a); panelCiz();
  };
  oa.append(ad);
  if (Object.keys(profiller).length) {
    const sil = h(`<div class="satir"><select id="onAyarSil" aria-label="Silinecek ön ayar"><option value="">Silmek için ön ayar seç…</option>${Object.keys(profiller).map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join("")}</select><button class="btn kucuk" id="onAyarSilBtn">Sil</button></div>`);
    $("#onAyarSilBtn", sil).onclick = async () => { const k = $("#onAyarSil", sil).value; if (!k) return; delete profiller[k]; S.ayar.rotus_profilleri = profiller; await api.update_settings({rotus_profilleri: profiller}); bildir("Silindi: " + k); panelCiz(); };
    oa.append(sil);
  }
  oa.append(h(`<div class="not">Çubukların o anki değerleri ön ayar olarak saklanır; bir sonraki fotoğrafta listeden seçip tek tıkla uygularsınız.</div>`));
  p.append(oa);
}

function panelOlcek(p) {
  const f = S.fmt[S.fid], g = S.st.geom, o = S.st.olcu || {};
  const b = bolum("STANDART");
  b.append(h(`<div><div style="font-size:19px;font-weight:700">${esc(f.ad)}</div><div class="not">${f.gen_mm} × ${f.yuk_mm} mm · 300 DPI · göz ${f.eye_mm} mm · çene ${f.chin_mm} mm</div></div>`));
  b.append(secim("sb", "Şablonu göster", S.ayar.sablon_goster !== false, async v => { S.ayar.sablon_goster = v; await api.update_settings({sablon_goster: v}); sahneCiz(); }));
  p.append(b);
  const i = bolum("İNCE AYAR");
  i.append(kaydirici("zo", "Ölçek", Math.round(g.zoom * 1000) / 10, 70, 140, 0.5, " %", v => geomDegis({zoom: v / 100}), "", v => geomAnlik({zoom: v / 100})));
  i.append(kaydirici("ro", "Eğim", g.rot, -15, 15, 0.1, "°", v => geomDegis({rot: v}), "", v => geomAnlik({rot: v})));
  i.append(kaydirici("dx", "Yatay kaydırma", g.dx, -15, 15, 0.1, " mm", v => geomDegis({dx: v}), "", v => geomAnlik({dx: v})));
  i.append(kaydirici("dy", "Dikey kaydırma", g.dy, -15, 15, 0.1, " mm", v => geomDegis({dy: v}), "", v => geomAnlik({dy: v})));
  i.append(secim("du", "Başı otomatik düzleştir", g.duzlestir, v => geomDegis({duzlestir: v})));
  i.append(h(`<div class="not">Ölçülen: tepe ${o.tepe_mm ?? "–"} mm · göz ${o.goz_mm ?? "–"} mm · çene ${o.cene_mm ?? "–"} mm · baş ${o.bas_mm ?? "–"} mm</div>`));
  p.append(i);
  const u = bolum("UYGUNLUK RAPORU");
  u.append(uygunlukOzet(S.st.uygunluk));
  u.append(uygunlukListe(S.st.uygunluk));
  p.append(u);
}

function panelBaski(p) {
  const f = S.fmt[S.fid];
  const k = bolum("KAĞIT");
  k.append(h(`<div class="ozet"><span class="b" style="background:var(--vurgu)">▭</span><div><div style="font-weight:700">10 × 15 cm</div><div class="not">300 DPI · beyaz zemin · ${f.dizim === "cerceveli" ? "ayrık kutular, ince koyu gri çerçeve" : "bitişik, aralarında ince gri kesim çizgisi"}</div></div></div>`));
  const ad = h(`<div class="seg"></div>`);
  f.adetler.forEach(n => { const b = h(`<button class="${S.bilgi.adet === n ? "secili" : ""}">${n} adet</button>`); b.onclick = async () => { S.bilgi.adet = n; panelCiz(); await sayfaHazirla(); }; ad.append(b); });
  k.append(ad);
  if (f.dizim !== "ortali" && S.bilgi.adet === 8) k.append(h(`<div class="not">8 adet = aynı sayfadan 2 baskı.</div>`));
  if (["abd", "hindistan"].includes(S.fid)) k.append(h(`<div class="not">5,08 cm fotoğraflar 10 cm kağıda yan yana tam sığmadığı için her birinden 0,4 mm kırpılır.</div>`));
  p.append(k);
  const kb = bolum("KAYIT");
  kb.append(h(`<div class="alan"><label for="sNo">Arşiv numarası</label><input type="text" id="sNo" value="${esc(S.bilgi.no)}"></div>`));
  kb.append(h(`<div class="alan"><label for="sAd">Müşteri adı</label><input type="text" id="sAd" value="${esc(S.bilgi.musteri)}"></div>`));
  kb.append(h(`<div class="alan"><label>Kayıt yeri</label><div class="satir"><input type="text" id="sKl" value="${esc(S.kayitKlasor || S.ayar.varsayilan_klasor || "")}" placeholder="Klasör seçin"><button class="btn kucuk" id="bKl">Seç…</button></div></div>`));
  kb.append(secim("tk", "Tekli JPG de kaydet (başvuru ölçüsü)", S.ayar.tekli_jpg !== false, v => { S.ayar.tekli_jpg = v; api.update_settings({tekli_jpg: v}); }));
  kb.append(secim("on", "Online başvuru çıktısı (600 px, ≤240 KB)", !!S.online, v => { S.online = v; }));
  kb.append(h(`<div class="not">JPEG kalite 100 · 4:4:4 · sRGB · 300 DPI</div>`));
  p.append(kb);
  $("#bKl", kb).onclick = async () => { const k2 = await api.pick_folder(S.kayitKlasor || S.ayar.varsayilan_klasor || ""); if (k2) { S.kayitKlasor = k2; $("#sKl").value = k2; } };
  const y = bolum("YAZICI");
  const ys = h(`<select id="sYz" aria-label="Yazıcı"></select>`);
  (S.init.yazicilar || []).forEach(n => ys.append(h(`<option ${n === S.ayar.varsayilan_yazici ? "selected" : ""}>${esc(n)}</option>`)));
  if (!(S.init.yazicilar || []).length) ys.append(h(`<option value="">Yazıcı bulunamadı</option>`));
  y.append(ys);
  p.append(y);
  const btn = bolum("ONAY");
  const b1 = h(`<button class="btn ana">Kaydet ve Yazdır</button>`), b2 = h(`<button class="btn">Sadece Kaydet</button>`);
  b1.onclick = () => kaydet(true); b2.onclick = () => kaydet(false);
  b1.disabled = !(S.init.yazicilar || []).length;
  btn.append(b1, b2);
  p.append(btn);
}
function sonKontrol(onay) {
  const ad = $("#sAd")?.value.trim(), yz = $("#sYz")?.value, sayfa = (+S.bilgi.adet || 4) / 4;
  const uyg = (S.st?.uygunluk || []).filter(c => c.durum !== "ok");
  const sat = [
    [!!ad, "Müşteri adı", ad || "Girilmemiş (dosya adında boş kalır)"],
    [true, "Adet", `${S.bilgi.adet} fotoğraf · ${sayfa} sayfa baskı`],
    [!!yz, "Yazıcı", yz || "Seçilmemiş"],
    [!uyg.length, "Uygunluk", uyg.length ? uyg.map(c => c.ad).join(", ") : "Tüm kurallar uygun"],
  ];
  const ic = h(`<div class="modal-ic"><div style="display:flex;gap:16px;align-items:flex-start"><img src="${S.sayfa?.sayfa || ""}" style="max-height:340px;max-width:46%;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.35)" alt="Baskı önizlemesi"><ul class="uyg" style="flex:1"></ul></div>
    <label class="secim">Bir daha gösterme<input type="checkbox" id="skSorma"></label>
    <div class="satir" style="justify-content:flex-end"><button class="btn">Geri dön</button><button class="btn ana">Yazdır</button></div></div>`);
  sat.forEach(([ok, a, v]) => $("ul", ic).append(h(`<li><span class="d ${ok ? "ok" : "uyari"}">${ok ? "✓" : "!"}</span><span class="a">${esc(a)}</span><span class="v">${esc(v)}</span></li>`)));
  const [g, y] = $$("button", ic);
  g.onclick = kapat;
  y.onclick = async () => { if ($("#skSorma", ic).checked) { S.ayar.son_kontrol = false; await api.update_settings({son_kontrol: false}); } kapat(); onay(); };
  modal("Baskı öncesi son kontrol", ic, true);
}

async function kaydet(yazdir, kontrolsuz = false) {
  let klasor = $("#sKl").value.trim();
  if (!klasor) {   // uyarı yerine doğrudan klasör seçtir
    const k = await api.pick_folder(S.ayar.varsayilan_klasor || "");
    if (!k) return;
    klasor = k; $("#sKl").value = k; S.kayitKlasor = k;
  }
  if (yazdir && !kontrolsuz && S.ayar.son_kontrol !== false) { sonKontrol(() => kaydet(yazdir, true)); return; }
  S.bilgi.no = $("#sNo").value.trim(); S.bilgi.musteri = $("#sAd").value.trim(); S.kayitKlasor = klasor;
  const r = await cagir("save", S.cur, S.fid, {klasor, no: S.bilgi.no, adet: S.bilgi.adet, musteri: S.bilgi.musteri, tekli: S.ayar.tekli_jpg !== false,
    online: !!S.online, yazdir, yazici: $("#sYz")?.value, kopya: 1});
  if (!r.ok) return;
  const j = isBul(S.cur); j.kaydedildi = true; j.not = "Kaydedildi" + (r.yazdirildi ? " · basıldı" : ""); j.durum = "iyi";
  S.bilgi.no = String(r.sonraki_no); S.bilgi._oto = true;
  siraCiz(); altCiz(); panelCiz();
  bildir(`Kaydedildi${r.yazdirildi ? " ve yazıcıya gönderildi" : ""}: ${Object.keys(r.dosyalar).length} dosya`, false, {ad: "Klasörü aç", fn: () => api.open_folder(klasor)});
}

// ------------------------------------------------------------------ ana menü
function anaMenu() {
  try { kapat(); } catch (_) {}
  try { modulKapat(); } catch (_) {}
  if (MV && MV.acik) return;   // manuel ekran açıkken önce Uygula/İptal
  kayitAl(); S.ana = true; S.adim = 0; ciz();
}
document.addEventListener("keydown", (e) => { if (e.altKey && e.key === "Home") { e.preventDefault(); anaMenu(); } });

// ------------------------------------------------------------------ geri al
async function geriAl() {
  if (S.adim === 1 && S.st?.duzeltme_sayisi) { const r = await cagir("undo_edit", S.cur, S.fid); if (r.ok) { S.st = r; ciz(); } }
  else if (S.adim === 3) { const r = await cagir("reset_geom", S.cur, S.fid); if (r.ok) { S.st = r; ciz(); } }
}

// ------------------------------------------------------------------ modallar
function modal(baslik, icerik, genis = false) {
  const m = $("#modal"), k = $("#modalKutu");
  k.innerHTML = ""; k.style.width = genis ? "min(980px,94vw)" : "";
  const bas = h(`<div class="modal-bas"><h2>${baslik}</h2><button class="ikon" aria-label="Kapat">✕</button></div>`);
  $("button", bas).onclick = kapat;
  k.append(bas, icerik);
  m.classList.remove("gizli");
  m.onclick = (e) => { if (e.target === m) kapat(); };
}
function kapat() { $("#modal").classList.add("gizli"); }
function metinSor(baslik, deger, ok, sifre = false) {
  const ic = h(`<div class="modal-ic"><input type="${sifre ? "password" : "text"}" value="${esc(deger)}"><div class="satir" style="justify-content:flex-end"><button class="btn">Vazgeç</button><button class="btn ana">Tamam</button></div></div>`);
  const [v, t] = $$("button", ic);
  v.onclick = kapat; t.onclick = () => { const x = $("input", ic).value; kapat(); ok(x); };
  $("input", ic).onkeydown = (e) => { if (e.key === "Enter") t.click(); };
  modal(baslik, ic);
  setTimeout(() => $("input", ic).focus(), 50);
}

async function stilOgren() {
  const ic = h(`<div class="modal-ic"><div class="not">Rötuşsuz ve rötuşlu (sizin elinizden çıkmış) aynı fotoğrafın çiftlerini ekleyin. Program renk ve ton tarzınızı öğrenir ve tek tıkla uygular. En az 2–3 çift önerilir.</div><div id="ciftler"></div><div class="satir"><button class="btn kucuk" id="cEkle">Çift ekle (önce rötuşsuz, sonra rötuşlu)</button></div><div class="alan"><label>Stil adı</label><input type="text" id="stAd" value="Hayal Medya"></div><div class="satir" style="justify-content:flex-end"><button class="btn ana" id="stOgr">Öğren</button></div></div>`);
  const ciftler = [];
  $("#cEkle", ic).onclick = async () => {
    const a = await api.pick_files(); if (!a?.length) return;
    const b = await api.pick_files(); if (!b?.length) return;
    ciftler.push([a[0], b[0]]);
    $("#ciftler", ic).append(h(`<div class="not">${ciftler.length}. ${esc(a[0].split(/[\\/]/).pop())} → ${esc(b[0].split(/[\\/]/).pop())}</div>`));
  };
  $("#stOgr", ic).onclick = async () => {
    if (!ciftler.length) return bildir("En az bir çift ekleyin.", true);
    const r = await cagir("learn_style", $("#stAd", ic).value || "Stil", ciftler);
    if (r.ok) { S.init.stiller = r.stiller; kapat(); bildir("Stil öğrenildi"); panelCiz(); }
  };
  modal("Stil öğren", ic);
}

async function modelLab() {
  const ml = ((await api.model_listesi()).modeller || []).filter(x => x.var && !x.kapali && x.key !== "vitmatte");
  S.modeller = (await api.model_listesi()).modeller || S.modeller;
  const sec = new Set(ml.filter(x => !x.agir).map(x => x.key));
  const ic = h(`<div class="modal-ic"><div class="not">Aynı fotoğraf seçtiğiniz modellerle ayrı ayrı ayrıştırılır ve beyaz, koyu, renkli zeminde yan yana gösterilir. Saç kenarındaki halelere, kopuk tellere ve kaybolan saça bakın. <b>Bunu kullan</b> ile seçtiğiniz model uygulanır.</div>
    <div class="lab-sec"></div>
    <div class="satir" style="justify-content:space-between"><label class="secim">Zeminler: <span class="zem"><span style="background:#fff"></span><span style="background:#23272F"></span><span style="background:#2E7D5B"></span></span></label><button class="btn ana" id="labCalis">Karşılaştır</button></div>
    <div class="lab-sonuc"></div></div>`);
  const kutu = $(".lab-sec", ic);
  ml.forEach(x => {
    const l = h(`<label class="secim lab-m" title="${esc(x.not)}"><span><b>${esc(x.ad)}</b> <small>${esc(x.lisans)}${x.ticari ? "" : " · ticari değil"}${x.agir ? " · ağır" : ""}</small></span><input type="checkbox" ${sec.has(x.key) ? "checked" : ""}></label>`);
    $("input", l).onchange = (e) => e.target.checked ? sec.add(x.key) : sec.delete(x.key);
    kutu.append(l);
  });
  if (ml.length < 2) kutu.append(h(`<div class="not">Karşılaştırmak için en az iki model gerekir. Ayarlar → Modeller bölümünden ek modelleri içe aktarın.</div>`));
  $("#labCalis", ic).onclick = async () => {
    if (!sec.size) { bildir("En az bir model seçin", true); return; }
    const so = $(".lab-sonuc", ic); so.innerHTML = `<div class="not">Hesaplanıyor… (model başına birkaç saniye; ağır modeller daha uzun sürer)</div>`;
    const r = await cagir("model_karsilastir", S.cur, S.fid, [...sec]);
    so.innerHTML = "";
    if (!r.ok) return;
    r.sonuclar.forEach(x => {
      const k = h(`<div class="lab-kart ${r.oneri === x.key ? "oneri" : ""}"><div class="lab-b"><b>${esc(x.ad)}</b>${r.oneri === x.key ? `<span class="rozet">Önerilen (uzlaşı)</span>` : ""}${x.ticari === false ? `<span class="rozet gri">Ticari değil</span>` : ""}</div></div>`);
      if (x.hata) { k.append(h(`<div class="not">Çalışmadı: ${esc(x.hata)}</div>`)); so.append(k); return; }
      const sr = h(`<div class="lab-resim"></div>`); x.gorseller.forEach(g => sr.append(h(`<img src="${g}" alt="${esc(x.ad)}">`))); k.append(sr);
      k.append(h(`<div class="not">${x.sure} sn · belirsiz kenar %${x.belirsiz}</div>`));
      const b = h(`<button class="btn kucuk">Bunu kullan</button>`);
      b.onclick = async () => { kapat(); const q = await cagir("matte", S.cur, S.fid, {model: x.key}, true); if (q.ok) { S.st = q; ciz(); } };
      k.append(b); so.append(k);
    });
    if (r.oneri) so.prepend(h(`<div class="not">Öneri, modellerin birbirine en yakın (uzlaşı) sonucuna göre verilir; mutlaka kendi gözünüzle de bakın.</div>`));
  };
  modal("Model Laboratuvarı", ic, true);
}

async function ayarlar(sekme = "genel") {
  S.ayar = await api.settings();
  const ic = h(`<div></div>`);
  const sek = h(`<div class="sekmeler"></div>`);
  [["genel", "Genel"], ["yazici", "Yazıcılar"], ["yonetici", "Yönetici"], ["modeller", "Modeller"], ["tasima", "Ayar taşıma"], ["kayit", "Hata kaydı"]].forEach(([k, a]) => {
    const b = h(`<button class="sekme ${k === sekme ? "secili" : ""}">${a}</button>`); b.onclick = () => ayarlar(k); sek.append(b);
  });
  ic.append(sek);
  const g = h(`<div class="modal-ic"></div>`);
  ic.append(g);
  const kaydetA = async (d, pw = "") => { const r = await cagir("update_settings", d, pw); if (r.ok) { S.ayar = r.ayarlar; } return r; };
  if (sekme === "genel") {
    g.append(h(`<div class="alan"><label>Varsayılan kayıt klasörü (boşsa her seferinde sorulur)</label><div class="satir"><input type="text" id="aKl" value="${esc(S.ayar.varsayilan_klasor)}"><button class="btn kucuk" id="aKlS">Seç…</button><button class="btn kucuk" id="aKlT">Temizle</button></div></div>`));
    g.append(secim("hm2", "Hızlı mod", S.ayar.hizli_mod, v => kaydetA({hizli_mod: v})));
    g.append(secim("ah", "Sıradaki fotoğrafı arka planda hazırla", S.ayar.arka_hazirlik !== false, v => kaydetA({arka_hazirlik: v}), "Çoklu fotoğrafta, siz bir fotoğrafla çalışırken sıradakinin yüz analizi ve arka plan ayrımı arkada yapılır. Bellek (RAM) 12 GB altındaysa veya boş bellek azsa kendiliğinden devreye girmez."));
    g.append(secim("rh", "Tam hassasiyetli cilt yumuşatma (daha yavaş)", !!S.ayar.rotus_hassas, v => kaydetA({rotus_hassas: v}), "Kapalıyken rötuş daha hızlıdır; görüntü farkı gözle fark edilmez. Açıkken yumuşatma tam çözünürlükte yapılır."));
    const psA = await api.ps_ayar();
    const psK = h(`<div class="alan" style="margin-top:10px"><label>Photoshop yolu (boşsa otomatik aranır)</label><div class="satir"><input type="text" id="psYol" value="${esc(S.ayar.photoshop_yolu || "")}" placeholder="${esc(psA.bulunan || "C:\\Program Files\\Adobe\\Adobe Photoshop …\\Photoshop.exe")}"><button class="btn" id="psSec">Seç…</button><button class="btn" id="psBulB">Otomatik bul</button></div><div class="not" id="psNot">${psA.bulunan ? "Bulunan: " + esc(psA.bulunan) : "Photoshop otomatik bulunamadı; yolu seçin."}</div></div>`);
    $("#psYol", psK).onchange = e => kaydetA({photoshop_yolu: e.target.value.trim()});
    $("#psSec", psK).onclick = async () => { const r = await api.ps_yol_sec(); if (r.yol) { $("#psYol", psK).value = r.yol; S.ayar.photoshop_yolu = r.yol; } };
    $("#psBulB", psK).onclick = async () => { const r = await api.ps_ayar(); if (r.bulunan) { $("#psYol", psK).value = r.bulunan; await kaydetA({photoshop_yolu: r.bulunan}); $("#psNot", psK).textContent = "Bulundu ve kaydedildi."; } else $("#psNot", psK).textContent = "Bulunamadı; Seç… ile gösterin."; };
    g.append(psK);
    const gd = await api.gpu_durum();
    const gk = h(`<div class="bolum" style="border:1px solid var(--cizgi);border-radius:12px;padding:10px 12px"><h3>EKRAN KARTI</h3><div class="not" id="gpuYazi"></div></div>`);
    const gyaz = (d) => { $("#gpuYazi", gk).innerHTML = `Şu an kullanılan: <b>${esc(d.ad)}</b>. ${d.gpu_acik ? "Ekran kartı açık: uygun kart varsa (NVIDIA CUDA / DirectML) işlemler kartla yapılır." : "Ekran kartı KAPALI: tüm işlemler yalnızca işlemci (CPU) ile yapılır. Daha yavaştır ama sürücü sorunlarından etkilenmez."} Değişiklikte modeller yeniden yüklenir.`; };
    gyaz(gd);
    gk.append(secim("gpu1", "Ekran kartını kullan", gd.gpu_acik, async v => { const r = await cagir("gpu_ayarla", v); if (r.ad) { gyaz(r); S.ayar.gpu_kullan = v; bildir(v ? "Ekran kartı açıldı" : "Yalnızca işlemci modu"); } }));
    g.append(gk);
    g.append(secim("ogr", "Rötuş alışkanlıklarını bu bilgisayarda kaydet (öğrenme için)", S.ayar.ogrenme_kayit !== false, v => kaydetA({ogrenme_kayit: v}), "Yalnızca sayısal ayarlar tutulur; fotoğraf, isim ya da dosya yolu kaydedilmez. İnternete gönderilmez."));
    const ogs = h(`<div class="alan"><div class="satir"><span class="soluk" id="ogSay">…</span><button class="btn kucuk" id="ogSil">Kayıtları sil</button></div></div>`);
    api.ogrenme_durum().then(r => { $("#ogSay", ogs).textContent = r.kayit + " kayıt"; });
    $("#ogSil", ogs).onclick = async () => { const r = await cagir("ogrenme_sil"); if (r.ok !== false) { $("#ogSay", ogs).textContent = "0 kayıt"; bildir("Öğrenme kayıtları silindi"); } };
    g.append(ogs);
    const kmod = h(`<div class="alan"><label>Fotoğraf dışında kalan kenarlar (dar çekimlerde)</label><select><option value="uzat">Kenarı uzat (varsayılan)</option><option value="yumusat">Uzat ve yumuşat (bulanık, aşağı kararan)</option><option value="doldur">Arka planla doldur</option></select></div>`);
    $("select", kmod).value = S.ayar.kenar_modu || "uzat";
    $("select", kmod).onchange = (e) => kaydetA({kenar_modu: e.target.value});
    g.append(kmod);
    g.append(secim("sb2", "Ölçeklemede şablonu göster", S.ayar.sablon_goster !== false, v => kaydetA({sablon_goster: v})));
    const ms = h(`<div class="alan"><label>Arka plan modeli</label><select><option value="auto">Otomatik</option><option value="birefnet">BiRefNet Portre</option><option value="isnet">ISNet</option><option value="u2net">U²-Net</option></select></div>`);
    $("select", ms).value = S.ayar.model || "auto"; $("select", ms).onchange = (e) => kaydetA({model: e.target.value});
    g.append(ms);
    $("#aKlS", g).onclick = async () => { const k = await api.pick_folder(S.ayar.varsayilan_klasor); if (k) { await kaydetA({varsayilan_klasor: k}); $("#aKl", g).value = k; } };
    $("#aKlT", g).onclick = async () => { await kaydetA({varsayilan_klasor: ""}); $("#aKl", g).value = ""; };
  } else if (sekme === "yazici") {
    const r = await api.printers();
    if (!r.yazicilar.length) g.append(h(`<div class="not">Yazıcı bulunamadı. Yazıcılar yalnızca Windows'ta listelenir.</div>`));
    g.append(h(`<div class="not"><b>Kurulum adımları:</b> 1) Sürücü ayarları → kağıt 10x15 / 6x4, kenarsız açık (Epson: genişletme en az). 2) Test sayfası yazdırın. 3) Cetvelleri gerçek cetvelle ölçüp aşağıya yazın: program ölçeği düzeltir. 4) Test sayfasını tekrar basıp kontrol edin.</div>`));
    r.yazicilar.forEach(y => {
      const pr = y.profil;
      const kart = h(`<div class="bolum" style="border:1px solid var(--cizgi);border-radius:12px"><h3>${esc(y.ad)} ${r.varsayilan === y.ad ? "<span style='color:var(--iyi)'>VARSAYILAN</span>" : ""}</h3>
        <div class="not">${esc(pr.not || "")}</div>
        <div class="satir"><button class="btn kucuk" data-k="v">Varsayılan yap</button><button class="btn kucuk" data-k="s">Sürücü ayarları…</button><button class="btn kucuk" data-k="t">Test sayfası yazdır</button><button class="btn kucuk" data-k="o">Test sayfasını gör</button></div>
        <div class="satir"><div class="alan" style="flex:1"><label>Yatay cetvel ölçümü (80 mm olmalı)</label><input type="number" step="0.1" placeholder="80"></div><div class="alan" style="flex:1"><label>Dikey cetvel ölçümü (120 mm olmalı)</label><input type="number" step="0.1" placeholder="120"></div><button class="btn kucuk" data-k="k" style="align-self:flex-end">Düzelt</button></div>
        <div class="not">Ölçek: yatay ${pr.olcek_x} · dikey ${pr.olcek_y} ${pr.serbest === false ? "· Serbest baskıda kullanılmaz" : ""}</div></div>`);
      const [ix, iy] = $$("input", kart);
      $$("button", kart).forEach(b => b.onclick = async () => {
        const k = b.dataset.k;
        if (k === "v") { await cagir("save_printer", y.ad, {}, true); S.ayar = await api.settings(); ayarlar("yazici"); }
        if (k === "s") { await cagir("printer_props", y.ad); }
        if (k === "t") { const x = await cagir("test_print", y.ad); if (x.ok) bildir("Test sayfası gönderildi"); }
        if (k === "o") { const x = await api.test_page_preview(); modal("Test sayfası", h(`<div class="modal-ic"><img src="${x.gorsel}" style="max-width:100%;background:#fff"></div>`)); }
        if (k === "k") { const x = await cagir("calibrate", y.ad, +ix.value || 0, +iy.value || 0); if (x.ok) { bildir("Ölçek düzeltildi"); ayarlar("yazici"); } }
      });
      g.append(kart);
    });
  } else if (sekme === "yonetici") {
    g.append(h(`<div class="not">Yönetici: <b>${esc(S.ayar.yonetici?.ad || "HAYDAR")}</b>. Bu bölümdeki ayarlar şifre ister.</div>`));
    g.append(h(`<div class="alan"><label>Güncel arşiv numarası</label><input type="number" id="yNo" value="${S.ayar.arsiv_no}"></div>`));
    g.append(h(`<div class="alan"><label>Yeni şifre (değiştirmek istemiyorsanız boş bırakın)</label><input type="password" id="yYeni"></div>`));
    g.append(h(`<div class="alan"><label>Yönetici şifresi</label><input type="password" id="yPw"></div>`));
    const b = h(`<div class="satir" style="justify-content:flex-end"><button class="btn ana">Kaydet</button></div>`);
    $("button", b).onclick = async () => {
      const d = {arsiv_no: +$("#yNo", g).value};
      if ($("#yYeni", g).value) d.yeni_sifre = $("#yYeni", g).value;
      const r = await kaydetA(d, $("#yPw", g).value);
      if (r.ok) { bildir("Yönetici ayarları kaydedildi"); S.bilgi.no = String(S.ayar.arsiv_no); S.bilgi._oto = true; kapat(); panelCiz(); }
    };
    g.append(b);
  } else if (sekme === "modeller") {
    const ml = (await api.model_listesi()).modeller || [];
    g.append(h(`<div class="not">Yapay zeka modelleri bu bilgisayarda çalışır, internet gerekmez. "Ek model paketi"ndeki .onnx dosyalarını <b>İçe aktar</b> ile ekleyin. Ticari olmayan lisanslı modellerin sorumluluğu kullanıcıya aittir.</div>`));
    const t = h(`<table class="liste"><thead><tr><th>Model</th><th>Lisans</th><th>Boyut</th><th>Durum</th><th></th></tr></thead><tbody></tbody></table>`);
    ml.forEach(x => {
      const tr = h(`<tr><td><b>${esc(x.ad)}</b><div class="not" style="margin:2px 0 6px">${esc(x.not)}</div>${x.detay ? `<div class="model-detay"><p>${esc(x.detay)}</p><p><b>İyi olduğu yer:</b> ${esc(x.iyi)}</p><p><b>Hız:</b> ${esc(x.hiz)}</p><p class="oner"><b>Öneri:</b> ${esc(x.oner)}</p></div>` : ""}</td><td>${esc(x.lisans)}${x.ticari ? "" : ` <span class="rozet gri">Ticari değil</span>`}</td><td>${x.var ? x.mb + " MB" : "—"}</td><td>${x.var ? (x.kapali ? "Kapalı" : "Hazır") : "Yüklü değil"}</td><td style="white-space:nowrap"></td></tr>`);
      const td = tr.lastElementChild;
      if (x.var) { const b = h(`<button class="btn kucuk">${x.kapali ? "Aç" : "Kapat"}</button>`); b.onclick = async () => { await api.model_kapat(x.key, !x.kapali); ayarlar("modeller"); }; td.append(b); }
      if (x.kaldirilabilir) { const b = h(`<button class="btn kucuk tehlike">Kaldır</button>`); b.onclick = async () => { await api.model_kaldir(x.key); ayarlar("modeller"); }; td.append(b); }
      $("tbody", t).append(tr);
    });
    g.append(t);
    const ib = h(`<div class="satir"><button class="btn ana">Model içe aktar (.onnx)…</button></div>`);
    $("button", ib).onclick = async () => { const r = await cagir("model_ice_aktar"); if (r.ok) { bildir(r.eklenen?.length ? "Eklendi: " + r.eklenen.join(", ") : "Dosya eklenmedi" + (r.taninmayan?.length ? " (tanınmadı: " + r.taninmayan.join(", ") + ")" : "")); ayarlar("modeller"); } };
    g.append(ib);
  } else if (sekme === "tasima") {
    g.append(h(`<div class="not">Profilleri, stilleri, yazıcı ve diğer ayarları tek dosyayla diğer bilgisayarlara taşıyın. Arşiv numarası taşınmaz.</div>`));
    const b = h(`<div class="satir"><button class="btn">Dışa aktar…</button><button class="btn">İçe aktar…</button></div>`);
    const [d, i] = $$("button", b);
    d.onclick = async () => { const r = await cagir("export_settings"); if (r.yol) bildir("Kaydedildi: " + r.yol); };
    i.onclick = () => metinSor("Yönetici şifresi", "", async (pw) => { const r = await cagir("import_settings", pw); if (r.ok && !r.iptal) { bildir("Ayarlar içe aktarıldı"); S.ayar = r.ayarlar; } }, true);
    g.append(b);
  } else {
    g.append(h(`<div class="not">Bir sorun olursa program günlük hata kaydı tutar. Klasörü açıp ilgili günün dosyasını gönderin; sorunun nedeni hızla bulunur.</div>`));
    g.append(h(`<div class="not">Adım süreleri ve bilgisayar bilgisi bu kayda <b>PERF</b> satırlarıyla yazılır (fotoğraf içermez). Yavaşlık için bu klasördeki en son kayıt dosyasını gönderin.</div>`));
    const b = h(`<div class="satir"><button class="btn">Hata kayıtları klasörünü aç</button><button class="btn ana">Sorun bildir (rapor oluştur)</button></div>`);
    const [b1, b2] = $$("button", b);
    b1.onclick = () => api.open_logs();
    b2.onclick = async () => { const r = await cagir("sorun_bildir"); if (r.ok) bildir("Rapor masaüstüne kaydedildi: " + r.yol.split(/[\\/]/).pop()); };
    g.append(b);
    g.append(h(`<div class="not">Rapor; hata kayıtlarını, ayarları (şifresiz) ve ekran kartı bilgisini içerir. <b>Müşteri fotoğrafı içermez.</b> Oluşan zip dosyasını bana gönderin.</div>`));
    const tt = h(`<div class="alan" style="margin-top:14px"><label>Tam test (derin kontrol)</label>
      <div class="not">Modeller, hız ve tüm iş akışı (analiz, arka plan, rötuş, ölçekleme, kayıt) sırayla denenir; sonuç masaüstüne zip olarak yazılır. Bir fotoğraf seçerseniz tüm akış onunla çalışır. <b>Zip'e o fotoğrafın küçük sonuç görüntüleri girer; müşteri fotoğrafı yerine kendi/örnek fotoğrafınızı seçin.</b> Arşive kayıt yapılmaz, yazdırılmaz.</div>
      <div class="satir"><button class="btn ana" id="ttFoto">Fotoğraf seç ve tam testi başlat</button><button class="btn" id="ttFotosuz">Fotoğrafsız hızlı test</button></div>
      <div class="not" id="ttDurum" style="margin-top:6px"></div></div>`);
    const ttBas = async (foto) => {
      const d = $("#ttDurum", tt); $$("button", tt).forEach(b => b.disabled = true);
      const r0 = await cagir("tam_test_baslat", foto);
      if (!r0.ok) { d.textContent = "Başlatılamadı: " + (r0.hata || ""); $$("button", tt).forEach(b => b.disabled = false); return; }
      const t = setInterval(async () => {
        const r = await api.tam_test_durum();
        if (r.aktif) { d.textContent = `Test çalışıyor… %${Math.round((r.yuzde || 0) * 100)} · ${r.mesaj || ""}`; return; }
        clearInterval(t); $$("button", tt).forEach(b => b.disabled = false);
        if (r.hata) { d.textContent = "Test durdu: " + r.hata; return; }
        d.innerHTML = `Tamamlandı. Rapor masaüstüne kaydedildi: <b>${esc((r.yol || "").split(/[\\/]/).pop())}</b> — bu zip dosyasını bana gönderin.<br><pre style="white-space:pre-wrap;max-height:220px;overflow:auto;font-size:11px;margin:6px 0 0">${esc((r.ozet || "").split("\n").slice(0, 28).join("\n"))}</pre><button class="btn" id="ttAc" style="margin-top:6px">Klasörde göster</button>`;
        $("#ttAc", d).onclick = () => api.tam_test_klasoru_ac();
      }, 900);
    };
    $("#ttFoto", tt).onclick = async () => { const l = await api.pick_files(); if (l && l.length) ttBas(l[0]); };
    $("#ttFotosuz", tt).onclick = () => ttBas("");
    g.append(tt);
  }
  modal("Ayarlar", ic);
}

async function arsiv(sekme = "arsiv", q = "") {
  const ic = h(`<div></div>`);
  const sek = h(`<div class="sekmeler"></div>`);
  [["arsiv", "Müşteri arşivi"], ["rapor", "Günlük rapor"]].forEach(([k, a]) => { const b = h(`<button class="sekme ${k === sekme ? "secili" : ""}">${a}</button>`); b.onclick = () => arsiv(k); sek.append(b); });
  ic.append(sek);
  const g = h(`<div class="modal-ic"></div>`); ic.append(g);
  if (sekme === "arsiv") {
    const ara = h(`<input type="text" placeholder="Arşiv no veya müşteri adı ile ara" value="${esc(q)}">`);
    ara.onkeydown = (e) => { if (e.key === "Enter") arsiv("arsiv", ara.value); };
    g.append(ara);
    const r = await api.archive(q);
    const t = h(`<table class="liste"><thead><tr><th>No</th><th>Müşteri</th><th>Tür</th><th>Adet</th><th>Tarih</th><th></th></tr></thead><tbody></tbody></table>`);
    r.kayitlar.forEach(k => {
      const tr = h(`<tr><td>${esc(k.no)}</td><td>${esc(k.musteri || "—")}</td><td>${esc(k.tur)}</td><td>${k.adet}</td><td>${esc((k.tarih || "").replace("T", " ").slice(0, 16))}</td><td style="white-space:nowrap"><button class="btn kucuk">Klasör</button> <button class="btn kucuk">Yeniden bas</button></td></tr>`);
      const [kl, yb] = $$("button", tr);
      kl.onclick = () => api.open_folder(k.klasor);
      yb.onclick = async () => { const x = await cagir("reprint", k._i); if (x.ok) bildir("Yazıcıya gönderildi"); };
      $("tbody", t).append(tr);
    });
    if (!r.kayitlar.length) g.append(h(`<div class="not">Kayıt bulunamadı.</div>`)); else g.append(t);
  } else {
    const r = await api.report("");
    g.append(h(`<div class="ozet"><span class="b" style="background:var(--vurgu)">${r.toplam_is}</span><div><div style="font-weight:700">${esc(r.gun)} · ${r.toplam_is} iş · ${r.toplam_adet} fotoğraf</div><div class="not">Bugün kaydedilen işler</div></div></div>`));
    const t = h(`<table class="liste"><thead><tr><th>Tür</th><th>İş</th><th>Fotoğraf</th><th>Basılan</th></tr></thead><tbody></tbody></table>`);
    Object.entries(r.turler).forEach(([k, v]) => $("tbody", t).append(h(`<tr><td>${esc(k)}</td><td>${v.is}</td><td>${v.adet}</td><td>${v.baski}</td></tr>`)));
    g.append(t);
  }
  const alt = h(`<div class="satir" style="justify-content:flex-end;margin-top:12px"><button class="btn tehlike">Arşivi ve raporu sıfırla…</button></div>`);
  $("button", alt).onclick = () => arsivSifirla();
  ic.append(alt);
  modal("Arşiv ve rapor", ic, true);
}

function arsivSifirla() {
  const ic = h(`<div class="modal-ic"><div class="not">Müşteri arşivi ve günlük rapor kayıtları <b>silinir</b>. Güvenlik için silmeden önce bilgisayarda yedek dosyası alınır. Arşiv numarası kaldığı yerden devam eder. Devam etmek için yönetici adı ve şifresi gerekir.</div>
    <div class="alan"><label>Yönetici adı</label><input type="text" id="sAd" autocomplete="off"></div>
    <div class="alan"><label>Yönetici şifresi</label><input type="password" id="sPw" autocomplete="off"></div>
    <div class="not" id="sHata" style="color:#ff8a80"></div>
    <div class="satir" style="justify-content:flex-end"><button class="btn">Vazgeç</button><button class="btn tehlike">Sıfırla</button></div></div>`);
  const [v, t] = $$("button", ic);
  v.onclick = () => arsiv();
  t.onclick = async () => {
    const r = await api.arsiv_sifirla($("#sAd", ic).value, $("#sPw", ic).value);
    if (r.ok) { kapat(); bildir(r.silinen ? `${r.silinen} kayıt silindi (yedek alındı)` : "Silinecek kayıt yoktu"); }
    else $("#sHata", ic).textContent = r.hata || "İşlem yapılamadı";
  };
  $("#sPw", ic).onkeydown = (e) => { if (e.key === "Enter") t.click(); };
  modal("Arşivi sıfırla", ic);
  setTimeout(() => $("#sAd", ic).focus(), 50);
}

function hakkinda() {
  const logo = document.documentElement.dataset.tema === "acik" ? "assets/logo_black.png" : "assets/logo_white.png";
  const ic = h(`<div><div class="hakkinda-logo"><img src="${logo}" alt="Hayal Medya"><div style="font-size:24px;font-weight:700">Vesikalık Pro <span style="font-size:13px;background:var(--vurgu);color:var(--vurgu-yazi);padding:3px 9px;border-radius:7px;vertical-align:middle">Sürüm ${esc(S.init.surum)}</span></div>
    <div style="font-weight:700;letter-spacing:.03em">HAYDAR ALTINSABAN yapımıdır · Tüm hakları saklıdır</div>
    <div class="not">HAYAL MEDYA · 0312 264 0 888 &nbsp;·&nbsp; Haydar Altınsaban · 0554 990 49 59</div></div>
    <div class="modal-ic">
    <h3 style="margin:0;font-size:13px;color:var(--soluk);letter-spacing:.08em">SÜRÜM NOTLARI · 2027.2</h3>
    <ul class="not" style="margin:0;padding-left:18px;line-height:1.7;color:var(--yazi)">
      <li><b>Yeni (2027.2):</b> Rötuş → <b>Koruma fırçası</b> artık toplu çalışır: birden fazla yeri boyayın, <b>Uygula</b>'ya basınca hepsi birlikte işlenir (her darbede beklemez). Alt çubuktaki Geri / İleri düğmeleri tüm sayfalarda yeniden sağa alındı.</li>
      <li><b>2027.1:</b> Çoklu fotoğrafta <b>sıradaki fotoğraf arka planda hazırlanır</b> (yüz analizi ve arka plan ayrımı; Ayarlar → Genel'den açılıp kapatılır).</li>
      <li><b>1.5.1:</b> Photoshop köprüsü yenilendi: yalnızca <b>Rötuş</b> ekranında, alt barda kırmızı "Photoshop ile aç" düğmesi. Rötuş ve seçili arka plan birleşmiş bitmiş görüntü PNG olarak açılır; <b>Ctrl+S</b> sonrası program görüntüyü olduğu gibi alır (hiçbir efekt uygulanmaz) ve Ölçekleme'ye geçer. Arka Plan ekranındaki Photoshop düğmesi kaldırıldı. Rötuş, kalite değişmeden hızlandırıldı (özellikle ekran kartsız bilgisayarlarda).</li>
      <li><b>1.5.0:</b> <b>Photoshop köprüsü</b> (Arka Plan ve Rötuş sekmelerinde "Photoshop ile aç"; Ctrl+S ile kaydedince değişiklik otomatik alınır); <b>Frekans ayırma</b> paneli (renk/ton eşitleme, doku miktarı); <b>Tam test</b> (Ayarlar → Hata kaydı: tek zip rapor).</li>
      <li><b>1.4.8:</b> Rötuş öncesi <b>Hazırlık</b> adımı: program yüzü gösterir, fırça veya serbest seçimle rötuş alanı düzeltilir; tek sürgülü rötuş yoğunluğu (Hafif / Orta / Güçlü); aşırı rötuş uyarısı; performans günlüğü (Ayarlar → Hata kaydı).</li>
      <li><b>1.4.7:</b> Listeden fotoğrafa dönünce kaldığı adımdan devam; kadraj kontrolü uyarısı; kenar tamamlama ayarı.</li>
      <li><b>1.4.6:</b> Başlıklar açılır/kapanır; yeni Seç aracı (V); Geri/İleri okları ve bilgi satırı; leke noktaları kırmızı→yeşil, sağ tıkla ayar/silme; Ön ayar kaydet; Kamera klasörü kaldırıldı.</li>
      <li><b>1.4.5:</b> Çubuklar sürüklenirken canlı etki eder (ölçekleme, fon, ışık/renk, omuz, Polaroid/Serbest); İt/çek, Şişir, Küçült fırçaları sürüklerken sonucu canlı gösterir; klon damgasında Alt basılıyken örnek alınacak bölge imleçte görünür; ticari olmayan modeller kapalı başlar; Polaroid dolgusu yumuşatıldı.</li>
      <li><b>Düzeltme (1.4.4):</b> İlk açılışta "yanıt vermiyor" sorunu için kalıcı pencere profili; yükleme ekranı arayüz yüklenene kadar açık kalır.</li>
      <li><b>Yeni (1.4.3):</b> Her ekranda Ana menü düğmesi; Polaroid ve Serbest Baskı'da fotoğrafa çift tıklayınca tam sayfa düzenleme (kaydır, yakınlaştır, renk, sıfırla).</li>
      <li><b>Yeni (1.4.3):</b> Leke fırçası toplu "Uygula"; Geri al fırçası opaklıklı ve en son katmanda; rötuş araçları sol sütunda; kayıt klasörü sorulur; modeller için ayrıntılı açıklamalar; ölçekleme sürükleme hatası giderildi.</li>
      <li><b>Yeni (1.4.2):</b> Manuel rötuşta Photoshop tarzı Yama (serbest çizim seçim, Kaynak/Hedef, Yayılım), sağ tıkla fırça boyutu ve sertlik penceresi, Akış ayarı; yeni araçlar: İyileştirme fırçası, Orijinale döndür, Parlama gider, Aydınlat, Karart, Göz/diş beyazlat, küçük harita.</li>
      <li><b>Yeni (1.4.2):</b> Açılış ekranında durum yazısı; yükleme ekranı ayrı işlemde çalışır, açılışta donma giderildi.</li>
      <li><b>Yeni (1.4):</b> Açılış animasyonu ve tek pencere kilidi: çift tıklayınca hemen yükleniyor penceresi görünür, tekrar tıklamak gerekmez, uygulama bir kez açılır.</li>
      <li><b>Yeni (1.4):</b> Manuel rötuş ekranı (klon damgası, yama, nokta iyileştirme, cilt yumuşatma) ve manuel dekupe · saç ekranı (saç fırçası, ekle, sil, yumuşat, keskinleştir, daralt, genişlet). Her vuruş anında görünür.</li>
      <li><b>Yeni (1.4):</b> Sade, yana kaydırılabilir araç çubukları ve fareyle ipucu balonları; vesikalık baskıda "Sayfa kopyası" kaldırıldı.</li>
      <li><b>Yeni (1.3):</b> Model Laboratuvarı: arka plan modellerini (BiRefNet Portre/Matting/HR Matting/Genel, BEN2, isteğe bağlı RMBG-2.0 ve ViTMatte) aynı fotoğrafta beyaz, koyu ve renkli zeminde yan yana karşılaştırın; "uzlaşı" önerisi; Ayarlar → Modeller (içe aktar, kapat, kaldır, lisans etiketi).</li>
      <li><b>Yeni (1.3):</b> Gelişmiş portre rötuşu (ten örneğine göre 3 ölçekli yumuşatma), klon damgası, keskinleştirme (Unsharp Mask), Şekillendir (it/çek, şişir, küçült, otomatik omuz hizalama; yüz kilitli).</li>
      <li><b>Yeni (1.3):</b> HEIC, AVIF, WebP, TIFF, şeffaf PNG ve kamera RAW (NEF, DNG, CR2, ARW…) girdileri; ayar çubuklarında ◄ ► hassas ok düğmeleri; degrade renk takas düğmesi; arşiv ve raporu sıfırlama (yönetici adı + şifre, yedekli); Sorun bildir; baskı öncesi son kontrol.</li>
      <li><b>Yeni (1.2):</b> saç tipi modları (kıvırcık, dalgalı, düz, kısa, örtülü) ve saça yakınlaşma; rötuşta kirpik, kaş, bıyık, sakal, burun delikleri koruması, koruma haritası, yüzdelik “geri al” fırçası, koruma fırçası, güvenli rötuş sınırı; leke işaretlerini silme (Delete / sağ tık).</li>
      <li><b>Yeni (1.2):</b> Polaroid (Instax Square) ve Serbest Baskı modülleri aktif; toplu işlem; müşteri ayar belleği; gerçek boyutlu baskı önizlemesi; ayarlarda ekran kartı aç/kapat (yalnız işlemci modu).</li>
      <li><b>Arka plan silme:</b> BiRefNet ile saç tellerine kadar ayırma, gri hale temizliği, tıklayarak düzeltme (Segment Anything) ve fırçalar.</li>
      <li><b>Fonlar:</b> biyometrik/vize için kurala uygun beyaz; vesikalıkta orijinal fon, 12 degrade fon ve degrade ayarları.</li>
      <li><b>Yüz temizleme:</b> yüz bölgeleme ile yalnız cilde rötuş, LaMa ile doğal leke onarımı, gözlük yansıması temizleme, göz altı, göz-diş beyazlatma, stil öğrenme, profiller.</li>
      <li><b>Ölçekleme:</b> Hayal Medya örneklerinden ölçülmüş şablonlar, kılavuz çizgileri, şablon görseli, elle ölçek-eğim-kaydırma.</li>
      <li><b>Uygunluk raporu:</b> göz, ağız, baş dönüklüğü ve eğikliği, baş ölçüsü, ışık dengesi, pozlama, netlik, kırmızı göz, gözlük.</li>
      <li><b>Baskı:</b> 10x15 referans dizimleri, yazıcı profilleri, test sayfası ve ölçek düzeltme, Kaydet ve Yazdır.</li>
      <li><b>Arşiv:</b> arşiv numaralı dosya adları, müşteri arşivi ve yeniden baskı, günlük rapor, online başvuru çıktısı.</li>
      <li><b>Yönetim:</b> yönetici kilidi, hızlı mod, ayar taşıma, hata kaydı, kısayol rehberi.</li>
    </ul>
    <h3 style="margin:0;font-size:13px;color:var(--soluk);letter-spacing:.08em">YAPAY ZEKA MODELLERİ · BİLGİSAYARDA, İNTERNETSİZ</h3>
    <table class="liste"><tbody>
      <tr><td><b>BiRefNet Portre</b></td><td>Arka plan</td><td>MIT</td></tr><tr><td><b>ISNet / U²-Net</b></td><td>Arka plan (yedek)</td><td>Apache 2.0</td></tr>
      <tr><td><b>EfficientSAM</b></td><td>Tıkla-düzelt</td><td>Apache 2.0</td></tr><tr><td><b>LaMa</b></td><td>Leke ve yansıma onarımı</td><td>Apache 2.0</td></tr>
      <tr><td><b>Yüz bölgeleme (BiSeNet)</b></td><td>Cilt, göz, dudak, saç</td><td>MIT</td></tr><tr><td><b>YuNet</b></td><td>Yüz bulma</td><td>MIT</td></tr></tbody></table>
    <div class="not">Donanım: ${esc(S.st?.donanim || "ilk işlemde belirlenir")}</div></div></div>`);
  modal("Hakkında", ic);
}

function kisayollar() {
  const satir = (k, a) => `<tr><td style="white-space:nowrap">${k}</td><td>${a}</td></tr>`;
  const ic = h(`<div class="modal-ic"><div class="not">Programı hızlı kullanmak için kısayollar ve ne işe yaradıkları:</div><table class="liste"><tbody>
    ${satir("<kbd>Ctrl</kbd>+<kbd>O</kbd>", "Fotoğraf ekle. Klasör de seçilebilir; fotoğraflar sıraya girer.")}
    ${satir("<kbd>Enter</kbd> / <kbd>→</kbd> (adım çubuğu)", "Sonraki adıma geç. Arka plan, rötuş ve ölçek otomatik hazırlanır.")}
    ${satir("<kbd>Ctrl</kbd>+<kbd>Z</kbd>", "Arka planda son düzeltmeyi, ölçeklemede kadrajı geri alır.")}
    ${satir("<kbd>A</kbd>", "Arka plan · Akıllı seçim: tıkladığınız bölgeyi kişiye ekler.")}
    ${satir("<kbd>S</kbd>", "Arka plan · Akıllı seçim: tıkladığınız bölgeyi fon sayar (siler).")}
    ${satir("<kbd>B</kbd> / <kbd>E</kbd>", "Arka plan · Fırça ile ekle / sil. <kbd>[</kbd> <kbd>]</kbd> fırça boyutu.")}
    ${satir("<kbd>M</kbd>", "Arka plan · Sonuç ↔ maske görünümü.")}
    ${satir("<kbd>Boşluk</kbd> + sürükle", "Görüntüyü kaydır. Fare tekerleği: yakınlaştır.")}
    ${satir("<kbd>L</kbd>", "Rötuş · Leke fırçası: tıklanan yeri temizler, bulunmuş lekeye tıklarsanız işareti kaldırır.")}
    ${satir("<kbd>G</kbd> / <kbd>P</kbd>", "Rötuş · Geri al fırçası (yüzdelik) / Koruma fırçası. <kbd>[</kbd> <kbd>]</kbd> fırça boyutu.")}
    ${satir("<kbd>K</kbd>", "Rötuş · Koruma haritasını göster (kirpik, kaş, bıyık, burun delikleri yeşil).")}
    ${satir("<kbd>Delete</kbd> / sağ tık", "Rötuş · Seçili leke işaretini sil (işarete tıklayıp seçin).")}
    ${satir("<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd>", "Ölçekleme · Fotoğrafı 0,1 mm kaydır (Shift ile 1 mm).")}
    ${satir("<kbd>+</kbd> / <kbd>-</kbd>", "Ölçekleme · Büyüt / küçült (%1).")}
    ${satir("<kbd>[</kbd> / <kbd>]</kbd>", "Ölçekleme · Eğim ver (0,5°).")}
    ${satir("<kbd>T</kbd>", "Ölçekleme · Şablonu göster / gizle.")}
    ${satir("<kbd>Ctrl</kbd>+<kbd>S</kbd>", "Baskı · Sadece kaydet. <kbd>Ctrl</kbd>+<kbd>P</kbd>: Kaydet ve yazdır.")}
    ${satir("<kbd>F1</kbd> <kbd>F2</kbd> <kbd>F3</kbd>", "Bu rehber · Ayarlar · Arşiv ve rapor.")}
    </tbody></table></div>`);
  modal("Kısayol rehberi", ic, true);
}

// ------------------------------------------------------------------ olaylar
$("#btnEkle").onclick = dosyaEkle;
$("#btnAna").onclick = anaMenu;
$("#btnAyar").onclick = () => ayarlar();
$("#btnArsiv").onclick = () => arsiv();
$("#btnHakkinda").onclick = hakkinda;
$("#btnKisayol").onclick = kisayollar;
$("#btnGeriAl").onclick = geriAl;
$("#btnTema").onclick = async () => { const t = document.documentElement.dataset.tema === "koyu" ? "acik" : "koyu"; temaUygula(t); S.ayar.tema = t; await api.update_settings({tema: t}); };

document.addEventListener("dragover", (e) => { e.preventDefault(); $(".birak")?.classList.add("ustunde"); });
document.addEventListener("dragleave", () => $(".birak")?.classList.remove("ustunde"));
document.addEventListener("drop", async (e) => {
  e.preventDefault(); $(".birak")?.classList.remove("ustunde");
  const files = [...e.dataTransfer.files];
  const yollar = files.map(f => f.pywebviewFullPath).filter(Boolean);
  if (yollar.length) return yollaEkle(yollar);
  for (const f of files) {
    const data = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); });
    ekle(await cagir("add_upload", f.name, data));
  }
});

document.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,textarea")) return;
  if (e.code === "Space") { bosluk = true; e.preventDefault(); }
  const k = e.key;
  if (k === "F1") { e.preventDefault(); kisayollar(); }
  if (k === "F2") { e.preventDefault(); ayarlar(); }
  if (k === "F3") { e.preventDefault(); arsiv(); }
  if (k === "Escape") kapat();
  if (e.ctrlKey && k.toLowerCase() === "o") { e.preventDefault(); dosyaEkle(); }
  if (e.ctrlKey && k.toLowerCase() === "z") { e.preventDefault(); S.adim === 2 && S.hazirlik ? hzYap("alan_geri") : (S.adim === 1 || S.adim === 2) && S.gecmisYap ? S.gecmisYap("genel_geri_al") : geriAl(); }
  if (e.ctrlKey && k.toLowerCase() === "y") { e.preventDefault(); S.gecmisYap && S.gecmisYap("genel_ileri_al"); }
  if (mesgul || !$("#modal").classList.contains("gizli")) return;
  if (k === "Enter" && S.adim === 2 && S.hazirlik) { hazirlikBitir(); return; }
  if (k === "Enter" && S.adim < 4) adimaGit(S.adim + 1);
  if (S.adim === 1) {
    const m = {v: "isaret", a: "sam+", s: "sam-", b: "firca+", e: "firca-", h: "kaydir"}[k.toLowerCase()];
    if (m) { S.arac = m; sahneCiz(); }
    if (k === "[") { S.firca = Math.max(6, S.firca - 6); } if (k === "]") { S.firca = Math.min(160, S.firca + 6); }
    if (k.toLowerCase() === "m") { gorunumYenile(S.gorunum === "maske" ? "sonuc" : "maske").then(sahneCiz); }
  }
  if (S.adim === 2 && !S.hazirlik) {
    const kk = k.toLowerCase();
    const m = {v: "o", l: "l", g: "g", p: "p", c: "k", s: "n", t: "t", m: "m", b: "b", z: "z"}[kk];
    if (m) { S.rArac = (S.rArac === m && m !== "k") ? "k" : m; sahneCiz(); }
    if (kk === "k") { S.rGor = S.rGor === "koruma" ? "sonuc" : "koruma"; S.st.gorsel_koruma = null; sahneCiz(); }
    if (k === "Delete" || k === "Backspace") { e.preventDefault(); S.silLeke && S.silLeke(); }
    if (k === "[") { S.firca = Math.max(6, S.firca - 6); sahneCiz(); } if (k === "]") { S.firca = Math.min(160, S.firca + 6); sahneCiz(); }
  }
  if (S.adim === 3) {
    const g = S.st.geom, st = e.shiftKey ? 1 : 0.1;
    const d = {ArrowLeft: {dx: +(g.dx - st).toFixed(2)}, ArrowRight: {dx: +(g.dx + st).toFixed(2)}, ArrowUp: {dy: +(g.dy - st).toFixed(2)}, ArrowDown: {dy: +(g.dy + st).toFixed(2)},
      "+": {zoom: +(g.zoom * 1.01).toFixed(4)}, "-": {zoom: +(g.zoom * 0.99).toFixed(4)}, "[": {rot: +(g.rot - 0.5).toFixed(2)}, "]": {rot: +(g.rot + 0.5).toFixed(2)}}[k];
    if (d) { e.preventDefault(); geomDegis(d); }
    if (k.toLowerCase() === "t") { S.ayar.sablon_goster = S.ayar.sablon_goster === false; api.update_settings({sablon_goster: S.ayar.sablon_goster}); sahneCiz(); panelCiz(); }
  }
  if (S.adim === 4 && e.ctrlKey && k.toLowerCase() === "s") { e.preventDefault(); kaydet(false); }
  if (S.adim === 4 && e.ctrlKey && k.toLowerCase() === "p") { e.preventDefault(); kaydet(true); }
});
document.addEventListener("keyup", (e) => { if (e.code === "Space") bosluk = false; });


// ------------------------------------------------------------------ ipucu balonu (tüm düğmelerde) ve araç çubuğu kaydırma
(function () {
  const ip = document.createElement("div"); ip.className = "ipucu"; document.body.appendChild(ip);
  let t = null, hedef = null;
  const gizle = () => { clearTimeout(t); hedef = null; ip.classList.remove("acik"); };
  document.addEventListener("mouseover", (e) => {
    const el = e.target.closest && e.target.closest("[title],[data-ip]");
    if (!el || el === hedef) return;
    if (el.hasAttribute("title")) { el.dataset.ip = el.getAttribute("title"); el.removeAttribute("title"); }
    if (!el.dataset.ip) return;
    gizle(); hedef = el;
    t = setTimeout(() => {
      ip.textContent = el.dataset.ip; ip.classList.add("acik");
      const r = el.getBoundingClientRect(), w = ip.offsetWidth, h = ip.offsetHeight;
      let x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
      let y = r.bottom + 10; if (y + h > window.innerHeight - 8) y = r.top - h - 10;
      ip.style.left = x + "px"; ip.style.top = y + "px";
    }, 280);
  });
  document.addEventListener("mouseout", (e) => { if (hedef && !(e.relatedTarget && hedef.contains(e.relatedTarget))) gizle(); });
  document.addEventListener("mousedown", gizle, true);
  document.addEventListener("wheel", (e) => {
    const bar = e.target.closest && e.target.closest(".araclar");
    if (bar && bar.scrollWidth > bar.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { bar.scrollLeft += e.deltaY; e.preventDefault(); e.stopPropagation(); }
  }, {passive: false, capture: true});
})();
