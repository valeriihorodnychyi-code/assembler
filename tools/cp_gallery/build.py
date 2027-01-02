"""The CP fitting room (claude.ai artifact): puts together everything that comes from this repo.
  npm i --no-save --prefix /tmp/cpg acorn acorn-walk; pip install fonttools brotli
  NODE_PATH=/tmp/cpg/node_modules python3 tools/cp_gallery/build.py /tmp/cpg/out      (outside the repo: nothing to commit by mistake)
-> data.js (styles, looks, caption rules, font metrics), engine.js (the preview's own drawing code), sound.js (UI sounds, the logo), f/*.woff2, index.html, layout.js, en.js, page.js.
en.js holds the English texts of the page, the Ukrainian text is the key: a new text in index.html or page.js needs a line there.
The frames w/1.jpg ... w/10.jpg and gifenc.js (npm gifenc@1.0.3, dist/gifenc.esm.js) are only in the artifact: keep them when you update it.
layout.js is a port of engine/lyrics.py, chat.py and compose.py: a change there goes here too. A new preset also needs its line in D (page.js)."""
import sys,os,re,json,glob,math,subprocess,shutil
HERE=os.path.dirname(os.path.abspath(__file__)); R=os.path.dirname(os.path.dirname(HERE)); OUT=os.path.abspath(sys.argv[1]); os.makedirs(OUT+'/f',exist_ok=True)
sys.path.insert(0,R); os.chdir(R)
from engine import styles,lyrics
from PIL import ImageFont
from fontTools.ttLib import TTFont
L=lyrics; S=styles
AN=dict(letter_trail='trail',slide_stack='stack',letter_blur='blur',mixed_lockup='lockup',gold_hero='wipe',reflection='reflect',difference='blur')
sid=lambda k,n:k+'-'+re.sub(r'[^a-z0-9]+','-',n.lower().replace('title - ','')).strip('-')
STY={}; RAW={}
for p in sorted(glob.glob(R+'/styles/*.json')):
    n=os.path.basename(p)[:-5]; k='title' if n.startswith('Title') else 'cap'; j=json.load(open(p)); i=sid(k,n); RAW[i]=j; s=S.normalize(j); s.pop('words',None); STY[i]=s
for n in L.LOOKS:
    s=dict(font_name='Poppins-Bold.ttf',lyrics=dict(enabled=True,look=n,**({'hero_grad':'v'} if n=='letter_trail' else {'hero_grad':'h'} if n=='gold_hero' else {})),animation={'type':AN.get(n,'none'),'speed':.3,'in':'none','out':'fade' if n in AN and n not in('letter_trail','slide_stack') else 'none','io':.12})
    STY[sid('kin',n)]=S.normalize(s)
fonts=set()
def walk(o):
    if isinstance(o,dict): [walk(v) for v in o.values()]
    elif isinstance(o,(list,tuple)): [walk(v) for v in o]
    elif isinstance(o,str) and re.search(r'\.(ttf|otf)$',o): fonts.add(o)
walk(STY); walk(L.LOOKS)
need=set(fonts)
FM={}
for f in sorted(fonts):
    p=S.resolve_font(f); 
    if not p: print('NO',f); continue
    t=TTFont(p); h=t['hhea']; u=t['head'].unitsPerEm; a,b=h.ascent/u,-h.descent/u
    o='f/'+re.sub(r'[^A-Za-z0-9]+','-',re.sub(r'\.(ttf|otf)$','',f.split('/')[-1]))+'.woff2'
    for z in (40,66,76,80,104,120):
        g=ImageFont.truetype(p,z).getmetrics(); import math
        if (math.ceil(a*z-1e-6),math.ceil(b*z-1e-6))!=g: print('metric',f,z,g,a*z,b*z)
    t.flavor='woff2'; t.save(OUT+'/'+o); FM[f]=[o,round(a,5),round(b,5)]
looks={k:v for k,v in L.LOOKS.items()}
open(OUT+'/data.js','w').write('/* made by the build script from the Assembler repo: styles, looks, fonts, caption rules */\n'+'\n'.join('const %s=%s;'%(k,json.dumps(v,ensure_ascii=False,separators=(',',':'),default=list)) for k,v in
 dict(STY=STY,RAW=RAW,LOOKS=looks,LDEF=L.DEFAULT,FONTS=FM,CAPTION_RULES=json.load(open(R+'/caption_rules.json')),W_SMALL=sorted(L.SMALL_WORDS),W_MONTHS=sorted(L.MONTHS),W_UNITS=sorted(L.UNITS),W_GLUE=sorted(L.GLUE),W_NUMS=sorted(L.NUMS),W_SCRIPT=list(L.SCRIPT_HINTS)).items()))

print(len(STY),'styles',len(FM),'fonts')
allf=OUT+'/_all.js'; cl=OUT+'/_cl.js'
open(allf,'w').write('\n'.join(open(p).read() for p in sorted(glob.glob(R+'/web/js/*.js'))))
subprocess.run(['node',HERE+'/closure.js','drawCaptions,blDraw,blMode,buildEvents,fromEngineStyle,fontMetricsCache','$,readControls,styleAt,capWin,capsOffNow,capLang,layoutKey,effOverrides,variants,realWords,serverLayout,registerServerFont,setStatus,video,fetchMetrics,CAPTION_RULES,drawFrame,curPhraseStyles',cl,allf],check=True,stdout=subprocess.DEVNULL)
s=open(cl).read()
for a,b in (('const canvas=$("canvas"),ctx=canvas.getContext("2d");','const canvas=$("canvas"); let ctx=canvas.getContext("2d");'),
  ('const fontMetricsCache={};','const fontMetricsCache=new Proxy({},{get(_,k){const i=String(k).lastIndexOf("|"), f=FONTS[String(k).slice(0,i)], z=+String(k).slice(i+1); return f&&{ascent:Math.ceil(f[1]*z-1e-6),descent:Math.ceil(f[2]*z-1e-6)};}});')):
    assert s.count(a)==1,a; s=s.replace(a,b)
HEAD='''/* The caption drawing of Assembler's own preview, cut out of web/js by the build script. Don't edit by hand: rebuild. */
const _none={checked:false,options:[]}, $=i=>document.getElementById(i)||(i==="holdLast"||i==="cutFinish"||i==="fontSelect"?_none:null);
var video={paused:false,currentTime:0}, STAGE_STYLE=null;
const styleAt=()=>STAGE_STYLE, capWin=()=>({in:null,out:null}), capsOffNow=()=>false, capLang=()=>"en", layoutKey=()=>_layoutKey, fetchMetrics=()=>{}, setStatus=()=>{}, drawFrame=()=>{}, readControls=()=>({}), effOverrides=()=>({}), curPhraseStyles=()=>[], registerServerFont=f=>loadFont(f);
'''
open(OUT+'/engine.js','w').write(HEAD+s+'\nvideoLoaded=true; realWords=[1];\n')
snd=open(R+'/web/js/16_sound.js').read(); snd=snd[:snd.index('function sfxBtnSync()')]   # the app's own sounds and the logo; the wiring is in page.js
open(OUT+'/sound.js','w').write("/* Assembler's UI sounds and logo, cut out of web/js/16_sound.js by the build script. Don't edit by hand: rebuild. */\n"+snd)
for f in ('index.html','layout.js','en.js','page.js'): shutil.copy(HERE+'/'+f,OUT+'/'+f)
