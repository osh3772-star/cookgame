// Run through Aside REPL. Prepend const observed = true or false to choose the fresh game entry.
const url = 'http://127.0.0.1:5176/' + (observed ? '?rules=/assets/story-1-6/story-1-6-r-observed-salad.rules.json' : '');
const p = await openTab(url);
await p.setViewportSize({width: 960, height: 640});
const snap = () => snapshot(p);
console.log((await snapshot(p, {interactive:true})).tree);
const rule = observed ? 'story-1-6-r-observed-salad' : 'story16_test_rules_v03_evidence';
await p.waitForFunction(id => {
  const s = window.__STORY_1_6__?.getIntegrationStatusReport();
  return s?.ruleModuleId === id && s.mountedStations.externalStationCount === 12;
}, rule, {timeout:20000});
const log = [];
function check(value, label) { if (!value) throw Error(label); }
async function state() {
  return p.evaluate(() => {
    const a = window.__STORY_1_6__, s = a.getSnapshot(), t = a.getChefTransform();
    const near = a.engine.findNearestStation(t.x,t.z,t.yawRad);
    const r = a.getIntegrationStatusReport();
    return {stage:s.stage, phase:s.phase, time:s.remainingSeconds, rule:s.ruleModuleId,
      x:t.x,z:t.z,near:near?.stationId,held:s.heldItem,score:s.score,
      orders:s.orderQueue.map(o=>[o.orderId,o.recipeKind]),receipts:s.deliveredHistory,
      board:s.stations.find(b=>b.stationId==='balloon_chop_top')?.itemOnSurface,
      returned:s.stations.find(b=>b.stationId==='balloon_plate_return')?.itemOnSurface,
      mounts:r.mountedStations, hooks:r.resolvedFxHooks.map(h=>[h.fxHookId,h.source]),
      hud:document.querySelector('#story16-score-card')?.textContent};
  });
}
async function record(step) {
  const s = await state(); log.push({step,...s}); return s;
}
async function press(key) {
  const before = await p.evaluate(()=>window.__STORY_1_6__.clock.getElapsedSec());
  await p.keyboard.press(key);
  await p.waitForFunction(t=>window.__STORY_1_6__.clock.getElapsedSec()>t+.10,before);
}
async function approach(id, targetX, targetZ) {
  // Observe the game camera's 35° yaw. All movement goes through physical WASD key events.
  const yaw = 35 * Math.PI / 180;
  for(let tries=0;tries<30;tries++) {
    const s = await state();
    const dx=targetX-s.x, dz=targetZ-s.z, distance=Math.hypot(dx,dz);
    if(s.near===id && distance<.46) return;
    const right=dx*Math.cos(yaw)-dz*Math.sin(yaw);
    const forward=-dx*Math.sin(yaw)-dz*Math.cos(yaw);
    const keys=[];
    if(Math.abs(right)>.414*Math.abs(forward)) keys.push(right>0?'d':'a');
    if(Math.abs(forward)>.414*Math.abs(right)) keys.push(forward>0?'w':'s');
    try {
      for(const k of keys) await p.keyboard.down(k);
      const t=await p.evaluate(()=>window.__STORY_1_6__.clock.getElapsedSec());
      await p.waitForFunction(([start,delta])=>window.__STORY_1_6__.clock.getElapsedSec()>=start+delta,
        [t,Math.min(.26,Math.max(.04,distance/4-.045))],{polling:'raf',timeout:3000});
    } finally { for(const k of keys) await p.keyboard.up(k); }
  }
  throw Error('Unreachable '+id+' '+JSON.stringify(await state()));
}
try {
  const initial=await record('ready');
  check(initial.phase==='READY' && initial.time===250 && initial.score===0,'READY baseline');
  check(initial.orders.length===(observed?2:3),'initial card count');
  await press('Enter');
  check((await record('started')).phase==='PLAYING','round start');
  await approach('balloon_crate_lettuce',1.65,-1.2);
  await press('Space');
  check((await record('pickup')).held?.ingredient==='lettuce_whole','lettuce pickup');
  await approach('balloon_chop_top',-1.55,-1.5);
  await press('Space');
  check((await record('board')).board?.kind==='raw','board placement');
  for(let i=1;i<=3;i++) {
    await press('c');
    const b=(await record('chop_'+i)).board;
    check(i===3?b?.kind==='prepared':b?.chopCount===i,'knife impact '+i);
  }
  await press('Space');
  check((await record('prepared')).held?.ingredient==='lettuce','prepared pickup');
  await approach('balloon_plate_mid_left',-1.55,-.4);
  await press('Space');
  check(!(await record('plate_topped')).held,'plate assembly');
  await press('Space');
  check((await record('carry_plate')).held?.ingredients?.join()==='lettuce','plate pickup');
  await approach('balloon_service_pass',0,-2.35);
  await press('Space');
  const served=await record('served');
  check(served.score===28 && served.receipts.length===1 && !served.held && served.returned?.kind==='plate','delivery, score and return');
  check(served.orders.length===initial.orders.length-1 && served.hud.includes('28'),'orders and HUD');
  await press('Space');
  check((await record('repeat_serve')).score===28,'empty hand cannot score twice');
  for(const [k,stage,count,hooks] of [['2','balloon_storm',12,3],['3','descent',12,1],['4','sushi_restaurant_after_crash',16,3]]) {
    await press(k);
    const s=await record(stage);
    check(s.stage===stage && s.score===28 && s.mounts.externalStationCount===count &&
      s.mounts.proceduralFallbackCount===0 && s.hooks.length===hooks && s.hooks.every(h=>h[1]==='external_node'),'mount '+stage);
    check(s.orders.some(o=>o[0]===initial.orders[1][0]),'outstanding salad survived '+stage);
  }
  check(initial.mounts.externalStationCount===12 && initial.mounts.proceduralFallbackCount===0 &&
    initial.mounts.registeredPropIds.length===7 && initial.mounts.externalStagesMounted.length===2 &&
    initial.hooks.length===1 && initial.hooks[0].join()==='fx_balloon_burner_fire,external_node','default GLB pack');
  console.log((await snap()).diff);
  console.log('RESULT '+JSON.stringify({url,rule,recordedAt:new Date().toISOString(),status:'PASS',log}));
} catch(error) {
  console.log('RESULT '+JSON.stringify({url,rule,status:'FAIL',reason:String(error),log,last:await state()}));
  throw error;
} finally { await closeTab(p); }

