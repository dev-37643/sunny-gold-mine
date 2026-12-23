/*
 * 云端金矿 · 核心数值配置
 * 原生脚本（非 ES Module）：浏览器通过 window.CloudGold 共享命名空间，
 * Node 测试通过 module.exports 使用同一份配置。
 */
(function (root, factory) {
  const api = factory();
  root.CloudGold = Object.assign(root.CloudGold || {}, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  /** 逻辑画布尺寸。所有玩法坐标都使用这套 480 × 270 的像素坐标系。 */
  const VIEW = Object.freeze({
    width: 480,
    height: 270,
    horizon: 122,
    anchor: Object.freeze({ x: 241, y: 90 }),
    floorY: 262,
    leftX: 9,
    rightX: 471,
  });

  /** 抓钩与绳索参数。 */
  const HOOK = Object.freeze({
    idleLength: 32,
    extendSpeed: 300,
    returnSpeed: 500,
    maxLength: 330,
    tipRadius: 2.5,
    collectLength: 34,
  });

  /**
   * 回收速度 = PULL_BASE / (重量 + PULL_DAMPING)。
   * 重量越大，回拉越慢；钻石轻、回报高，巨石重、回报低。
   */
  const PULL_BASE = 560;
  const PULL_DAMPING = 0.9;
  const TIME_BONUS_PER_SECOND = 3;
  const TNT_PENALTY = -80;

  /**
   * 矿石图鉴。radius 是抓钩碰撞半径（逻辑像素），sprite 对应 art.js 里的像素图。
   * value = null 表示价值由关卡生成器写入实例的 value（例如神秘袋）。
   */
  const ITEMS = Object.freeze({
    gold_small: Object.freeze({ name: '小金块', kind: 'gold', value: 80, weight: 1.7, radius: 6.0, sprite: 'goldSmall' }),
    gold_medium: Object.freeze({ name: '金矿石', kind: 'gold', value: 160, weight: 3.2, radius: 8.5, sprite: 'goldMedium' }),
    gold_large: Object.freeze({ name: '大金块', kind: 'gold', value: 320, weight: 5.6, radius: 12.5, sprite: 'goldLarge' }),
    gold_huge: Object.freeze({ name: '狗头金', kind: 'gold', value: 550, weight: 9.0, radius: 15.5, sprite: 'goldHuge' }),
    rock_small: Object.freeze({ name: '小石头', kind: 'rock', value: 25, weight: 4.0, radius: 7.5, sprite: 'rockSmall' }),
    rock_large: Object.freeze({ name: '大岩石', kind: 'rock', value: 40, weight: 8.0, radius: 13.5, sprite: 'rockLarge' }),
    ruby: Object.freeze({ name: '红宝石', kind: 'gem', value: 300, weight: 1.8, radius: 7.0, sprite: 'ruby' }),
    diamond: Object.freeze({ name: '蓝钻石', kind: 'gem', value: 600, weight: 1.15, radius: 7.5, sprite: 'diamond' }),
    bag: Object.freeze({ name: '神秘袋', kind: 'bag', value: null, weight: 2.0, radius: 8.5, sprite: 'bag' }),
    tnt: Object.freeze({ name: '炸药', kind: 'tnt', value: TNT_PENALTY, weight: 1.4, radius: 8.0, sprite: 'tnt' }),
  });

  /** 神秘袋的随机奖励池（单位：金币）。最终奖励还会受到关卡矿脉倍率影响。 */
  const BAG_REWARDS = Object.freeze([90, 150, 240, 380, 600]);

  /** 关卡通用参数。 */
  const RULES = Object.freeze({
    startLevel: 0,
    baseTime: 60,
    maxRope: HOOK.maxLength,
    swingAmplitudeDeg: 78,
    comboWindow: 0,
    timeBonusPerSecond: TIME_BONUS_PER_SECOND,
    rewardRound: 10,
  });

  function pullSpeed(weight) {
    return PULL_BASE / (weight + PULL_DAMPING);
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function roundTo(value, step) {
    return Math.round(value / step) * step;
  }

  return {
    TAU,
    DEG,
    VIEW,
    HOOK,
    ITEMS,
    BAG_REWARDS,
    RULES,
    PULL_BASE,
    PULL_DAMPING,
    TIME_BONUS_PER_SECOND,
    TNT_PENALTY,
    pullSpeed,
    clamp,
    roundTo,
  };
});
