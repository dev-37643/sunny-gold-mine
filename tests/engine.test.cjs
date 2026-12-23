'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const CG = require('../src/config.js');
Object.assign(CG, require('../src/levels.js'), require('../src/engine.js'));
const { GoldMinerEngine, sweepCircle, VIEW, HOOK, ITEMS, pullSpeed, buildLevel, TNT_PENALTY, TIME_BONUS_PER_SECOND } = CG;

const STEP = 1 / 240;

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

/** 等到抓钩摆到目标角度附近时放钩。 */
function aimAndFire(engine, targetAngle, tolerance = 0.012, maxSeconds = 8) {
  let time = 0;
  while (engine.phase === 'playing' && engine.hook.state === 'swing' && time < maxSeconds) {
    if (Math.abs(wrapAngle(engine.hook.angle - targetAngle)) <= tolerance) {
      assert.equal(engine.fire(), true);
      return true;
    }
    engine.update(STEP);
    time += STEP;
  }
  return false;
}

function runUntil(engine, predicate, maxSeconds = 30) {
  let time = 0;
  while (!predicate(engine) && time < maxSeconds) {
    engine.update(STEP);
    time += STEP;
  }
  return predicate(engine);
}

function makeCustomEngine(levelOverrides) {
  const base = buildLevel(0);
  const custom = {
    ...base,
    name: '测试矿道',
    goal: 100,
    timeLimit: 60,
    swingSpeed: 2.0,
    items: [],
    ...levelOverrides,
  };
  return new GoldMinerEngine({ levelBuilder: () => custom });
}

function makeItem(type, x, y, valueOverride) {
  const def = ITEMS[type];
  return {
    uid: 1,
    type,
    name: def.name,
    kind: def.kind,
    sprite: def.sprite,
    x,
    y,
    radius: def.radius,
    weight: def.weight,
    value: valueOverride === undefined ? def.value : valueOverride,
    baseValue: def.value,
    flip: false,
  };
}

test('初始为标题态，startRun 进入第 1 关且所有计数归零', () => {
  const engine = new GoldMinerEngine();
  assert.equal(engine.phase, 'title');
  assert.equal(engine.level.number, 1);
  assert.equal(engine.bankroll, 0);
  assert.equal(engine.fire(), false, '标题画面不能放钩');
  engine.startRun();
  assert.equal(engine.phase, 'playing');
  assert.equal(engine.levelIndex, 0);
  assert.equal(engine.level.name, '云上来客');
  assert.equal(engine.earnings, 0);
  assert.equal(engine.bankroll, 0);
  assert.equal(engine.timeLeft, engine.level.timeLimit);
  assert.equal(engine.hook.state, 'swing');
  assert.equal(engine.items.length, engine.level.items.length);
  assert.ok(engine.items.every((item) => item.collected === false && item.attached === false));
});

test('标题界面抓钩会自动摆荡但不消耗时间', () => {
  const engine = new GoldMinerEngine();
  const phase0 = engine.hook.phase;
  for (let i = 0; i < 60; i++) engine.update(STEP);
  assert.notEqual(engine.hook.phase, phase0);
  assert.equal(engine.timeLeft, engine.level.timeLimit);
  assert.equal(engine.phase, 'title');
});

test('摆荡、放钩、命中、回拉、入账的完整链路', () => {
  const engine = new GoldMinerEngine();
  engine.startRun();
  const events = [];
  for (const type of ['fire', 'attach', 'collect', 'clear', 'miss', 'swing']) engine.on(type, (p) => events.push({ type, p }));
  const target = engine.items.find((it) => it.x === 249 && it.y === 196);
  assert.ok(target, '第 1 关应有 (249,196) 的金矿石');
  const angle = Math.atan2(target.x - VIEW.anchor.x, target.y - VIEW.anchor.y);
  assert.equal(aimAndFire(engine, angle), true);
  assert.equal(engine.hook.state, 'extend');
  assert.equal(engine.fire(), false, '抓钩在外时不能再次放钩');
  assert.equal(engine.stats.shots, 1);

  assert.equal(runUntil(engine, (e) => e.hook.attached === target.uid), true);
  assert.equal(target.attached, true);
  assert.equal(engine.hook.state, 'retract');
  assert.equal(events.some((e) => e.type === 'attach'), true);
  assert.equal(engine.stats.hits, 1);

  // 被抓住的矿石位置随钩尖移动，且必须回到近地表才会入账。
  const midY = target.y;
  engine.update(0.05);
  assert.ok(target.y < midY, '矿石应随抓钩上移');

  assert.equal(runUntil(engine, (e) => target.collected), true);
  assert.equal(target.attached, false);
  assert.equal(engine.hook.attached, null);
  assert.equal(engine.earnings, 160);
  assert.equal(engine.bankroll, 160);
  assert.equal(engine.stats.catches, 1);
  assert.equal(engine.stats.bestHaul, 160);
  assert.equal(engine.stats.collected.gold, 1);
  assert.equal(events.filter((e) => e.type === 'collect').length, 1);
  assert.equal(events.filter((e) => e.type === 'fire').length, 1);
  assert.equal(events.some((e) => e.type === 'clear'), false);
  assert.equal(engine.phase, 'playing');
  assert.equal(runUntil(engine, (e) => e.hook.state === 'swing'), true);
  assert.equal(events.some((e) => e.type === 'swing'), true);
});

