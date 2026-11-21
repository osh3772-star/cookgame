from pathlib import Path
import csv, hashlib, json
from PIL import Image, ImageDraw, ImageFont
d=Path(__file__).resolve().parent
boxes={96:(843,350,983,464),104:(742,350,895,463),112:(640,346,785,449)}
exact = json.loads((d/'source-frame-audit.json').read_text())
rows=[]; photos=[]
for n,(x0,y0,x1,y1) in boxes.items():
 t=(2523+n)/60
 p=d/f'frames/steam-launch_f{n:03}_{t:.6f}.jpg'
 i=Image.open(p).convert('RGB')
 local=i.crop((x0,y0,x1,y1))
 pts=[]
 for y in range(local.height):
  for x in range(local.width):
   r,g,b=local.getpixel((x,y))
   if r<=65 and 70<=g<=178 and b>=155 and b-g>=35 and g-r>=45: pts.append((x+x0,y+y0))
 assert pts
 x,y=[sum(a[k] for a in pts)/len(pts) for k in (0,1)]
 rows.append([n,2523+n,f'{t:.6f}',x0,y0,x1,y1,len(pts),round(x,1),round(y,1)])
 photos.append((i.crop((620,295,1060,495)),x-620,y-295,n,t))
 if n==104 and not any(z['local_clip_frame']==104 for z in exact['clips']):
  exact['clips'].append(dict(source='launch-reference-mute.mp4',zero_based_full_source_frame=2627,time_s=43.783333,local_clip_frame=104,file=str(p.relative_to(d)),jpeg_sha256=hashlib.sha256(p.read_bytes()).hexdigest()))
exact['clips'].sort(key=lambda z:z['local_clip_frame'])
(d/'source-frame-audit.json').write_text(json.dumps(exact,indent=2)+'\n')
with (d/'blue-screen-proxy.csv').open('w',encoding='utf-8',newline='') as f:
 w=csv.writer(f);w.writerow(['clip_frame','source_frame_zero_based','time_s','roi_x0','roi_y0','roi_x1_excl','roi_y1_excl','blue_pixel_count','screen_x_px','screen_y_px']);w.writerows(rows)
g=Image.new('RGB',(1380,360),'#eef5f0');dr=ImageDraw.Draw(g)
font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',22,index=1)
bold=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',27,index=1)
dr.text((22,13),'파랑 셰프의 화면상 이동  /  같은 크롭 범위, 3개 프레임',font=bold,fill='#153028')
for j,(im,x,y,n,t) in enumerate(photos):
 ox=18+j*452;oy=61
 g.paste(im,(ox,oy))
 a,b=ox+x,oy+y
 dr.ellipse((a-8,b-8,a+8,b+8),outline='#ffffff',width=3)
 dr.text((ox,272),f'f{n:03d}  ·  {t:.3f}s  ·  x={x+620:.1f}px',font=font,fill='#153028')
dr.text((22,316),'표시는 바닥 링과 의상 일부를 포함한 파란 픽셀의 평균점. 3D 좌표·보폭·속도가 아님.',font=font,fill='#31584d')
g.save(d/'화면이동_비교.png',optimize=True)
print(rows)
