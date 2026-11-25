import json
from pathlib import Path
d={
'3-1':[(736,197,0),(800,197,0),(740,267,180),(810,267,180),(1020,100,0),(1049,176,180),(1131,177,180)],
'3-2':[(516,72,0),(596,73,0),(508,125,180),(600,125,180),(682,125,180)],
'5-4':[(32,335,90),(1160,364,-90)],
'5-5':[(558,61,90),(649,69,-90),(170,150,90),(1049,101,90),(1150,110,-90),(1083,193,90),(1114,268,90),(1158,354,90),(306,654,0),(443,654,0),(528,655,0)]
}
p=Path(__file__).resolve().parents[1]
spec={'story-'+k:[f'story-{k}.png',[[round(x*526/1200),round(y*308/675),a] for x,y,a in arr],[526,308]] for k,arr in d.items()}
(p/'reference_placements.json').write_text(json.dumps(spec,indent=2)+'\n')
from PIL import Image,ImageDraw,ImageFont
c=Image.new('RGB',(1230,768),'#0c1b32'); draw=ImageDraw.Draw(c); font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
draw.text((17,14),'POINTED BLUE HAT | Screen evidence / selected seat anchors (not game coordinates)',font=font,fill='white')
for i,(k,(f,spots,wh)) in enumerate(spec.items()):
 x=(i%2)*607+12;y=(i//2)*354+44; w,h=600,330
 c.paste(Image.open(p/'근거'/f).convert('RGB').resize((w,h)),(x,y))
 draw.rectangle((x,y,x+183,y+20),fill='#0c1b32');draw.text((x+4,y+1),f'{k}  |  {len(spots)} selected',font=font,fill='white')
 for j,(px,py,a) in enumerate(spots,1):
  cx=x+px*w/526;cy=y+py*h/308
  draw.ellipse((cx-5,cy-5,cx+5,cy+5),outline='#67f3ff',width=2)
  tx=cx-25 if cx>x+w-29 else cx+6;ty=cy-16
  draw.rectangle((tx,ty,tx+20,ty+15),fill='#0c1b32')
  draw.text((tx+2,ty),'%02d'%j,font=font,fill='#67f3ff')
c.save(p/'선정_배치_참고_미리보기.jpg',quality=93)