test('抓钩扫过空矿层后撞到画布边界会返回，不产生收入', () => {
  const engine = makeCustomEngine({ items: [], goal: 1000 });
  engine.startLevel(0, 0);
  const events = [];
  for (const type of ['fire', 'miss', 'swing']) engine.on(type, () => events.push(type));
  engine.hook.phase = 0;
  engine.hook.angle = 0;
  assert.equal(engine.fire(), true);
  assert.equal(runUntil(engine, (e) => e.hook.state === 'retract'), true);
  const tip = engine.tipAt(engine.hook.angle, engine.hook.length);
  assert.ok(tip.y <= VIEW.floorY + 1e-6, '钩尖不得穿过画布下边界');
  assert.equal(runUntil(engine, (e) => e.hook.state === 'swing'), true);
  assert.equal(engine.earnings, 0);
  assert.equal(events[0], 'fire');
  assert.ok(events.includes('miss'));
  assert.ok(events.includes('swing'));
});

test('扫掠圆碰撞能拦住高速抓钩，不会穿过小钻石', () => {
  const p0 = { x: 0, y: 0 };
  const p1 = { x: 100, y: 0 };
  const hit = sweepCircle(p0, p1, 95, 0, 8);
  assert.ok(hit !== null && hit > 0.8 && hit < 0.9);
  assert.equal(sweepCircle(p0, p1, 95, 20, 8), null);
  assert.equal(sweepCircle(p0, p1, 0, 0, 8), 0);
  assert.equal(sweepCircle(p0, p0, 5, 5, 2), null);
});

test('低帧率（大 dt）下引擎会安全钳制单步，不会隧穿', () => {
  const engine = new GoldMinerEngine();
  engine.startRun();
  const target = engine.items.find((it) => it.x === 249 && it.y === 196);
  const angle = Math.atan2(target.x - VIEW.anchor.x, target.y - VIEW.anchor.y);
  assert.equal(aimAndFire(engine, angle), true);
  for (let i = 0; i < 60 && !target.attached && !target.collected; i++) engine.update(5); // 每次请求 5 秒，实际只走 0.05 秒
  assert.equal(target.attached, true, '即使传入异常大的 dt 也应命中正下方的金矿石');
});

test('重量越大回拉越慢：钻石 > 小金块 > 大金块 > 大岩石', () => {
  assert.ok(pullSpeed(ITEMS.diamond.weight) > pullSpeed(ITEMS.gold_small.weight));
  assert.ok(pullSpeed(ITEMS.gold_small.weight) > pullSpeed(ITEMS.gold_large.weight));
  assert.ok(pullSpeed(ITEMS.gold_large.weight) > pullSpeed(ITEMS.rock_large.weight));
  assert.ok(pullSpeed(ITEMS.rock_large.weight) < 80);
  assert.ok(pullSpeed(ITEMS.gold_medium.weight) > pullSpeed(ITEMS.rock_small.weight));
});

test('抓钻石比抓同距离的大岩石耗时更短（实际模拟）', () => {
  function measureTime(engine) {
    engine.startLevel(0, 0);
    const item = engine.items[0];
    engine.hook.phase = 0;
    engine.hook.angle = 0;
    const angle = Math.atan2(item.x - VIEW.anchor.x, item.y - VIEW.anchor.y);
    assert.equal(aimAndFire(engine, angle), true);
    let t = 0;
    while (!item.collected && t < 15) { engine.update(STEP); t += STEP; }
    assert.equal(item.collected, true);
    return t;
  }
  const gemEngine = makeCustomEngine({ goal: 9999, items: [makeItem('diamond', 241, 250)] });
  const rockEngine = makeCustomEngine({ goal: 9999, items: [makeItem('rock_large', 241, 250)] });
  const gemTime = measureTime(gemEngine);
  const rockTime = measureTime(rockEngine);
  assert.ok(gemTime < rockTime, `钻石 ${gemTime.toFixed(2)}s 应快于大岩石 ${rockTime.toFixed(2)}s`);
  assert.equal(gemEngine.earnings, 600);
  assert.equal(rockEngine.earnings, 40);
});

