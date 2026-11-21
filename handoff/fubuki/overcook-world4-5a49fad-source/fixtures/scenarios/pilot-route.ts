import type { KitchenDemoApp } from '../../src/visual/integration/KitchenDemoApp';

// Fixed input times use the host's simulation clock. Keyboard input follows its normal queue.
const inputs: ReadonlyArray<readonly [number, 'keydown' | 'keyup', string]> = [
  [0, 'keydown', 'KeyW'], [0, 'keydown', 'KeyD'],
  [.45, 'keyup', 'KeyW'], [.45, 'keyup', 'KeyD'],
  [1, 'keydown', 'Space'], [1.1, 'keyup', 'Space'],
  [2, 'keydown', 'KeyD'], [2.45, 'keyup', 'KeyD'],
  [4, 'keydown', 'KeyT'], [4.1, 'keyup', 'KeyT']
];

export function startPilotPatrol(app: KitchenDemoApp): void {
  app.setChefCount(4);
  app.qualityManager.resetSamples();
  const start = app.clock.getElapsedSec();
  const wallStart = performance.now();
  const samples: object[] = [];
  const held = new Set<string>();
  const output = document.createElement('output');
  output.id = 'pilot-patrol-result';
  document.querySelector('#hud-banner')?.append(output);
  let nextInput = 0;
  let checkpoint = 0;

  function emit(type: 'keydown' | 'keyup', code: string) {
    if (type === 'keydown') held.add(code);
    else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(type, {code, bubbles:true, cancelable:true}));
  }

  function stop() {
    window.clearInterval(timer);
    for (const key of held) emit('keyup',key);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide',stop);
  }

  function onVisibility() {
    if (document.hidden) {
      stop();
      output.textContent = '탭이 숨겨져 측정을 중단했습니다. 새로고침하면 다시 시작합니다.';
    }
  }

  function sample() {
    const t = app.clock.getElapsedSec() - start;
    while (nextInput < inputs.length && inputs[nextInput][0] <= t) {
      const [,type,code] = inputs[nextInput++];
      emit(type,code);
    }
    if (t < checkpoint) return;
    samples.push({
      targetSec:checkpoint, simulationSec:t, wallSec:(performance.now()-wallStart)/1000,
      telemetry:app.getTelemetrySnapshot(), state:JSON.parse(app.captureDeterministicStateSignature())
    });
    output.textContent = '4인 경로 ' + checkpoint + ' / 60초';
    if (checkpoint === 60) {
      stop();
      const report = {
        asset:document.querySelector('#asset-badge')?.textContent,
        viewport:[window.innerWidth,window.innerHeight], dpr:window.devicePixelRatio,
        userAgent:navigator.userAgent, samples
      };
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
      link.href = url;
      link.download = 'pilot-patrol-60.json';
      link.textContent = '60초 측정 JSON 저장';
      link.style.color = 'white';
      output.replaceChildren(link);
      window.addEventListener('pagehide',()=>URL.revokeObjectURL(url),{once:true});
    }
    checkpoint += checkpoint < 6 ? 1 : (checkpoint === 6 ? 4 : 5);
  }

  const timer = window.setInterval(sample,16);
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('pagehide',stop,{once:true});
  sample();
}
