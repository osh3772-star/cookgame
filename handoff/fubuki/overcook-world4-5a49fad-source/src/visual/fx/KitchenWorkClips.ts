import { AdditiveAnimationBlendMode, AnimationClip, AnimationUtils, Euler, MathUtils, Quaternion, QuaternionKeyframeTrack } from 'three';
import contract from '../../../contracts/clip-contract.json';
import type { KitchenWorkAction } from '../../../contracts/kitchen-contract';

type JointAngles = Record<string, [number, number, number]>;

/** Joint-local offsets in degrees. A steady left arm supports the bottle while the right hand aims. */
function extinguishPose(phase: number): JointAngles {
  const sweep = Math.sin(phase * Math.PI * 2);
  const recoil = (1 - Math.cos(phase * Math.PI * 4)) / 2;
  return {
    spine: [-3 - recoil, 0, 0], chest: [-2, 4 * sweep, -2],
    head: [2, -2 * sweep, 1],
    upper_arm_R: [16 + 3 * recoil, 5 * sweep, -9], forearm_R: [17 - 4 * recoil, 6 * sweep, 0],
    hand_R: [-3 - 2 * recoil, 3 * sweep, 3], upper_arm_L: [13, -4, 9],
    forearm_L: [22 - 2 * recoil, -3 * sweep, 2], hand_L: [3, 0, -4]
  };
}

/** The offset in elbow lift leads the wrist rotation around the bowl. */
function stirPose(phase: number): JointAngles {
  const side = Math.cos(phase * Math.PI * 2), reach = Math.sin(phase * Math.PI * 2);
  return {
    spine: [4, 0, 0], chest: [3 + reach, 3 * side, side],
    head: [6, -side, 0],
    upper_arm_R: [17 + 7 * reach, 4 * side, -10 + 6 * side],
    forearm_R: [24 - 9 * reach, 7 * side, 2], hand_R: [5 * reach, 8 * side, 6 * reach],
    upper_arm_L: [7, -2, 6], forearm_L: [13, -5, 0], hand_L: [2, 0, -2]
  };
}

/** Two wrists lower together. The palms open after placement and return to neutral. */
function stackPose(reach: number, lower: number, release: number): JointAngles {
  return {
    spine: [3 * reach + 4 * lower, 0, 0], chest: [4 * lower, 0, 0], head: [5 * lower, 0, 0],
    upper_arm_R: [15 * reach + 3 * lower, 0, -5 * reach - 5 * release],
    upper_arm_L: [15 * reach + 3 * lower, 0, 5 * reach + 5 * release],
    forearm_R: [16 * reach - 13 * lower, 0, 3 * reach], forearm_L: [16 * reach - 13 * lower, 0, -3 * reach],
    hand_R: [-5 * reach + 4 * lower, 4 * release, 6 * release],
    hand_L: [-5 * reach + 4 * lower, -4 * release, -6 * release]
  };
}

function applianceWorkClip(work: 'extinguish' | 'mix_stir' | 'plate_stack'): AnimationClip {
  const stack = work === 'plate_stack';
  const duration = stack ? .68 : work === 'mix_stir' ? .84 : .76;
  const phases = stack ? [0, .26, .53, .65, .79, 1] : [0, .125, .25, .375, .5, .625, .75, .875, 1];
  const poses = stack
    ? [stackPose(0,0,0), stackPose(1,0,0), stackPose(1,1,0), stackPose(1,1,1),
       stackPose(.55,.35,.8), stackPose(0,0,0)]
    : phases.map(work === 'mix_stir' ? stirPose : extinguishPose);
  const times = phases.map(phase => phase * duration);
  const tracks = Object.keys(poses[0]).map(joint => {
    const values = poses.flatMap(pose => {
      const [x,y,z] = pose[joint];
      const angles = new Euler(MathUtils.degToRad(x), MathUtils.degToRad(y), MathUtils.degToRad(z));
      return new Quaternion().setFromEuler(angles).toArray();
    });
    return new QuaternionKeyframeTrack(joint + '.quaternion', times, values);
  });
  return new AnimationClip('kitchen_' + work, duration, tracks, AdditiveAnimationBlendMode);
}

/** Additive local rotations in the T03 rest basis. Apply on a separate mixer action layered over idle.
 * All durations are art timings. Physical prep progress remains owned by KitchenSimulation.
 */
export function createKitchenWorkClip(work: KitchenWorkAction): AnimationClip {
  if (work === 'extinguish' || work === 'mix_stir' || work === 'plate_stack') return applianceWorkClip(work);
  const knife = work === 'knife';
  const chop = contract.clips.chop;
  const duration = knife ? chop.durationSec : .56;
  const contact = chop.events.find(event => event.kind === 'impact')!.normalizedTime;
  const phase = knife ? [0, contact * .55, contact, contact + (1 - contact) * .42, 1] : [0, .25, .50, .75, 1];
  const envelope = knife ? [0, -1, .78, .34, 0] : [0, 1, 0, -1, 0];
  // Bind-pose-relative deltas. Preserve ActorRoot, socket transforms and the locomotion layer.
  const joints: [string, number, number, number][] = knife
    ? [['spine', 3, 0, 0], ['chest', 4, -3, 0], ['head', 2, 2, 0],
       ['upper_arm_R', 16, 0, -7], ['forearm_R', 26, 2, 0], ['hand_R', 9, 0, 3],
       ['upper_arm_L', 2, 0, 2], ['forearm_L', -3, 0, 0]]
    : [['spine', 2, 0, 0], ['chest', 1, 5, 0], ['head', 0, -3, 0],
       ['upper_arm_R', 5, 0, -6], ['forearm_R', 8, 6, 0], ['hand_R', 2, 9, 8],
       ['upper_arm_L', -3, 0, 3], ['forearm_L', -4, -2, 0], ['hand_L', 0, -2, 0]];
  const tracks = joints.map(([name, x, y, z]) => {
    const values = envelope.flatMap(w => new Quaternion().setFromEuler(new Euler(
      MathUtils.degToRad(x * w), MathUtils.degToRad(y * w), MathUtils.degToRad(z * w))).toArray());
    return new QuaternionKeyframeTrack(name + '.quaternion', phase.map(t => t * duration), values);
  });
  const clip = new AnimationClip(knife ? 'kitchen_knife_contact' : 'kitchen_wash_scrub', duration, tracks);
  return AnimationUtils.makeClipAdditive(clip, 0, clip);
}

