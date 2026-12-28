import os
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
import asyncio,sys
from playwright.async_api import async_playwright
from PIL import Image
# v6.14：按確定會跳「還能做」選單、存完會跳置中計時器 → 測試用這個代替直接點確定
async def SAVE(pg):
    await pg.click('[data-a=save]'); await pg.wait_for_timeout(120)
    if await pg.locator('[data-a=rirPick]').count():
        v=await pg.evaluate("S.cur.rir==null?'x':String(S.cur.rir)"); await pg.click(f'[data-a=rirPick][data-v="{v}"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(120)
    if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
async def go(scheme):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=scheme)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(e.stack)[:300]));pg.on('console',lambda m:errs.append('C:'+m.text) if m.type=='error' else None)
        await pg.goto(TEST);await pg.wait_for_timeout(3500)
        await pg.screenshot(path=f'h_{scheme}_1home.png',full_page=True)
        await pg.click('[data-a=motion][data-v=走路]');await pg.wait_for_timeout(600);await pg.screenshot(path=f'h_{scheme}_2walk.png')
        # 月曆點某天
        await pg.click('[data-a=mon][data-v="-1"]');await pg.wait_for_timeout(300)
        await pg.click('[data-a=openDay][data-v="2026-11-30"]');await pg.wait_for_timeout(400);await pg.screenshot(path=f'h_{scheme}_3day.png',full_page=True)
        # 往後翻到今天（測試資料停在 11/30，今天會一直變）
        for _ in range(40):
            await pg.click('[data-a=dayNav][data-v="1"]');await pg.wait_for_timeout(200)
            if await pg.locator('text=開始訓練').count(): break
        (await pg.click('[data-a=freeTrain]') if await pg.locator('[data-a=freeTrain]').count() else (await pg.click('text=開始訓練'), await pg.click('[data-a=freeTrain]')));await pg.click('#pickList >> text=平板啞鈴臥推');await pg.wait_for_timeout(1500)
        await pg.screenshot(path=f'h_{scheme}_4set.png',full_page=True)
        await pg.click('[data-a=kp][data-v=w]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '30'];await pg.click('[data-a=kpOk]')
        await pg.evaluate('S.cur.rir=2');await SAVE(pg);await pg.wait_for_timeout(400)
        await pg.click('[data-a=go][data-v=day]');await pg.wait_for_timeout(300);await pg.screenshot(path=f'h_{scheme}_5day.png',full_page=True)
        await pg.click('text=結束訓練');await pg.wait_for_timeout(2500);await pg.screenshot(path=f'h_{scheme}_6sum.png',full_page=True)
        await pg.click('[data-a=endDone]');await pg.wait_for_timeout(800)
        await pg.evaluate("modSet('成就',true);render()");await pg.click('nav [data-v=ach]');await pg.wait_for_timeout(500);await pg.screenshot(path=f'h_{scheme}_7ach.png',full_page=True)
        # 補記舊日子
        await pg.click('nav [data-v=day]');await pg.click('[data-a=dayNav][data-v="-1"]');await pg.wait_for_timeout(200)
        await pg.click('[data-a=go][data-v=pick]');await pg.click('#pickList >> text=引體向上');await pg.wait_for_timeout(800)
        await SAVE(pg);await pg.wait_for_timeout(300)
        print(scheme,'saved',await pg.evaluate('JSON.stringify(window.__SAVED.map(s=>[s.date,s.time,s.ex,s.w,s.r,s.rest]))'))
        print(errs[:6]);await b.close()
asyncio.run(go(sys.argv[1]))
