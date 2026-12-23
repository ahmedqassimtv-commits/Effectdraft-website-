"""Puts a film script next to the helpers of ai.html: python3 build_open.py open.js open.html"""
import json,re,sys
from fontTools.svgLib.path import parse_path
from fontTools.pens.boundsPen import ControlBoundsPen
s=open('ai.html').read(); head=s[:s.index("const AI='#4F7BFF'")]; head=re.sub(r'// Draft AI, a 15-second showreel.*?\n','',head)
L=[]
for p in ['M'+x for x in re.search(r'<path d=\\"(M170\.7.*?)\\"',s).group(1).split('M')[1:]]:
    b=ControlBoundsPen(None); parse_path(p,b); x0,_,x1,_=b.bounds
    if L and x0>=L[-1][1]-1 and x1<=L[-1][2]+1: L[-1][0]+=p
    else: L.append([p,round(x0,1),round(x1,1)])
open(sys.argv[2],'w').write(head+open(sys.argv[1]).read().replace('/*LETTERS*/[]',json.dumps(L))+'</script>\n')
