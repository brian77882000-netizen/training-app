# v6.19：倒三角身型、器材圖皮膚、記組頁部位圖跟著做動作（動作示範）
import os,asyncio,sys
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
from PIL import Image, ImageChops
import io
def diff(a,b):
    d=ImageChops.difference(Image.open(io.BytesIO(a)).convert('L'),Image.open(io.BytesIO(b)).convert('L')).point(lambda v:255 if v>40 else 0)
    return sum(1 for v in d.getdata() if v)/ (d.width*d.height)
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1])
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)+str(e.stack)[:200]))
        ev=pg.evaluate; sh=lambda n:pg.screenshot(path=f'v19_{sc}_{n}.png')
        await pg.goto(TEST); await pg.wait_for_timeout(3000)
        ok(await ev("Object.keys(FIG_SKINS).join()")=='基礎,線稿,雕像,大理石,青銅,器材圖,素描','七款皮膚')
        await ev("ls.set('tl_sopen',['記錄','外觀'])"); await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=skin][data-v=器材圖]'); await pg.wait_for_timeout(300); ok(await ev("S.settings['人物皮膚']")=='器材圖','換器材圖皮膚')
        await pg.locator('[data-a=skin][data-v=器材圖]').scroll_into_view_if_needed(); await sh('1set')
        await pg.click('nav [data-v=home]'); await pg.wait_for_timeout(1200); await sh('2home')
        kinds=await ev("['槓鈴深蹲','啞鈴側平舉','坐姿腿彎舉','平板槓鈴臥推','引體向上','捲腹','槓鈴硬舉'].map(n=>F3.demoKind(n)).join()")
        ok(kinds=='深蹲,側平舉,坐姿腿彎舉,臥推,引體向上,捲腹,硬舉','動作名稱配對模板 '+kinds)
        # 記組頁：部位圖在動
        await pg.click('[data-a=train]'); await pg.click('[data-a=freeTrain]'); await pg.click('#pickList >> text=槓鈴深蹲'); await pg.wait_for_timeout(900)
        cv=pg.locator('.f3slot canvas').first; a=await cv.screenshot(); await pg.wait_for_timeout(700); b2=await cv.screenshot()
        dd=diff(a,b2); ok(dd>0.01 and await ev("F3.F.playing")=='示範:深蹲','部位圖跟著做動作（畫面變化 %.3f）'%dd); await sh('3demo')
        await pg.click('nav [data-v=home]'); await pg.wait_for_timeout(1000)
        ok(await ev("F3.F.playing")==None,'回主畫面動作示範停掉')
        await ev("S.day=today();openEx('槓鈴深蹲')"); await pg.wait_for_timeout(500)
        for k in await ev("Object.keys(FIG3D.DEMO.T)"):
            await ev(f"F3.F.demo({k!r},0.5)"); await pg.wait_for_timeout(60)
        ok(not errs,'所有模板都能播 '+str(errs[:2]))
        # 關掉動作示範：畫面不動
        await ev("S.settings['動作示範']='否'"); await pg.click('[data-a=go][data-v=day] >> nth=0'); await pg.wait_for_timeout(300)
        await ev("S.day=today();openEx('槓鈴硬舉')"); await pg.wait_for_timeout(1200)
        cv=pg.locator('.f3slot canvas').first; a=await cv.screenshot(); await pg.wait_for_timeout(700); b2=await cv.screenshot()
        ok(await ev("F3.F.playing")==None,'關掉就不動 '+str(await ev("F3.F.playing")))
        ok(not errs,'沒有錯誤 '+str(errs[:3]))
        await b.close()
asyncio.run(go(sys.argv[1]))
print('\n'.join(x for x in R if x.startswith('FAIL')) or 'ALL OK')
