/*
 * 云端金矿 · 关卡数据与生成器
 * 前 5 关为手工设计；第 6 关起为确定性随机关卡（相同关卡号永远生成相同布局）。
 */
(function (root, factory) {
  const CG = root.CloudGold || (typeof require === 'function' ? require('./config.js') : null);
  const api = factory(CG);
  root.CloudGold = Object.assign(root.CloudGold || {}, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CG) {
  'use strict';

  const { ITEMS, BAG_REWARDS, RULES, roundTo, clamp } = CG;
  const HANDCRAFTED_COUNT = 5;
  const PLACEMENT_GAP = 5;

  function hash32(value) {
    let x = value >>> 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    x ^= x >>> 16;
    return x >>> 0;
  }

  /** 小巧的可复现伪随机数生成器（mulberry32）。 */
  function makeRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const HANDCRAFTED = [
    {
      name: '云上来客',
      tip: '先试试手感：对准大金块再放钩！',
      goal: 650,
      time: 60,
      swingSpeed: 2.0,
      layout: [
        ['gold_medium', 182, 168],
        ['gold_large', 331, 196],
        ['rock_large', 164, 223],
        ['gold_medium', 249, 196],
        ['gold_small', 122, 158],
        ['rock_small', 298, 159],
        ['gold_small', 87, 198],
        ['rock_small', 270, 232],
        ['gold_large', 135, 248],
        ['gold_small', 389, 224],
        ['gold_medium', 337, 248],
        ['gold_small', 60, 244],
      ],
    },
    {
      name: '钻石在哪里',
      tip: '蓝钻石很轻，价值却高达 $600。',
      goal: 1050,
      time: 60,
      swingSpeed: 2.05,
      layout: [
        ['rock_large', 266, 217],
        ['diamond', 306, 246],
        ['gold_large', 148, 192],
        ['gold_medium', 82, 166],
        ['gold_small', 213, 157],
        ['bag', 166, 158],
        ['ruby', 112, 242],
        ['gold_medium', 198, 232],
        ['rock_small', 344, 222],
        ['gold_large', 378, 247],
        ['rock_small', 333, 169],
        ['gold_small', 403, 159],
        ['gold_small', 251, 158],
        ['bag', 360, 154],
      ],
    },
    {
      name: '别碰炸药',
      tip: '红彤彤的炸药会让本关收入倒扣 $80。',
      goal: 1450,
      time: 60,
      swingSpeed: 2.1,
      layout: [
        ['gold_huge', 240, 233],
        ['gold_large', 130, 158],
        ['gold_large', 369, 180],
        ['diamond', 91, 239],
        ['ruby', 401, 229],
        ['rock_large', 215, 167],
        ['rock_large', 283, 184],
        ['tnt', 174, 180],
        ['tnt', 320, 203],
        ['gold_medium', 148, 222],
        ['gold_medium', 295, 152],
        ['gold_medium', 238, 200],
        ['gold_small', 61, 199],
        ['gold_small', 413, 190],
        ['rock_small', 106, 175],
        ['rock_small', 393, 160],
        ['bag', 349, 247],
      ],
    },
    {
      name: '宝石迷阵',
      tip: '宝石虽小却轻巧，别被大石头骗走了时间。',
      goal: 1900,
      time: 60,
      swingSpeed: 2.15,
      layout: [
        ['diamond', 143, 158],
        ['diamond', 371, 246],
        ['ruby', 86, 207],
        ['ruby', 285, 157],
        ['ruby', 197, 237],
        ['ruby', 420, 190],
        ['gold_large', 228, 187],
        ['gold_huge', 307, 214],
        ['gold_medium', 118, 243],
        ['gold_small', 64, 172],
        ['gold_medium', 394, 161],
        ['rock_small', 185, 194],
        ['rock_large', 333, 162],
        ['tnt', 258, 245],
        ['tnt', 398, 220],
        ['bag', 157, 207],
        ['rock_large', 70, 249],
        ['gold_small', 446, 235],
      ],
    },
    {
      name: '黄金大爆发',
      tip: '满地黄金！小心夹在中间的两捆炸药。',
      goal: 2400,
      time: 60,
      swingSpeed: 2.2,
      layout: [
        ['gold_huge', 145, 233],
        ['gold_huge', 348, 235],
        ['gold_large', 81, 162],
        ['gold_large', 239, 157],
        ['gold_large', 408, 186],
        ['gold_medium', 86, 212],
        ['gold_medium', 198, 191],
        ['gold_medium', 291, 199],
        ['gold_small', 55, 244],
        ['gold_small', 199, 251],
        ['gold_small', 414, 244],
        ['rock_large', 165, 164],
        ['rock_large', 300, 165],
        ['rock_small', 387, 216],
        ['bag', 111, 244],
        ['bag', 388, 154],
        ['tnt', 261, 232],
        ['tnt', 47, 188],
        ['ruby', 311, 248],
        ['diamond', 54, 152],
      ],
    },
  ];

  const GENERATED_NAMES = [
    '深层矿脉',
    '云端宝库',
    '闪耀峡谷',
    '黄金风暴',
    '星尘矿道',
    '彩虹矿心',
    '雷鸣矿坑',
    '日出宝藏',
  ];

  function materializeItem(entry, index, levelIndex, multiplier, rng) {
    const [type, x, y] = entry;
    const def = ITEMS[type];
    if (!def) throw new Error('未知矿石类型: ' + type);
    let value = def.value;
    let baseValue = def.value;
    if (def.kind === 'bag') {
      const baseReward = BAG_REWARDS[Math.floor(rng() * BAG_REWARDS.length)];
      baseValue = baseReward;
      value = Math.max(10, roundTo(baseReward * multiplier, 10));
    } else if (def.value > 0) {
      value = Math.max(10, roundTo(def.value * multiplier, 10));
    }
    const flippable = def.kind === 'gold' || def.kind === 'rock';
    return {
      uid: index + 1,
      type,
      name: def.name,
      kind: def.kind,
      sprite: def.sprite,
      x,
      y,
      radius: def.radius,
      weight: def.weight,
      value,
      baseValue,
      flip: flippable && ((index * 7 + levelIndex * 3) % 5 < 2),
    };
  }

  function buildHandcrafted(index) {
    const data = HANDCRAFTED[index];
    const rng = makeRng(hash32(0x51a7 + (index + 1) * 7919));
    const items = data.layout.map((entry, i) => materializeItem(entry, i, index, 1, rng));
    return {
      index,
      number: index + 1,
      id: 'level-' + (index + 1),
      name: data.name,
      tip: data.tip,
      goal: data.goal,
      timeLimit: data.time,
      swingSpeed: data.swingSpeed,
      swingAmplitude: RULES.swingAmplitudeDeg * CG.DEG,
      terrainSeed: hash32(0x9e37 + index * 104729),
      veinMultiplier: 1,
      generated: false,
      items,
    };
  }

  /**
   * 生成第 6 关起的关卡：
   * - 矿石价值随「矿脉倍率」上涨，目标由本关总价值按比例推算，保证理论上可完成；
   * - 岩石与炸药逐步增多，提高选择路线的难度；
   * - 用带种子的 Dart Throwing 做无重叠摆放，失败时逐级放宽间隙。
   */
  function generateLevel(index, rng) {
    const tier = index - HANDCRAFTED_COUNT;
    // 第 6 关（tier = 0）起矿脉开始升值，之后每关再叠加 12%。
    const multiplier = 1 + (tier + 1) * 0.12;
    const counts = {
      gold_huge: 2,
      diamond: 2,
      gold_large: 3,
      rock_large: 2 + Math.min(1, Math.floor(tier / 4)),
      bag: 2,
      ruby: 2,
      gold_medium: 4,
      rock_small: 2,
      gold_small: 4,
      tnt: 2 + Math.min(2, Math.floor(tier / 3)),
    };
    const placementOrder = [
      'gold_huge',
      'diamond',
      'rock_large',
      'gold_large',
      'bag',
      'ruby',
      'gold_medium',
      'tnt',
      'rock_small',
      'gold_small',
    ];

    const entries = [];
    for (const type of placementOrder) {
      for (let n = 0; n < counts[type]; n++) entries.push(type);
    }

    let placed = [];
    let gapUsed = PLACEMENT_GAP;
    for (const gap of [PLACEMENT_GAP, 3, 1.5]) {
      placed = [];
      let ok = true;
      for (const type of entries) {
        const r = ITEMS[type].radius;
        let found = null;
        for (let attempt = 0; attempt < 9000; attempt++) {
          const x = Math.round(26 + r + rng() * (454 - 26 - 2 * r));
          const y = Math.round(146 + r + rng() * (259 - 146 - 2 * r));
          let clear = true;
          for (const other of placed) {
            const dx = x - other.x;
            const dy = y - other.y;
            const minDist = r + other.radius + gap;
            if (dx * dx + dy * dy < minDist * minDist) {
              clear = false;
              break;
            }
          }
          if (clear) {
            found = { type, x, y, radius: r };
            break;
          }
        }
        if (!found) {
          ok = false;
          break;
        }
        placed.push(found);
      }
      if (ok) {
        gapUsed = gap;
        break;
      }
    }
    if (placed.length !== entries.length) {
      throw new Error('无法为第 ' + (index + 1) + ' 关摆放全部矿石');
    }

    // 摆放顺序会先塞满大件；打乱后让画面更自然，再用 uid 稳定闪烁节奏。
    for (let i = placed.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = placed[i];
      placed[i] = placed[j];
      placed[j] = tmp;
    }

    const items = placed.map((entry, i) => materializeItem([entry.type, entry.x, entry.y], i, index, multiplier, rng));
    const totalPositive = items.reduce((sum, item) => sum + Math.max(0, item.value), 0);
    const ratio = 0.45 + Math.min(0.06, tier * 0.01);
    const goal = Math.ceil((totalPositive * ratio) / 50) * 50;

    return {
      index,
      number: index + 1,
      id: 'level-' + (index + 1),
      name: GENERATED_NAMES[tier % GENERATED_NAMES.length],
      tip: '深层矿脉更值钱，炸药也更多，盯紧目标再放钩。',
      goal,
      timeLimit: RULES.baseTime,
      swingSpeed: 2.2 + Math.min(0.2, tier * 0.02),
      swingAmplitude: RULES.swingAmplitudeDeg * CG.DEG,
      terrainSeed: hash32(0x51a7 + index * 2654435761),
      veinMultiplier: multiplier,
      generated: true,
      placementGap: gapUsed,
      totalPositive,
      items,
    };
  }

  function buildLevel(index) {
    const levelIndex = Math.max(0, Math.floor(Number(index) || 0));
    if (levelIndex < HANDCRAFTED_COUNT) return buildHandcrafted(levelIndex);
    const rng = makeRng(hash32(0xc10d + (levelIndex + 1) * 0x9e3779b1));
    return generateLevel(levelIndex, rng);
  }

  return {
    HANDCRAFTED_COUNT,
    HANDCRAFTED,
    buildLevel,
    makeRng,
    hash32,
    clamp,
  };
});
