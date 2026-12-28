# v6.24 畫面精簡：當訓練者照範本從頭練到結束，全部用點的；再看分析、設定、模組開關
import os,asyncio,sys
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1],flush=True)
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); pg.set_default_timeout(8000)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(e.stack)[:300]))
        ev=pg.evaluate; n=lambda q:pg.locator(q).count(); w=pg.wait_for_timeout
        sh=lambda k,full=False:pg.screenshot(path=f'v25_{sc}_{k}.png',full_page=full)
        async def kp(f,val):
            await pg.click(f'[data-a=kp][data-v={f}] >> nth=0')
            for k in str(val): await pg.click(f'[data-a=key][data-v="{k}"]')
            await pg.click('[data-a=kpOk]'); await w(120)
        async def one(r,rir):   # 記一組：打次數 → 選還能做 → 送出 → 等計時器
            await kp('r',r); await pg.click(f'[data-a=rirPick][data-v="{rir}"]'); await pg.click('[data-a=rirSend]'); await w(900)
        await pg.goto(TEST); await pg.wait_for_function("F3.F && S.loaded!==false",timeout=20000); await w(500)
        ok(await n('nav button')==4 and await n('nav [data-v=ach]')==0,'底部只剩 4 個分頁、沒有成就'); await sh('1home',True)
        # 選範本
        await pg.click('[data-a=train]'); await w(300); await pg.click('[data-a=usePlan] >> nth=0'); await w(400); await sh('2plan',True)
        L=await ev("S.plan.items.map(x=>[x.ex,x.kind,x.sets,x.reps])"); print('範本',L)
        tot=0
        for i in range(len(L)):
            if L[i][1]=='有氧': continue
            if await ev("S.screen")=='day': await pg.click(f'[data-a=planOpen][data-v="{i}"] >> nth=0')
            await w(500)
            nm=await ev("S.cur.ex"); ok(nm==L[i][0],f'第 {i+1} 個動作：{nm}')
            if i==0:
                await sh('3set',True); await w(8500)
                ok((await ev("F3.F.playing")or'').startswith('示範:') and await n('.f3slot.mini')==0,'示範 8 秒後還在播')
                ok(await n('[data-a=split]')==0 and await n('[data-a=ssAdd]')==0,'分段、超級組平常收著')
                await pg.click('[data-a=more]'); ok(await n('[data-a=split]')==1 and await n('[data-a=ssAdd]')==1,'點「更多」才出現'); ok(await ev("document.querySelector('.morerow').getBoundingClientRect().bottom<=document.querySelector('nav').getBoundingClientRect().top"),'「更多」沒被底部列蓋住'); await sh('4more',True); await pg.click('[data-a=more]')
                if await ev("S.cur.alg")!='自體重' and not await ev("S.cur.w"): await kp('w',20)
            if await n('[data-a=restGo]'): await pg.click('[data-a=restGo]'); await w(150)   # 換動作時休息還在算：開始下一組
            g=0
            while not await ev("planProg(S.plan.items[%d]).done"%i) and g<9:
                g+=1; tot+=1
                if await ev("S.cur.alg")!='自體重' and not await ev("S.cur.w"): await kp('w',20)
                await one(10 if g<3 else 9,2 if g<3 else 1)
                if i==0 and g==1: await sh('5timer')
                if not await ev("planProg(S.plan.items[%d]).done"%i): await pg.click('[data-a=restGo]'); await w(150)
            ok(await ev("planProg(S.plan.items[%d]).done"%i),f'　做完 {g} 組')
            if i==0:   # 改一組、刪一組再補回來
                await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]'); await w(200); await pg.click('[data-a=editSet] >> nth=0'); await w(200); await kp('r',11); await pg.click('[data-a=save]'); await w(300)
                ok(await ev("dayLogs(today())[0].r")==11,'改一組：10 下改 11 下')
                await pg.click('[data-a=editSet] >> nth=0'); await w(150); await pg.click('[data-a=del]'); await pg.click('[data-a=del]'); await w(300)
                ok(not await ev("planProg(S.plan.items[0]).done"),'刪一組，範本進度跟著少一組'); await one(10,2)
            if await n('.tov [data-a=planNext]'): await pg.click('.tov [data-a=planNext]')
            elif await n('.tov [data-v=summary]'): await pg.click('.tov [data-v=summary]')
            else:
                if await n('[data-a=tMin]'): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
                await ev("S.screen='day';render()")
            await w(300)
            if await n('[data-a=planEndNo]'): await pg.click('[data-a=planEndNo]'); await w(300)
        if await ev("S.screen")!='summary': await pg.click('[data-a=nav][data-v=day]'); await w(200); await pg.click('[data-a=go][data-v=summary]'); await w(300)
        if await n('[data-a=planEndNo]'): await pg.click('[data-a=planEndNo]'); await w(300)
        ok(await ev("dayLogs(today()).length")==tot,f'今天共 {tot} 組都在')
        ok(await n('.ach')==0 and '解鎖成就' not in await ev("$('app').innerText"),'摘要沒有成就'); await sh('6summary',True)
        ok(await n('details.fold')>=1 and await n('details.fold[open]')==0,'摘要的進步、休息預設收合')
        await pg.click('details.fold > summary >> nth=0'); await w(150); await ev("render()"); ok(await n('details.fold[open]')==1,'點開後重畫還是開著')
        await pg.click('[data-a=endDone]'); await w(300); ok(await ev("S.screen")=='home','完成，回主畫面')
        ok(await ev("(window.__SAVED||[]).length")>=tot,'每一組都有送到試算表')
        # 分析
        await pg.click('nav [data-v=ana]'); await w(300); await sh('7ana',True)
        ok(not await ev("document.documentElement.scrollWidth>innerWidth+1"),'分析頁沒有超出寬度')
        T=await ev("$('app').innerText"); ok('校準結果' not in T and '驗證' not in T and await n('#anaSl')==0,'分析沒有校準、驗證、滑桿')
        for v in ('7','14','28','w'): await pg.click(f'[data-a=anaP][data-v="{v}"]')
        ok(await n('[data-a=anaP].on')==1,'期間按鈕可以切')
        await pg.click('details[data-fold=body] > summary'); await pg.click('[data-a=bodyForm]'); await w(150); await pg.fill('#bf_weight','70'); await pg.click('[data-a=saveBody]'); await w(300)
        ok(await ev("S.body.some(x=>x.weight==70)") and await n('details[data-fold=body][open]')==1,'新增體重，卡片沒有收掉')
        # 設定與模組
        await pg.click('nav [data-v=settings]'); await w(300); await sh('8settings',True)
        ok(await n('details.sgrp[open]')==1,'設定只打開「記錄」')
        for g in ('外觀','模組','進階','資料'): await pg.click(f'details.sgrp[data-g={g}] > summary')
        await w(200); await sh('9settings_all',True); ok(not await ev("document.documentElement.scrollWidth>innerWidth+1"),'設定頁沒有超出寬度'); K=await ev("$('app').innerText")
        ok(all(x in K for x in ['人物皮膚','介面風格','字體大小','名稱','硬組門檻','預設目標','次數範圍','人物成長強度','起始肌肉量','訓練範本','自動結算','秒開版','重新讀取資料','時間到自動開始下一組','肌纖維']) and '開 App 速度' not in K,'原本的設定都還在，只少了開 App 速度')
        async def mod(k,v): await pg.click(f'[data-a=mod][data-k={k}][data-v={v}]'); await w(200)
        await mod('成就','是'); ok(await n('nav [data-v=ach]')==1,'打開成就 → 分頁回來')
        ok(await ev("[...achUnlocked()].every(x=>achSeen().has(x))"),'之前達成的算看過，不會一次跳一堆')
        await pg.click('nav [data-v=ach]'); await w(200); ok(await n('.ach')>=20,'成就頁正常')
        await pg.click('nav [data-v=settings]'); await mod('成就','否'); ok(await n('nav [data-v=ach]')==0,'關掉 → 又藏起來')
        await mod('驗證','是'); await mod('校準','是'); await pg.click('nav [data-v=ana]'); await w(200); T=await ev("$('app').innerText"); ok('校準結果' in T and await n('[data-a=newTest]')==1,'校準、驗證打開就回來')
        await ev("S.day=today()"); await pg.click('nav [data-v=day]'); await w(200); await ev(f"openEx({L[0][0]!r})"); await w(300); ok(await n('[data-a=calT]')==1,'記組頁有校準按鈕'); await sh('A_cal')
        # 超級組、結束超級組
        await pg.click('[data-a=more]'); await pg.click('[data-a=ssAdd]'); await w(200); await pg.click('#pickList >> text=啞鈴側平舉 >> nth=0'); await w(500)
        ok(await n('.ssmini')==1,'超級組照樣能用'); await sh('B_ss',True); await pg.click('[data-a=ssEnd]'); await w(200); ok(await n('.ssmini')==0,'結束超級組')
        ok(not await ev("document.documentElement.scrollWidth>innerWidth+1"),'畫面沒有超出寬度')
        ok(not errs,'沒有錯誤 '+str(errs[:3])); await b.close()
for sc in (sys.argv[1:] or ['light','dark']): asyncio.run(go(sc))
print('FAIL' if any(r.startswith('FAIL') for r in R) else 'ALL OK')
