# v6.25 訓練組：按「訓練」→ 增肌＋半馬 → 重訓／路跑 → 挑一個；一般範本預設關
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
        sh=lambda k:pg.screenshot(path=f'v26_{sc}_{k}.png',full_page=True)
        wide=lambda:ev("document.documentElement.scrollWidth>innerWidth+1")
        await pg.goto(TEST); await pg.wait_for_function("F3.F && S.loaded!==false",timeout=20000); await w(400)
        await ev("delete S.settings['訓練組'];delete S.settings['一般範本'];render()")   # 沒設定過＝訓練組開、一般範本關
        ok(await ev("""訓練組.lift.every(t=>t.items.every(x=>!!S.ex[x.ex]&&(x.kind!=='累積次數'?x.sets>0:true)))&&!!S.ex[訓練組.runEx]"""),'菜單的動作在動作清單裡都有')
        ok(await ev("訓練組.run.length===訓練組.weeks&&訓練組.wk.length===訓練組.weeks&&訓練組.run.every((r,i)=>!i||r[2][1]<=1.1*Math.max(...訓練組.run.slice(Math.max(0,i-4),i).map(x=>x[2][1]))+0.01||i===10)"),'11 週都有內容，長跑每次最多加 10%（比賽除外）')
        await pg.click('[data-a=train]'); await w(200); await sh('1pick')
        ok(await n('[data-a=packOpen]')==1 and await n('[data-a=usePlan]')==0,'第一層：只有訓練組，一般範本不見')
        await pg.click('[data-a=packOpen]'); await w(200); await sh('2group')
        ok(await n('[data-a=packG]')==2 and await ev("!!S.settings['訓練組開始日']"),'點進去是重訓／路跑兩個，開始日記下來')
        ok(await ev("weekStart(S.settings['訓練組開始日'])===S.settings['訓練組開始日']"),'開始日是星期一')
        await pg.click('[data-v=lift]'); await w(150); await sh('3lift'); ok(await n('[data-a=packUse]')==4,'重訓有 A B C D')
        await pg.click('[data-a=packBack]'); await pg.click('[data-a=packG][data-v=run]'); await w(150); await sh('4run'); ok(await n('[data-a=packUse]')==3,'路跑有三個')
        await pg.click('[data-a=packUse][data-v=r2]'); await w(200); ok(await ev("S.screen==='day'&&S.plan.pack&&S.plan.items[0].ex===訓練組.runEx"),'選長跑 → 今天的清單')
        await pg.click('[data-a=planNext]'); await w(400); await sh('5runrec'); ok('約 8 公里' in await ev("$('app').innerText"),'跑步頁看得到目標')
        await ev("S.cur.km=7.9;S.cur.min=54;S.cur.sec=0;render()"); await pg.click('[data-a=save]'); await w(400); await ev("S.screen='day';render()")
        ok(await ev("planNextIdx()<0 && packDone('r2',0)"),'記完跑步，這週的長跑算完成'); ok(await ev("!tplHist().some(x=>x[0]===today())"),'一般範本的輪替紀錄沒被動到'); await sh('6day')
        await pg.click('[data-a=go][data-v=tplpick]'); await pg.click('[data-a=packOpen]'); await w(100); ok('1／3' in await ev("$('app').innerText"),'路跑顯示 1／3')
        await pg.click('[data-a=packG][data-v=lift]'); await pg.click('[data-a=packUse][data-v=A]'); await w(200)
        ok(await ev("S.plan.items.length===6&&S.plan.items[0].sets===3"),'同一天再選 A，第 1 週每個動作少 1 組'); ok(await n('[data-a=planOpen]')==6,'清單 6 個動作'); await sh('7liftday')
        await pg.click('[data-a=planOpen][data-v="0"]'); await w(300); ok(await ev("S.cur.ex===訓練組.lift[0].items[0].ex"),'點動作可以記組')
        # 改過清單後結束：不會問要不要存回訓練組
        await ev("S.screen='day';S.plan.changed=true;S.plan.asked=false;S.planEnd=true;render()"); ok(await n('[data-a=planEndSave]')==0 and await n('[data-a=planEndNo]')==1,'結束時只問要不要另存'); await ev("S.planEnd=false;render()")
        # 星期
        ok(await ev("packList('run',2).map(x=>x.id+x.day).join()")=='r0二,r3四,r2六,r1日','第 3 週起週四多一次輕鬆跑'); ok(await ev("packList('run',6)[0].items[0].note.includes('5:13')&&packList('run',4)[0].sub.includes('24:00')"),'5K 測驗、目標配速看得到門檻')
        ok(await ev("訓練組.run.map(r=>Math.round(r.reduce((a,x)=>a+(x?x[1]:0),0))).slice(0,10).join()")=='16,19,25,27,27,14,30,33,35,24','每週跑量跟菜單一樣')
        ok(await ev("[0,10].map(w=>packList('run',w).map(x=>x.id+x.day).join())")==['r0二,r2六,r1日','r0二,r1六,r2日'],'長跑週六、輕鬆跑週日；比賽週比賽在週日'); ok(await ev("packList('lift',1).map(x=>x.day).join('')")=='一二三四','重訓一二三四')
        # 每週調整
        q=lambda i,k:ev(f"(L=>L&&L.map(x=>x.sets??x.reps))(packLift(訓練組.lift[{i}],{k-1}))")
        ok([await q(0,k) for k in (2,6,10,11)]==[[4,3,4,3,4,4],[2,2,2,2,2,2],[3,2,3,2,3,3],[2,2,2,2,2,2]],'A 各週組數'); ok(await q(1,6)==['10',1,2,2,2,2],'B 減量週')
        ok([await q(2,k) for k in (1,2,6,8,10,11)]==[[2]*5,[3,3,3,4,3],[2]*5,[3,3,4,3],[2,2],None],'C 各週組數'); ok(await q(3,6) is None and await q(3,11) is None,'D 減量週、比賽週不練')
        for k in (6,11):
            await ev(f"S.settings['訓練組開始日']=addDays(weekStart(today()),-{(k-1)*7});S.pk={{g:'lift',wk:packWeek()}};S.screen='tplpick';render()"); ok(await ev("packWeek()")==k-1,f'開始日往前推，現在是第 {k} 週')
            await sh(f'8wk{k}lift'); await ev("S.pk.g='run';render()"); await sh(f'8wk{k}run'); ok(not await wide(),'沒有超出寬度')
        await pg.click('[data-a=packWk][data-v="-1"]'); ok(await ev("S.pk.wk")==9,'可以翻看別週')
        await pg.click('[data-a=packBack]'); await ev("$('packStart').value='2027-01-06';$('packStart').dispatchEvent(new Event('change',{bubbles:true}))"); ok(await ev("S.settings['訓練組開始日']")=='2027-01-04','改開始日會對到星期一')
        # 開關
        await pg.click('nav [data-v=settings]'); await w(200); await sh('9settings'); await pg.click('[data-a=set][data-k=一般範本][data-v=是]'); await pg.click('[data-a=set][data-k=訓練組][data-v=否]')
        await ev("S.pk=null;S.screen='tplpick';render()"); ok(await n('[data-a=packOpen]')==0 and await n('[data-a=usePlan]')>=5,'開關可以換回一般範本')
        ok(not errs,'沒有錯誤 '+str(errs[:3])); await b.close()
for sc in (sys.argv[1:] or ['light','dark']): asyncio.run(go(sc))
print('FAIL' if any(r.startswith('FAIL') for r in R) else 'ALL OK')
