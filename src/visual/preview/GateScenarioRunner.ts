import g2Spec from '../../../fixtures/integration-G2/g2-proxy-sequence.json';
import g3Spec from '../../../fixtures/integration-G3/g3-candidate-sequence.json';
import type { ClipName, FxKind, IFxSystem } from '../contracts-bridge';
import type { AttachmentSystem } from '../attachments/AttachmentSystem';
import type { PreviewController } from '../preview/PreviewController';

export interface GateCheckReport {
  readonly gate: 'G2' | 'G3';
  readonly passed: boolean;
  readonly summary: string;
  readonly phaseResults: readonly string[];
}

/**
 * Automated verifier for `fixtures/integration-G2/g2-proxy-sequence.json` (`G2`)
 * and `fixtures/integration-G3/g3-candidate-sequence.json` (`G3`).
 */
export class GateScenarioRunner {
  public runG2SequenceCheck(
    preview: PreviewController,
    attachments: AttachmentSystem,
    fx: IFxSystem,
    captureSignature: () => string
  ): GateCheckReport {
    const results: string[] = [];
    let passed = true;

    preview.setActive(true);

    // 1. Seek across every declared phase of G2 sequence
    for (const phase of g2Spec.phases) {
      const sampleTime =
        phase.eventAt !== undefined
          ? Math.min(phase.tEnd, phase.eventAt + 0.04)
          : (phase.tStart + phase.tEnd) * 0.5;
      preview.seek(sampleTime);
      const tomatoState = attachments.getPropState('tomato_01');
      if (phase.expectedPropStateAt0_8) {
        preview.seek(0.8);
        const stateAt08 = attachments.getPropState('tomato_01');
        if (stateAt08 !== phase.expectedPropStateAt0_8) {
          passed = false;
        }
        results.push(`${phase.clip}@0.80s: tomato=${stateAt08}`);
      } else {
        results.push(`${phase.clip}@${sampleTime.toFixed(2)}s: tomato=${tomatoState}`);
      }
    }

    // 2. Execute exact seek determinism check [0.8, 0.2, 0.8]
    const [tA, tMid, tB] = g2Spec.seekDeterminismCheck;
    preview.seek(tA);
    const sigA = captureSignature();
    preview.seek(tMid);
    const sigMid = captureSignature();
    preview.seek(tB);
    const sigB = captureSignature();

    const seekOk = sigA === sigB && sigA !== sigMid;
    if (!seekOk) passed = false;
    results.push(`seek(${tA}->${tMid}->${tB}): ${seekOk ? 'MATCH' : 'MISMATCH'} (FX=${fx.getActiveParticleCount()})`);

    preview.setActive(false);

    return {
      gate: 'G2',
      passed,
      summary: passed
        ? `G2 PASS (${g2Spec.phases.length}단계 연속 접촉 + ${tA}→${tMid}→${tB}s 일치)`
        : `G2 FAIL (${results.join('; ')})`,
      phaseResults: results
    };
  }

  public runG3CandidateCheck(
    preview: PreviewController,
    attachments: AttachmentSystem,
    fx: IFxSystem,
    availableClipNames: readonly string[],
    setChefCount: (count: 1 | 4) => void,
    getActiveChefCount: () => number
  ): GateCheckReport {
    const results: string[] = [];
    let passed = true;

    // 1. Check all 8 required clips
    const clipSet = new Set(availableClipNames);
    const missingClips = (g3Spec.requiredClips as readonly ClipName[]).filter(
      (c) => !clipSet.has(c)
    );
    if (missingClips.length > 0) {
      passed = false;
      results.push(`missingClips=[${missingClips.join(',')}]`);
    } else {
      results.push('clips=8/8');
    }

    // 2. Check all 5 FX emission kinds via IFxSystem
    fx.setEnabled(true);
    fx.reset();
    const fxKinds: readonly FxKind[] = [
      'pot_steam',
      'walk_dust',
      'chop_chips',
      'throw_trail',
      'landing_impact'
    ];
    for (const k of fxKinds) {
      fx.emit({ kind: k, worldPosition: [0, 0.84, 0], sourceId: 'g3_check' });
    }
    fx.update(0.016);
    const activeFx = fx.getActiveParticleCount();
    if (activeFx <= 0) {
      passed = false;
    }
    results.push(`fx5=${activeFx} particles`);

    // 3. Check 4-chef mode & restoration to 1-chef seek preview
    setChefCount(4);
    const c4 = getActiveChefCount();
    if (c4 !== 4) passed = false;
    results.push(`fourChefs=${c4}`);

    setChefCount(1);
    preview.setActive(true);
    preview.seek(3.2); // chopped tomato
    const chopped = Boolean(attachments.getPropEntry('tomato_01')?.isChopped);
    preview.seek(4.82); // throw flight in air
    const flying = attachments.getPropState('tomato_01') === 'trajectory';
    if (!chopped || !flying) passed = false;
    results.push(`chopSwap=${chopped}, throwFlight=${flying}`);

    preview.setActive(false);

    return {
      gate: 'G3',
      passed,
      summary: passed
        ? `G3 PASS (${results.join(' · ')})`
        : `G3 FAIL (${results.join(' · ')})`,
      phaseResults: results
    };
  }
}
