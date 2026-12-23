"""python3 build_story.py out.html : story.js with the helpers of ai.html and the web apps' icons"""
import base64,json,re,sys
B='/home/claude/effectdraft-website-/src3/assets/brand/'
s=open('ai.html').read(); head=re.sub(r'// Draft AI, a 15-second showreel.*?\n','',s[:s.index("const AI='#4F7BFF'")])
ic={k:'data:image/svg+xml;base64,'+base64.b64encode(open(B+f'app-{k}.svg','rb').read()).decode() for k in('draftai','quickdraft','fotodraft','pdfdraft','draftfonts')}
open(sys.argv[1],'w').write(head+'const WEBICON='+json.dumps(ic)+';\n'+open('story.js').read()+'</script>\n')
