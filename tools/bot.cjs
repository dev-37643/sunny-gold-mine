/*
 * 自动试玩机器人（供平衡性测试 / 回归用，不参与浏览器运行）。
 * 策略：只瞄准当前视线可达、单位时间期望收益最高的正价值矿石；摆荡到正确角度时放钩。
 * 它不预知未来、不故意吃炸药，也不追求极限，可作为“普通熟练玩家”的近似下界。
 */
'use strict';

const CG = require('../src/config.js');
Object.assign(CG, require('../src/levels.js'), require('../src/engine.js'));
const { GoldMinerEngine, sweepCircle } = CG;
const { VIEW, HOOK, pullSpeed } = CG;

const STEP = 1 / 240;

function findTarget(engine) {
  const amp = engine.level.swingAmplitude;
  let best = null;
  const dx0 = VIEW.anchor.x;
  const dy0 = VIEW.anchor.y;

  for (const item of engine.items) {
    if (item.collected || item.attached) continue;
    if (item.value <= 0) continue;
    const dx = item.x - dx0;
    const dy = item.y - dy0;
    const angle = Math.atan2(dx, dy);
    if (Math.abs(angle) > amp - 0.012) continue;

    // 沿瞄准射线，谁最先被扫到？只选择能第一个撞到的矿石。
    const maxLen = engine.maxLengthForAngle(angle);
    const p1 = engine.tipAt(angle, maxLen);
    let first = null;
    for (const other of engine.items) {
      if (other.collected) continue;
      const t = sweepCircle({ x: dx0, y: dy0 }, p1, other.x, other.y, other.radius + HOOK.tipRadius);
      if (t !== null && (first === null || t < first.t)) first = { item: other, t };
    }
    if (!first || first.item.uid !== item.uid) continue;

    const distance = maxLen * first.t;
    const haulTime = Math.max(0, distance - HOOK.collectLength) / pullSpeed(item.weight);
    const extendTime = distance / HOOK.extendSpeed;
    // 小石头收益很低，稍微惩罚，让机器人优先抓真正值钱的东西。
    const utility = item.value / (extendTime + haulTime + 0.35);
    if (!best || utility > best.utility) {
      best = { item, angle, utility };
    }
  }
  return best;
}

function wrappedAngleDelta(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

/**
 * @param {number} levelIndex 0-based 关卡
 * @param {{maxSeconds?: number, step?: number}} options
 */
function playLevel(levelIndex, options = {}) {
  const step = options.step || STEP;
  const engine = new GoldMinerEngine();
  engine.startLevel(levelIndex, options.bankroll || 0);
  if (options.goalOverride) engine.level.goal = options.goalOverride;
  const events = [];
  for (const type of ['attach', 'collect', 'clear', 'timeup', 'miss']) {
    engine.on(type, (payload) => {
      events.push({ type, ...payload });
    });
  }
  let target = null;
  let shots = 0;
  let simTime = 0;
  const maxSeconds = options.maxSeconds || 300;

  while ((engine.phase === 'playing') && simTime < maxSeconds) {
    if (engine.hook.state === 'swing') {
      if (!target || target.collected || target.attached) {
        const choice = findTarget(engine);
        target = choice ? choice.item : null;
        if (target) target._botAngle = choice.angle;
      }
      if (target) {
        const currentPhase = engine.hook.phase + engine.level.swingSpeed * step;
        const nextAngle = Math.sin(currentPhase) * engine.level.swingAmplitude;
        const currentAngle = engine.hook.angle;
        // 预测下一帧是否刚好扫过目标角；比阈值判断更精准。
        const angularSpeed = Math.abs(engine.level.swingSpeed * engine.level.swingAmplitude * Math.cos(engine.hook.phase));
        const tolerance = Math.max(0.0025, angularSpeed * step * 0.55);
        const deltaNow = wrappedAngleDelta(currentAngle, target._botAngle);
        const deltaNext = wrappedAngleDelta(nextAngle, target._botAngle);
        if (Math.abs(deltaNow) <= tolerance || Math.abs(deltaNext) <= tolerance || Math.sign(deltaNow) !== Math.sign(deltaNext)) {
          if (engine.fire()) shots += 1;
        }
      }
    }
    engine.update(step);
    simTime += step;
  }

  const won = engine.phase === 'clear';
  return {
    level: levelIndex + 1,
    name: engine.level.name,
    won,
    goal: engine.level.goal,
    earnings: engine.earnings,
    bankroll: engine.bankroll,
    timeLeft: engine.timeLeft,
    timeBonus: engine.lastTimeBonus,
    stats: engine.stats,
    events,
  };
}

if (require.main === module) {
  const start = Number(process.argv[2] || 1);
  const count = Number(process.argv[3] || 12);
  let wins = 0;
  for (let number = start; number < start + count; number++) {
    const r = playLevel(number - 1);
    if (r.won) wins += 1;
    console.log(
      `L${String(r.level).padStart(2)} ${r.name.padEnd(6, '　')} ${r.won ? 'WIN ' : 'LOSE'} ` +
      `earn=${String(r.earnings).padStart(5)}/${String(r.goal).padEnd(5)} ` +
      `timeLeft=${r.timeLeft.toFixed(1).padStart(4)} bankroll=${String(r.bankroll).padStart(6)} ` +
      `shots=${String(r.stats.shots).padStart(2)} catches=${String(r.stats.catches).padStart(2)}`
    );
  }
  console.log(`机器人通关 ${wins}/${count}`);
}

module.exports = { playLevel, findTarget };
