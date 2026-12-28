# v6.28 修的 19 個 bug，每個重做一次會出錯的操作（three.js 擋掉、跑得快；真的 3D 畫面在 t25 走）
import asyncio,sys,os,datetime as D
from playwright.async_api import async_playwright
T='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
SC=sys.argv[1] if len(sys.argv)>1 else 'light'
S=[]; R=[]
def sc(f): S.append(f); return f
def ok(c,m,x=''): R.append(bool(c)); print(('OK ' if c else 'FAIL ')+m+('' if c else '  '+str(x)[:400]),flush=True)
async def page(b,at=None):
    c=await b.new_context(viewport={'width':390,'height':844},color_scheme=SC); pg=await c.new_page(); pg.set_default_timeout(6000)
    await pg.route('**/three.min.js',lambda r:r.abort())
    if at: await pg.clock.install(time=D.datetime.fromisoformat(at))
    pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)[:200]))
    await pg.goto(T); await pg.wait_for_function("S.loaded"); await pg.wait_for_timeout(1200); return pg
OPEN="S.day=today();openEx('平板啞鈴臥推');S.cur.w=20;S.cur.r=10;"
SAVE="S.cur.rir=2;save();"
PLAN="startPlan(S.tpls[0]);S.day=today();S.screen='day';render();"
@sc
async def b1(b):
    pg=await page(b); await pg.evaluate(PLAN+"planOpen(0);S.cur.w=20;S.cur.r=10;"+(SAVE+"restStop();")*3+SAVE)
    a=await pg.evaluate("S.plan.items.map(x=>x.ex)"); await pg.click('.tov [data-a=tMore]'); await pg.click('.tov [data-a=change]'); await pg.click('#pickList [data-v=啞鈴側平舉] >> nth=0')
    r=await pg.evaluate("[S.plan.items.map(x=>x.ex),S.cur.ex]"); ok(r[0]==a and r[1]=='啞鈴側平舉','1 做完換動作：範本清單不變',r)
    await pg.evaluate("S.screen='day';render();planOpen(1);S.changing=true;S.screen='pick';render()"); o=a[1]; await pg.fill('#q','機械上胸'); 
    n=await pg.evaluate("Object.keys(S.ex).find(n=>!S.plan.items.some(x=>x.ex===n)&&!isCardio(n))"); await pg.evaluate("n=>openEx(n,true)",n); r=await pg.evaluate("S.plan.items.map(x=>x.ex)"); ok(o not in r and n in r,'1 還沒做的動作照樣可以換',r)
@sc
async def b2(b):
    pg=await page(b); await pg.evaluate("startPlan(S.tpls[0]);S.plan.items=[S.plan.items[0]];S.plan.items[0].sets=1;planChanged();S.day=today();planOpen(0);S.cur.w=20;S.cur.r=10;"+SAVE)
    await pg.wait_for_timeout(1800); await pg.click('.tov .btn.fin'); ok(await pg.locator('.modal [data-a=planEndNo]').count()==1,'2 計時畫面按結束訓練會問要不要存回')
    await pg.click('[data-a=planEndNo]'); ok(await pg.evaluate("S.screen")=='summary' and await pg.locator('.modal').count()==0,'2 選完到摘要')
@sc
async def fin(b):
    pg=await page(b); await pg.evaluate(OPEN+"render()"); ok(await pg.locator('.finb').count()==0,'還沒記組：沒有結束鈕'); await pg.evaluate(SAVE); await pg.wait_for_timeout(1800); await pg.screenshot(path=f'v28_{SC}_timer.png')
    await pg.click('.tov .finb'); ok(await pg.evaluate("S.screen==='summary'&&!!S.timer"),'休息畫面按結束 → 摘要，還沒真的結束'); await pg.click('[data-a=keepOn]'); ok(await pg.evaluate("S.screen==='set'&&!!S.timer&&!sessionOf(today()).end"),'回去繼續練，計時還在')
    await pg.evaluate("restStop()"); await pg.screenshot(path=f'v28_{SC}_set.png'); await pg.click('.sessclock + .finb'); await pg.screenshot(path=f'v28_{SC}_sum.png'); await pg.click('[data-a=endDone]'); ok(await pg.evaluate("S.screen==='home'&&!!sessionOf(today()).end"),'記組頁按結束 → 完成，存下結束時間')
    pg=await page(b); await pg.evaluate(PLAN+"planOpen(0);S.cur.w=20;S.cur.r=10;planChanged();"+SAVE); await pg.wait_for_timeout(1500); await pg.click('.tov .finb'); await pg.fill('#planNewName','我的新範本'); await pg.evaluate("S.timer.target=1"); await pg.wait_for_timeout(1500); ok(await pg.input_value('#planNewName')=='我的新範本','休息時間到，正在打的範本名稱還在')
    await pg.click('.modal [data-a=keepOn]'); ok(await pg.evaluate("S.screen==='set'&&!S.planEnd&&S.plan.changed"),'改過範本：問要不要存時也可以回去練')
    await pg.evaluate("S.screen='day';render()"); await pg.screenshot(path=f'v28_{SC}_day.png'); ok(await pg.locator('.startline .finb').count()==1,'訓練頁上面也有結束鈕')
