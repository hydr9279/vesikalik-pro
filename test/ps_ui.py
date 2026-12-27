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
            if name == 'ps_al': return await r.fulfill(json={**STATE, "ps_degisen": 0.42, "ps_uyari": ""})
            if name == 'ps_ayar': return await r.fulfill(json={"ok": True, "yol": "", "var": False, "bulunan": "C:/Program Files/Adobe/Adobe Photoshop 2025/Photoshop.exe"})
            if name in ('ps_birak', 'ps_geri_al'): return await r.fulfill(json=STATE)
            return await r.continue_()
        await pg.route('**/api/*', route)
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(st) => { S.isler=[{id:'j1',ad:'yuz.jpg',kucuk:st.gorsel,maskeli:true,analizli:true,rotuslu:true}]; S.cur='j1'; S.st=st; S.fid='bio56'; S.ayar.hizli_mod=false; S.ana=false; S.adim=2; ciz(); }""", STATE)
        await pg.wait_for_timeout(600)
        panel = await pg.inner_text('#panel')
        assert 'FREKANS AYIRMA' in panel.upper(), 'frekans paneli yok'
        print('frekans sürgüleri:', await pg.evaluate("['fr1','fr2','fr3','fr4'].map(i=>!!document.getElementById('k_'+i))"))
        await pg.evaluate("document.getElementById('k_fr3').value=-40; document.getElementById('k_fr3').dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(800)
        son = [c for c in cagrilar if c[0] == 'retouch'][-1][1][2]
        print('retouch frekans:', son.get('frekans'))
        assert son['frekans']['doku'] == -40
        assert 'Photoshop ile aç (rötuş)' in panel
        await pg.click('text=Photoshop ile aç (rötuş)'); await pg.wait_for_timeout(300)
        assert await pg.locator('#psBar').count() == 1, 'bar yok'
        print('bar:', (await pg.inner_text('#psBar'))[:90].replace('\n', ' '))
        await pg.wait_for_timeout(3800)
        print('API çağrıları:', [c[0] for c in cagrilar if c[0].startswith('ps_')])
        assert any(c[0] == 'ps_al' for c in cagrilar), 'ps_al çağrılmadı'
        await pg.screenshot(path='/tmp/ps1.png')
        await pg.click('#psBit'); await pg.wait_for_timeout(300)
        assert await pg.locator('#psBar').count() == 0
        # arka plan
        await pg.evaluate("S.adim=1; ciz()"); await pg.wait_for_timeout(500)
        print('arka plan PS düğmesi:', 'Photoshop ile aç (maske)' in await pg.inner_text('#panel'))
        print('JS hataları:', errs)
        await br.close()
asyncio.run(main())
