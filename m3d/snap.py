import asyncio,sys,json
from playwright.async_api import async_playwright
from PIL import Image
async def go(out,angles,z=9,cy=0,shade=None,grow=None,w=600,h=900,dbg=0,cx=0):
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await b.new_page(viewport={'width':w*len(angles),'height':h});errs=[];pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.goto(f'file:///home/claude/m3d/web/view.html?w={w}&h={h}&z={z}&cy={cy}&cx={cx}')
        sh=shade or [.7,.6,.6,.5,.2,.6,.2,.3,.4,.4,.4,.4,.3]; gr=grow or [0]*13
        ims=[]
        for i,a in enumerate(angles):
            await pg.evaluate(f'draw(window.M,{{ry:{a},shade:{sh},grow:{gr},dbg:{dbg}}})');await pg.locator('canvas').screenshot(path=f'/tmp/_s{i}.png');ims.append(Image.open(f'/tmp/_s{i}.png'))
        o=Image.new('RGB',(w*len(ims),h),'white');[o.paste(im,(w*i,0)) for i,im in enumerate(ims)];o.save(out);print(errs[:3]);await b.close()
if __name__=='__main__':
    a=sys.argv; asyncio.run(go(a[1],[float(x) for x in a[2].split(',')],float(a[3]) if len(a)>3 else 9,float(a[4]) if len(a)>4 else 0,dbg=int(a[5]) if len(a)>5 else 0))
