import json

d = json.load(open('scratch/all-glbs.json', encoding='utf-8'))
files = d['files']
want = ['appliances.glb','equipment.glb','w12_salad_props.glb',
        'story23-shuttle-basket.glb','story33-floor-seam.glb','story41-traffic-signal.glb',
        'story43-belt-tile.glb','story44-rope-bridge.glb','story45-sushi-neon.glb',
        'w12-waterside-lantern.glb']
for f in files:
    fn = f['rel'].replace('\\', '/').split('/')[-1]
    if fn in want:
        print(fn, '| root_box:', f['root_box'], '| size:', f['root_box_size'])
