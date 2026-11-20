// @vitest-environment node

import { readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TutorialKitchenVisual } from '../TutorialKitchenVisual';
import { Story53KitchenVisual } from '../Story53KitchenVisual';
import { Story54KitchenVisual } from '../Story54KitchenVisual';
import { Story55KitchenVisual } from '../Story55KitchenVisual';
import { Story56KitchenVisual } from '../Story56KitchenVisual';
import { Story61KitchenVisual } from '../Story61KitchenVisual';
import { Story62KitchenVisual } from '../Story62KitchenVisual';
import { Story63KitchenVisual } from '../Story63KitchenVisual';
import { Story64KitchenVisual } from '../Story64KitchenVisual';
import { Story65KitchenVisual } from '../Story65KitchenVisual';
import { Story66KitchenVisual } from '../Story66KitchenVisual';
import { Kevin1KitchenVisual } from '../Kevin1KitchenVisual';
import { Kevin2KitchenVisual } from '../Kevin2KitchenVisual';
import { Kevin3KitchenVisual } from '../Kevin3KitchenVisual';
import { Kevin4KitchenVisual } from '../Kevin4KitchenVisual';
import { Kevin5KitchenVisual } from '../Kevin5KitchenVisual';
import { Kevin6KitchenVisual } from '../Kevin6KitchenVisual';
import { Kevin7KitchenVisual } from '../Kevin7KitchenVisual';
import { Kevin8KitchenVisual } from '../Kevin8KitchenVisual';

const VISUAL_CLASSES = [
  TutorialKitchenVisual,
  Story53KitchenVisual,
  Story54KitchenVisual,
  Story55KitchenVisual,
  Story56KitchenVisual,
  Story61KitchenVisual,
  Story62KitchenVisual,
  Story63KitchenVisual,
  Story64KitchenVisual,
  Story65KitchenVisual,
  Story66KitchenVisual,
  Kevin1KitchenVisual,
  Kevin2KitchenVisual,
  Kevin3KitchenVisual,
  Kevin4KitchenVisual,
  Kevin5KitchenVisual,
  Kevin6KitchenVisual,
  Kevin7KitchenVisual,
  Kevin8KitchenVisual,
] as const;

describe('Wave 11-D: Wave 11 GLB visual safety & headless Node-safety tests', () => {
  it('Test 1: All 19 new *KitchenVisual classes are Node-safe & cleanly disposable', () => {
    for (const VisualClass of VISUAL_CLASSES) {
      const visual = new VisualClass();
      expect(visual.root.children.length).toBeGreaterThan(0);
      visual.update(1.5);
      visual.dispose();
      expect(visual.root.parent).toBeNull();
    }
  });

  it('Test 2: All shipped GLB files in public/assets/astra/ have valid glTF magic header', () => {
    const astraDir = resolve(process.cwd(), 'public', 'assets', 'astra');
    const glbFiles = readdirSync(astraDir).filter((f) => f.endsWith('.glb'));
    expect(glbFiles.length).toBeGreaterThanOrEqual(15);

    for (const file of glbFiles) {
      const filePath = join(astraDir, file);
      const buffer = readFileSync(filePath);
      expect(buffer.length).toBeGreaterThan(0);
      expect(buffer[0]).toBe(0x67);
      expect(buffer[1]).toBe(0x6C);
      expect(buffer[2]).toBe(0x54);
      expect(buffer[3]).toBe(0x46);
    }
  });
});
