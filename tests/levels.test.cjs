'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const CG = require('../src/config.js');
Object.assign(CG, require('../src/levels.js'));
const { ITEMS, BAG_REWARDS, VIEW, buildLevel, HANDCRAFTED_COUNT, HANDCRAFTED } = CG;

function checkLayout(level) {
  assert.ok(level.items.length > 0, '每关至少要有矿石');
  const uids = new Set();
  for (let i = 0; i < level.items.length; i++) {
    const item = level.items[i];
    const def = ITEMS[item.type];
    assert.ok(def, `未知矿石类型 ${item.type}`);
    assert.equal(uids.has(item.uid), false, 'uid 必须唯一');
    uids.add(item.uid);
    assert.equal(item.kind, def.kind);
    assert.equal(item.sprite, def.sprite);
    assert.ok(Number.isInteger(item.x) && Number.isInteger(item.y), '坐标必须是整数逻辑像素');
    assert.ok(item.x - item.radius >= 22 && item.x + item.radius <= 458, `${item.type} 横向越界 @${item.x},${item.y}`);
    assert.ok(item.y - item.radius >= 130 && item.y + item.radius <= 263, `${item.type} 纵向越界 @${item.x},${item.y}`);
    if (def.kind === 'tnt') {
      assert.equal(item.value, CG.TNT_PENALTY);
    } else if (def.kind === 'bag') {
      assert.ok(item.value >= 10 && item.value % 10 === 0, '神秘袋奖励应为整十数');
    } else {
      assert.ok(item.value >= 10 && item.value % 10 === 0, '矿石价值应为整十数');
    }
    for (let j = 0; j < i; j++) {
      const other = level.items[j];
      const dist = Math.hypot(item.x - other.x, item.y - other.y);
      assert.ok(dist >= item.radius + other.radius, `矿石重叠：${item.type}@${item.x},${item.y} 与 ${other.type}@${other.x},${other.y}`);
    }
    // 所有矿石都必须处于抓钩最大摆角的可瞄准范围之内（留 0.02rad 安全边距）。
    const angle = Math.atan2(item.x - VIEW.anchor.x, item.y - VIEW.anchor.y);
    assert.ok(Math.abs(angle) <= level.swingAmplitude - 0.02, `${item.type}@${item.x},${item.y} 超出摆角范围`);
    const reach = Math.hypot(item.x - VIEW.anchor.x, item.y - VIEW.anchor.y);
    assert.ok(reach < CG.HOOK.maxLength, `${item.type} 超出最大绳长`);
  }
}

test('手工关卡：数值、命名与目标递增', () => {
  assert.equal(HANDCRAFTED_COUNT, 5);
  assert.equal(HANDCRAFTED.length, 5);
  const expected = ['云上来客', '钻石在哪里', '别碰炸药', '宝石迷阵', '黄金大爆发'];
  let previousGoal = 0;
  for (let i = 0; i < HANDCRAFTED_COUNT; i++) {
    const level = buildLevel(i);
    assert.equal(level.number, i + 1);
    assert.equal(level.name, expected[i]);
    assert.equal(level.generated, false);
    assert.equal(level.goal, HANDCRAFTED[i].goal);
    assert.ok(level.goal > previousGoal, '本关目标应高于上一关');
    previousGoal = level.goal;
    assert.ok(level.timeLimit >= 45 && level.timeLimit <= 90);
    assert.ok(level.swingSpeed >= 1.5 && level.swingSpeed <= 3);
    const positive = level.items.filter((it) => it.value > 0).reduce((sum, it) => sum + it.value, 0);
    assert.ok(positive >= level.goal * 1.5, `第 ${i + 1} 关的总价值不足以形成余量`);
    checkLayout(level);
  }
});

test('第 1 关是温和的教学关：没有炸药，也没有会倒扣收入的物品', () => {
  const level = buildLevel(0);
  assert.equal(level.items.some((it) => it.kind === 'tnt'), false);
  assert.equal(level.items.some((it) => it.value < 0), false);
  assert.equal(level.items.filter((it) => it.kind === 'gold').length >= 8, true);
  assert.ok(level.swingSpeed <= 2.05);
});

test('手工关卡包含全部核心矿石类型', () => {
  const all = new Set();
  for (let i = 0; i < HANDCRAFTED_COUNT; i++) {
    for (const item of buildLevel(i).items) all.add(item.kind);
  }
  for (const kind of ['gold', 'rock', 'gem', 'bag', 'tnt']) assert.ok(all.has(kind), `缺少 ${kind}`);
  const types = new Set();
  for (let i = 0; i < HANDCRAFTED_COUNT; i++) for (const item of buildLevel(i).items) types.add(item.type);
  assert.ok(types.has('diamond') && types.has('ruby') && types.has('gold_huge') && types.has('gold_large'));
});

test('随机生成关卡 6–160：可复现、无重叠、目标有理有据', () => {
  for (let index = 5; index < 160; index++) {
    const a = buildLevel(index);
    const b = buildLevel(index);
    assert.deepEqual(a, b, `第 ${index + 1} 关应可复现`);
    assert.equal(a.generated, true);
    assert.equal(a.number, index + 1);
    assert.equal(a.timeLimit, 60);
    assert.ok(a.goal % 50 === 0, '目标应为 50 的倍数');
    assert.ok(a.goal >= 2400, '后续关卡目标不应低于前一阶段');
    const positive = a.items.reduce((sum, it) => sum + Math.max(0, it.value), 0);
    const tier = index - HANDCRAFTED_COUNT;
    const ratio = 0.45 + Math.min(0.06, tier * 0.01);
    assert.equal(a.goal, Math.ceil((positive * ratio) / 50) * 50, '目标公式应与文档一致');
    assert.ok(a.goal < positive, '目标必须严格小于场上总价值');
    assert.ok(a.veinMultiplier > 1 && a.veinMultiplier < 20);
    checkLayout(a);
  }
});

test('矿脉倍率让深层矿石更值钱，而炸药罚金固定', () => {
  const level5 = buildLevel(5);
  const level9 = buildLevel(9);
  const tnt = level9.items.find((it) => it.kind === 'tnt');
  assert.equal(tnt.value, -80);
  const smallGold5 = level5.items.find((it) => it.type === 'gold_small');
  assert.ok(smallGold5.value > 80, '第 6 关的矿脉倍率应高于 1');
  const level15 = buildLevel(15);
  const tnt15 = level15.items.find((it) => it.kind === 'tnt');
  assert.equal(tnt15.value, -80);
  const diamond15 = level15.items.find((it) => it.type === 'diamond');
  assert.ok(diamond15.value > 1000, '深层钻石应按倍率升值');
});

test('神秘袋奖励来自配置池并受到矿脉倍率影响', () => {
  const level = buildLevel(8);
  const bags = level.items.filter((it) => it.kind === 'bag');
  assert.ok(bags.length >= 2);
  for (const bag of bags) {
    assert.ok(BAG_REWARDS.includes(Number(bag.baseValue)), '应保留原始奖励以便核对');
    assert.ok(bag.value >= Math.min(...BAG_REWARDS));
  }
});

test('buildLevel 对非法输入做了容错', () => {
  assert.equal(buildLevel(-4).number, 1);
  assert.equal(buildLevel('abc').number, 1);
  assert.equal(buildLevel(5).number, 6);
});

test('同一关重复构建不会共享可变对象', () => {
  const first = buildLevel(1);
  const second = buildLevel(1);
  first.items[0].x = -999;
  assert.notEqual(second.items[0].x, -999);
  assert.equal(buildLevel(1).items[0].x, second.items[0].x);
});
