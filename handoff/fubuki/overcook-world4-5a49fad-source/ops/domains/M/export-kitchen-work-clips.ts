import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { AnimationClip } from 'three';
import { createKitchenWorkClip } from '../../../src/visual/fx/KitchenWorkClips';

const clips = (['knife', 'wash'] as const).map(id => {
  const clip = AnimationClip.toJSON(createKitchenWorkClip(id));
  // Stable Three.js identifiers for identical exported animation data.
  const hash = createHash('sha256').update(JSON.stringify([clip.name, clip.tracks])).digest('hex');
  clip.uuid = [hash.slice(0,8), hash.slice(8,12), '8'+hash.slice(13,16),
    'a'+hash.slice(17,20), hash.slice(20,32)].join('-');
  return clip;
});
writeFileSync('build/submissions/kitchen34/1/work-clips.json', JSON.stringify({clips}, null, 2) + '\n');

