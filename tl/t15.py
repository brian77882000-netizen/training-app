# 秒開版（PWA）：本機開 pwa/ 資料夾，假的 Apps Script（doPost）回資料；測第一次設定、記組送出、離線再開
import os, sys, json, asyncio, threading, functools, http.server, base64
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import mock   # 產生 test.html 的同時拿到假資料 init
from playwright.async_api import async_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
H = functools.partial(Q, directory='pwa')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
API = 'https://script.google.com/macros/s/TEST/exec'
async def go(scheme):
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}), args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, color_scheme=scheme)
        posts = []
        async def api(route):
            q = json.loads(route.request.post_data); posts.append(q['fn'])
            if q['key'] != 'k123': body = {'err':'密碼不對'}
            elif q['fn'] == 'api_init': body = {'ok': json.dumps(mock.init, ensure_ascii=False)}
            elif q['fn'] == 'api_saveSets': body = {'ok': json.dumps({'ok':True, 'ids':[s['id'] for s in json.loads(q['args'][0])]})}
            else: body = {'ok': json.dumps({'ok':True})}
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body, ensure_ascii=False), headers={'access-control-allow-origin':'*'})
        await ctx.route(API, api)
        pg = await ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('C:' + m.text) if m.type == 'error' else None)
        logs = []; pg.on('console', lambda m: logs.append(m.text) if '[讀取]' in m.text else None)
        await pg.goto(f'http://127.0.0.1:{PORT}/'); await pg.wait_for_timeout(800)
        print('first screen:', await pg.evaluate('S.screen'))
        await pg.screenshot(path=f'w_{scheme}_1setup.png')
        await pg.fill('#suApi', API); await pg.fill('#suKey', 'k123'); await pg.click('[data-a=suSave]')
        await pg.wait_for_timeout(3500); await pg.screenshot(path=f'w_{scheme}_2home.png')
        print('after setup:', await pg.evaluate("[S.screen, S.logs.length, S.tpls.length, !!document.querySelector('.f3slot canvas'), window.__modelSrc]"), logs[-4:])
        # 記一組（自由訓練）
        await pg.click('[data-a=train]'); await pg.click('[data-a=freeTrain]'); await pg.click('#pickList >> text=平板啞鈴臥推'); await pg.wait_for_timeout(600)
        await pg.click('[data-a=save]'); await pg.wait_for_timeout(200)
        if await pg.locator('[data-a=rirPick]').count(): await pg.click('[data-a=rirPick][data-v="x"]');await pg.click('[data-a=rirSend]')   # v6.14：確定 → 還能做選單
        await pg.wait_for_timeout(1200); print('dbg', await pg.evaluate("(()=>{const a=(localStorage.getItem('tl_cache')||'').length; saveCache(true); const c=JSON.parse(localStorage.getItem('tl_cache')); return [a, c.logs.length, S.loaded, S.logs.filter(l=>l.date===today()).map(l=>l.pending)]})()"))
        print('posts:', posts, 'queue:', await pg.evaluate('S.q.length'))
        # 離線再開：畫面要從手機出來
        await ctx.unroute(API); await ctx.set_offline(True); logs.clear()
        await pg.goto(f'http://127.0.0.1:{PORT}/?c=' + base64.b64encode(json.dumps({'api':API,'key':'k123'}).encode()).decode()); await pg.wait_for_timeout(2500)
        print('offline reopen:', await pg.evaluate("[JSON.parse(localStorage.getItem('tl_cache')).logs.length, S.screen, S.logs.length, S.logs.filter(l=>l.date===today()).length, document.getElementById('toast')&&document.getElementById('toast').style.display, !!document.querySelector('.f3slot canvas'), document.querySelector('h1') && document.querySelector('h1').innerText]"), logs[-4:])
        await pg.screenshot(path=f'w_{scheme}_3offline.png')
        if await pg.locator('.tov').count(): await pg.click('[data-a=tMore]'); await pg.click('[data-a=tMin]')   # v6.15：重開會回到計時器
        await pg.click('nav [data-v=settings]'); await pg.wait_for_timeout(300)
        print('pwa card:', await pg.evaluate("[...document.querySelectorAll('.card h2')].map(x=>x.innerText).filter(t=>t.includes('秒開')).join()"))
        print(errs[:5]); await b.close()
asyncio.run(go(sys.argv[1]))
