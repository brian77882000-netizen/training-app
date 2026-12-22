# v6.21：肌纖維細紋（設定可關）
import os,asyncio,sys
TEST='file://'+os.path.join(os.path.dirname(os.path.abspath(__file__)),'test.html')
from playwright.async_api import async_playwright
R=[]
def ok(c,m): R.append(('OK ' if c else 'FAIL ')+m); print(R[-1])
async def go(sc):
    async with async_playwright() as p:
        b=await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files'])
        ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,color_scheme=sc); pg=await ctx.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        ev=pg.evaluate
        await pg.goto(TEST); await pg.wait_for_timeout(3000)
        ok(await ev("F3.F.U.fiber.value")>0,'預設有肌纖維')
        await ev("ls.set('tl_sopen',['記錄','外觀'])"); await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a=set][data-k=肌纖維][data-v=否]'); await pg.wait_for_timeout(200)
        ok(await ev("F3.F.U.fiber.value")==0,'設定關掉就沒有')
        await pg.click('[data-a=set][data-k=肌纖維][data-v=是]'); await pg.wait_for_timeout(200)
        ok(await ev("F3.F.U.fiber.value")>0,'再打開')
        for k in await ev("Object.keys(FIG_SKINS)"):
            await ev(f"S.settings['人物皮膚']={k!r};F3.theme()"); await pg.wait_for_timeout(100)
        ok(not errs,'沒有錯誤 '+str(errs[:3]))
        await b.close()
asyncio.run(go(sys.argv[1]))
print('\n'.join(x for x in R if x.startswith('FAIL')) or 'ALL OK')
