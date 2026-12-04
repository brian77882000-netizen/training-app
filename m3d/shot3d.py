import asyncio,sys,json
from playwright.async_api import async_playwright
async def run(out,angles,w=1800,h=900):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':w,'height':h})
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.goto(f'file:///home/claude/m3d/web/view.html?w={w//len(angles)}&h={h}');await pg.wait_for_timeout(500)
        from PIL import Image
        ims=[]
        for i,a in enumerate(angles):
            await pg.evaluate(f'draw(window.M,{{ry:{a}}})');await pg.wait_for_timeout(100)
            await pg.locator('canvas').screenshot(path=f'/tmp/_s{i}.png');ims.append(Image.open(f'/tmp/_s{i}.png'))
        o=Image.new('RGB',(sum(i.width for i in ims),h),'white');x=0
        for i in ims:o.paste(i,(x,0));x+=i.width
        o.save(out);print(errs)
        await b.close()
if __name__=='__main__':
    asyncio.run(run(sys.argv[1],[float(a) for a in sys.argv[2].split(',')]))