@sc
async def b3(b):
    pg=await page(b,'2026-12-22T19:00:00'); await pg.evaluate(OPEN+SAVE+"restStop()"); await pg.clock.set_system_time(D.datetime(2026,12,22,22,30)); await pg.evaluate("autoEnd();S.screen='day';render()")
    e=await pg.evaluate("sessionOf(today()).end"); await pg.click('[data-a=go][data-v=summary]'); await pg.click('[data-a=endDone]'); r=await pg.evaluate("sessionOf(today()).end"); ok(e and r==e,'3 結算後按完成，結束時間不變',(e,r))
    pg=await page(b,'2026-12-22T19:00:00'); await pg.evaluate(OPEN+SAVE+"restStop()"); await pg.clock.set_system_time(D.datetime(2026,12,22,19,9)); await pg.evaluate("S.screen='summary';render()"); await pg.click('[data-a=endDone]'); ok(await pg.evaluate("sessionOf(today()).end")=='19:09','3 還沒結算就按完成，照樣記現在')
@sc
async def b4(b):
    pg=await page(b,'2026-12-22T19:00:00'); await pg.evaluate(OPEN+SAVE+"restStop()"); await pg.clock.set_system_time(D.datetime(2026,12,23,18,0)); await pg.evaluate("autoEnd();S.cur.w=20;S.cur.r=8;"+SAVE)
    r=await pg.evaluate("[today(),S.logs.slice(-1)[0].date,S.logs.slice(-1)[0].time]"); ok(r==['2026-12-23','2026-12-23','18:00'],'4 隔天接著記：記在今天',r)
    await pg.evaluate("restStop();S.day='2026-12-20';S.screen='day';render()"); ok(await pg.evaluate("DAY()")=='2026-12-20','4 看以前的日子不會被拉回今天')
@sc
async def b5(b):
    pg=await page(b); await pg.evaluate("(()=>{saveCache(true);const o=window.MOCK;window.MOCK=(f,a)=>f==='api_init'?o(f,a).then(d=>new Promise(r=>setTimeout(()=>r(d),2500))):o(f,a);load()})()"); await pg.wait_for_timeout(900)
    await pg.evaluate(OPEN+SAVE+"restStop();"+SAVE+"restStop();sendQ('api_saveBody',[JSON.stringify({date:today(),time:'10:00',weight:71})]);setKey('硬組門檻','2')"); await pg.wait_for_timeout(500); await pg.evaluate("deleteSet(dayLogs(today())[1].id)"); await pg.wait_for_timeout(3000)
    r=await pg.evaluate("[S.q.length,ls.get('tl_oq',[]).length,dayLogs(today()).length,S.body.filter(x=>x.date===today()).length,S.settings['硬組門檻'],ls.get('tl_cache').logs.filter(l=>l[1]===today()).length]"); ok(r==[0,0,1,1,'2',1],'5 資料還在路上時記的組、刪的組、身體數據、設定都還在',r)
@sc
async def b6(b):
    pg=await page(b); await pg.evaluate("S.screen='ana';render()"); await pg.click('details[data-fold=body]>summary'); await pg.click('[data-a=bodyForm]'); await pg.fill('#bf_weight','70.5'); await pg.fill('#bf_smm','32'); await pg.evaluate("document.activeElement.blur();window.dispatchEvent(new Event('focus'))"); await pg.wait_for_timeout(400)
    ok(await pg.evaluate("[$('bf_weight').value,$('bf_smm').value]")==['70.5','32'],'6 切 App 回來，身體數據表單還在')
    await pg.click('[data-a=saveBody]'); ok(await pg.evaluate("S.body.some(x=>x.weight===70.5)"),'6 照樣可以存')
