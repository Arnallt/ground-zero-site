# SAM mask + hand-drawn add/remove polygons -> scissor-faceted alpha cutout -> webp. Usage: cut.py <src dir> <out dir>
import sys, numpy as np, cv2
from PIL import Image
src, out = sys.argv[1:3]
P = lambda f, pts: [f(u, v) for u, v in pts]
jz = lambda u, v: (.29 + .3*u/1117, .28 + .32*v/850)
bz = lambda u, v: ((u-618)/1094, v/800)
lz = lambda u, v: (u/618, v/800)
tz = lambda u, v: (u/1082, v/800)
CFG = {
 'jerome': dict(w=1900, gamma=1.12,
   add=[P(jz, [(200,122),(225,125),(205,180),(188,250),(172,330),(150,400),(128,508),(118,505),(122,460),(135,390),(150,330),(155,250),(148,195),(165,200),(178,215)])],
   sub=[P(jz, [(545,416),(700,426),(800,434),(900,440),(960,455),(1010,458),(1075,432),(1060,420),(900,360),(740,300),(620,340)]),
        P(jz, [(345,514),(420,528),(515,532),(570,570),(640,600),(640,720),(340,720)]), [(.985,.9),(1,.9),(1,1),(.96,1)],
        [(u/1120, v/800) for u, v in [(670,95),(890,95),(890,190),(868,178),(840,158),(800,150),(765,155),(735,170),(717,195),(708,225),(712,250),(670,275)]]]),
 'thomas': dict(w=1700, gamma=1.1,
   add=[P(tz, [(432,285),(440,260),(470,228),(520,215),(570,225),(610,270),(625,310),(760,350),(880,410),(950,440),(972,490),(955,560),(900,610),(830,660),(800,705),(745,700),(680,800),(500,800),(497,460),(470,425),(458,395),(455,350),(435,330)])], sub=[]),
 'massys2': dict(w=2000, gamma=1.05, add=[[(0,.69),(1,.69),(1,.905),(.6,.9),(0,.915)]], sub=[]),
 'leonardo': dict(q=70, w=1300, gamma=1.5, add=[P(lz, [(140,440),(490,470),(520,540),(535,640),(150,640)]),
        P(lz, [(461,170),(467,161),(473,170),(478,250),(455,262),(457,215)]), P(lz, [(413,240),(424,224),(434,232),(440,250),(470,240),(480,300),(420,310),(414,280)])], sub=[[(0,.79),(1,.765),(1,1),(0,1)]]),
 'babel': dict(w=1900, gamma=1.0,
   add=[P(bz, [(1130,45),(1140,15),(1165,6),(1185,22),(1200,10),(1210,30),(1235,30),(1245,60),(1250,90),(1110,100),(1135,70)]),
        P(bz, [(860,520),(905,600),(985,637),(1060,625),(1150,610),(1220,620),(1320,635),(1400,645),(1440,600),(1400,520)])], sub=[]),
}
for k, c in CFG.items():
    im = cv2.imread(f'{src}/{k}.jpg'); m = cv2.imread(f'{src}/{k}_m.png', 0); h, w = m.shape
    px = lambda poly: np.int32([[x*w, y*h] for x, y in poly])
    q = w // c.get('q', 250) | 1
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (q, q)))
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (q, q)))
    for a in c['add']: cv2.fillPoly(m, [px(a)], 255)
    for s in c['sub']: cv2.fillPoly(m, [px(s)], 0)
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    big = max(cs, key=cv2.contourArea)
    big = cv2.approxPolyDP(big, w * .0011, True)             # short straight snips, like scissors
    ss = np.zeros((h, w), np.uint8); cv2.fillPoly(ss, [big], 255, cv2.LINE_AA)
    x, y, bw, bh = cv2.boundingRect(big)
    rgb = (255 * (im / 255.) ** (1 / c['gamma'])).astype(np.uint8)[:, :, ::-1]
    r = Image.fromarray(np.dstack([rgb, ss])).crop((x, y, x+bw, y+bh))
    W = min(c['w'], bw); r = r.resize((W, round(bh*W/bw)), Image.LANCZOS)
    r.save(f'{out}/{k}.webp', quality=78, method=6); r.resize((W//2, r.height//2), Image.LANCZOS).save(f'{out}/{k}-s.webp', quality=76, method=6)
    print(k, r.size, [round(v, 4) for v in (x/w, y/h, bw/w, bh/h)])
