from PIL import Image,ImageDraw
import numpy as np,json
from pathlib import Path
a=np.asarray(Image.open('Before.png').convert('RGB'));b=np.asarray(Image.open('After.png').convert('RGB'))
d=np.abs(a.astype(np.int16)-b.astype(np.int16)).max(axis=2);m=d>1;y,x=np.where(m)
assert len(x)>500 and x.max()<580 and int(d[120:465,590:830].max())<=1
p=Path('QA.json');q=json.loads(p.read_text())
q.update({'same_camera_changed_pixels_above_1_lsb':int(m.sum()),'pixel_delta_bbox_xyxy':[int(x.min()),int(y.min()),int(x.max()),int(y.max())],'blue_control_abs_max_channel_difference':int(d[120:465,590:830].max()),'literal_entire_frame_pixels_changed':int((d>0).sum())})
p.write_text(json.dumps(q,indent=2)+'\n')
canvas=Image.new('RGB',(880,420),(34,37,42))
for x,file in [(8,'PS4_Detail.png'),(222,'Independent_Detail.png')]:
 im=Image.open(file).convert('RGB');im.thumbnail((195,390));canvas.paste(im,(x,28))
for x,file in [(438,'Before.png'),(659,'After.png')]:
 im=Image.open(file).convert('RGB').crop((330,235,550,557));im.thumbnail((215,390));canvas.paste(im,(x,28))
w=ImageDraw.Draw(canvas)
for x,label in [(8,'PS4 source'),(222,'Independent source'),(438,'Before / same camera'),(659,'After / same camera')]:w.text((x,7),label,fill='white')
canvas.save('Comparison.png')
