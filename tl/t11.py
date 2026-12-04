import os
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
import asyncio
from playwright.async_api import async_playwright
async def go():
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        for sc in ['light','dark']:
            pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto(TEST);await pg.wait_for_timeout(2500)
            # mock 資料比較舊：把今天往後一點的資料拿來看 28 天
            await pg.click('nav [data-v=ana]');await pg.wait_for_timeout(300)
            await pg.click('[data-a=anaP][data-v="28"]');await pg.wait_for_timeout(200)
            await pg.fill('#anaSl','56') if False else await pg.evaluate("const s=document.getElementById('anaSl');s.value=56;s.dispatchEvent(new Event('input',{bubbles:true}))")
            await pg.select_option('#anaTg','6');await pg.wait_for_timeout(200)
            await pg.click('[data-a=anaOpen][data-v=側三角]');await pg.wait_for_timeout(200)
            for _ in range(3): await pg.click('[data-a=ptg][data-v=側三角][data-k="-1"]')
            await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'b_{sc}.png',full_page=True)
            print(sc,errs,await pg.evaluate("S.settings['部位目標']"))
        await b.close()
asyncio.run(go())
