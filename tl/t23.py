# v6.22：一天多場（早上跑步、下午重訓分開）、每場時間可改、跑步後按訓練照樣選範本、休息畫面按鈕不斷行
import os,asyncio,sys,datetime
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1])
async def SAVE(pg):
    await pg.click('[data-a=save]'); await pg.wait_for_timeout(150)
    if await pg.locator('[data-a=rirPick]').count():
        v=await pg.evaluate("S.cur.rir==null?'x':String(S.cur.rir)"); await pg.click(f'[data-a=rirPick][data-v="{v}"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(150)
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(e.stack)[:300]))
        ev=pg.evaluate; sh=lambda n:pg.screenshot(path=f'v22_{sc}_{n}.png',full_page=True)
        day=datetime.date(2026,12,16)
        await pg.clock.set_system_time(datetime.datetime(2026,12,16,7,0))
        await pg.goto(TEST);await pg.wait_for_timeout(2500)
        await pg.click('[data-a=train]');await pg.wait_for_timeout(300)
        ok(await ev("S.screen")=='tplpick','早上按訓練：範本選單')
        await pg.click('[data-a=quickRun] >> nth=0');await pg.wait_for_timeout(1000)
        for f,ks in [('km','5'),('min','30')]:
            await pg.click(f'[data-a=kp][data-v={f}]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in ks];await pg.click('[data-a=kpOk]')
        await pg.clock.set_system_time(datetime.datetime(2026,12,16,7,32))
        await SAVE(pg);await pg.wait_for_timeout(500)
        ok(await ev("dayLogs(today()).length")==1,'跑步存好')
        await ev("S.screen='home';render()")
        # 下午
        await pg.clock.set_system_time(datetime.datetime(2026,12,16,17,0)); await ev("autoEnd(true);render()")
        g=await ev("JSON.stringify(daySess(today()).map(g=>[g.n,g.start,g.end]))"); ok(g=='[[1,"07:00","07:34"]]','早上那場已結算 '+g)
        await pg.click('[data-a=train]');await pg.wait_for_timeout(300)
        ok(await ev("S.screen")=='tplpick','跑完步再按訓練：還是範本選單')
        await sh('1pick')
        await pg.click('.tplbtn.next');await pg.wait_for_timeout(300)
        await pg.click('[data-a=planNext]');await pg.wait_for_timeout(600)
        await pg.click('[data-a=kp][data-v=w]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '20'];await pg.click('[data-a=kpOk]')
        await pg.clock.set_system_time(datetime.datetime(2026,12,16,17,5))
        await SAVE(pg);await pg.wait_for_timeout(400)
        await sh('2rest')
        if await pg.locator('.tov').count():
            hs=await ev("[...document.querySelectorAll('.tbtns .btn')].map(b=>b.getBoundingClientRect().height)")
            ok(len(hs)==2 and abs(hs[0]-hs[1])<1 and hs[0]<70,'休息畫面兩個按鈕一樣高、不斷行 '+str(hs))
            await pg.click('[data-a=tMin]')
        print("rows0",await ev("JSON.stringify(S.sessions.filter(x=>x.date===today()))"))
        g=await ev("JSON.stringify(daySess(today()).map(g=>[g.n,g.start,g.end,g.logs.length]))")
        ok(g=='[[1,"07:00","07:34",1],[2,"17:00","",1]]','分成兩場 '+g)
        await pg.click('[data-a=go][data-v=day] >> nth=0') if await pg.locator('[data-a=go][data-v=day]').count() else await ev("S.screen='day';render()")
        await pg.wait_for_timeout(300); await sh('3day')
        ok(await pg.locator('.startline').count()==2,'訓練頁兩行時間')
        # 改第一場結束時間
        await ev("const i=document.querySelector('.tin[data-se=end][data-n=\"1\"]');i.value='07:40';i.dispatchEvent(new Event('change',{bubbles:true}))")
        await pg.wait_for_timeout(200)
        g=await ev("JSON.stringify(daySess(today()).map(g=>[g.n,g.start,g.end]))"); ok(g=='[[1,"07:00","07:40"],[2,"17:00",""]]','改第一場結束 '+g)
        await ev("const i=document.querySelector('.tin[data-se=start][data-n=\"2\"]');i.value='16:50';i.dispatchEvent(new Event('change',{bubbles:true}))")
        await pg.wait_for_timeout(200)
        g=await ev("JSON.stringify(daySess(today()).map(g=>[g.n,g.start,g.end]))"); ok(g=='[[1,"07:00","07:40"],[2,"16:50",""]]','改第二場開始 '+g)
        sv=await ev("JSON.stringify(S.sessions.filter(x=>x.date===today()).map(x=>[x.n,x.start,x.end,x.note]))"); print('rows',sv)
        # 結束訓練
        await pg.clock.set_system_time(datetime.datetime(2026,12,16,17,40))
        await pg.click('text=結束訓練');await pg.wait_for_timeout(1200);await sh('4sum')
        await pg.click('[data-a=endDone]');await pg.wait_for_timeout(300)
        g=await ev("JSON.stringify(daySess(today()).map(g=>[g.n,g.start,g.end]))"); ok(g=='[[1,"07:00","07:40"],[2,"16:50","17:40"]]','結束訓練只結第二場 '+g)
        # 舊資料：一天只有一列、早上跑步下午重訓 → 自動分兩場
        await ev("S.sessions=S.sessions.filter(x=>x.date!==today());S.sessions.push({date:today(),start:'17:00',end:'17:40',note:''})")
        g=await ev("JSON.stringify(daySess(today()).map(g=>[g.n,g.start,g.end]))"); ok(g=='[[1,"07:02","07:32"],[2,"17:05",""]]','舊資料也分得開（跑步從跑完往回推 30 分） '+g)
        ok(not errs,'沒有錯誤 '+str(errs[:2]))
        await b.close()
for sc in (sys.argv[1:] or ['light','dark']): asyncio.run(go(sc))
print('FAIL' if any(r.startswith('FAIL') for r in R) else 'ALL OK')
