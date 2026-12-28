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
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+str(e.stack)[:200]))
        await pg.goto(TEST);await pg.wait_for_timeout(3000)
        await pg.click('[data-a=train]');(await pg.click('[data-a=freeTrain]') if await pg.locator('[data-a=freeTrain]').count() else (await pg.click('text=開始訓練'), await pg.click('[data-a=freeTrain]')));await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'c_{sc}_pick.png',full_page=True)
        await pg.click('#pickList >> text=跑步（戶外）');await pg.wait_for_timeout(1200)
        # 正在跑：假裝之前有一組重訓在 1 小時前，不該結算
        await pg.evaluate("S.logs.push({id:'x1',date:today(),time:hm(),ex:'深蹲',eq:'槓鈴',alg:'含槓',type:'正式',w:60,r:5,rir:2,hard:'是',e1:70,note:''});autoEnd(true)")
        print('during run end =',await pg.evaluate('JSON.stringify(sessionOf(today()))'))
        for f,ks in [('km','5.2'),('min','31'),('sec','20'),('hr','152')]:
            await pg.click(f'[data-a=kp][data-v={f}]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in ks];await pg.click('[data-a=kpOk]')
        await pg.screenshot(path=f'c_{sc}_run.png',full_page=True)
        await SAVE(pg);await pg.wait_for_timeout(500);await pg.screenshot(path=f'c_{sc}_saved.png')
        print('saved',await pg.evaluate('JSON.stringify(window.__SAVED.slice(-1))'))
        await pg.click('[data-a=go][data-v=day]');await pg.wait_for_timeout(300);await pg.screenshot(path=f'c_{sc}_day.png',full_page=True)
        await pg.click('text=結束訓練');await pg.wait_for_timeout(1500);await pg.screenshot(path=f'c_{sc}_sum.png',full_page=True)
        await pg.click('[data-a=endDone]');await pg.click('nav [data-v=ana]');await pg.wait_for_timeout(400)
        await pg.screenshot(path=f'c_{sc}_ana.png',full_page=True)
        el=await pg.query_selector('#anaBody');await el.screenshot(path=f'c_{sc}_anabody.png')
        print('start',await pg.evaluate('startOf(today())'))
        print(errs);await b.close()
asyncio.run(go(sys.argv[1]))
