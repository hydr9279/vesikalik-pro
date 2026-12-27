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
        async def route(r):
            name = r.request.url.split('/api/')[1]
            body = json.loads(r.request.post_data or '[]')
            if name in ('alan_durum', 'alan_islem', 'alan_ayar', 'alan_geri'):
                cagrilar.append((name, body))
                if name == 'alan_islem': ALAN['alan_sayisi'] += 1
                if name == 'alan_geri': ALAN['alan_sayisi'] = max(0, ALAN['alan_sayisi'] - 1)
                if name == 'alan_ayar':
                    if len(body) > 3 and body[3] is not None: ALAN['alan_yumusak'] = body[3]
                    if body[2] in ('yuz', 'bos'): ALAN['alan_taban'] = body[2]
                    if len(body) > 4 and body[4]: ALAN['alan_sayisi'] = 0
                return await r.fulfill(json={**ALAN})
            if name == 'retouch':
                cagrilar.append((name, body)); return await r.fulfill(json=STATE)
            return await r.continue_()
        await pg.route('**/api/*', route)
        await pg.goto('http://127.0.0.1:8765/index.html'); await pg.wait_for_timeout(2500)
        await pg.evaluate("""(st) => { S.isler=[{id:'j1',ad:'yuz.jpg',kucuk:st.gorsel,maskeli:true,analizli:true,rotuslu:false}]; S.cur='j1'; S.st=st; S.fid='bio56'; S.ayar.hizli_mod=false; S.ana=false; S.adim=1; ciz(); }""", STATE)
        await pg.wait_for_timeout(500)
        await pg.evaluate("adimaGit(2)"); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("S.hazirlik === true && S.adim === 2"), "Hazırlık açılmadı"
        print('panel:', (await pg.inner_text('#panel'))[:120].replace('\n', ' | '))
        print('alt düğme:', await pg.inner_text('#btnIleri'))
        await pg.screenshot(path='/tmp/hz1.png')
        box = await pg.locator('.tuval-ic').bounding_box()
        # fırçayla çıkar
        await pg.mouse.move(box['x'] + box['width'] * .3, box['y'] + box['height'] * .4); await pg.mouse.down()
        await pg.mouse.move(box['x'] + box['width'] * .5, box['y'] + box['height'] * .45, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(600)
        # serbest seçim ekle
        await pg.click('.arac-d[data-a="ekle-s"]'); await pg.wait_for_timeout(300)
        pts = [(.3, .6), (.7, .6), (.7, .85), (.3, .85)]
        await pg.mouse.move(box['x'] + box['width'] * pts[0][0], box['y'] + box['height'] * pts[0][1]); await pg.mouse.down()
        for x, y in pts[1:] + [pts[0]]: await pg.mouse.move(box['x'] + box['width'] * x, box['y'] + box['height'] * y, steps=4)
        await pg.mouse.up(); await pg.wait_for_timeout(600)
        print('işlem sayısı:', await pg.evaluate("S.hz.alan_sayisi"))
        await pg.screenshot(path='/tmp/hz2.png')
        await pg.click('#hzGeri'); await pg.wait_for_timeout(500)
        print('geri sonrası:', await pg.evaluate("S.hz.alan_sayisi"))
        await pg.select_option('#hzTb', 'bos'); await pg.wait_for_timeout(500)
        print('taban:', await pg.evaluate("S.hz.alan_taban"))
        # başlat
        await pg.click('#btnIleri'); await pg.wait_for_timeout(1500)
        print('hazirlik kapandı:', await pg.evaluate("S.hazirlik === false"), '| adım:', await pg.evaluate("S.adim"))
        print('panel:', (await pg.inner_text('#panel'))[:90].replace('\n', ' | '))
        await pg.screenshot(path='/tmp/hz3.png')
        print('yoğunluk düğmeleri:', await pg.evaluate("[...document.querySelectorAll('#yog button')].map(b=>b.textContent+(b.classList.contains('secili')?'*':''))"))
        await pg.click('#yog button[data-y="guclu"]'); await pg.wait_for_timeout(600)
        print('retouch son çağrı:', [c for c in cagrilar if c[0]=='retouch'][-1][1][2])
        await pg.evaluate("S.st.asiri={kalan:0.4,durum:'bad',metin:'Cilt dokusunun yalnızca %40 kaldı'}; panelCiz()"); await pg.wait_for_timeout(300)
        print('uyarı:', await pg.evaluate("(document.querySelector('.uyari-kutu')||{}).textContent"))
        await pg.screenshot(path='/tmp/hz4.png')
        print('API çağrıları:', [c[0] for c in cagrilar])
        print('JS hataları:', errs)
        await br.close()
asyncio.run(main())
