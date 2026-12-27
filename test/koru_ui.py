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
            if name in ('retouch','rotus_firca_toplu'): return await r.fulfill(json=STATE)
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
        await pg.evaluate("S.rArac='p'; S.arac='p'; ciz()"); await pg.wait_for_timeout(600)
        # alt çubuk: Geri/İleri sağda (uyarı yoksa) 
        await pg.evaluate("S.adim=1; ciz()"); await pg.wait_for_timeout(400)
        r = await pg.evaluate("(()=>{const f=document.querySelector('footer.alt').getBoundingClientRect(),b=document.getElementById('btnIleri').getBoundingClientRect();return [f.right,b.right]})()")
        print('alt bar sağ kenar:', r); assert r[0]-r[1] < 40, 'İleri sağda değil'
        await pg.evaluate("S.adim=2; S.rArac='p'; S.arac='p'; ciz()"); await pg.wait_for_timeout(700)
        print('araç:', await pg.evaluate("S.rArac"), '| Uygula düğmesi:', await pg.is_visible('#kUygula'))
        box = await pg.evaluate("(()=>{const r=document.querySelector('.sahne-alan, #sahne, .alan')?.getBoundingClientRect();return r?[r.left,r.top,r.width,r.height]:null})()")
        ic = await pg.evaluate("(()=>{const im=document.querySelector('#sahne img, .sahne img, .alan img');const r=im.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        x0, y0, w, h_ = ic
        for k in range(3):
            await pg.mouse.move(x0 + w*0.3 + k*40, y0 + h_*0.4); await pg.mouse.down()
            for i in range(1, 6): await pg.mouse.move(x0 + w*0.3 + k*40 + i*8, y0 + h_*0.4 + i*6)
            await pg.mouse.up(); await pg.wait_for_timeout(250)
        n = await pg.evaluate("(S.bKoru.j1||[]).length"); print('bekleyen darbe:', n); assert n == 3
        assert not any(c[0] in ('rotus_firca', 'rotus_firca_toplu') for c in cagrilar), 'darbe başına işlem yapıldı'
        print('sayaç:', await pg.inner_text('#kSay'))
        await pg.click('#kGeri'); await pg.wait_for_timeout(200)
        assert await pg.evaluate("S.bKoru.j1.length") == 2
        await pg.click('#kUygula'); await pg.wait_for_timeout(600)
        c = [c for c in cagrilar if c[0] == 'rotus_firca_toplu']; print('toplu çağrı:', len(c), 'darbe:', len(c[0][1][2]['strokes']))
        assert len(c) == 1 and len(c[0][1][2]['strokes']) == 2
        assert await pg.evaluate("S.bKoru.j1.length") == 0
        await pg.screenshot(path='/tmp/koru.png')
        print('JS hataları:', errs)
        await br.close()
asyncio.run(main())
