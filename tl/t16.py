# v6.14 記組手感：器材收合、打完次數跳「還能做」、送出 → 部位圖鼓一下＋小 +1 → 置中計時（點旁邊不會關、縮小可修改、換動作不斷）、
# 範本超級組改按鈕、啞鈴合計、結束訓練按鈕、範本加跑步／同器材排一起／依紀錄建議
import os,asyncio,sys,json
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
async def go(scheme):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=scheme)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(e.stack)[:300]));pg.on('console',lambda m:errs.append('C:'+m.text) if m.type=='error' else None)
        ev=pg.evaluate; sh=lambda n,full=False:pg.screenshot(path=f'v_{scheme}_{n}.png',full_page=full)
        ok=lambda c,m: print(('OK  ' if c else 'FAIL'),m)
        await pg.goto(TEST);await pg.wait_for_timeout(3000)
        # 自由訓練 → 平板啞鈴臥推
        await pg.click('[data-a=train]');await pg.wait_for_timeout(300)
        await pg.click('[data-a=freeTrain]');await pg.click('#pickList >> text=平板啞鈴臥推');await pg.wait_for_timeout(1500)
        ok(await pg.locator('[data-a=eqOpen]').count()==1 and await pg.locator('[data-a=eq]').count()==0,'器材選項收合')
        ok(await pg.locator('[data-a=rir]').count()==0,'平常不顯示還能做')
        ok('合計' in await ev("document.querySelector('[data-a=kp][data-v=w]').innerText"),'啞鈴顯示合計')
        await sh('1set',True)
        await pg.click('[data-a=eqOpen]');ok(await pg.locator('[data-a=side]').count()==2,'展開後可改器材、單雙手');await pg.click('[data-a=eqClose]')
        # 打次數 → 跳還能做
        await pg.click('[data-a=kp][data-v=r]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '10'];await pg.click('[data-a=kpOk]')
        ok(await pg.locator('[data-a=rirPick]').count()>=4,'打完次數跳出還能做選單');await sh('2rir')
        await pg.click('[data-a=rirPick][data-v="2"]');await pg.click('[data-a=rirSend]');await pg.wait_for_timeout(500)
        ok(await pg.locator('.tov .f3slot').count()==1,'送出後置中部位圖')
        await pg.wait_for_timeout(150);ch=await ev("[...document.querySelectorAll('.cheer')].map(e=>e.textContent+'|'+getComputedStyle(e).fontSize)");print('  cheer',ch)
        await sh('3fb')
        await pg.wait_for_timeout(1500);await sh('4timer')
        ok(await ev("getComputedStyle(document.querySelector('.tbody')).opacity")=='1','計時器接著出現')
        # 點旁邊（暗掉的地方）不會關
        await pg.mouse.click(10,20);await pg.wait_for_timeout(300);ok(await ev("!!S.timer && !!document.querySelector('.tov')"),'點旁邊不會關')
        print('  saved',await ev("JSON.stringify(window.__SAVED.map(s=>[s.ex,s.w,s.r,s.rir]))"))
        # 縮小 → 修改那組 → 計時沒斷 → 放大
        t0=await ev("S.timer.start")
        await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]');await pg.wait_for_timeout(300);ok(await pg.locator('.restbar').count()==1,'縮小變上方細條')
        await pg.click('[data-a=editSet]');await pg.wait_for_timeout(200);ok(await pg.locator('[data-a=rir]').count()>=4,'修改時才顯示還能做')
        await pg.click('[data-a=kp][data-v=w]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '24'];await pg.click('[data-a=kpOk]')
        await pg.click('[data-a=save]');await pg.wait_for_timeout(300)
        ok(await ev("!!S.timer && S.timer.start")==t0,'修改紀錄後計時沒斷');await sh('5small',True)
        await pg.click('.restbar');await pg.wait_for_timeout(300);ok(await pg.locator('.tov').count()==1,'點細條放大')
        # 計時中換動作：計時不斷
        await pg.click('[data-a=tMore]'); await pg.click('.tov [data-a=change]');await pg.wait_for_timeout(300);ok(await pg.locator('.restbar').count()==1 and await ev("S.timer.start")==t0,'換動作頁計時還在')
        await pg.click('#pickList >> text=啞鈴側平舉');await pg.wait_for_timeout(600);ok(await ev("S.timer && S.timer.start")==t0,'換完動作計時還在')
        await pg.click('[data-a=restGo]');await pg.wait_for_timeout(200);ok(await ev("S.timer")==None,'開始下一組才關')
        # 主按鈕確定也會問還能做；暖身不問
        await pg.click('[data-a=kp][data-v=w]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '8'];await pg.click('[data-a=kpOk]')
        await pg.click('[data-a=save]');ok(await pg.locator('[data-a=rirPick]').count()>=4,'按確定也跳還能做')
        await pg.click('[data-a=qual][data-v=更深更慢]');await pg.click('[data-a=rirPick][data-v="x"]');await pg.click('[data-a=rirSend]');await pg.wait_for_timeout(300)
        print('  last',await ev("JSON.stringify(window.__SAVED.slice(-1).map(s=>[s.ex,s.w,s.r,s.rir,s.q,s.est]))"))
        await pg.click('[data-a=restGo]');await pg.click('[data-a=warm]');await pg.click('[data-a=save]');await pg.wait_for_timeout(200)
        ok(await pg.locator('[data-a=rirPick]').count()==0,'暖身直接送出')
        await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
        # 拖曳方向（focus 模式反過來）
        y0=await ev("1");
        # 結束訓練按鈕
        await pg.click('[data-a=go][data-v=day]');await pg.wait_for_timeout(300);ok(await pg.locator('.btn.fin').count()==1,'結束訓練按鈕顯眼');await sh('6day',True)
        await pg.click('.btn.fin');await pg.wait_for_timeout(1500);await sh('7sum')
        ok(await ev("(()=>{const r=document.querySelector('[data-a=endDone]').getBoundingClientRect();return r.bottom<844&&r.top>0})()"),'完成按鈕不用捲就看得到')
        await pg.click('[data-a=endDone]');await pg.wait_for_timeout(500)
        # 範本：建議、超級組按鈕、跑步、同器材
        await ev("S.logs=S.logs.filter(l=>l.date!==today());flags();ls.set('tl_free','');S.plan=null;savePlan();S.timer=null")
        await pg.click('[data-a=train]');await pg.wait_for_timeout(300);await sh('8tplpick',True)
        ok(await pg.locator('[data-a=quickRun]').count()>=1,'範本選單有跑步快捷')
        print('  advice',await ev("S.tpls.map(t=>t.name+':'+JSON.stringify(tplAdvice(t))).join(' / ')"))
        i_a=await ev("S.tpls.findIndex(t=>t.name.startsWith('A')&&t.name.includes('基礎'))")
        await ev(f"tplAction('usePlan','{i_a}')");await pg.wait_for_timeout(300)
        await pg.click('[data-a=planEqSort]');print('  eqsort',await ev("S.plan.items.map(x=>x.ss+x.ex+'('+exOf(x.ex).eq+')').join(', ')"))
        await sh('9plan',True)
        i_ss=await ev("S.plan.items.findIndex(x=>x.ex==='啞鈴側平舉')");await ev(f"planOpen({i_ss})");await pg.wait_for_timeout(500)
        ok(await ev("!S.ss") and await pg.locator('[data-a=ssPlan]').count()==1,'範本超級組不自動，有按鈕')
        await pg.click('[data-a=ssPlan]');await pg.wait_for_timeout(200);ok(await ev("!!S.ss"),'按了變超級組')
        await pg.click('[data-a=kp][data-v=r]');[await pg.click(f'[data-a=key][data-v="{k}"]') for k in '12'];await pg.click('[data-a=kpOk]');await pg.click('[data-a=rirPick][data-v="1"]');await pg.click('[data-a=rirSend]');await pg.wait_for_timeout(200)
        ok(await ev("S.ss.turn===1 && !S.timer"),'A 存完換 B 不計時')
        await pg.click('[data-a=ssEnd]');await pg.wait_for_timeout(200);ok(await ev("!!S.timer"),'結束超級組計時接上（不斷）')
        await pg.click('.restbar');await pg.click('[data-a=restGo]')
        # 範本加跑步
        await pg.click('[data-a=go][data-v=day]');await pg.click('[data-a=planAdd]');await pg.wait_for_timeout(300)
        ok((await ev("document.querySelector('#pickList .sec').textContent")).startswith('有氧'),'加動作時有氧在最上面')
        await pg.click('#pickList >> text=跑步（戶外）');await pg.wait_for_timeout(400)
        print('  run item',await ev("JSON.stringify(S.plan.items.slice(-1))"),await ev("S.screen"))
        await pg.click('[data-a=go][data-v=day]');await pg.wait_for_timeout(300);await sh('10planrun',True)
        print('  prog',await ev("planProg(S.plan.items.slice(-1)[0]).txt"))
        # 範本編輯：有氧
        await ev("tplAction('tpls');tplAction('teOpen','0')");await ev("S.te.items.push(newItem('跑步（戶外）'));render()");await pg.wait_for_timeout(200);await sh('11tedit',True)
        await pg.click('[data-a=teEqSort]');print('  te',await ev("S.te.items.map(x=>x.ex+'/'+x.kind).join(', ')"))
        # 推估極限 ×2
        print('  e1',await ev("JSON.stringify(S.logs.filter(l=>l.ex==='平板啞鈴臥推'&&l.e1).slice(-2).map(l=>[l.w,l.r,l.rir,l.e1]))"))
        print('ERR',errs[:6]);await b.close()
asyncio.run(go(sys.argv[1]))
