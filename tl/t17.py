# v6.15：兩指左右方向、計時器關掉 App 再開還在、縮小計時器點一下回計時、還能做選完再送、介面風格、升級動畫
import os,asyncio,sys
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1])
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)+str(e.stack)[:200]))
        ev=pg.evaluate; sh=lambda n:pg.screenshot(path=f'v15_{sc}_{n}.png')
        await pg.goto(TEST); await pg.wait_for_timeout(2500)
        # 兩指往右拖：人物要往右（鏡頭目標往左）
        await pg.click('[data-a=train]'); await pg.click('[data-a=freeTrain]'); await pg.click('#pickList >> text=平板啞鈴臥推'); await pg.wait_for_timeout(1200)
        await pg.click('[data-a=kp][data-v=r]'); [await pg.click(f'[data-a=key][data-v="{k}"]') for k in '8']; await pg.click('[data-a=kpOk]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('[data-a=rirPick]').count()>=4,'打完次數跳還能做')
        await pg.click('[data-a=rirPick][data-v="2"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('[data-a=rirPick]').count()>=4,'點還能做不會直接送出')
        await pg.click('[data-a=qual][data-v=更深更慢]'); await pg.wait_for_timeout(100); await sh('1rir')
        await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(1800)
        q=await ev("JSON.stringify(window.__SAVED.slice(-1).map(s=>[s.rir,s.q]))"); ok(q=='[[2,"更深更慢"]]','送出帶還能做 2＋品質 '+q)
        await sh('2timer')
        # 計時器：關掉（重新整理）再開還在、直接在計時畫面
        await ev("S.timer.start-=40000"); await pg.reload(); await pg.wait_for_timeout(2500)
        st=await ev("[S.screen, !!S.timer, S.timer&&Math.round((Date.now()-S.timer.start)/1000), !!document.querySelector('.tov')]")
        ok(st[0]=='set' and st[1] and st[2]>=40 and st[3],'重開 App 計時還在、回到大計時器 '+str(st)); await sh('3reopen')
        # 縮小 → 回訓練清單 → 點上方細條回計時畫面
        await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]'); await pg.click('[data-a=go][data-v=day] >> nth=0'); await pg.wait_for_timeout(300)
        ok(await ev("S.screen")=='day' and await pg.locator('.restbar').count()==1,'訓練清單有小計時條')
        await pg.click('.restbar .sp'); await pg.wait_for_timeout(400)
        ok(await ev("[S.screen,S.tView].join()")=='set,big' and await pg.locator('.tov').count()==1,'點小計時條回到大計時器')
        await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]'); await pg.wait_for_timeout(300)
        # 小人物兩指平移方向
        cv=pg.locator('.f3slot canvas').first; bb=await cv.bounding_box()
        if bb:
            tx0=await ev("0"); 
            cdp=await ctx.new_cdp_session(pg); x,y=bb['x']+bb['width']/2,bb['y']+bb['height']/2
            def tp(dx): return [{'x':x-30+dx,'y':y},{'x':x+30+dx,'y':y}]
            p0=await ev(f"(()=>{{const e=document.elementFromPoint({x},{y}); return e&&e.tagName}})()")
            await cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':tp(0)})
            for d in range(0,61,10): await cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':tp(d)}); await pg.wait_for_timeout(16)
            await cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(300)
            await sh('4pan')
        # 介面風格
        await ev("ls.set('tl_sopen',['記錄','外觀'])"); await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        for n in ['運動','紙本','玻璃']:
            await pg.click(f'[data-a=uiSet][data-v={n}]'); await pg.wait_for_timeout(200)
            ok(await ev("document.documentElement.dataset.ui")==n,'風格 '+n)
            await pg.click('nav [data-v=home]'); await pg.wait_for_timeout(700); await pg.screenshot(path=f'v15_{sc}_ui_{n}.png')
            await pg.click('nav [data-v=day]'); await pg.wait_for_timeout(300); await pg.screenshot(path=f'v15_{sc}_uid_{n}.png')
            await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        await pg.reload(); await pg.wait_for_timeout(1500); ok(await ev("document.documentElement.dataset.ui")=='玻璃','重開記得風格')
        if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
        await pg.click('nav [data-v=settings]'); await pg.click('[data-a=uiSet][data-v=原本]'); ok(await ev("document.documentElement.dataset.ui")==None,'改回原本')
        # 升級動畫
        await ev("levelUp([['側三角',3,4],['三頭',2,3]])"); await pg.wait_for_timeout(1100); await sh('5lvup')
        ok(await pg.locator('#lvov').count()==1,'升級動畫出現')
        await pg.click('#lvov'); await pg.wait_for_timeout(500); ok(await pg.locator('#lvov').count()==0,'點一下收掉')
        print(errs[:5]); await b.close()
asyncio.run(go(sys.argv[1]))
