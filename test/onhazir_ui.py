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
        pg = await br.new_page(viewport={'width': 1440, 'height': 900})
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        durum = {"j2": "calisiyor"}; n = {"d": 0}
        async def route(r):
            name = r.request.url.split('/api/')[1]
            body = json.loads(r.request.post_data or '[]')
            cagrilar.append((name, body))
            if name == 'on_hazirla': return await r.fulfill(json={"ok": True, "basladi": True})
            if name == 'on_hazir_durum':
                n["d"] += 1
                if n["d"] >= 2: durum["j2"] = "hazir"
                return await r.fulfill(json={"ok": True, "durum": durum})
            return await r.continue_()
        await pg.route('**/api/*', route)
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(st) => { S.isler=[{id:'j1',ad:'a.jpg',kucuk:st.gorsel,analizli:true,maskeli:true,not:'Bekliyor'},{id:'j2',ad:'b.jpg',kucuk:st.gorsel,not:'Bekliyor'}]; S.cur='j1'; S.st=st; S.fid='bio56'; S.ayar.arka_hazirlik=true; S.ana=false; S.adim=1; ciz(); }""", STATE)
        await pg.evaluate("siradakiHazirla()"); await pg.wait_for_timeout(600)
        print('başlayınca not:', await pg.evaluate("S.isler[1].not"), '|', await pg.evaluate("S.isler[1].onh"))
        assert await pg.evaluate("S.isler[1].onh") == 'calisiyor'
        await pg.wait_for_timeout(6500)
        print('bitince not:', await pg.evaluate("S.isler[1].not"), '|', await pg.evaluate("S.isler[1].onh"))
        assert await pg.evaluate("S.isler[1].onh") == 'hazir'
        # kapalıyken tetiklenmez
        await pg.evaluate("S.isler.push({id:'j3',ad:'c.jpg',kucuk:S.isler[0].kucuk,not:'Bekliyor'}); S.ayar.arka_hazirlik=false"); n_once = len([c for c in cagrilar if c[0]=='on_hazirla'])
        await pg.evaluate("siradakiHazirla()"); await pg.wait_for_timeout(400)
        assert len([c for c in cagrilar if c[0]=='on_hazirla']) == n_once, 'kapalıyken çağrıldı'
        print('kapalıyken çağrı yok: tamam')
        print('JS hataları:', errs)
        await br.close()
asyncio.run(main())
