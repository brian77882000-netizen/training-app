# 把 blk_progress.js、blk_fig_app.js、fig3d2.js、blk_ach.js 串起來，換掉 Index.html 裡 FIG_START～FIG_END 那段
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
src = ['app/blk_progress.js', 'app/blk_fig_app.js', '../m3d/web/fig3d2.js', 'app/blk_ach.js']
body = '\n' + '\n'.join(open(f, encoding='utf-8').read() for f in src) + '\n'
p = 'app/Index.html'; s = open(p, encoding='utf-8').read()
a = s.index('/* FIG_START */') + len('/* FIG_START */'); b = s.index('/* FIG_END */')
open(p, 'w', encoding='utf-8').write(s[:a] + body + s[b:]); print('FIG 段已重建', len(body))
