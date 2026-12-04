# 產生秒開版（PWA）要放到 GitHub Pages 的檔案：pwa/ 資料夾
# index.html＝app/Index.html 加上 PWA 需要的 meta、manifest、service worker 註冊；model.js＝Model.html 拿掉 <script>
import os, re, shutil, json
os.chdir(os.path.dirname(os.path.abspath(__file__)))
out = 'pwa'; os.makedirs(out, exist_ok=True)
h = open('app/Index.html', encoding='utf-8').read()
ver = re.search(r"const 版本 = '([^'（]+)", h).group(1)
head = ('<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">\n'
        '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">\n'
        '<meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="訓練記錄">\n'
        '<meta name="theme-color" content="#f6f5f2" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#141414" media="(prefers-color-scheme: dark)">\n'
        '<title>訓練記錄</title><link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="icon-180.png"><link rel="icon" href="icon-192.png">\n')
h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head, 1)
sw = "<script>if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});</script>\n</body>"
h = h.replace('</body>', sw, 1)
open(f'{out}/index.html', 'w', encoding='utf-8').write(h)
m = open('app/Model.html', encoding='utf-8').read().strip()
m = re.sub(r'^<script[^>]*>', '', m); m = re.sub(r'</script>$', '', m)
open(f'{out}/model.js', 'w', encoding='utf-8').write(m)
shutil.copy('../m3d/web/three.min.js', f'{out}/three.min.js')
files = ['./', 'index.html', 'model.js', 'three.min.js', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png']
open(f'{out}/sw.js', 'w', encoding='utf-8').write(f"""// 秒開版：App 的檔案全部存在手機。打開時直接用存好的（秒開、沒網路也能開），同時在背景抓新版，下次開就是新版
const V = 'tl-{ver}';
const FILES = {json.dumps(files)};
self.addEventListener('install', e => {{ e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', e => {{
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;     // 資料（Apps Script）不經過這裡
  e.respondWith(caches.open(V).then(async c => {{
    const hit = await c.match(e.request, {{ ignoreSearch:true }});
    const net = fetch(e.request).then(r => {{ if (r.ok) c.put(e.request.url.split('?')[0], r.clone()); return r; }}).catch(() => hit);
    return hit || net;
  }}));
}});
""")
open(f'{out}/manifest.json', 'w', encoding='utf-8').write(json.dumps({
  'name': '訓練記錄', 'short_name': '訓練記錄', 'display': 'standalone', 'background_color': '#f6f5f2', 'theme_color': '#f6f5f2',
  'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'}]}, ensure_ascii=False, indent=1))
# 圖示：深色底、白色啞鈴
from PIL import Image, ImageDraw
def icon(n):
    k = n / 512; im = Image.new('RGB', (n, n), '#1f1f1d'); d = ImageDraw.Draw(im)
    R = lambda x0, y0, x1, y1, r: d.rounded_rectangle([x0 * k, y0 * k, x1 * k, y1 * k], r * k, fill='#f6f5f2')
    R(120, 244, 392, 268, 8)
    for x in (148, 330): R(x, 170, x + 34, 342, 12)
    for x in (104, 378): R(x, 205, x + 30, 307, 10)
    d.rounded_rectangle([196 * k, 236 * k, 316 * k, 276 * k], 10 * k, fill='#E8925A')
    return im
for n in (180, 192, 512): icon(n).save(f'{out}/icon-{n}.png')
print('pwa 版本', ver, sorted(os.listdir(out)))
