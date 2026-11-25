from PIL import Image,ImageFont,ImageDraw
from pathlib import Path
import json
D=Path(__file__).resolve().parents[1]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
o=Image.new('RGB',(1098,1350),'#172936');d=ImageDraw.Draw(o)
d.text((18,12),'SURF ‘N’ TURF   /   CONFIRMED SEATED GUESTS   v27',font=font,fill='white')
for j,(k,(src,pts)) in enumerate(json.loads((D/'reference_placements.json').read_text()).items()):
 x=17+j%2*545;y=57+j//2*638
 d.text((x,y),f'{k.upper()}   /   {len(pts)} head+seat links',font=small,fill='white')
 o.paste(Image.open(D/'근거'/src).convert('RGB'),(x,y+25))
 for i,(a,b,_) in enumerate(pts):
  a+=x;b+=y+25
  d.ellipse((a-6,b-6,a+6,b+6),outline='#ffeeb6',width=2)
  d.text((a+7,b+1),str(i+1),font=small,fill='#ffeeb6',stroke_width=2,stroke_fill='#172936')
 d.text((x,y+356),'Blender frame 13 / generic seated template',font=small,fill='white')
 w=Image.open(D/f'{k}__Blender.png').convert('RGB');w.thumbnail((526,230))
 o.paste(w,(x,y+385))
d.text((18,1324),'Pixel guide only; not runtime placement or original NPC animation.',font=small,fill='#babfc4')
o.save(D/'선정_배치_참고_미리보기.jpg',quality=93)
