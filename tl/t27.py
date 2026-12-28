# v6.27：複製訓練內容、計時器切到別的 App 再回來、按下一個圖示跟著換、右下角小圖示選單、示範（軀幹跟著動、手肘角度固定、腳不滑）
import os,asyncio,sys
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1],flush=True)
SAVE="(([w,r,n])=>{for(let i=0;i<n;i++){S.cur.w=w;S.cur.r=r;S.cur.rir=2;S._confirmBig=true;save()}})"
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        cx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc,permissions=['clipboard-read','clipboard-write'])
        pg=await cx.new_page(); pg.set_default_timeout(8000)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)+' '+str(e.stack)[:300]))
        ev=pg.evaluate; n=lambda q:pg.locator(q).count(); w=pg.wait_for_timeout; sh=lambda k:pg.screenshot(path=f'v27_{sc}_{k}.png')
        await pg.goto(TEST); await pg.wait_for_function("F3.F && S.loaded!==false",timeout=20000)
        await ev("startPlan(S.tpls[0]);S.day=today();S.screen='day';render();planOpen(0)"); await w(300)
        A,B=await ev("S.plan.items.slice(0,2).map(x=>x.ex)"); N=await ev("S.plan.items[0].sets")
        await ev(SAVE,[20,10,N]); await w(1700)
        # e：小圖示
        ok(await n('.tmbtn')==1 and not await pg.is_visible('.tov [data-a=tMin]') and not await pg.is_visible('.tov [data-a=change]'),'縮小、換動作平常收著'); await sh('1timer')
        await pg.click('[data-a=tMore]'); ok(await pg.is_visible('.tov [data-a=tMin]') and await pg.is_visible('.tov [data-a=change]'),'點小圖示才出現兩個選項'); await sh('2menu')
        ok(await ev("(()=>{const m=document.querySelector('.tmenu').getBoundingClientRect(),t=document.querySelector('.tbox').getBoundingClientRect();return m.top>=t.top&&m.right<=t.right+1&&m.bottom<=t.bottom})()"),'選單沒有超出卡片')
        # d：下一個
        t0=await ev("S.timer.start"); await pg.click('.tov [data-a=planNext]'); await w(700)
        ok(await ev("[document.querySelector('.tov .f3slot').dataset.ex,document.querySelector('.tov .tex').textContent,F3.F.playing].join()")==f"{B},{B},示範:"+await ev(f"F3.demoKind({B!r})"),'按下一個：圖示、名稱換成 '+B); ok(await ev("S.timer.start")==t0,'休息時間沒有重算'); await sh('3next')
        # b：切到別的 App，時間到了才回來
        back="Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))"
        ago=lambda s:ev(f"(()=>{{S.timer={{start:Date.now()-{s}*1000,target:90,beeped:false,ex:S.cur.ex}};S.tView='big';ls.set('tl_last',{{t:S.timer.start,date:today(),ex:S.cur.ex}});ls.set('tl_restEnd',null);S._st=S.timer.start}})()")
        await ago(40); await ev(back); await w(200); ok(await ev("!!S.timer")and await pg.inner_text('#tm') in('0:40','0:41'),'時間還沒到就回來：接著算 '+await pg.inner_text('#tm'))
        await ago(200); await ev(back); await w(200); ok(await ev("!S.timer && ls.get('tl_restEnd').t===S._st+90000") and await n('.tov')==0,'時間到了才回來：自動開始，結束時間補成真正到的時間'); ok('已自動開始下一組' in await pg.inner_text('#app'),'有說明什麼時候到的'); await sh('4back')
        await ev(SAVE,[20,10,1]); ok(await ev("S.logs.find(l=>l.date===today()&&l.ex===S.cur.ex).rest")==90,'下一組的休息記成 90 秒')
        await ago(200); await ev("S.screen='pick';S.changing=true;render();$('q').value='臥推';filterPick()"); await w(1300); ok(await ev("!S.timer && $('q').value==='臥推'") and await n('#timer')==0,'選動作時時間到：計時條收掉，搜尋字還在')
        await ago(200); await ev("S.screen='home';render()"); await w(1300); ok(await ev("!S.timer"),'在主畫面時間到也會結束')
        await ev("S.settings['休息自動開始']='否';S.changing=false;S.screen='set';render()"); await ago(200); await ev(back); await w(300); ok(await ev("!!S.timer") and await n('.tbox.done')==1 and await pg.inner_text('#tm') in('3:20','3:21'),'設定關掉：照舊顯示休息了多久'); await ev("restStop();S.settings['休息自動開始']='是'")
        # a：複製（多場、有氧、分段、暖身、單手、自體重）
        await ev("""(()=>{const t=addDays(today(),-1),d=S._cd='2027-01-02',mk=(id,time,ex,eq,alg,type,w,r,o)=>Object.assign({id,date:d,time,session:d,ex,eq,alg,idx:1,type,w,r,rir:2,note:'',rest:null,q:'',est:null,side:'',hard:'是'},o||{});
          S.logs.push(mk('x1','08:40','跑步（戶外）','自體重','自體重','有氧',5.2,1830),mk('x2','18:00','上斜啞鈴臥推','啞鈴','每顆','暖身',10,15),mk('x3','18:04','上斜啞鈴臥推','啞鈴','每顆','正式',22.5,10),mk('x4','18:07','上斜啞鈴臥推','啞鈴','每顆','正式',22.5,8,{note:'分段:5+2+1'}),mk('x5','18:10','引體向上','自體重','自體重','正式',null,7));sortLogs();flags();S.day=d;S.screen='day';render()})()""")
        ok(await n('[data-a=copySess]')==2,'一天兩場：各一個複製按鈕'); await sh('5day')
        await pg.click('[data-a=copySess][data-v="2"]'); await w(200); T=await ev("navigator.clipboard.readText()"); print(T)
        ok(T.split('\n')==['訓練紀錄 2027/01/02（六）','18:00–18:10・10 分鐘','','上斜啞鈴臥推（單顆重量）','暖身 10 kg × 15','2 組：22.5 kg × 10、5+2+1','','引體向上','1 組：7 下','','共 2 個動作、3 組'],'文字內容正確')
        await pg.click('[data-a=copySess][data-v="1"]'); await w(200); T=await ev("navigator.clipboard.readText()"); print(T); ok('5.2 km・30:30' in T and '<' not in T,'有氧那場')
        await ev("navigator.clipboard.writeText=()=>Promise.reject(1);0"); await pg.click('[data-a=copySess][data-v="2"]'); await w(200); ok('已複製' in await pg.inner_text('#toast'),'不支援新剪貼簿時用備用方法')
        await ev("S.logs=S.logs.filter(l=>l.date!==S._cd);flags();S.day=today();S.screen='summary';render()"); ok(await n('[data-a=copySess]')==1,'結束摘要有複製按鈕'); await pg.locator('[data-a=copySess]').scroll_into_view_if_needed(); await sh('6summary')
        ok(not await ev("document.documentElement.scrollWidth>innerWidth+1"),'沒有超出寬度')
        # c：示範
        await ev("S.screen='day';render();openEx('啞鈴側平舉')"); await w(500)
        ok(await ev("F3.demoKind('呂小軍飛鳥')")=='呂小軍飛鳥','呂小軍飛鳥有自己的示範')
        D=await ev("""(()=>{const T=FIG3D.DEMO.T,dir=(o,p)=>{const v=o.find(x=>x[1]===p)[2],l=Math.hypot(...v);return v.map(x=>x/l)},bad=[];
          for(const k of ['機械飛鳥','啞鈴飛鳥','上斜飛鳥','滑輪飛鳥','側平舉','呂小軍飛鳥','俯身反向飛鳥','機械反向飛鳥','滑輪反向飛鳥']){const E=[0,.25,.5,.75,1].map(s=>{const o=T[k].f(s,0),a=dir(o,'uarm'),b=dir(o,'farm');return Math.acos(Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2]))*57.3});
            if(Math.max(...E)-Math.min(...E)>8||!T[k].tr)bad.push(k+E.map(x=>x.toFixed(0)))}return bad})()""")
        ok(not D,'飛鳥、側平舉類：手肘角度固定、軀幹有跟著動 '+str(D))
        ok(not errs,'沒有錯誤 '+str(errs[:3])); await b.close()
for sc in (sys.argv[1:] or ['light','dark']): asyncio.run(go(sc))
print('FAIL' if any(r.startswith('FAIL') for r in R) else 'ALL OK')
