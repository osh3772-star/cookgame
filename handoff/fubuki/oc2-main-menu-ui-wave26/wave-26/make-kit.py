from pathlib import Path
from html import escape
import json
import base64
from xml.etree import ElementTree
from subprocess import run
def svg(w,h,body): return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {w} {h}">{body}</svg>'
def rect(x,y,w,h,r,fill,stroke='none',sw=0): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>'
def label(x,y,s,sz=26,fill='#fff8e6',weight=800,anchor='middle'):
 return f'<text x="{x}" y="{y}" fill="{fill}" text-anchor="{anchor}" font-family="DejaVu Sans,sans-serif" font-weight="{weight}" font-size="{sz}" letter-spacing="1">{escape(s)}</text>'
states={'default':('#347e9f','#163a51','#79bfd6'),'focus':('#347e9f','#ffe6a0','#9cdeed'),'selected':('#eb923f','#744323','#ffca73'),'disabled':('#555c60','#3e484f','#778185')}
def button(s):
 fill,edge,light=states[s]
 p=rect(4,8,216,57,13,'#202830',sw=0)+rect(4,4,216,57,13,fill,edge,4)+f'<path d="M18 9h188" stroke="{light}" stroke-width="4" stroke-linecap="round"/>'
 if s=='focus': p+=rect(1,1,222,64,15,'none','#ffe7aa',2)
 if s=='selected': p+='<path fill="#fff0b8" d="M101 58h22l-11 11z"/>'
 return p
def at(x,y,body): return f'<g transform="translate({x} {y})">{body}</g>'
for s in states: Path(f'button-{s}.svg').write_text(svg(224,70,button(s)))
bg64=base64.b64encode(Path('truck-background.svg').read_bytes()).decode()
p=f'<image width="1440" height="810" xlink:href="data:image/svg+xml;base64,{bg64}"/>'
p+='<path fill="#281d19" opacity=".62" d="M0 0h1440v150H0zM0 694h1440v116H0z"/>'
p+=label(68,46,'FOOD TRUCK  /  MAIN MENU',21,'#ffe4a2',800,'start')+label(1372,46,'UI STUDY 01',16,'#e9d1b0',700,'end')
for i,name in enumerate(['STORY','ARCADE','VERSUS','CHEF','SETTINGS']):
 x=68+270*i;p+=at(x,69,button('selected' if i==0 else 'default')+label(112,42,name,26,'#34291e' if i==0 else '#fff8eb'))
p+=rect(68,159,247,252,20,'#242d33','#ead6a8',2)
for i,name in enumerate(['CONTINUE','NEW GAME','LOAD GAME','EXTRAS']):
 y=174+58*i; hot=i==0
 p+=rect(82,y,219,46,10,'#3b6f87' if hot else '#344751','#ffe6a0' if hot else '#445b64',2)+label(101,y+30,('›  ' if hot else '   ')+name,19,anchor='start')
p+=rect(1028,540,344,126,16,'#232c30','#d18b5d',3)+label(1052,574,'INVITE FRIENDS',20,'#fff3ce',800,'start')
for j in range(4):
 x=1052+77*j;p+=rect(x,591,56,51,10,'#385762' if j==0 else '#464d4c','#93c6d1' if j==0 else '#716d60',2)
 p+=label(x+28,625,'P1' if j==0 else '+',21,'#fff6d1' if j==0 else '#dacabb')
for x,k,v in [(68,'↵','SELECT'),(230,'ESC','BACK'),(393,'+','JOIN')]:
 p+=rect(x,732,55,33,8,'#e9d7af')+label(x+27,755,k,15,'#2e2520')+label(x+70,756,v,17,anchor='start')
p+=label(1372,758,'CONCEPT  /  NOT ORIGINAL ART',15,'#e9c882',700,'end')
Path('main-menu-preview.svg').write_text(svg(1440,810,p))
p=rect(0,0,1040,240,0,'#252f37')+label(35,49,'TAB STATES  /  REUSABLE ASSETS',23,'#ffe0a3',800,'start')
for i,state in enumerate(states):
 x=30+255*i
 p+=at(x,76,button(state)+label(112,42,'STORY',24,'#34291e' if state=='selected' else '#ecf0ed'))
 p+=label(x+112,186,state.upper(),16,'#e5dbc5')
Path('state-sheet.svg').write_text(svg(1040,240,p))
Path('tokens.json').write_text(json.dumps({'status':'design-proposal-not-original-hex','baseCanvas':[1440,810],'states':{s:dict(zip(('fill','border','rim'),v)) for s,v in states.items()},'textLight':'#FFF8E6','textOnSelected':'#34291E','focusOutlineWidth':2,'minimumTouchTargetCssPx':44},indent=2)+'\n')
for name in ('main-menu-preview','state-sheet'): run(['inkscape',f'{name}.svg',f'--export-filename={name}.png'],check=True)
for p in Path('.').glob('*.svg'): ElementTree.parse(p)
