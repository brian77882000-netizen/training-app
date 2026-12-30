# v6.20：盤點剩下的項目（設定分組、選動作分類跳轉＋常用、動作趨勢小折線、主畫面校正說明收合、跨午夜、身體數據／驗證可改可刪、紀錄沒變不重傳、第一次用的引導）
import os,asyncio,sys,json
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1])
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)+str(e.stack)[:200]))
        ev=pg.evaluate; sh=lambda n:pg.screenshot(path=f'v20_{sc}_{n}.png')
        await pg.goto(TEST); await pg.wait_for_timeout(3000)
        # 紀錄沒變不重傳：重新整理後第二次 api_init 帶版本、伺服器回 null、紀錄數一樣
        n0=await ev("S.logs.length"); await pg.reload(); await pg.wait_for_timeout(3000)
        c=await ev("JSON.stringify((window.__CALLS||[]).filter(x=>x[0]=='api_init').map(x=>x[1]))")
        ok('K' in c and await ev("S.logs.length")==n0,'第二次開 App 紀錄沒變不重傳 '+c[:60])
        ok('沒重傳' in (await ev("window.__dataSrc")),'資料來源記下「沒重傳」')
        # 主畫面校正說明
        await sh('1home')
        # 設定分組
        await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('details.sgrp').count()==5,'設定分 5 組')
        await pg.click('details.sgrp[data-g=記錄] > summary'); await pg.wait_for_timeout(200)
        ok(await ev("!ls.get('tl_sopen',['記錄']).includes('記錄')"),'收起來會記住')
        await sh('2settings')
        await pg.click('nav [data-v=home]'); await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(200)
        ok(await ev("!document.querySelector('details.sgrp[data-g=記錄]').open"),'回來還是收著')
        await pg.click('details.sgrp[data-g=記錄] > summary')
        # 選動作分類跳轉
        await pg.click('nav [data-v=home]'); await pg.click('[data-a=train]'); await pg.click('[data-a=freeTrain]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.jump [data-a=pickJump]').count()>=6,'選動作上面有分類')
        ok(await pg.locator('#pg_常用').count()==1,'有常用')
        await pg.click('.jump [data-v=腿]'); await pg.wait_for_timeout(700)
        y=await ev("document.getElementById('pg_腿').getBoundingClientRect().top"); ok(0<=y<150,'點「腿」跳到腿 '+str(y))
        await sh('3pick')
        # 分析：小折線
        # 測試資料停在 11/30：把紀錄整批往後移到最近，折線才有東西可看
        await ev("(()=>{const m=S.logs.reduce((a,l)=>l.date>a?l.date:a,''),k=daysBetween(m,today());if(k>0)S.logs.forEach(l=>l.date=addDays(l.date,k));flags()})()")
        await ev("S.screen='ana';render()"); await pg.wait_for_timeout(500)
        ok(await pg.locator('svg.spark polyline').count()>=1,'動作趨勢有小折線 '+str(await pg.locator('svg.spark polyline').count()))
        el=pg.locator('svg.spark polyline').first; await el.scroll_into_view_if_needed(); await sh('4spark')
        # 身體數據：改、刪
        nb=await ev("S.body.length")
        if nb:
            await ev("S._bodyEdit=null;render()")
            await pg.click('details[data-fold=body] > summary'); await pg.wait_for_timeout(200)
            await pg.locator('details.blist > summary').click(); await pg.wait_for_timeout(200)
            await pg.click('details.blist [data-a=bodyEdit] >> nth=0'); await pg.wait_for_timeout(200)
            await pg.fill('#bf_weight','77.7'); await pg.click('[data-a=saveBody]'); await pg.wait_for_timeout(300)
            c=await ev("JSON.stringify((window.__CALLS||[]).filter(x=>x[0]=='api_editBody').map(x=>JSON.parse(x[1][0])))")
            ok('77.7' in c and 'match' in c,'修改身體數據送 api_editBody')
            ok(await ev("S.body.some(x=>x.weight==77.7)"),'畫面上改好了')
            await pg.locator('details.blist > summary').click(); await pg.wait_for_timeout(100)
            await pg.click('details.blist [data-a=bodyEdit] >> nth=0'); await pg.click('[data-a=bodyDel]'); await pg.click('[data-a=bodyDel]'); await pg.wait_for_timeout(300)
            ok(await ev("S.body.length")==nb-1,'刪除身體數據')
            c=await ev("JSON.stringify((window.__CALLS||[]).filter(x=>x[0]=='api_editBody').map(x=>JSON.parse(x[1][0]).data))"); ok(c.endswith('null]'),'刪除送 data:null')
        else: ok(True,'（測試資料沒有身體數據，略過）')
        # 驗證：新增、改、刪
        ok(await pg.locator('[data-a=newTest]').count()==0,'驗證模組預設關著'); await ev("modSet('驗證',true);render()")
        await pg.click('[data-a=newTest]'); await pg.fill('#tn','測試驗證'); await pg.click('[data-a=saveTest]'); await pg.wait_for_timeout(200)
        i=await ev("S.tests.findIndex(t=>t.name==='測試驗證')")
        await pg.click(f'[data-a=testEdit][data-v="{i}"]'); await pg.fill('#tn','改過的驗證'); await pg.click('[data-a=saveTest]'); await pg.wait_for_timeout(200)
        ok(await ev("S.tests.some(t=>t.name==='改過的驗證')") and await ev("(window.__CALLS||[]).some(x=>x[0]=='api_editTest')"),'修改驗證')
        await pg.click(f'[data-a=testEdit][data-v="{i}"]'); await pg.click('[data-a=testDel]'); await pg.click('[data-a=testDel]'); await pg.wait_for_timeout(200)
        ok(not await ev("S.tests.some(t=>t.name==='改過的驗證')"),'刪除驗證')
        # 還沒送出的修改，重開也套上去
        await ev("sendQ('api_editTest',[JSON.stringify({match:{name:'x',start:'2026-01-01'},data:null})])")
        # 跨午夜
        r=await ev("""(()=>{const y='2026-12-13';const bk=[S.logs,S.sessions];S.logs=[{date:y,time:'23:40',ex:'a'}];S.sessions=[{date:y,start:'23:30',end:''}];
          const a=lateDay(new Date(2026,11,14,1,5)), b=lateDay(new Date(2026,11,14,5,0)); S.sessions[0].end='23:59'; const c=lateDay(new Date(2026,11,14,1,5)); [S.logs,S.sessions]=bk; return [a,b,c]})()""")
        ok(r==['2026-12-13',None,None],'凌晨 4 點前、前一天沒結算算前一天 '+str(r))
        # 第一次用的引導
        await ev("S._bk=S.logs;S.logs=[];delete S.settings['引導完成'];S.screen='home';render()"); await pg.wait_for_timeout(300)
        ok(await pg.locator('.onboard').count()==1,'沒有紀錄時出現引導'); await sh('5onboard')
        await pg.click('.onboard [data-k=人物底子][data-v="0.15"]'); await pg.click('.onboard [data-k=還能做選項][data-v="3級"]'); await pg.click('.onboard [data-k=每週訓練天數][data-v="3"]')
        await pg.fill('#obName','娘娘的訓練'); await pg.click('[data-a=obDone]'); await pg.wait_for_timeout(300)
        s=await ev("[S.settings['人物底子'],S.settings['還能做選項'],S.settings['每週訓練天數'],S.settings['名稱'],S.settings['引導完成']]")
        ok(s==['0.15','3級','3','娘娘的訓練','是'] and await pg.locator('.onboard').count()==0,'引導存好設定 '+str(s))
        await ev("S.logs=S._bk;flags()")
        ok(not errs,'沒有錯誤 '+str(errs[:3]))
        await b.close()
asyncio.run(go(sys.argv[1]))
print('\n'.join(x for x in R if x.startswith('FAIL')) or 'ALL OK')
