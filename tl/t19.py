# v6.18：一組分段（5+2+1）、換動作的空檔算進休息、超級組兩個動作同一頁、休息時間到 3-2-1 倒數自動開始下一組
import os,asyncio,sys,time
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1])
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)+str(e.stack)[:200]))
        ev=pg.evaluate; sh=lambda n:pg.screenshot(path=f'v18_{sc}_{n}.png')
        async def kp(field,val,sel='[data-a=kp]'):
            await pg.click(f'{sel}[data-v={field}] >> nth=0'); [await pg.click(f'[data-a=key][data-v="{k}"]') for k in val]; await pg.click('[data-a=kpOk]'); await pg.wait_for_timeout(150)
        await pg.goto(TEST); await pg.wait_for_timeout(2500)
        await ev("S.settings['休息自動開始']='否'")
        await pg.click('[data-a=train]'); await pg.click('[data-a=freeTrain]'); await pg.click('#pickList >> text=平板啞鈴臥推'); await pg.wait_for_timeout(1000)
        # ---- 換動作空檔：上一個動作 200 秒前做完、中途按過開始下一組，也要從上一組算
        await ev("ls.set('tl_last',{t:Date.now()-200000,date:today(),ex:'別的動作'});ls.set('tl_restEnd',{t:Date.now()-150000,date:today()})")
        # ---- 分段
        await pg.click('[data-a=more]'); await pg.click('[data-a=split]'); await kp('seg','5'); await kp('seg','2'); await kp('seg','1')
        ok(await pg.locator('.bignum >> text=5+2+1').count()==1,'分段顯示 5+2+1')
        ok(await pg.locator('[data-a=rirPick]').count()==0,'打一段不會跳還能做')
        await sh('1split')
        await pg.click('[data-a=save]'); await pg.wait_for_timeout(200); await pg.click('[data-a=rirPick][data-v="0"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(1800)
        s=await ev("(()=>{const s=window.__SAVED.slice(-1)[0];const l=S.logs.find(x=>x.id===s.id);return [s.r,s.note,s.rest,l.e1,e1(l.w,5,0,l.eq,l.alg)]})()")
        ok(s[0]==8 and '分段:5+2+1' in s[1],'分段存成一組 8 下 '+str(s[:2]))
        ok(s[3]==s[4],'推估極限只看第一段 '+str(s[3:]))
        ok(s[2] is not None and 195<=s[2]<=215,'換動作空檔算進休息（200 秒） '+str(s[2]))
        await sh('2timer'); await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.swrow >> text=5+2+1').count()>=1,'清單顯示 5+2+1')
        # 改分段那組
        await pg.click('.swrow .it >> text=5+2+1'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.bignum >> text=5+2+1').count()==1,'修改時帶出分段')
        await pg.click('[data-a=segUndo]'); await kp('seg','3'); await pg.click('[data-a=save]'); await pg.wait_for_timeout(600)
        s=await ev("window.__SAVED.slice(-1)[0]"); ok(s['r']==10 and '分段:5+2+3' in s['note'],'修改分段 '+str([s['r'],s['note']]))
        # ---- 同動作第二組：休息照舊用「開始下一組」
        await ev("ls.set('tl_last',{t:Date.now()-120000,date:today(),ex:'平板啞鈴臥推'});ls.set('tl_restEnd',{t:Date.now()-90000,date:today()})")
        await kp('r','8'); await pg.click('[data-a=rirPick][data-v="2"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(1500)
        s=await ev("window.__SAVED.slice(-1)[0].rest"); ok(s is not None and 28<=s<=34,'同動作休息算到按開始下一組（30 秒） '+str(s))
        if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
        # ---- 超級組同一頁
        await pg.click('[data-a=more]'); await pg.click('[data-a=ssAdd]'); await pg.wait_for_timeout(300); await pg.click('#pickList >> text=啞鈴側平舉'); await pg.wait_for_timeout(800)
        ok(await pg.locator('.ssmini').count()==1 and await pg.locator('.sson').count()==1,'超級組兩個動作同一頁')
        ok(await pg.locator('.sstabs').count()==0,'沒有切換分頁了')
        await sh('3ss')
        await kp('r','12','.ssmini [data-a=ssKp]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=rirPick][data-v="1"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(1500)
        s=await ev("[window.__SAVED.slice(-1)[0].ex,window.__SAVED.slice(-1)[0].r,window.__SAVED.slice(-1)[0].note]")
        ok(s[0]=='平板啞鈴臥推' and s[1]==12 and '超級組' in s[2],'點上面精簡卡片直接記 A '+str(s))
        if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
        ok(await ev("S.ss&&S.ss.turn")==1,'A 記完換 B 展開')
        await sh('4ss2')
        await pg.click('[data-a=ssEnd]'); await pg.wait_for_timeout(300)
        if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')
        # ---- 倒數自動開始
        await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=set][data-k=休息自動開始][data-v=是]'); ok(await ev("S.settings['休息自動開始']")=='是','設定打開自動開始')
        await sh('5set')
        await pg.click('nav [data-v=day]'); await pg.wait_for_timeout(300)
        await pg.click('.it >> text=平板啞鈴臥推 >> nth=0'); await pg.wait_for_timeout(500)
        await ev("startTimer(5,S.cur.ex);render()"); await pg.wait_for_timeout(1500)
        for _ in range(30):   # 模擬器慢的時候計時器會晚一點跳，等到倒數出現
            t=await ev("[document.querySelector('#tm').textContent, document.querySelector('#tm').classList.contains('cd')]")
            if t[1]: break
            await pg.wait_for_timeout(100)
        ok(t[1] and t[0] in ('1','2','3'),'最後 3 秒倒數 '+str(t)); await sh('6cd')
        await pg.wait_for_timeout(3200)
        ok(await ev("S.timer")==None and await pg.locator('.tov').count()==0,'倒數完計時器自己收掉')
        ok(await ev("!!ls.get('tl_restEnd',null)"),'有記下開始下一組的時間')
        # 從背景回來時間早過了：v6.27 起照設定收掉，結束時間補成真正到的時間
        await ev("startTimer(5,S.cur.ex);S.timer.start-=60000;render()"); await pg.wait_for_timeout(1500)
        ok(await ev("!S.timer && Date.now()-ls.get('tl_restEnd').t>50000"),'回來時間早過了：照設定收掉、補記時間')
        ok(not errs,'沒有錯誤 '+str(errs[:3]))
        await b.close()
asyncio.run(go(sys.argv[1]))
print('\n'.join(x for x in R if x.startswith('FAIL')) or 'ALL OK')
