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
async def go(scheme):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=scheme,has_touch=True)
        pg=await ctx.new_page()
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(e.stack)[:300]));pg.on('console',lambda m:errs.append('C:'+m.text) if m.type=='error' else None)
        await pg.goto(TEST);await pg.wait_for_timeout(3500)
        P=lambda n:f'v6_{scheme}_{n}.png'
        await pg.click('text=訓練 >> nth=-1') if False else await pg.click('[data-a=train]')
        (await pg.click('[data-a=freeTrain]') if await pg.locator('[data-a=freeTrain]').count() else (await pg.click('text=開始訓練'), await pg.click('[data-a=freeTrain]')));await pg.click('#pickList >> text=平板啞鈴臥推');await pg.wait_for_timeout(1500)
        await pg.click('[data-a=eqOpen]');await pg.click('[data-a=side][data-v=單手]')
        await pg.click('[data-a=kp][data-v=w]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '22'];await pg.click('[data-a=kpOk]')
        await SAVE(pg);await pg.wait_for_timeout(500);await pg.screenshot(path=P('1cheer'))
        await pg.wait_for_timeout(2500);await pg.screenshot(path=P('2timer'),full_page=True)
        await pg.click('.restbar');await pg.click('[data-a=restGo]');await pg.wait_for_timeout(300)
        print('timer after tap',await pg.evaluate('!!S.timer'))
        await pg.evaluate('S.cur.rir=1');await SAVE(pg);await pg.wait_for_timeout(400)
        # 超級組
        await pg.click('[data-a=more]');await pg.click('[data-a=ssAdd]');await pg.wait_for_timeout(300);await pg.click('#pickList >> text=引體向上');await pg.wait_for_timeout(800)
        await pg.screenshot(path=P('3ssB'),full_page=True)
        await pg.click('[data-a=ssTab][data-v="0"]');await SAVE(pg);await pg.wait_for_timeout(300)
        print('after A save turn',await pg.evaluate('S.ss.turn'),'timer',await pg.evaluate('!!S.timer'))
        await SAVE(pg);await pg.wait_for_timeout(300)
        print('after B save turn',await pg.evaluate('S.ss.turn'),'timer',await pg.evaluate('!!S.timer'))
        await pg.screenshot(path=P('4ss'),full_page=True)
        # 左滑刪除
        it=await pg.query_selector('.swrow .it'); bb=await it.bounding_box()
        cdp=await ctx.new_cdp_session(pg)
        y=bb['y']+bb['height']/2; x0=bb['x']+bb['width']-30
        await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x0,'y':y}]})
        for i in range(1,8): await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x0-i*18,'y':y}]})
        await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        await pg.wait_for_timeout(500);await pg.screenshot(path=P('5swipe'))
        n0=await pg.evaluate('S.logs.length')
        await pg.click('.swrow .delbtn >> nth=0');await pg.wait_for_timeout(300);await pg.screenshot(path=P('6confirm'))
        await pg.click('[data-a=confirmDel]');await pg.wait_for_timeout(300)
        print('deleted',n0-await pg.evaluate('S.logs.length'))
        # 自動結算
        await pg.evaluate("dayLogs(today()).forEach(l=>{l.time='06:00'}); S.sessions.forEach(s=>{if(s.date===today())s.start='05:50'}); autoEnd();")
        print('session',await pg.evaluate('JSON.stringify(sessionOf(today()))'))
        await pg.click('nav [data-v=day]');await pg.wait_for_timeout(300);await pg.screenshot(path=P('7day'),full_page=True)
        await pg.click('text=結束訓練');await pg.wait_for_timeout(2000);await pg.screenshot(path=P('8sum'),full_page=True)
        print('saved',await pg.evaluate('JSON.stringify(window.__SAVED.map(s=>[s.time,s.ex,s.w,s.r,s.rir,s.est,s.side,s.rest,s.note]))'))
        print(errs[:6]);await b.close()
asyncio.run(go(sys.argv[1]))
