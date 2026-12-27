"""Hazırlık ekranı arayüz testi: motor yanıtları taklit edilir (modeller gerekmez)."""
import asyncio, base64, json, re
from playwright.async_api import async_playwright
from PIL import Image
import io
im = Image.open('/tmp/yuz.jpg').convert('RGB'); im.thumbnail((700, 900))
b = io.BytesIO(); im.save(b, 'JPEG', quality=80); IMG = 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
STATE = {"ok": True, "id": "j1", "gorsel": IMG, "olcu": {}, "uygunluk": [], "donanim": "CPU", "model": "x", "matte": {},
         "rotus": {"leke": 55, "yumusatma": 25, "doku": 70, "parlama": 40, "gozalti": 15, "goz_beyaz": 0, "dis_beyaz": 0, "gozluk": 0, "pozlama": 0, "kontrast": 0, "sicaklik": 0,
                   "oto_beyaz": False, "oto_ofs": [0, 0, 0], "stil": "", "stil_guc": 100, "koruma": 85, "guvenli": True, "pro": {}, "keskin": {"miktar": 0, "yaricap": 1, "esik": 0, "cilt_koru": True}},
         "gecmis": {}, "geom": {"zoom": 1, "dx": 0, "dy": 0, "rot": 0}, "bg": {}, "lekeler": [], "alan_sayisi": 0, "firca_sayisi": [0, 0], "supheli": []}
ALAN = {"ok": True, "gorsel": IMG, "alan_sayisi": 0, "alan_taban": "yuz", "alan_yumusak": 40}
cagrilar = []
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await br.new_page(viewport={'width': 1440, 'height': 1000})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        kontrol = {"n": 0}
        async def route(r):
            name = r.request.url.split('/api/')[1]
            body = json.loads(r.request.post_data or '[]')
            cagrilar.append((name, body))
            if name == 'retouch': return await r.fulfill(json=STATE)
            if name == 'ps_ac': return await r.fulfill(json={"ok": True, "aciklayan": "photoshop", "dosya": "x.png"})
            if name == 'ps_kontrol':
                kontrol["n"] += 1
                return await r.fulfill(json={"ok": True, "aktif": True, "degisti": kontrol["n"] == 2})
            if name == 'ps_al': return await r.fulfill(json={**STATE, "ps_hazir": True})
            if name == 'ps_ayar': return await r.fulfill(json={"ok": True, "yol": "", "var": False, "bulunan": "C:/Program Files/Adobe/Adobe Photoshop 2025/Photoshop.exe"})
            if name in ('ps_birak', 'ps_geri_al'): return await r.fulfill(json=STATE)
            return await r.continue_()
        await pg.route('**/api/*', route)
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(st) => { S.isler=[{id:'j1',ad:'yuz.jpg',kucuk:st.gorsel,maskeli:true,analizli:true,rotuslu:true}]; S.cur='j1'; S.st=st; S.fid='bio56'; S.ayar.hizli_mod=false; S.ana=false; S.adim=2; ciz(); }""", STATE)
        await pg.wait_for_timeout(600)
        panel = await pg.inner_text('#panel')
        assert 'Photoshop ile aç' not in panel, 'panelde PS düğmesi kalmamalı'
        print('alt bar PS düğmesi:', await pg.is_visible('#btnPs'), '| yazı:', (await pg.inner_text('#btnPs')))
        print('kırmızı:', await pg.evaluate("getComputedStyle(document.getElementById('btnPs')).backgroundColor"))
        uy = await pg.inner_text('#altUyari'); print('sabit uyarı:', uy[:110].replace('\n', ' '))
        assert await pg.is_visible('#altUyari') and 'Ctrl+S' in uy and 'Ölçekleme' in uy
        await pg.screenshot(path='/tmp/ps1.png')
        await pg.click('#btnPs'); await pg.wait_for_timeout(300)
        print('alt:', await pg.inner_text('#btnPs'))
        await pg.wait_for_timeout(3800)
        print('API çağrıları:', [c[0] for c in cagrilar if c[0].startswith('ps_')])
        assert any(c[0] == 'ps_al' for c in cagrilar), 'ps_al çağrılmadı'
        print('adım sonra:', await pg.evaluate("S.adim"))
        assert await pg.evaluate("S.adim") == 3, 'Ölçekleme adımına geçmedi'
        # Arka plan sekmesinde PS düğmesi yok
        await pg.evaluate("S.adim=1; ciz()"); await pg.wait_for_timeout(500)
        ab = await pg.inner_text('#panel'); print('arka plan PS düğmesi var mı:', 'Photoshop ile aç' in ab); assert 'Photoshop ile aç' not in ab
        print('arka planda alt bar PS:', await pg.is_visible('#btnPs'))
        print('JS hataları:', errs)
        await br.close()
asyncio.run(main())
