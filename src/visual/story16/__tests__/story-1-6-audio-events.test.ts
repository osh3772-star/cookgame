import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Story16StateEngine } from '../Story16StateEngine';
import type { Story16AudioEvent } from '../story16-audio-events';

function findStationPos(engine: Story16StateEngine, stationId: string): readonly [number, number] {
  const station = engine.getActiveLayout().stations.find((s) => s.stationId === stationId);
  if (!station) {
    throw new Error(`Station not found in active layout: ${stationId}`);
  }
  return [station.position[0], station.position[2]];
}

describe('Story16StateEngine audio events', () => {
  let engine: Story16StateEngine;
  let events: Story16AudioEvent[];

  beforeEach(() => {
    engine = new Story16StateEngine();
    events = [];
    engine.setAudioEventListener((event) => {
      events.push(event);
    });
  });

  it('1. emits player.switch exactly once when switching active chef', () => {
    const switched = engine.setActiveActor('chef_2');
    expect(switched, '유효한 셰프로 전환 성공').toBe(true);
    expect(events, '셰프 전환 시 이벤트 1건 방출').toHaveLength(1);
    expect(events[0], 'player.switch 이벤트 속성 일치').toMatchObject({
      kind: 'cue',
      cueId: 'player.switch',
      entityId: 'chef_2',
      actorId: 'chef_2'
    });

    // Re-selecting the already active chef should not emit again
    engine.setActiveActor('chef_2');
    expect(events, '동일 셰프 재선택 시 추가 이벤트 없음').toHaveLength(1);
  });

  it('2. emits ingredient.place with crisp material when placing lettuce_whole on a chopping board', () => {
    const [crateX, crateZ] = findStationPos(engine, 'balloon_crate_lettuce');
    const [boardX, boardZ] = findStationPos(engine, 'balloon_chop_top');

    const picked = engine.interactAtPosition(crateX, crateZ);
    expect(picked.ok, '양상추 상자에서 통양상추 집기').toBe(true);
    events.length = 0;

    const placed = engine.interactAtPosition(boardX, boardZ);
    expect(placed.ok, '빈 도마에 통양상추 배치').toBe(true);
    expect(placed.action).toBe('place_on_board');

    expect(events, '배치 이벤트 1건 방출').toHaveLength(1);
    expect(events[0], 'ingredient.place 이벤트 속성 일치').toMatchObject({
      kind: 'cue',
      cueId: 'ingredient.place',
      entityId: 'balloon_chop_top',
      material: 'crisp'
    });
  });

  it('3. emits station.chop_crisp on each chop and station.chop_complete on the 3rd hit', () => {
    const [crateX, crateZ] = findStationPos(engine, 'balloon_crate_cucumber');
    const [boardX, boardZ] = findStationPos(engine, 'balloon_chop_bottom');

    engine.interactAtPosition(crateX, crateZ);
    engine.interactAtPosition(boardX, boardZ);
    events.length = 0;

    const hit1 = engine.chopAtPosition(boardX, boardZ);
    expect(hit1.chopped && !hit1.completed, '1타 썰기 진행 중').toBe(true);
    expect(events, '1타 후 이벤트 1건').toHaveLength(1);
    expect(events[0], '1타 station.chop_crisp 방출').toMatchObject({
      kind: 'cue',
      cueId: 'station.chop_crisp',
      entityId: 'balloon_chop_bottom',
      material: 'crisp',
      seed: 1
    });

    const hit2 = engine.chopAtPosition(boardX, boardZ);
    expect(hit2.chopped && !hit2.completed, '2타 썰기 진행 중').toBe(true);

    const hit3 = engine.chopAtPosition(boardX, boardZ);
    expect(hit3.chopped && hit3.completed, '3타 썰기 완료').toBe(true);

    const cueIds = events.map((e) => (e.kind === 'cue' ? e.cueId : e.kind));
    expect(cueIds, '3타 썰기 및 완료 이벤트 순서 일치').toEqual([
      'station.chop_crisp',
      'station.chop_crisp',
      'station.chop_crisp',
      'station.chop_complete'
    ]);
    expect(events[3], 'station.chop_complete 속성 일치').toMatchObject({
      kind: 'cue',
      cueId: 'station.chop_complete',
      entityId: 'balloon_chop_bottom',
      material: 'crisp'
    });
  });

  it('4. emits ingredient.insert_dry followed by cook.boil loop_start when putting raw rice in a stove pot', () => {
    engine.transitionToStage('sushi_restaurant_after_crash');
    const [riceX, riceZ] = findStationPos(engine, 'restaurant_crate_rice');
    const [potX, potZ] = findStationPos(engine, 'restaurant_stove_pot_1');

    const picked = engine.interactAtPosition(riceX, riceZ);
    expect(picked.ok, '생쌀 집기 성공').toBe(true);
    events.length = 0;

    const inserted = engine.interactAtPosition(potX, potZ);
    expect(inserted.ok, '밥솥에 생쌀 투입 성공').toBe(true);
    expect(inserted.action).toBe('place_in_pot');

    expect(events, '생쌀 투입 시 큐 + 루프 시작 2건 방출').toHaveLength(2);
    expect(events[0], 'ingredient.insert_dry 방출').toMatchObject({
      kind: 'cue',
      cueId: 'ingredient.insert_dry',
      entityId: 'restaurant_stove_pot_1',
      material: 'dry'
    });
    expect(events[1], 'cook.boil loop_start 방출').toMatchObject({
      kind: 'loop_start',
      loopCueId: 'cook.boil',
      loopKey: 'pot:restaurant_stove_pot_1',
      entityId: 'restaurant_stove_pot_1'
    });
  });

  it('5. emits cook.ready followed by loop_stop when rice finishes cooking', () => {
    engine.transitionToStage('sushi_restaurant_after_crash');
    const [riceX, riceZ] = findStationPos(engine, 'restaurant_crate_rice');
    const [potX, potZ] = findStationPos(engine, 'restaurant_stove_pot_1');

    engine.interactAtPosition(riceX, riceZ);
    engine.interactAtPosition(potX, potZ);
    events.length = 0;

    // RICE_COOK_DURATION_SEC is 2.2s
    engine.tick(2.2);

    expect(events, '밥 짓기 완료 시 cook.ready + loop_stop 2건 방출').toHaveLength(2);
    expect(events[0], 'cook.ready 방출').toMatchObject({
      kind: 'cue',
      cueId: 'cook.ready',
      entityId: 'restaurant_stove_pot_1'
    });
    expect(events[1], 'pot 루프 정지 이벤트 방출').toMatchObject({
      kind: 'loop_stop',
      loopKey: 'pot:restaurant_stove_pot_1'
    });
  });

  it('6. emits wash.start, wash.water loop, wash.scrub, wash.complete, loop_stop and wash.stop across sink washing', () => {
    engine.setPlateReturnMode('dirty');

    // Prepare and serve a lettuce salad to spawn a dirty plate on balloon_plate_return
    const [lettuceX, lettuceZ] = findStationPos(engine, 'balloon_crate_lettuce');
    const [boardX, boardZ] = findStationPos(engine, 'balloon_chop_top');
    const [plateX, plateZ] = findStationPos(engine, 'balloon_plate_mid_left');
    const [passX, passZ] = findStationPos(engine, 'balloon_service_pass');
    const [returnX, returnZ] = findStationPos(engine, 'balloon_plate_return');
    const [sinkX, sinkZ] = findStationPos(engine, 'balloon_sink');

    engine.interactAtPosition(lettuceX, lettuceZ);
    engine.interactAtPosition(boardX, boardZ);
    engine.chopAtPosition(boardX, boardZ);
    engine.chopAtPosition(boardX, boardZ);
    engine.chopAtPosition(boardX, boardZ);
    engine.interactAtPosition(plateX, plateZ);
    engine.interactAtPosition(boardX, boardZ);
    const served = engine.interactAtPosition(passX, passZ);
    expect(served.action, '오염 접시 생성을 위한 샐러드 배식 성공').toBe('served_order');

    const pickedDirty = engine.interactAtPosition(returnX, returnZ);
    expect(pickedDirty.action, '반납대에서 오염 접시 집기').toBe('pickup_dirty_plate');
    const placedInSink = engine.interactAtPosition(sinkX, sinkZ);
    expect(placedInSink.action, '싱크대에 오염 접시 투입').toBe('place_dirty_in_sink');
    events.length = 0;

    // 1st scrub (WASH_REQUIRED_STEPS = 2)
    const scrub1 = engine.chopAtPosition(sinkX, sinkZ);
    expect(scrub1.actionKind, '싱크대 1타 설거지 판정').toBe('wash');
    expect(scrub1.completed, '1타 후 아직 미완료').toBe(false);

    expect(events, '첫 스크럽 시 3건 방출').toHaveLength(3);
    expect(events[0]).toMatchObject({
      kind: 'cue',
      cueId: 'wash.start',
      entityId: 'balloon_sink'
    });
    expect(events[1]).toMatchObject({
      kind: 'loop_start',
      loopCueId: 'wash.water',
      loopKey: 'sink:balloon_sink',
      entityId: 'balloon_sink'
    });
    expect(events[2]).toMatchObject({
      kind: 'cue',
      cueId: 'wash.scrub',
      entityId: 'balloon_sink',
      seed: 1
    });

    events.length = 0;

    // 2nd scrub completes washing
    const scrub2 = engine.chopAtPosition(sinkX, sinkZ);
    expect(scrub2.actionKind, '싱크대 2타 설거지 판정').toBe('wash');
    expect(scrub2.completed, '2타로 설거지 완료').toBe(true);

    const scrub2Names = events.map((e) => (e.kind === 'cue' ? e.cueId : e.kind));
    expect(scrub2Names, '설거지 완료 시 이벤트 순서 일치').toEqual([
      'wash.scrub',
      'wash.complete',
      'loop_stop',
      'wash.stop'
    ]);
    expect(events[0]).toMatchObject({
      kind: 'cue',
      cueId: 'wash.scrub',
      entityId: 'balloon_sink',
      seed: 2
    });
    expect(events[1]).toMatchObject({
      kind: 'cue',
      cueId: 'wash.complete',
      entityId: 'balloon_sink'
    });
    expect(events[2]).toMatchObject({
      kind: 'loop_stop',
      loopKey: 'sink:balloon_sink'
    });
    expect(events[3]).toMatchObject({
      kind: 'cue',
      cueId: 'wash.stop',
      entityId: 'balloon_sink'
    });
  });

  it('7. emits round.time_up and stops all active loops when round timer reaches 0', () => {
    engine.startCountdown();
    engine.transitionToStage('sushi_restaurant_after_crash');

    const [riceX, riceZ] = findStationPos(engine, 'restaurant_crate_rice');
    const [potX, potZ] = findStationPos(engine, 'restaurant_stove_pot_1');
    engine.interactAtPosition(riceX, riceZ);
    engine.interactAtPosition(potX, potZ);

    engine.setRemainingSecondsForQa(1.0);
    events.length = 0;

    engine.tick(1.5);

    expect(engine.getPhase(), '타임업 후 ENDED 전환').toBe('ENDED');
    expect(events, '타임업 + 활성 루프 정지 2건 방출').toHaveLength(2);
    expect(events[0], 'round.time_up 방출').toMatchObject({
      kind: 'cue',
      cueId: 'round.time_up',
      entityId: 'round:1'
    });
    expect(events[1], '활성 냄비 루프 정지 방출').toMatchObject({
      kind: 'loop_stop',
      loopKey: 'pot:restaurant_stove_pot_1'
    });
  });

  it('8. emits round.time_warning exactly once when crossing below 30 seconds', () => {
    engine.startCountdown();
    engine.setRemainingSecondsForQa(35);
    events.length = 0;

    engine.tick(6.0);
    const warningsAfterFirstCross = events.filter(
      (e) => e.kind === 'cue' && e.cueId === 'round.time_warning'
    );
    expect(warningsAfterFirstCross, '30초 이하 최초 진입 시 1회 방출').toHaveLength(1);
    expect(warningsAfterFirstCross[0]).toMatchObject({
      kind: 'cue',
      cueId: 'round.time_warning',
      entityId: 'round'
    });

    engine.tick(1.0);
    const warningsAfterSecondTick = events.filter(
      (e) => e.kind === 'cue' && e.cueId === 'round.time_warning'
    );
    expect(warningsAfterSecondTick, '29초 -> 28초 구간에서 재방출 금지').toHaveLength(1);
  });

  it('9. resets the time warning flag on restartRound() so it emits again in the new round', () => {
    engine.startCountdown();
    engine.setRemainingSecondsForQa(35);
    engine.tick(6.0);

    expect(
      events.filter((e) => e.kind === 'cue' && e.cueId === 'round.time_warning'),
      '첫 라운드 시간 경고 1회 방출'
    ).toHaveLength(1);

    engine.restartRound();
    engine.startCountdown();
    engine.setRemainingSecondsForQa(35);
    events.length = 0;

    engine.tick(6.0);
    const secondRoundWarnings = events.filter(
      (e) => e.kind === 'cue' && e.cueId === 'round.time_warning'
    );
    expect(secondRoundWarnings, '재시작 후 새 라운드에서 시간 경고 1회 재방출').toHaveLength(1);
  });

  it('10. remains safe and silent after setAudioEventListener(null)', () => {
    const spy = vi.fn();
    engine.setAudioEventListener(spy);
    engine.setAudioEventListener(null);

    const [crateX, crateZ] = findStationPos(engine, 'balloon_crate_lettuce');
    const [boardX, boardZ] = findStationPos(engine, 'balloon_chop_top');

    expect(() => {
      engine.setActiveActor('chef_2');
      engine.startCountdown();
      engine.interactAtPosition(crateX, crateZ);
      engine.interactAtPosition(boardX, boardZ);
      engine.chopAtPosition(boardX, boardZ);
      engine.chopAtPosition(boardX, boardZ);
      engine.chopAtPosition(boardX, boardZ);
      engine.setRemainingSecondsForQa(35);
      engine.tick(6.0);
      engine.setRemainingSecondsForQa(1.0);
      engine.tick(2.0);
    }, '리스너 해제 상태에서 모든 엔진 상호작용 무예외 동작').not.toThrow();

    expect(spy, '해제된 리스너는 호출되지 않음').not.toHaveBeenCalled();
  });
});
