from PIL import Image,ImageFont,ImageDraw
from pathlib import Path
import json
D=Path(__file__).resolve().parents[1]
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',19)
small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',14)
dst=Image.new('RGB',(1128,1044),'#182935');d=ImageDraw.Draw(dst)
d.text((22,13),'CHINESE NEW YEAR  /  VERIFIED SEATED-ZONE STUDY v22',font=font,fill='white')
refs=json.loads((D/'reference_placements.json').read_text())
for i,(k,(r,spots)) in enumerate(refs.items()):
 x=22+550*i;y=86
 d.text((x,56),f'{k.upper()} — {len(spots)} confirmed heads',font=small,fill='white')
 im=Image.open(D/'근거'/r).convert('RGB');dst.paste(im,(x,y))
 for n,(u,v,_) in enumerate(spots,1):
  u+=x;v+=y
  d.ellipse((u-6,v-6,u+6,v+6),outline='#ffeca6',width=2)
  yy=max(y+10,v-16);d.rectangle((u-5,yy-5,u+6,yy+6),fill='#162736')
  d.text((u-4,yy-9),str(n),font=small,fill='#fff5b6')
 zones=[(275,200,526,308),(223,223,340,308)][i]
 crop=im.crop(zones);crop.thumbnail((526,190))
 scale=min(526/crop.width,190/crop.height)
 crop=crop.resize((int(crop.width*scale),int(crop.height*scale)),Image.Resampling.BICUBIC)
 d.text((x,410),'Source detail  /  same pixels enlarged',font=small,fill='white')
 dst.paste(crop,(x,435))
 d.text((x,654),'Actual Blender frame 13  /  16-bone standby prefab',font=small,fill='white')
 p=D/f'{k}__Blender.png'
 if p.exists():
  bn=Image.open(p).convert('RGB');bn.thumbnail((526,330),Image.Resampling.LANCZOS);dst.paste(bn,(x,684))
d.text((22,994),'Marker centers are source image pixels, not game coordinates.  Generic rigs are not character likeness claims.',font=small,fill='#bacbd0')
dst.save(D/'선정_배치_참고_미리보기.jpg',quality=93)
