"""Rebuilds every logo SVG from brand.json. Run from the handoff folder: python3 logos/build.py"""
import sys, json, io, os
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.varLib.instancer import instantiateVariableFont
INK,WHITE,ACC='#0b1020','#ffffff','#3156f5'
def outline(text, fontpath, axes=None, track=0, cap=24.0, ref='H', rtl=False):
    f=TTFont(fontpath); f.flavor=None
    if axes: f=instantiateVariableFont(f,axes)
    b=io.BytesIO(); f.save(b); font=hb.Font(hb.Face(b.getvalue()))
    buf=hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font,buf)
    gs=f.getGlyphSet(); names=f.getGlyphOrder(); upm=f['head'].unitsPerEm
    bp=BoundsPen(gs); x=0; items=[]
    for i,p in zip(buf.glyph_infos,buf.glyph_positions):
        items.append((names[i.codepoint],x+p.x_offset,p.y_offset)); x+=p.x_advance+track*upm
    for n,dx,dy in items: gs[n].draw(TransformPen(bp,(1,0,0,1,dx,dy)))
    x0,y0,x1,y1=bp.bounds
    if ref=='H':
        rp=BoundsPen(gs); gs[f.getBestCmap()[ord('V')]].draw(rp); s=cap/rp.bounds[3]
    else: s=cap/(y1-y0)
    sp=SVGPathPen(gs, ntos=lambda v:('%.2f'%v).rstrip('0').rstrip('.'))
    for n,dx,dy in items: gs[n].draw(TransformPen(sp,(s,0,0,-s,(dx-x0)*s,-dy*s)))
    return sp.getCommands(), (x1-x0)*s, y1*s, y0*s   # path with baseline at 0, width, top, bottom
# Icon geometry on a 64 grid: two equal arms cross; the crossing is the diamond.
A,W,T,B=11,12.5,15,50
K=(32-A)/(B-T); YS=T+(64-2*A-W)/2/K; YC=T+(32-A-W)/K; h=W/2
n=lambda v:('%.2f'%v).rstrip('0').rstrip('.')
P=lambda pts:'M'+'L'.join(n(x)+' '+n(y) for x,y in pts)+'Z'
LEFT=[(A,T),(A+W,T),(32,YC),(32-h,YS)]
RIGHT=[(64-x,y) for x,y in LEFT]
DIA=[(32,YC),(32+h,YS),(32,B),(32-h,YS)]
import math
def mark(arms,dia,mono=False):
    if mono: # one colour: a gap separates the diamond, cut with a stroke-free path offset
        g=2.4; e=g*math.sqrt(K*K+1)/K/2  # slide each arm back along itself until the gap is g wide
        l=[(A,T),(A+W,T),(32-K*e,YC-e),(32-h-K*e,YS-e)]
        r=[(64-x,y) for x,y in l]
        return f'<path fill="{arms}" d="{P(l)}{P(r)}{P(DIA)}"/>'
    return f'<path fill="{arms}" d="{P(LEFT)}{P(RIGHT)}"/><path fill="{dia}" d="{P(DIA)}"/>'
def tile(r=6,fill=INK): return f'<rect width="64" height="64" rx="{r}" fill="{fill}"/>'
def intile(sc): return f'<g transform="translate(32 32.5) scale({sc}) translate(-32 -32.5)">{mark(WHITE,ACC)}</g>'
def svg(w,h,body,title): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n(w)} {n(h)}" width="{n(w)}" height="{n(h)}" role="img"><title>{title}</title>{body}</svg>'
def icon(kind):
    return {'light':tile()+intile(1.12),'dark':mark(WHITE,ACC),'mono-black':mark(INK,INK,True),'mono-white':mark(WHITE,WHITE,True)}[kind]
def build(brand,fonts,out):
    os.makedirs(out,exist_ok=True); files={}
    lat=outline(brand['name'],f'{fonts}/Archivo-Variable.woff2',{'wght':700,'wdth':118},-0.022,cap=32)
    ar=outline(brand['nameAr'],f'{fonts}/IBMPlexSansArabic-700.woff2',cap=40,ref='box')
    crop={'light':(0,0,64,64),'dark':(A,T,64-2*A,B-T),'mono-black':(A,T,64-2*A,B-T),'mono-white':(A,T,64-2*A,B-T)}
    for k in crop:
        x,y,w,h_=crop[k]; col=WHITE if k in('dark','mono-white') else INK
        s=1 if k=='light' else 48/h_   # tile-free marks are drawn 48 high so they match the word
        iw=w*s; H=64; oy=(H-h_*s)/2; gap=16
        ic=f'<g transform="translate({n(-x*s)} {n(oy-y*s)}) scale({n(s) if s!=1 else 1})">{icon(k)}</g>'
        p,ww,top,bot=lat; by=32+32/2
        files[f'logo-{k}']=svg(iw+gap+ww,H,ic+f'<path fill="{col}" transform="translate({n(iw+gap)} {n(by)})" d="{p}"/>',brand['name'])
        p,ww,top,bot=ar; by=32+(top+bot)/2
        ic2=f'<g transform="translate({n(ww+gap-x*s)} {n(oy-y*s)}) scale({n(s) if s!=1 else 1})">{icon(k)}</g>'
        files[f'logo-ar-{k}']=svg(iw+gap+ww,H,ic2+f'<path fill="{col}" transform="translate(0 {n(by)})" d="{p}"/>',brand['nameAr'])
        files[f'icon-{k}']=svg(64,64,icon(k),brand['name']) if k=='light' else svg(64,64,icon(k),brand['name']).replace('viewBox="0 0 64 64"','viewBox="10 10.5 44 44"')
    files['app-icon']=svg(64,64,tile(0)+intile(1.12),brand['name']).replace('width="64" height="64" role','width="1024" height="1024" role')
    # favicon: same tile, mark enlarged so it holds at 16px
    files['favicon']=svg(64,64,tile(8)+intile(1.22),brand['name'])
    for k,v in files.items(): open(f'{out}/{k}.svg','w').write(v+'\n')
    return files
if __name__=='__main__':
    if len(sys.argv)==4: brand,fonts,out=sys.argv[1:]
    else:
        root=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); brand,fonts,out=root+'/brand.json',root+'/fonts',root+'/logos'
        import re
        d=json.load(open(brand,encoding='utf-8')); name=d['name']
        def patch(path,pat,new):
            p=root+'/'+path; s=open(p,encoding='utf-8').read(); open(p,'w',encoding='utf-8').write(re.sub(pat,lambda m:new,s,count=1))
        patch('components/bundle.js',r'\{ brand: \{.*?\} \};','{ brand: '+json.dumps(d,ensure_ascii=False)+' };')
        patch('tokens.css',r'^/\* .*? —','/* '+name+' —')
        patch('tokens.json',r'"name": ".*?"','"name": '+json.dumps(name,ensure_ascii=False))
    print(len(build(json.load(open(brand,encoding='utf-8')),fonts,out)),'files')
