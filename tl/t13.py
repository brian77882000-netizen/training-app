import os
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
import asyncio
from playwright.async_api import async_playwright
# v6.14：按確定會跳「還能做」選單、存完會跳置中計時器 → 測試用這個代替直接點確定
async def SAVE(pg):
    await pg.click('[data-a=save]'); await pg.wait_for_timeout(120)
    if await pg.locator('[data-a=rirPick]').count():
        v=await pg.evaluate("S.cur.rir==null?'x':String(S.cur.rir)"); await pg.click(f'[data-a=rirPick][data-v="{v}"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(120)
    if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
async def go():
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme='light'); errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(TEST);await pg.wait_for_timeout(3000)
        lv0=await pg.evaluate('JSON.stringify(figState().lv)')
        await pg.evaluate("ls.set('tl_sopen',['記錄','進階'])");await pg.click('nav [data-v=settings]');await pg.wait_for_timeout(300)
        await pg.click('[data-a=grow][data-k=人物成長倍率][data-v="2"]');await pg.wait_for_timeout(300)
        lv1=await pg.evaluate('JSON.stringify(figState().lv)'); print(lv0);print(lv1)
        el=await pg.query_selector('text=人物成長強度'); await el.scroll_into_view_if_needed(); await pg.screenshot(path='g_set.png')
        await pg.click('[data-a=train]') if False else await pg.click('nav [data-v=day]')
        (await pg.click('[data-a=freeTrain]') if await pg.locator('[data-a=freeTrain]').count() else (await pg.click('text=開始訓練'), await pg.click('[data-a=freeTrain]')));await pg.click('#pickList >> text=平板啞鈴臥推');await pg.wait_for_timeout(800)
        await SAVE(pg);await pg.wait_for_timeout(200);await SAVE(pg);await pg.wait_for_timeout(200)
        print('rests',await pg.evaluate("JSON.stringify(dayLogs(today()).map(l=>l.rest))"))
        await pg.click('[data-a=go][data-v=day]');await pg.wait_for_timeout(300)
        await pg.evaluate("const i=document.querySelector('[data-se=start]');i.value='20:30';i.dispatchEvent(new Event('change',{bubbles:true}))")
        await pg.wait_for_timeout(300);print('session',await pg.evaluate('JSON.stringify(sessionOf(today()))'),await pg.evaluate('startOf(today())'))
        await pg.screenshot(path='g_day.png')
        await pg.click('[data-a=dayNav][data-v="-1"]');await pg.wait_for_timeout(300);await pg.screenshot(path='g_past.png')
        print(errs);await b.close()
asyncio.run(go())