@sc
async def b7(b):
    pg=await page(b); r=await pg.evaluate("""(()=>{const n='引體向上',mk=(d,w,r)=>({id:uid(),date:d,time:'10:00',ex:n,eq:'自體重',alg:'輔助',idx:1,type:'正式',w,r,rir:4,hard:'是',note:''}),k=n+'|自體重|輔助',base=S.logs.filter(l=>l.ex!==n);
     const run=(w0,w1)=>{S.logs=base.concat([mk(addDays(today(),-7),w0,10),mk(today(),w1,10)]);sortLogs();flags();return todayGains(today()).find(x=>x.ex===n).g.map(g=>g.join(' ')).join('|')};
     const up=run(20,30),down=run(30,20);S.logs=base.concat([mk(addDays(today(),-7),20,12)]);flags();const L=ladderOf(k,n).d;S.logs.push(mk(today(),20,12));flags();return [up,down,L,nextTips(daySummary(today()))]})()""")
    ok('重量' not in r[0],'7 輔助變重不算進步',r[0]); ok('輔助減到 20kg' in r[1],'7 輔助變輕算進步',r[1]); ok('輔助減到' in r[2],'7 進步階梯叫你減輔助',r[2]); ok('輔助減到' in r[3],'7 下次建議叫你減輔助',r[3])
@sc
async def b8(b):
    pg=await page(b); q="S.logs.filter(l=>l.hard==='是').length"; L="KV.put('logs',null).then(()=>load())"
    await pg.evaluate("window.__INIT.logs.slice(-300).forEach(r=>{r[7]='正式';r[10]=3;r[13]='是'});"+L); await pg.wait_for_timeout(1500); a=await pg.evaluate(q)
    await pg.evaluate("window.__INIT.settings['硬組門檻']='1';"+L); await pg.wait_for_timeout(1500); c=await pg.evaluate(q); ok(a==300 and c==0,'8 改門檻後重開，舊紀錄照新門檻',(a,c))
@sc
async def b9(b):
    pg=await page(b); await pg.evaluate(OPEN+"S.cur.warm=true;save();restStop();S.cur.warm=false;"+SAVE+"restStop()"); await pg.click('[data-a=editSet] >> nth=0'); w=await pg.evaluate("S.cur.warm"); await pg.click('[data-a=save]')
    ok(w and not await pg.evaluate("S.cur.warm"),'9 改完暖身組，下一組是正式組'); await pg.click('[data-a=editSet] >> nth=0'); await pg.click('[data-a=cancelEdit]'); ok(not await pg.evaluate("S.cur.warm"),'9 取消修改也一樣')
    ok(await pg.evaluate("dayLogs(today()).map(l=>l.type).join()")=='暖身,正式','9 原本那組還是暖身')
@sc
async def b10(b):
    pg=await page(b); await pg.evaluate(OPEN+"render()"); await pg.click('[data-a=more]'); await pg.click('[data-a=ssAdd]'); ok('超級組' in await pg.inner_text('h1'),'10 選第二個動作的畫面'); await pg.click('nav [data-v=home]'); await pg.evaluate("S.screen='pick';render();openEx('槓鈴深蹲')"); ok(await pg.evaluate("!S.ss"),'10 中途離開後選動作不會變超級組')
    await pg.evaluate("S.pickSS=true;S.screen='pick';render();openEx('平板啞鈴臥推')"); ok(await pg.evaluate("S.ss&&S.ss.cur.length===2"),'10 正常選照樣是超級組')
@sc
async def b11(b):
    pg=await page(b); await pg.evaluate(OPEN+SAVE+"S.timer.target=3;window._b=0;beep=()=>{window._b++};S.screen='ana';render()"); await pg.wait_for_timeout(4600); ok(await pg.evaluate("window._b===1&&!S.timer&&S.screen==='ana'"),'11 休息時在分析頁，時間到會響、會收掉')
    await pg.evaluate(OPEN+SAVE+"S.timer.target=4;S.screen='pick';render()"); await pg.fill('#q','深蹲'); await pg.wait_for_timeout(5300); r=await pg.evaluate("[!S.timer,$('q').value,!!$('timer')]"); ok(r==[True,'深蹲',False],'12 休息結束，搜尋字還在、計時條收掉',r)
@sc
async def b13(b):
    pg=await page(b); await pg.evaluate("S.settings['顯示校準']='是';"+OPEN+"S.cur.side='單手';S.cur.cal=true;S.cur.rir=1;save();restStop()"); await pg.click('[data-a=calAns][data-v="2"]'); await pg.wait_for_timeout(300); r=await pg.evaluate("(s=>[s.side,s.cal])(window.__SAVED.slice(-1)[0])"); ok(r==['單手',2],'13 校準回答後還是單手',r)
