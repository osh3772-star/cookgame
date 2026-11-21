/** Run with vite-node before Blender to freeze the D/W palettes evaluated by the actual web runtime. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { BASE_22_INGREDIENTS } from '../../../src/visual/kitchen/kitchen-catalog-data';
import { INGREDIENT_5STATE_PALETTE } from '../../../src/visual/kitchen/KitchenVisualBridge';
import { BASE34_REQUIRED_CONTAINER_ROOT_IDS, BASE34_REQUIRED_STATION_ANCHORS } from '../../../src/visual/kitchen/KitchenFullCatalogSandbox';

const dir = 'build/submissions/kitchen34/1';
mkdirSync(dir, {recursive:true});
const ingredients = Object.fromEntries(BASE_22_INGREDIENTS.map(entry => [entry.id, {
  spawnState: entry.spawnState, prepOperations: entry.prepOperations, allowedProcessOps: entry.allowedProcessOps,
  looks: INGREDIENT_5STATE_PALETTE[entry.id]
}]));
writeFileSync(dir + '/presentation-inputs.json', JSON.stringify({
  stations:BASE34_REQUIRED_STATION_ANCHORS, vessels:BASE34_REQUIRED_CONTAINER_ROOT_IDS, ingredients
}, null, 2) + '\n');

