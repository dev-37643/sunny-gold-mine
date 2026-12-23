'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Art = require('../src/art.js');
const CG = require('../src/config.js');

test('每种矿石都有对应的像素精灵，且字符都有颜色映射', () => {
  for (const def of Object.values(CG.ITEMS)) {
    assert.ok(Art.SPRITE_DATA[def.sprite], `缺少精灵 ${def.sprite}`);
  }
  for (const [name, def] of Object.entries(Art.SPRITE_DATA)) {
    const rows = Art.normalizeRows(def.rows);
    const width = rows[0].length;
    assert.ok(width >= 12 && width <= 42, `${name} 宽度异常`);
    assert.ok(rows.length >= 10 && rows.length <= 28, `${name} 高度异常`);
    for (const row of rows) {
      assert.equal(row.length, width, `${name} 每行宽度应一致`);
      for (const ch of row) {
        if (ch === '.' || ch === ' ') continue;
        assert.ok(def.palette[ch], `${name} 使用了没有颜色的字符 ${ch}`);
      }
    }
  }
});

test('像素艺术使用有限调色板与描边，且关键矿石轮廓可区分', () => {
  for (const name of ['goldSmall', 'goldMedium', 'goldLarge', 'goldHuge', 'rockSmall', 'rockLarge', 'ruby', 'diamond', 'bag', 'tnt']) {
    const def = Art.SPRITE_DATA[name];
    const colors = [...new Set(def.rows.join('').split('').filter((c) => c !== '.' && c !== ' '))];
    assert.ok(colors.length >= 5, `${name} 至少应有明暗层次`);
    assert.ok(Object.keys(def.palette).length <= 16, `${name} 调色板应保持克制`);
    assert.ok(def.palette.K, `${name} 应有深色描边`);
  }
  const widths = ['goldSmall', 'goldMedium', 'goldLarge', 'goldHuge'].map((name) => Art.normalizeRows(Art.SPRITE_DATA[name].rows)[0].length);
  for (let i = 1; i < widths.length; i++) assert.ok(widths[i] > widths[i - 1], '金块应从小到大可辨');
});

test('像素字体字形尺寸正确，支持计分所需字符', () => {
  for (const [char, rows] of Object.entries(Art.GLYPHS)) {
    assert.ok(rows.length >= 7, `${char} 字形高度不足`);
    const w = rows[0].length;
    for (const row of rows) {
      assert.equal(row.length, w, `${char} 字形各行等宽`);
      assert.match(row, /^[01]+$/);
    }
  }
  for (const ch of '0123456789+-$!?') assert.ok(Art.GLYPHS[ch], `缺少字形 ${ch}`);
  assert.equal(Art.measurePixelText('+$160') > 0, true);
  assert.equal(Art.measurePixelText(''), 0);
});

test('云朵由程序化像素网格生成，包含白色高光与浅蓝底部阴影', () => {
  for (const [name, def] of Object.entries(Art.CLOUD_DATA)) {
    const chars = new Set(def.rows.join(''));
    assert.ok(chars.has('W') && chars.has('L') && chars.has('S'), `${name} 缺少云的三层色调`);
    assert.ok(!chars.has('#') && !chars.has('X'), `${name} 含未定义字符`);
    assert.ok(def.palette.W.toLowerCase() === '#ffffff' || name === 'far' || name === 'wisp', `${name} 主体应为白色或受天光影响的亮白`);
    const width = def.rows[0].length;
    assert.ok(width >= 20, `${name} 太小`);
  }
  assert.ok(Art.CLOUD_DATA.big.rows.length >= 20);
});

test('矿工像素网格：尺寸固定，包含头盔、头灯、红衣、牛仔蓝、皮靴与胡须等层次', () => {
  const grid = Art.buildMinerGrid();
  assert.equal(grid.width, 47);
  assert.equal(grid.height, 42);
  const counts = {};
  for (const ch of grid.cells) if (ch) counts[ch] = (counts[ch] || 0) + 1;
  for (const ch of ['K', 'H', 'Y', 'G', 'S', 'B', 'R', 'D', 'C', 'T', 'F']) {
    assert.ok((counts[ch] || 0) > 0, `矿工缺少颜色层 ${ch}`);
  }
  assert.ok(counts.B > 60, '大胡子应有足够像素');
  assert.ok(counts.H + counts.Y > 80, '安全帽应有足够像素');
  assert.ok((counts.T || 0) + (counts.o || 0) + (counts.t || 0) > 8, '靴子应有足够像素');
  // 最下方两行是鞋底；最上方是安全帽，不应有空顶
  assert.ok(grid.cells.slice(0, 47).some(Boolean));
  assert.ok(grid.cells.slice(-94).some((ch) => ch === 'T' || ch === 'o' || ch === 'K'));
});

test('像素网格基础绘图 API 可链式调用并裁掉越界像素', () => {
  const g = new Art.PixelGrid(8, 8);
  g.rect(-2, -2, 12, 12, 'X').set(3, 3, 'Y');
  assert.equal(g.width, 8);
  assert.equal(g.height, 8);
  assert.equal(g.cells.filter(Boolean).length, 64);
  assert.equal(g.get(3, 3), 'Y');
  g.ellipse(4, 4, 10, 10, 'Z');
  assert.equal(g.get(3, 3), 'Z');
  g.outline('K', true);
  const rows = g.toRows();
  assert.equal(rows.length, 8);
  assert.equal(rows[0].length, 8);
});
