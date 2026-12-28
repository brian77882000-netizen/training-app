# v6.16：點一組進修改，有「刪除這組」（按兩次才刪）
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
        await pg.goto(TEST); await pg.wait_for_timeout(2500)
        await pg.click('[data-a=train]'); await pg.click('[data-a=freeTrain]'); await pg.click('#pickList >> text=平板啞鈴臥推'); await pg.wait_for_timeout(1200)
        await pg.click('[data-a=kp][data-v=r]'); await pg.click('[data-a=key][data-v="8"]'); await pg.click('[data-a=kpOk]'); await pg.wait_for_timeout(200)
        await pg.click('[data-a=rirPick][data-v="2"]'); await pg.click('[data-a=rirSend]'); await pg.wait_for_timeout(1800)
        if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]'); await pg.wait_for_timeout(300)
        n0=await ev("S.logs.length")
        await pg.click('[data-a=editSet] >> nth=-1'); await pg.wait_for_timeout(300)
        ok(await pg.locator('[data-a=del]').count()==1,'修改時有刪除這組')
        await pg.screenshot(path=f'v16_{sc}_edit.png')
        await pg.click('[data-a=del]'); await pg.wait_for_timeout(200)
        ok(await ev("S.logs.length")==n0 and '再按' in await pg.locator('[data-a=del]').inner_text(),'第一次只變確認')
        await pg.click('[data-a=del]'); await pg.wait_for_timeout(300)
        ok(await ev("S.logs.length")==n0-1 and await ev("S.edit")==None,'第二次刪掉')
        ok(not errs,'沒有錯誤 '+str(errs[:2]))
        await b.close()
asyncio.run(go(sys.argv[1] if len(sys.argv)>1 else 'light'))
sys.exit(1 if any(r.startswith('FAIL') for r in R) else 0)