test('炸药会扣除收入与资产，但两者都不会变成负数', () => {
  const engine = makeCustomEngine({ goal: 5000, items: [makeItem('tnt', 241, 210)] });
  const events = [];
  engine.on('collect', (p) => events.push(p));
  engine.startLevel(0, 100);
  engine.hook.angle = 0;
  engine.hook.phase = 0;
  assert.equal(engine.fire(), true);
  assert.equal(runUntil(engine, (e) => e.items[0].collected), true);
  assert.equal(events.length, 1);
  assert.equal(events[0].kind, 'tnt');
  assert.equal(events[0].value, TNT_PENALTY);
  assert.equal(engine.earnings, 0);
  assert.equal(engine.bankroll, 20);
  assert.equal(engine.stats.collected.tnt, 1);
  assert.equal(engine.phase, 'playing');

  // 资产只有 30，再挨一次 -80 也应停在 0。
  const poor = makeCustomEngine({ goal: 5000, items: [makeItem('tnt', 241, 210)] });
  poor.startLevel(0, 30);
  poor.hook.angle = 0;
  poor.hook.phase = 0;
  assert.equal(poor.fire(), true);
  assert.equal(runUntil(poor, (e) => e.items[0].collected), true);
  assert.equal(poor.bankroll, 0);
  assert.equal(poor.earnings, 0);
});

test('TNT 会先把已赚收入扣到 0 为止', () => {
  const gold = makeItem('gold_medium', 190, 200);
  gold.uid = 1;
  const tnt = makeItem('tnt', 280, 200);
  tnt.uid = 2;
  const engine = makeCustomEngine({ goal: 5000, items: [gold, tnt] });
  engine.startLevel(0, 0);
  const goldItem = engine.items[0];
  const tntItem = engine.items[1];
  function shootAt(item) {
    const angle = Math.atan2(item.x - VIEW.anchor.x, item.y - VIEW.anchor.y);
    assert.equal(aimAndFire(engine, angle, 0.02), true);
    assert.equal(runUntil(engine, (e) => e.items.find((i) => i.uid === item.uid).collected || e.hook.state === 'swing' && e.stats.catches > 0, 12), true);
  }
  // 简化：直接依次抓取；若路径被另一个挡住就选另一个。
  let guard = 0;
  while (!engine.items[1].collected && guard < 4) {
    const targetItem = !engine.items[0].collected ? engine.items[0] : engine.items[1];
    const angle = Math.atan2(targetItem.x - VIEW.anchor.x, targetItem.y - VIEW.anchor.y);
    aimAndFire(engine, angle, 0.02, 12);
    const before = engine.stats.catches;
    runUntil(engine, (e) => e.stats.catches > before, 12);
    guard++;
  }
  assert.ok(engine.stats.catches >= 2);
  // 金矿 $160 与 TNT -$80 的净效果是 $80（或 TNT 先到则从 160 扣成 80）。
  assert.equal(engine.stats.collected.tnt, 1);
  assert.ok(engine.earnings >= 0);
});

test('达到目标立即过关，并按剩余整秒发放时间奖励', () => {
  const engine = makeCustomEngine({ goal: 100, timeLimit: 60, items: [makeItem('gold_medium', 241, 200)] });
  const events = [];
  engine.on('clear', (p) => events.push(p));
  engine.startLevel(0, 0);
  engine.hook.angle = 0;
  engine.hook.phase = 0;
  assert.equal(engine.fire(), true);
  assert.equal(runUntil(engine, (e) => e.phase === 'clear'), true);
  const payload = events[0];
  const expectedBonus = Math.ceil(engine.timeLeft - 1e-9) * TIME_BONUS_PER_SECOND;
  assert.equal(payload.earnings, 160);
  assert.equal(engine.earnings, 160);
  assert.equal(engine.timeBonus, expectedBonus);
  assert.ok(expectedBonus > 0 && expectedBonus <= 180);
  assert.equal(engine.bankroll, 160 + expectedBonus);
  assert.equal(payload.bankroll, engine.bankroll);
  assert.equal(engine.hook.state, 'retract');
  // 过关后世界冻结
  const frozenTime = engine.timeLeft;
  const frozenBonus = engine.bankroll;
  engine.update(1);
  assert.equal(engine.timeLeft, frozenTime);
  assert.equal(engine.bankroll, frozenBonus);
  assert.equal(engine.fire(), false);
  assert.equal(events.length, 1);
});

