import json

d = json.load(open('scratch/all-glbs.json', encoding='utf-8'))
files = d['files']
for f in files:
    rel = f['rel'].replace('\\', '/')
    if any(x in rel for x in ['story23', 'story33', 'story41', 'story43', 'story44', 'story45', 'w12', 'map-tools']):
        print(rel, '| box:', f['root_box'], '| size:', f['root_box_size'])