@sc
async def b14(b):
    pg=await page(b,'2026-12-22T23:50:00'); await pg.evaluate("startPlan(S.tpls[0]);"+OPEN+SAVE+"restStop();saveCache(true)"); await pg.clock.set_system_time(D.datetime(2026,12,23,0,5)); 
    # 模擬的試算表重開就忘記存過的組，所以重開後讓它不回應，只看手機上存的
    await pg.add_init_script("Object.defineProperty(window,'MOCK',{set(f){this._m=(n,a)=>n==='api_init'?new Promise(()=>{}):f(n,a)},get(){return this._m}})")
    await pg.reload(); await pg.wait_for_function("S.loaded")
    ok(await pg.evaluate("[today(),!!S.plan]")==['2026-12-22',True],'14 半夜重開，範本還在')
    pg=await page(b,'2026-12-22T23:50:00'); await pg.evaluate("S.settings['自動結算分鐘']='60';"+OPEN+SAVE+"restStop()"); await pg.clock.set_system_time(D.datetime(2026,12,23,0,20)); await pg.evaluate(SAVE+"restStop();saveSession({date:today(),n:1,start:'23:50',end:'24:22'});S.day='2026-12-22';S.screen='day';render()")
    r=await pg.evaluate("[...document.querySelectorAll('.tin')].map(e=>e.value)"); ok(r==['23:50','00:22'],'14 過半夜的時間欄有字',r); await pg.fill('[data-se=end]','00:30'); await pg.evaluate("document.querySelector('[data-se=end]').dispatchEvent(new Event('change',{bubbles:true}))"); r=await pg.evaluate("sessRow('2026-12-22',1).end"); ok(r=='24:30','14 改成 00:30 存成 24:30',r)
@sc
async def b15(b):
    pg=await page(b); await pg.evaluate(PLAN); await pg.click('[data-a=planSwap] >> nth=0'); await pg.fill('#q','跑步機'); await pg.click('#pickList [data-v=跑步機]'); r=await pg.evaluate("[S.plan.items[0].kind,targetTxt(S.plan.items[0])]"); ok(r[0]=='有氧' and '組' not in r[1],'15 換成跑步：不顯示組數',r)
    await pg.evaluate("S.pickFor={k:'planSwap',i:0};pickFor('平板啞鈴臥推')"); ok(await pg.evaluate("S.plan.items[0].kind!=='有氧'&&S.plan.items[0].sets>0"),'15 換回重訓：有組數')
    await pg.evaluate(PLAN+"window._e=S.plan.items[0].ex;S.plan.items[0].sets=2;S.plan.items.push(newItem(window._e));openEx(window._e);S.cur.w=20;S.cur.r=10;"+(SAVE+"restStop();")*3); r=await pg.evaluate("S.plan.items.filter(x=>x.ex===window._e).map(x=>planProg(x).n)"); ok(r==[2,1],'16 同動作加兩次，進度分開算',r)
@sc
async def b17(b):
    pg=await page(b,'2026-12-21T19:00:00'); await pg.evaluate(OPEN+SAVE+"restStop();S.anaDays=null;S.screen='ana';render()"); r=await pg.inner_text('[data-a=anaOpen][data-v=胸]'); ok('1 / 1 組' in r and '夠了' in r,'17 1／1 組顯示夠了',r)
    await pg.evaluate("S.screen='home';S.calMonth='2026-12';render()"); ok(await pg.locator('[data-a=openDay][data-v="2026-12-25"]').count()==0 and await pg.locator('[data-a=openDay][data-v="2026-12-21"]').count()==1,'18 未來的日期不能點')
@sc
async def b19(b):
    pg=await page(b); await pg.evaluate("tplAction('teOpen',0);tplAction('teAdd')"); await pg.click('[data-a=custom]'); await pg.click('[data-a=customBack]'); r=await pg.evaluate("[S.sessions.filter(x=>x.date===today()).length,S.pickFor.k,S.screen]"); ok(r==[0,'teAdd','pick'],'19 編輯範本時從自訂動作返回，不會開始訓練',r); ok(not pg.errs,'沒有錯誤',pg.errs)
async def main():
    sem=asyncio.Semaphore(4); pick=sys.argv[2:]
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}))
        async def r(f):
            async with sem:
                try: await asyncio.wait_for(f(b),50)
                except Exception as e: ok(False,f.__name__,str(e).replace('\n',' | '))
        await asyncio.gather(*[r(f) for f in S if not pick or f.__name__ in pick]); await b.close()
    print('全部通過' if all(R) else 'FAIL 有沒過的',sum(R),'/',len(R))
asyncio.run(main())
