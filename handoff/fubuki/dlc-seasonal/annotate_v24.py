from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import json
P=Path(__file__).resolve().parents[1]; src=P/'근거'
rows=[q for q in json.loads((src/'coverage_evidence.json').read_text()) if 'positions' in q]
c=Image.new('RGB',(1590,730),'#182538');d=ImageDraw.Draw(c)
fn='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def font(n): return ImageFont.truetype(fn,n)
d.text((30,23),'CARNIVAL OF CHAOS  /  ORIGINAL PS4 DINER PLACEMENTS',font=font(23),fill='#e4eef8')
d.text((30,56),'Red rings = observed seat anchor (source pixels, not game coordinates). Story bleachers excluded.',font=font(16),fill='#a9c9de')
for i,r in enumerate(rows):
 x=30+i*518;y=101
 im=Image.open(src/r['frames'][0]['file']).convert('RGB')
 head=r['positions']['head']['px'];seat=r['positions']['seat_anchor']['px']
 box=(max(0,seat[0]-106),max(0,seat[1]-81),min(1200,seat[0]+107),min(675,seat[1]+112))
 cp=im.crop(box); w,h=cp.size; t=1.30; cp=cp.resize((int(w*t),int(h*t)),Image.Resampling.BICUBIC)
 base=im.resize((500,281),Image.Resampling.LANCZOS); c.paste(base,(x,y))
 d.text((x,y-22),r['catalog_id'].upper(),font=font(15),fill='#e8eff9')
 ax=x+seat[0]*500/1200; ay=y+seat[1]*281/675
 d.ellipse((ax-11,ay-11,ax+11,ay+11),outline='#ff5367',width=3)
 cx=x+25;cy=420;c.paste(cp,(cx,cy))
 zx=cx+(seat[0]-box[0])*t;zy=cy+(seat[1]-box[1])*t
 hx=cx+(head[0]-box[0])*t;hy=cy+(head[1]-box[1])*t
 d.ellipse((zx-11,zy-11,zx+11,zy+11),outline='#ff5367',width=3)
 d.ellipse((hx-6,hy-6,hx+6,hy+6),outline='#9df8ff',width=2)
 d.text((x+15,685),f'Seat {seat[0]}, {seat[1]}   |   head {head[0]}, {head[1]}',font=font(16),fill='#e8eff9')
c.save(P/'선정_배치_참고_미리보기.jpg',quality=95)
