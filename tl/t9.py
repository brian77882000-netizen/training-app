import os
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
import asyncio,sys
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
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme='dark',has_touch=True)
        pg=await ctx.new_page(); errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(TEST);await pg.wait_for_timeout(3500)
        await pg.evaluate('window.scrollTo(0,99999)');await pg.wait_for_timeout(300);await pg.screenshot(path='f_home_bottom.png')
        for v in ['1.45']:
            await pg.evaluate(f"ls.set('tl_fs',{v});applyFont();render()");await pg.wait_for_timeout(500)
            await pg.screenshot(path=f'f_home_{v}.png',full_page=True)
            await pg.click('[data-a=train]');(await pg.click('[data-a=freeTrain]') if await pg.locator('[data-a=freeTrain]').count() else (await pg.click('text=開始訓練'), await pg.click('[data-a=freeTrain]')));await pg.click('#pickList >> text=平板啞鈴臥推');await pg.wait_for_timeout(1200)
            await pg.screenshot(path=f'f_set_{v}.png',full_page=True)
            await pg.click('[data-a=kp][data-v=w]');await pg.wait_for_timeout(200);await pg.screenshot(path=f'f_kp_{v}.png')
            await pg.click('[data-a=key][data-v="2"]');await pg.click('[data-a=kpOk]');await SAVE(pg);await pg.wait_for_timeout(300)
        # 模擬：中午記的組、晚上才打開
        await pg.evaluate("dayLogs(today()).forEach(l=>{l.time='12:00'}); S.sessions.forEach(s=>{if(s.date===today()){s.start='11:50';s.end=''}}); S.screen='day'; render();")
        print('session',await pg.evaluate('JSON.stringify(sessionOf(today()))'))
        await pg.screenshot(path='f_day.png')
        await pg.click('nav [data-v=settings]');await pg.wait_for_timeout(300);await pg.screenshot(path='f_settings.png',full_page=True)
        print(errs);await b.close()
asyncio.run(go())