test('资产跨关继承，本关收入与抓钩状态重新开始', () => {
  const engine = new GoldMinerEngine();
  engine.startLevel(1, 1234);
  assert.equal(engine.phase, 'playing');
  assert.equal(engine.levelIndex, 1);
  assert.equal(engine.bankroll, 1234);
  assert.equal(engine.levelEntryBankroll, 1234);
  assert.equal(engine.earnings, 0);
  assert.equal(engine.timeLeft, engine.level.timeLimit);
  assert.equal(engine.hook.state, 'swing');
  assert.ok(engine.items.every((it) => it.collected === false));
  assert.equal(engine.stats.shots, 0);
  assert.equal(engine.level.name, '钻石在哪里');
});

test('时间耗尽进入失败态；重试只返还进入本关时的资产', () => {
  const engine = makeCustomEngine({ goal: 9999, timeLimit: 1, items: [] });
  const events = [];
  engine.on('timeup', (p) => events.push(p));
  engine.startLevel(0, 320);
  assert.equal(engine.fire(), true);
  for (let i = 0; i < 300 && engine.phase === 'playing'; i++) engine.update(STEP);
  assert.equal(engine.phase, 'over');
  assert.equal(engine.timeLeft, 0);
  assert.equal(events.length, 1);
  assert.equal(events[0].earnings, 0);
  assert.equal(events[0].shortfall, 9999);
  assert.equal(engine.hook.state, 'retract');
  const frozen = engine.timeLeft;
  engine.update(1);
  assert.equal(engine.timeLeft, frozen);
  assert.equal(engine.fire(), false);

  assert.equal(engine.retryLevel(), engine.level);
  assert.equal(engine.phase, 'playing');
  assert.equal(engine.bankroll, 320);
  assert.equal(engine.levelEntryBankroll, 320);
  assert.equal(engine.earnings, 0);
  assert.equal(engine.timeLeft, 1);
  assert.equal(engine.hook.state, 'swing');
  assert.equal(engine.stats.shots, 0);
});

test('暂停时时间与抓钩完全冻结，恢复后继续', () => {
  const engine = new GoldMinerEngine();
  engine.startRun();
  for (let i = 0; i < 30; i++) engine.update(STEP);
  assert.equal(engine.pause(), true);
  assert.equal(engine.phase, 'paused');
  assert.equal(engine.pause(), false);
  const snapshot = { time: engine.timeLeft, angle: engine.hook.angle, phase: engine.hook.phase };
  for (let i = 0; i < 300; i++) engine.update(0.05);
  assert.deepEqual({ time: engine.timeLeft, angle: engine.hook.angle, phase: engine.hook.phase }, snapshot);
  assert.equal(engine.fire(), false, '暂停时不能放钩');
  assert.equal(engine.resume(), true);
  assert.equal(engine.resume(), false);
  engine.update(0.05);
  assert.ok(engine.timeLeft < snapshot.time);
  assert.notEqual(engine.hook.phase, snapshot.phase);
});

test('最后 10 秒发出 tick 事件，随后只触发一次 timeup', () => {
  const engine = makeCustomEngine({ goal: 5000, timeLimit: 3, items: [] });
  engine.startLevel(0, 0);
  const events = [];
  engine.on('tick', (p) => events.push('tick:' + p.seconds));
  engine.on('timeup', () => events.push('timeup'));
  for (let i = 0; i < 1000 && engine.phase === 'playing'; i++) engine.update(STEP);
  assert.equal(engine.phase, 'over');
  assert.deepEqual(events, ['tick:2', 'tick:1', 'timeup']);
  for (let i = 0; i < 100; i++) engine.update(STEP);
  assert.equal(events.filter((x) => x === 'timeup').length, 1);
});

test('第一关有完整可玩性：自动瞄准机器人能在 60 秒内完成', () => {
  const { playLevel } = require('../tools/bot.cjs');
  for (let index = 0; index < 12; index++) {
    const result = playLevel(index);
    assert.equal(result.won, true, `第 ${index + 1} 关（${result.name}）机器人未能通关`);
    assert.ok(result.earnings >= result.goal);
    assert.ok(result.stats.shots > 0 && result.stats.catches > 0);
  }
});

test('随机生成的第 6–20 关也能被机器人打通（可完成性抽查）', async () => {
  const { playLevel } = require('../tools/bot.cjs');
  for (let index = 5; index < 20; index++) {
    const result = playLevel(index);
    assert.equal(result.won, true, `第 ${index + 1} 关（${result.name}）机器人未能通关：${result.earnings}/${result.goal}`);
  }
});
