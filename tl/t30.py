# v6.30：App 的 10 個 bug 各重做一次會出錯的操作＋動作示範的骨架數字（肩膀從哪裡轉、有沒有突然翻面、循環有沒有跳一下）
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
async def a(b):
    pg=await page(b); await pg.evaluate(OPEN+SAVE+"S.cur.w=30;S.cur.r=12;S.tView='mini';render()"); id=await pg.evaluate("S.logs.slice(-1)[0].id")
    await pg.evaluate("id=>{editOn(id);const c=S.cur;c.w=20;c.r=10;render();backToTimer();render()}",id); r=await pg.evaluate("[S.edit,S.cur.w,S.cur.r]"); ok(r==[None,30,12],'A 修改到一半切 App 回來：不再停在修改，數字回到下一組的',r)
    await pg.wait_for_timeout(1500); await pg.evaluate("restStop()"); await pg.evaluate("S.cur.w=30;S.cur.r=12;"+SAVE); r=await pg.evaluate("S.logs.filter(l=>l.ex==='平板啞鈴臥推'&&l.date===today()).map(l=>[l.w,l.r])"); ok(r==[[20,10],[30,12]],'A 下一組存成新的一組，舊的沒被蓋掉',r)
@sc
async def bb(b):
    pg=await page(b); await pg.evaluate("(()=>{API.waitDef=1500;const o=window.MOCK;let n=0;window.MOCK=(f,a)=>f==='api_saveSets'&&!n++?new Promise(()=>{}):o(f,a)})();"+OPEN+SAVE+"restStop();"+SAVE); await pg.wait_for_timeout(600); q0=await pg.evaluate("[S.sending,S.q.length]")
    await pg.wait_for_timeout(1500); await pg.evaluate("flush()"); await pg.wait_for_timeout(700); r=await pg.evaluate("[S.sending,S.q.length]"); ok(q0==[True,2] and r==[False,0],'B 送出卡住沒回應：等太久會放掉重送，兩組都送到',(q0,r))
@sc
async def c(b):
    pg=await page(b); await pg.evaluate(OPEN+SAVE+"restStop();S.cur.w=30;S.cur.r=8;render()"); await pg.click('[data-a=editSet]'); m=await pg.evaluate("[S.cur.w,S.cur.r]"); await pg.click('[data-a=cancelEdit]'); r=await pg.evaluate("[S.cur.w,S.cur.r]"); ok(m==[20,10] and r==[30,8],'C 取消修改：下一組的數字還在',(m,r))
    await pg.click('[data-a=editSet]'); await pg.evaluate("S.cur.r=11;save()"); r=await pg.evaluate("[S.cur.w,S.cur.r,S.logs.slice(-1)[0].r]"); ok(r==[30,8,11],'C 改完舊組：下一組的數字還在',r)
    # v6.31：改的是剛記的那組 → 下一組跟著用改好的數字
    pg=await page(b); await pg.evaluate(OPEN+"S.cur.w=2;"+SAVE+"restStop()"); await pg.click('[data-a=editSet]'); await pg.evaluate("S.cur.w=20;S.cur.r=8;S.cur.side='單手';save()"); r=await pg.evaluate("[S.cur.w,S.cur.r,S.cur.side,S.logs.slice(-1)[0].w]"); ok(r==[20,8,'單手',20],'C 改正剛記的那組：下一組用改好的數字',r)
    await pg.evaluate("S.cur.w=22;S.cur.r=8;"+SAVE+"restStop()"); await pg.click('[data-a=editSet] >> nth=0'); await pg.evaluate("S.cur.w=18;save()"); r=await pg.evaluate("[S.cur.w,S.cur.r]"); ok(r==[22,8],'C 改更早的組：下一組不受影響',r)
    pg=await page(b); await pg.evaluate(OPEN+SAVE+"S.tView='small';render()"); await pg.click('[data-a=editSet]'); await pg.evaluate("S.cur.w=99;render();backToTimer();render()"); t=await pg.inner_text('#toast'); r=await pg.evaluate("[S.edit,S.cur.w]"); ok('沒按確定' in t and r==[None,20],'A 改到一半切出去：回來有提示',(t,r))
