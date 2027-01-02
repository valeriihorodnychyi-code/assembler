"""Every style as a short loop (mp4 + jpg) for the CP style gallery. Run from the repo root:  python3 tools/style_gallery.py 0 99   (OUT = env GALLERY_OUT)"""
import sys,os,json,glob,re,tempfile,subprocess,time,shutil; sys.path.insert(0,'.')
from engine import compose as C, styles as st, lyrics as L
from PIL import Image,ImageDraw,ImageFilter
O=os.environ.get('GALLERY_OUT') or os.path.join(tempfile.gettempdir(),'style_gallery'); os.makedirs(O,exist_ok=True)
BG=os.path.join(O,'_bg.mp4'); DUR=4.4
if not os.path.exists(BG):
    im=Image.new('RGB',(1080,1920),(58,50,66)); d=ImageDraw.Draw(im)
    for x,y,r,c in [(150,700,420,(112,84,96)),(960,820,460,(70,74,104)),(540,1300,520,(92,70,84)),(820,520,260,(140,104,98)),(240,1150,240,(66,62,92))]: d.ellipse([x-r,y-r,x+r,y+r],fill=c)
    im=im.filter(ImageFilter.GaussianBlur(150)); im.save('/tmp/bg.png')
    subprocess.run(['ffmpeg','-v','error','-y','-loop','1','-i','/tmp/bg.png','-t',str(DUR),'-r','30','-c:v','libx264','-pix_fmt','yuv420p','-crf','12',BG],check=True)
CAP="Walk 15 min a day in my living room. It is my favorite part of the day"; TIT="Home workouts for women"
CHAT=[("Wait,",.2),("you",.42),("walk",.56),("at",.72),("home?",.84),("Every",1.6),("single",1.86),("morning.",2.1),("In",2.9),("your",3.02),("living",3.2),("room?",3.42)]
AN=dict(letter_trail='trail',slide_stack='stack',letter_blur='blur',mixed_lockup='lockup',gold_hero='wipe',reflection='reflect',difference='blur')
jobs=[('cap',os.path.basename(p)[:-5]) for p in sorted(glob.glob('styles/*.json')) if not os.path.basename(p).startswith('Title')]+[('kin',k) for k in L.LOOKS]+[('title',os.path.basename(p)[:-5]) for p in sorted(glob.glob('styles/Title*.json'))]
if len(sys.argv)<3: print(len(jobs)); json.dump(jobs,open(O+'/jobs.json','w'),ensure_ascii=False); sys.exit()
t00=time.time()
for kind,n in jobs[int(sys.argv[1]):int(sys.argv[2])]:
    i=kind+'-'+re.sub(r'[^a-z0-9]+','-',n.lower().replace('title - ','')).strip('-')
    if os.path.exists(O+'/'+i+'.mp4'): continue
    pass
    if kind=='kin': s=dict(font_name='Poppins-Bold.ttf',lyrics=dict(enabled=True,look=n,zone=[.5,.5],**({'hero_grad':'v'} if n=='letter_trail' else {'hero_grad':'h'} if n=='gold_hero' else {})),animation=dict(type=AN.get(n,'none'),speed=.3,out='fade' if n in AN and n not in('letter_trail','slide_stack') else 'none',io=.12))
    else: s=json.load(open('styles/%s.json'%n)); s['margin_bottom']=960
    BGi=BG
    if n=='ink':
        BGi=BG.replace('.mp4','_l.mp4')
        if not os.path.exists(BGi): subprocess.run(['ffmpeg','-v','error','-y','-i',BG,'-vf','eq=brightness=0.42:saturation=1.1','-c:v','libx264','-crf','12','-pix_fmt','yuv420p',BGi],check=True)
    s['scrim']={'enabled':False}; s=st.normalize(s); T=CAP
    if kind=='title': ws=[dict(word=x,start=.25+k*.05,end=.25+k*.05+(.04 if k<3 else 3.6),title='t',**({'accent':True} if (k==3 if 'Scribble' in n else k>1) else {}),**({'brk':'nl'} if k==(2 if 'Scribble' in n else 1) else {})) for k,x in enumerate(TIT.split())]
    elif 'Chat' in n: ws=[dict(word=a,start=b,end=b+.18) for a,b in CHAT]; s['margin_bottom']=880
    else:
        t=.2; ws=[]
        for x in T.split(): ws.append(dict(word=x,start=round(t,2),end=round(t+.2,2))); t+=.24+(.12 if x.endswith('.') else 0)
    tl=C.build_timeline(ws,[{"start":0,"end":None,"style":s}],fmt='9:16'); d=tempfile.mkdtemp()
    C.render_format(BGi,tl,'9:16',d+'/o.mp4',d)
    subprocess.run(['ffmpeg','-v','error','-y','-i',d+'/o.mp4','-an','-vf','crop=1080:810:0:555,scale=880:660:flags=lanczos','-c:v','libx264','-preset','slow','-crf','26','-pix_fmt','yuv420p','-movflags','+faststart',O+'/'+i+'.mp4'],check=True)
    subprocess.run(['ffmpeg','-v','error','-y','-ss','2' if kind=='title' else '2.5' if 'Chat' in n else '0.75' if n=='Word Box' else '1.3','-i',O+'/'+i+'.mp4','-frames:v','1','-q:v','5',O+'/'+i+'.jpg'],check=True); shutil.rmtree(d,ignore_errors=True)
print(len(glob.glob(O+'/*.mp4')),round(time.time()-t00))
