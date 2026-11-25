from pathlib import Path
import json,hashlib,csv,re,struct
from PIL import Image
P=Path(__file__).resolve().parents[1]; S=P/'first_pass'; Q=P/'qa_rounds'
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
expect=dict(x.rstrip().split('  ',1)[::-1] for x in (P/'SHA256SUMS').read_text().splitlines())
D=P/'Overcooked_Full_Map_Blender_Design.md'
E=json.loads((P/'compare-evidence.json').read_text()); comparisons={x['path']:x for x in E['entries']}; assert len(comparisons)==28
def orig(folder,stage):
 return S/folder/f'reference-{stage}.png'
def glb(p):
 data=p.read_bytes()
 magic,ver,ln=struct.unpack('<4sII',data[:12]); assert (magic,ver,ln)==(b'glTF',2,len(data))
 n,tag=struct.unpack('<I4s',data[12:20]); assert tag==b'JSON'
 j=json.loads(data[20:20+n]);return len(j.get('nodes',[])),len(j.get('meshes',[]))
sources=[]
for w in range(1,7):
 for i in range(1,7):
  a=f'{w}-{i}';folder=f'story{w}{i}'; direct=a+'.png' in comparisons
  if direct:
   ref=orig(folder,a)
   # Independent QA establishes actual archived source even if the source was saved under a different name.
   matches=[z for z in (S/folder).glob('*.png') if digest(z)==comparisons[a+'.png']['sha256']]
   assert len(matches)>=1,(a,'missing original pair bytes')
   ref=matches[0]; mode='paired archive PNG'; kind='Blender partial'
  else:
   ref=S/folder/f'reference-{a}-original-only.png';mode='original still only';kind='Blocked: no project launch/assets'
  sources.append((f'Story {a}',folder,ref,mode,kind))
sources.append(('Tutorial','base_extras',S/'base_extras/story-tutorial-reference.png','original still only','Blocked: no project launch/assets'))
for i in range(1,9):
 sources.append((f'Base Kevin {i}','base_extras',S/f'base_extras/kevin-{i}-reference.png','original still only','Blocked: no project launch/assets'))
for w in range(1,4):
 for i in range(1,5):
  k=f'{w}-{i}'; real=k=='3-4'
  sources.append((f'Surf {k}','surf34' if real else 'surf_original',S/('surf_original/ps4-34/20201205145314.jpg' if real else f'surf_original/surf-{k}.png'),'PS4 & separate archive project screen' if real else 'original still only','Blender partial' if real else 'Blocked: no matching project screen/layout'))
sources.append(('Surf Kevin 1','surf_kevin1',S/'surf_kevin1/PS4-20201205145616.jpg','PS4 original + exact project fixture GLB','Blender partial'))
for w in range(1,4):
 for i in range(1,4):
  k=f'{w}-{i}'; real=k=='1-1'
  sources.append((f'Horde Story {k}','horde11' if real else 'horde_original',S/('horde11/PS4-20210111002554.jpg' if real else f'horde_original/{k}.png'),'PS4 & separate archive project screen' if real else 'original still only','Blender partial' if real else 'Blocked: no matching project screen/layout'))
for i in range(1,4):
 sources.append((f'Horde Kevin {i}','horde_original',S/f'horde_original/kevin-{i}.png','original still only','Blocked: no matching project screen/layout'))
for i in range(1,9):
 p0=list((S/'horde_original/defense').glob(f'defense-{i}-*.jpg'));assert len(p0)==1
 sources.append((f'Horde Defense {i}','horde_original',p0[0],'PS4 original only','Blocked: no matching project screen/layout'))
assert len(sources)==78 and len({x[0] for x in sources})==78
allrows=[]
for name,d,ref,mode,kind in sources:
 if 'pair' in mode and name.startswith('Story '):
  k=name.split()[-1]+'.png'; assert digest(ref)==comparisons[k]['sha256']
 if name in ('Surf 3-4','Horde Story 1-1'):
  k='surf-3-4.png' if name=='Surf 3-4' else 'horde-1-1.png'; f=S/d/('reference-compare-'+k)
  assert digest(f)==comparisons[k]['sha256']
 assert ref.is_file() and digest(ref)==expect[str(ref.relative_to(P))],(name,ref)
 with Image.open(ref) as im:
  resolution='x'.join(map(str,im.size)); im.verify()
 files=[]
 if kind=='Blender partial':
  directory=S/d
  issues=[]
  for f in sorted(directory.iterdir()):
   if f.suffix not in {'.blend','.glb','.json'}:continue
   sha=digest(f);assert sha==expect[str(f.relative_to(P))],f
   if f.suffix=='.glb': stats=glb(f);assert all(stats)
   elif f.suffix=='.json':json.loads(f.read_text())
   else: assert f.read_bytes().startswith((b'BLENDER',b'\x1f\x8b',b'\x28\xb5\x2f\xfd')),repr(f.read_bytes()[:12])
   files.append(str(f.relative_to(P)))
  if not any(x.endswith('.blend') for x in files):issues.append('No Blender source')
  if not any(x.endswith('.json') for x in files):issues.append('No actual technical check')
  verify=' / '.join(issues) or 'Partial proof present; map/world function not passed'
 else: verify='Original evidence only. Reopen when project path/layout and matching captures exist.'
 allrows.append(dict(map=name,decision=kind,original_evidence=str(ref.relative_to(P)),source_kind=mode,pixels=resolution,original_sha=digest(ref),model_proof='; '.join(files),result=verify))
assert sum(x['decision']=='Blender partial' for x in allrows)==29
p=(Q/'ROUND1-map-ledger.csv')
with p.open('w',newline='') as f:
 w=csv.DictWriter(f,fieldnames=list(allrows[0]));w.writeheader();w.writerows(allrows)
print('Reviewed map rows:',len(allrows),'partial:',sum(x['decision']=='Blender partial' for x in allrows),'blocked:',sum(x['decision'].startswith('Blocked:') for x in allrows),'model files checked:',sum(len(x['model_proof'].split('; ')) for x in allrows if x['model_proof']))
print('Rows with missing partial model proof:',[x['map'] for x in allrows if x['result'].startswith('No')])