@sc
async def d(b):
    pg=await page(b); await pg.evaluate(OPEN+"S.pickSS=true;openEx('啞鈴側平舉');ssSwitch(0);S.cur.w=20;S.cur.r=10;"+SAVE+"S.cur.w=8;S.cur.r=12;"+SAVE); await pg.wait_for_timeout(1500)
    r=await pg.evaluate("(()=>{const t=S.timer.ex,o=S.cur.ex,o0=exOf(o).rest,g=S.timer.target;const x=document.createElement('button');x.dataset.a='rest';x.dataset.v='15';document.getElementById('app').appendChild(x);x.click();return [t!==o,exOf(t).rest===g+15,exOf(o).rest===o0]})()"); ok(r==[True]*3,'D 超級組休息按 +15：記在計時的那個動作',r)
@sc
async def e(b):
    pg=await page(b); await pg.evaluate(OPEN+SAVE); await pg.evaluate("S.day=S.logs[0].date;S.screen='summary';render()"); await pg.click('[data-a=endDone]'); ok(await pg.evaluate("!!S.timer"),'E 看以前的摘要按完成：休息計時還在')
@sc
async def f(b):
    pg=await page(b); r=await pg.evaluate("""(()=>{const n=Object.values(S.ex).find(e=>e.group==='有氧').name;startPlan({name:'t',items:[{ex:n,reps:'約 8.8 公里',kind:'有氧',on:true}]},true);S.day=today();
      const run=km=>{S.cur=null;openEx(n);Object.assign(S.cur,{km,min:10,sec:0});saveCardio();return planProg(S.plan.items[0]).done};return [run(1),run(7.9)]})()"""); ok(r==[False,True],'F 「約 8.8 公里」：跑 1 公里還沒完成、跑滿才打勾',r)
@sc
async def g(b):
    pg=await page(b); await pg.evaluate("S.te={i:-1,name:'T9',items:[{ex:'平板啞鈴臥推',sets:4,reps:'8-12',kind:'組數×次數',on:true}]};S.screen='tplEdit';render()"); await pg.click('[data-a=teKind][data-k=累積次數]'); await pg.click('[data-a=teSave] >> nth=0')
    r=await pg.evaluate("(()=>{const i=S.tpls.length-1,t=S.tpls[i];S.te={i,name:t.name,items:t.items.map(cleanItem)};S.screen='tplEdit';render();return t.items[0].sets})()"); await pg.click('[data-a=teKind][data-k=組數×次數]'); await pg.click('[data-a=teSave] >> nth=0'); x=await pg.evaluate("S.tpls[S.tpls.length-1].items[0]"); ok(r is None and x['sets']==3 and x['reps']=='8-12','G 累積次數改回組數×次數：有組數',x)
    ok(await pg.evaluate("cleanItem({ex:'平板啞鈴臥推',sets:null,kind:'組數×次數'}).sets")==3,'G 以前存壞的範本也補回 3 組')
@sc
async def h(b):
    pg=await page(b); r=await pg.evaluate("""(()=>{const n=Object.values(S.ex).find(e=>e.group==='有氧').name;S.day=today();openEx(n);const a=!!ls.get('tl_cardio',null);S.screen='day';render();return [a,!!ls.get('tl_cardio',null)]})()"""); ok(r==[True,False],'H 離開跑步頁沒存：恢復自動結算',r)
@sc
async def i(b):
    pg=await page(b); await pg.evaluate("S.settings['訓練組']='是';S.settings['訓練組開始日']=addDays(weekStart(today()),-84);S.screen='tplpick';render()"); t=await pg.inner_text('[data-a=packOpen]'); ok('已跑完' in t,'I 課表過了：寫已跑完',t)
    await pg.evaluate("S.settings['訓練組開始日']=addDays(weekStart(today()),-14);render()"); t=await pg.inner_text('[data-a=packOpen]'); ok('第 3 週' in t,'I 還在課表裡：照樣寫第幾週',t)
@sc
async def j(b):
    pg=await page(b); await pg.set_viewport_size({'width':375,'height':800}); await pg.evaluate("ls.set('tl_fs',1.3);applyFont();S.settings['模組_驗證']='是';S._bodyForm=true;S._testForm=true;S.screen='ana';render();document.querySelectorAll('details').forEach(d=>d.open=true)")
    r=await pg.evaluate("[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('.frm input')].map(e=>e.getBoundingClientRect().right-innerWidth)]"); ok(len(r)>8 and max(r)<=0,'J 特大字：量測表單沒有超出畫面',r)
