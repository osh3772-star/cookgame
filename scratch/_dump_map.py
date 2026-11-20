import json

d = json.load(open('scratch/all-glbs.json', encoding='utf-8'))
for f in d['files']:
    rel = f['rel'].replace('\\','/')
    if 'map-tools' in rel or 'w12' in rel or 'story44' in rel or 'story45' in rel or 'w12-waterside' in rel or 'Story23' in rel or 'Story33' in rel or 'Story41' in rel or 'Story43' in rel or 'Story44' in rel or 'Story45' in rel:
        print(rel)
        print('   box:', f['root_box'], 'size:', f['root_box_size'])
