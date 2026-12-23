"""python3 build_fonts.py out.html : fonts.js, the helpers of ai.html and the typefaces it shows"""
import glob,json,os,re,sys
sys.path.insert(0,'/home/claude/social')
from fontTools.ttLib import TTFont
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import RecordingPen
import hb; from hb import text
s=open('ai.html').read(); head=re.sub(r'// Draft AI, a 15-second showreel.*?\n','',s[:s.index("const AI='#4F7BFF'")])
P='/home/claude/effectdraft-website-/src3/assets/fonts/preview/'
def pick(name,ch):
    for f in sorted(glob.glob(P+name+'-*.woff2'),key=os.path.getsize,reverse=True):
        if ord(ch) in TTFont(f).getBestCmap(): return 'assets/fonts/preview/'+os.path.basename(f)
    raise SystemExit(name+' has no '+ch)
css=''.join(f'@font-face{{font-family:{k};src:url({pick(n,c)})}}' for k,n,c in(('LZ','lalezar','ع'),('RK','reem-kufi','ع'),('AR','aref-ruqaa','ع'),('AB','abril-fatface','A'),('RG','righteous','A'),('PC','pacifico','A'),('BB','bebas-neue','A')))
d=re.search(r'd="([^"]+)"',text('ع',0,0,900,'Black','middle')[0]).group(1); r=RecordingPen(); parse_path(d,r); n=[a[-1] for o,a in r.value if a]; xs=[x for x,_ in n]; ys=[y for _,y in n]
head=head.replace('body{margin:0',css+'body{margin:0',1)
open(sys.argv[1],'w').write(head+open('fonts.js').read().replace('/*AIN*/null',json.dumps({'d':d,'n':n,'cx':(min(xs)+max(xs))/2,'cy':(min(ys)+max(ys))/2}))+'</script>\n')