DEMO="""(async()=>{await new Promise(r=>{const t=setInterval(()=>{if(F3.F){clearInterval(t);r()}},100)});const F=F3.F,B=D0.M.bones,T=FIG3D.DEMO.T,V=a=>new THREE.Vector3(...a),out={n:0,kink:[],flip:[],jump:[],bad:[],slide:[],head:[]};
 const ms=F.group.children[0].geometry.attributes.position,HV=[];F.snap('站立');for(let v=0;v<ms.count;v++)if(ms.getY(v)>6.6)HV.push(v);
 const near=(x,y,z)=>{let k=-1,d=1e9;B.forEach((b,i)=>{const e=(b.h[0]-x)**2+(b.h[1]-y)**2+(z==null?0:(b.h[2]-z)**2);if(b.g===1&&e<d){d=e;k=i}});return k};
 const ua=near(2.28,4.2),sh=B[ua].p,el=near(3.33,2.87),ha=near(4.58,1.69,1.84),s1=V(B[ua].h).sub(V(B[sh].h)).normalize(),s2=V(B[el].h).sub(V(B[ua].h)).normalize();
 for(const k in T){out.n++;F.demo(k,0);const A=D0.M.anims['示範:'+k];let m=0,fl=0;const H=A.thin.map(q=>{const G=[],g=i=>{if(G[i])return G[i];const Q=new THREE.Quaternion(...q[i]);return G[i]=B[i].p>=0?Q.multiply(g(B[i].p)):Q};
   m=Math.max(m,s1.clone().applyQuaternion(g(sh)).angleTo(s2.clone().applyQuaternion(g(ua)))*57.3);return g(ha).clone()});
  H.forEach((q,i)=>{fl=Math.max(fl,q.angleTo(H[(i+1)%H.length])*57.3)});if(m>30)out.kink.push([k,Math.round(m)]);if(fl>45)out.flip.push([k,Math.round(fl)]);
  const z=A.bobz,d=z.map((x,i)=>Math.abs(z[(i+1)%z.length]-x)),mx=d.slice(1,-1).reduce((a,b)=>Math.max(a,b),0);if(d[0]>mx+.15)out.jump.push([k,+d[0].toFixed(2)]);
  if(T[k].eq==='bar'&&T[k].gw){const L=[];let hd=9;for(let i=0;i<24;i+=2){F.demo(k,i/24);F.tick(performance.now()+9000);const h=F.hands(),c=new THREE.Vector3(),d=h.R.clone().sub(h.L);L.push(d.length());d.normalize();HV.forEach(v=>c.add(new THREE.Vector3(ms.getX(v),ms.getY(v),ms.getZ(v))));c.divideScalar(HV.length);const w=c.sub(h.L);hd=Math.min(hd,w.addScaledVector(d,-w.dot(d)).length())}
   if(Math.max(...L)-Math.min(...L)>.4)out.slide.push(k);if(hd<1.5)out.head.push([k,+hd.toFixed(2)])}
  if(A.thin.flat(2).some(x=>!isFinite(x)))out.bad.push(k)}
 return out})()"""
@sc
async def demos(b):
    c=await b.new_context(viewport={'width':390,'height':844},color_scheme=SC); pg=await c.new_page(); er=[]; pg.on('pageerror',lambda e:er.append(str(e)[:200])); await pg.goto(T); await pg.wait_for_function("S.loaded&&window.THREE")
    await pg.evaluate("(()=>{const o=FIG3D.load;window._l=o})()"); await pg.evaluate("(async()=>{window.D0=null;await new Promise(r=>{const t=setInterval(()=>{if(F3.F){clearInterval(t);r()}},100)});window.D0=F3.data})()")
    r=await pg.evaluate(DEMO); ok(r['n']==90 and not r['bad'],'示範 90 個都算得出來',r); ok(not r['kink'],'肩膀：手臂從肩關節轉，上臂中間沒有折',r['kink']); ok(not r['flip'],'手掌沒有突然翻面',r['flip']); ok(not r['jump'],'一開 App 看示範：每一下的開頭不會跳一下',r['jump']); ok(not r['slide'],'握槓的手沒有在槓上滑',r['slide']); ok(not r['head'],'槓沒有穿過頭',r['head']); ok(not er,'沒有程式錯誤',er)
async def main():
    sem=asyncio.Semaphore(4); pick=sys.argv[2:]
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'executable_path':'/usr/bin/google-chrome'} if os.path.exists('/usr/bin/google-chrome') else {}))
        async def r(f):
            async with sem:
                try: await asyncio.wait_for(f(b),50)
                except Exception as e: ok(False,f.__name__,str(e).replace('\n',' | '))
        await asyncio.gather(*[r(f) for f in S if not pick or f.__name__ in pick]); await b.close()
    print('全部通過' if all(R) else 'FAIL 有沒過的',sum(R),'/',len(R))
asyncio.run(main())
