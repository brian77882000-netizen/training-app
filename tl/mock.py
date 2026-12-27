import pickle,json,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from lib import LIB
# built.pkl 是真實訓練紀錄，不放 GitHub：從專案檔案 測試資料/built.pkl 複製到這個資料夾再跑
if not os.path.exists('built.pkl'): raise SystemExit('缺 built.pkl：把專案檔案的 測試資料/built.pkl 複製到 tl/ 再跑')
log,cardio,cnt=pickle.load(open('built.pkl','rb'))
# 跟 Code.gs 讀紀錄_ 一樣 19 欄：…備註,休息秒,品質,估計還能做,單手
rows=[[L[0],L[1],L[2],L[4],L[5],L[6],L[7],L[8],L[9],L[10],L[11],L[12],L[13],L[14],L[15],None,'',None,''] for L in log]
ex=[dict(name=a,group=b,primary=c,secondary=d,eq=e,alg=f,size=g,rest=None,target='',custom=False) for a,b,c,d,e,f,g in LIB]
# 範本：跟 Code.gs 第一次建「範本」分頁時放的一樣
import re
_g=open('app/Code.gs',encoding='utf-8').read(); _a=_g.index('const 初始範本 = ')+len('const 初始範本 = '); _b=_g.index('\n];',_a)+2
tpl=[]
for name,lst in json.loads(_g[_a:_b].replace("'",'"')):
  for i,x in enumerate(lst): x=x+['']*(7-len(x)); tpl.append(dict(name=name,ord=i+1,ex=x[0],sets=x[1] or None,reps=x[2],kind=x[5] or '組數×次數',ss=x[3],note=x[4],on=x[6]!='否'))
init=dict(templates=tpl,sessions=[],settings={'人物起算日':'2026-09-01','名稱':'訓練記錄','還能做選項':'5級','硬組門檻':'3','大動作休息秒':'120','小動作休息秒':'90','目標還能做':'1-2','訓練組':'否','一般範本':'是'},exercises=ex,logs=rows,tests=[],
 body=[dict(date='2025-09-26',time='09:38',how='InBody',weight=70.0,smm=31.0,pbf=20.0),dict(date='2026-11-30',time='19:02',how='InBody',weight=71.0,smm=31.5,pbf=19.0)])  # 假數字
mock="""<script>window.__INIT=%s;window.__SAVED=[];window.MOCK=function(fn,args){return new Promise(ok=>setTimeout(()=>{ if(fn==='api_init'){(window.__CALLS=window.__CALLS||[]).push([fn,args]);const d=JSON.parse(JSON.stringify(window.__INIT));d.logsKey='K'+d.logs.length;if(args[0]&&JSON.parse(args[0]).logsKey===d.logsKey)d.logs=null;ok(d)} else if(fn==='api_model')ok(args[0]==='m1'?{v:'m1'}:{v:'m1',text:window.__MODEL_TEXT}); else if(fn==='api_saveSets'){const l=JSON.parse(args[0]);window.__SAVED.push(...l);ok({ok:true,ids:l.map(x=>x.id)})} else {(window.__CALLS=window.__CALLS||[]).push([fn,args]);ok({ok:true});}},window.__DELAY||50))};</script>"""%json.dumps(init,ensure_ascii=False)
h=open('app/Index.html').read().replace('<base target="_top">','<base target="_top">'+mock)
loc=next((os.path.abspath(x) for x in ['../m3d/web/three.min.js','../m3d/web/node_modules/three/build/three.min.js'] if os.path.exists(x)),None)
if loc: h=h.replace('https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js','file://'+loc)
# 模型不再放進頁面，改成 api_model 回傳（跟伺服器一樣）
h=h.replace('</head>','<script>window.__MODEL_TEXT=%s;</script></head>'%json.dumps(open('app/Model.html').read()).replace('</','<\\/'),1)
open('test.html','w').write(h);print(len(h))
