/*
 * 云端金矿 · 像素美术工坊
 * 所有画面素材都用代码生成：手绘字符画 + 像素几何，不加载任何外部图片。
 * 逻辑分辨率固定 480 × 270，一逻辑像素对应一个色块。
 */
(function (root, factory) {
  const api = factory(root.CloudGold || {});
  root.CloudGold = Object.assign(root.CloudGold || {}, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CG) {
  'use strict';

  const TAU = Math.PI * 2;

  /* ==================================================================== */
  /* 1. 字符画素材（ASCII → 像素图）                                      */
  /* ==================================================================== */

  const GOLD_PALETTE = {
    K: '#4b241c', N: '#d47a17', D: '#b45b12', d: '#cf7115',
    M: '#f2a11b', L: '#ffd33f', H: '#fff3a4', W: '#fffbe0',
  };
  const ROCK_PALETTE = {
    K: '#22243a', N: '#646e87', D: '#3c4159', d: '#4c536b',
    M: '#6d7891', L: '#96a3b9', H: '#cbd7e6', W: '#f0f6fb',
  };

  const SPRITE_DATA = {
    goldSmall: {
      palette: GOLD_PALETTE,
      rows: [
        '.....KKKKK.....',
        '...KKLLLLLKK...',
        '..KLLHHLLLMMK..',
        '.KLLHHLLLLMMMK.',
        '.KLHLLLLLMMMMK.',
        'KLLLLLLMMMMMMDK',
        'KMMLLLLMMMMMDDK',
        'KMMMMLMMMMMMDDK',
        '.KMMMMMMMMDDDK.',
        '..KKDDDDDDDKK..',
        '....KKKKKKK....',
      ],
    },
    goldMedium: {
      palette: GOLD_PALETTE,
      rows: [
        '.......KKKKKKK.......',
        '.....KKLLLLLLLKK.....',
        '...KKLLHHHLLLLMMMKK..',
        '..KLLLHHHLLLLLMMMMMK.',
        '.KLLLLHHLLLLLLMMMMMMK',
        '.KLLLLLLLLLLMMMMMMMMK',
        'KMMLLLLLLLMMMMMMMMMMDK',
        'KMMMMLLMMMMMMMMMMMMDDK',
        'KMMMMMMMMMMMMMMMMMDDDK',
        'KMMMMMMMMMMMMMMMMDDDDK',
        '.KMMMMMMMMMMMMMMDDDDK.',
        '.KDDMMMMMMMMMMDDDDDDK.',
        '..KKDDDDDDDDDDDDDDKK..',
        '....KKDDDDDDDDDDKK....',
        '......KKKKKKKKKK......',
      ],
    },
    goldLarge: {
      palette: GOLD_PALETTE,
      rows: [
        '..........KKKKKKKKK..........',
        '.......KKKLLLLLLLLLKKK.......',
        '.....KKLLLHHHLLLLLLMMMKK.....',
        '...KKLLLLHHHHLLLLLMMMMMMKK...',
        '..KLLLLLLHHHLLLLLLMMMMMMMMK..',
        '.KLLLLLLLLLLLLLLLMMMMMMMMMMK.',
        '.KLLLLLLLLLLLLLMMMMMMMMMMMMK.',
        'KMMLLLLLLLLLMMMMMMMMMMMMMMMMK',
        'KMMMMMLLLLMMMMMMMMMMMMMMMMMMK',
        'KMMMMMMMMMMLMMMMMMMMMMMMMMMMK',
        'KMMMMMMMMMMMMMMMMMMMMMMMMMDDK',
        'KMMMMMMMMMMMMMMMMMMMMMMMMDDDK',
        'KMMMMMMMMMMMMMMMMMMMMMMMDDDDK',
        '.KMMMMMMMMMMMMMMMMMMMMMDDDDDK',
        '.KDDMMMMMMMMMMMMMMMMMDDDDDDDK',
        '..KDDDMMMMMMMMMMMMDDDDDDDDK..',
        '...KKDDDDDDDDDDDDDDDDDDDKK...',
        '.....KKDDDDDDDDDDDDDDDKK.....',
        '.......KKKDDDDDDDDDKKK.......',
        '..........KKKKKKKKK..........',
      ],
    },
    goldHuge: {
      palette: GOLD_PALETTE,
      rows: [
        '.............KKKKKKKKKKK.............',
        '.........KKKKLLLLLLLLLLLKKKK.........',
        '.......KKLLLLLHHHHLLLLLLLLMKKK.......',
        '.....KKLLLLLLLHHHLLLLLLLLMMMMMKK.....',
        '...KKLLLLLLLLLLHLLLLLLLLLMMMMMMMKK...',
        '..KLLLLLLLLLLLLLLLLLLLLLMMMMMMMMMMK..',
        '.KLLLLLLLLLLLLLLLLLLLLMMMMMMMMMMMMMK.',
        '.KLLLLLLLLLLLLLLLLLLMMMMMMMMMMMMMMMK.',
        'KMMLLLLLLLLLLLLLLLMMMMMMMMMMMMMMMMMMK',
        'KMMMMMLLLLLLLLLLMMMMMMMMMMMMMMMMMMMMK',
        'KMMMMMMMMLLLLLLMMMMMMMMMMMMMMMMMMMMMK',
        'KMMMMMMMMMMMMMMMMMMLMMMMMMMMMMMMMMMMK',
        'KMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMK',
        'KMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMDK',
        'KMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMDDK',
        'KMMMMMMDMMMMMMMMMMMMMMMMMMMMMMMMMMDDK',
        'KMMMMMMMDDMMMMMMMMMMMMMMMMMMMMMMDDDDK',
        '.KMMMMMMMDDDMMMMMMMMMMMMMMMMMMMDDDDK.',
        '.KMMMMMMMMDDDDMMMMMMMMMMMMMMMMDDDDDK.',
        '..KMMMMMMMMDDDDDMMMMMMMMMMMMMDDDDDK..',
        '...KKMMMMMMMDDDDDDMMMMMMMMMDDDDDKK...',
        '.....KKMMMMMMDDDDDDDMMMMMDDDDDDKK.....',
        '.......KKKDDMMMMDDDDMMDDDDDDKKK.......',
        '..........KKKDDDDDDDDDDDKKK..........',
        '.............KKKKKKKKKKK.............',
      ],
    },
    rockSmall: {
      palette: ROCK_PALETTE,
      rows: [
        '......KKKKKK......',
        '....KKLLLLLLKK....',
        '...KLLHHLLLLMMK...',
        '..KLLHLLLLLMMMK...',
        '.KLLLLLLLLMMMMDK..',
        '.KLLLLLMMMMMMMDK..',
        'KMMMMLMMMMMMMMDDK.',
        'KMMMMMMMMMMMMDDDK.',
        'KMMMMMMMDDDDDDDDK.',
        '.KDDMMDDDDDDDDDDK.',
        '..KDDDDDDDDDDDDK..',
        '...KKDDDDDDDDKK...',
        '.....KKKKKKKK.....',
      ],
    },
    rockLarge: {
      palette: ROCK_PALETTE,
      rows: [
        '............KKKKKKKKK............',
        '.........KKKLLHHHLLLLKKK.........',
        '......KKKLLLHHHHLLLLLMMMKK.......',
        '.....KLLLLLHHHLLLLLLMMMMMMK......',
        '...KKLLLLLLLLLLLLLLLMMMMMMMMK....',
        '..KLLLLLLLLLLLLLMMMMMMMMMMMMMK...',
        '..KLLLLLLLLLMMMMMMMMMMMMMMMMMK...',
        '.KLLLLLLLLLMMMMMMMMMMMMMMMMMMMK..',
        '.KMMMMLLLLMMMMMMMMMMMMMMMMMMMMMK.',
        'KMMMMMMMMMMMMMMMMMMMMMMMMMMMMMDK.',
        'KMMMMMMMDMMMMMMMDMMMMMMMMMMMMMDDK.',
        'KMMMMMMMDDMMMMMMDDMMMMMMMMMMMMDDK.',
        'KMMMMMMDDDDMMMMDDDDMMMMMMMMMMDDDK.',
        'KDDMMMMDDDDDDMDDDDDDMMMMMMMMDDDDK.',
        'KDDDMMMDDDDDDDDDDDDDDMMMMMDDDDDDK.',
        '.KDDDDDDDDDDDDDDDDDDDDDDDDDDDDDK..',
        '.KDDDDDDDDDDDDDDDDDDDDDDDDDDDDK...',
        '..KKDDDDDDDDDDDDDDDDDDDDDDDDKK....',
        '....KKDDDDDDDDDDDDDDDDDDDDKK......',
        '......KKKDDDDDDDDDDDDDDKKK........',
        '.........KKKDDDDDDDDKKK...........',
        '............KKKKKKKKK.............',
      ],
    },
    ruby: {
      palette: {
        K: '#45142b', D: '#8e1938', d: '#b7213e', M: '#e22d48',
        L: '#ff5964', H: '#ffb1a2', W: '#fff3dc',
      },
      rows: [
        '.....KKKKK.....',
        '...KKHHLLLKK...',
        '..KHHWLLLLMDK..',
        '.KHHWLLLLMMMDK.',
        'KHHWLLLLMMMMDDK',
        'KLLHLLLMMMMMDDK',
        'KLLLLLMMMMMMDDK',
        'KDLLLLMMMMMDDDK',
        '.KDDLLMMMMDDDK.',
        '.KDDDMMMMDDDDK.',
        '..KDDDDDDDDDK..',
        '...KKDDDDDKK...',
        '.....KKKKK.....',
      ],
    },
    diamond: {
      palette: {
        K: '#112a55', D: '#13689c', d: '#1a8bc2', M: '#22afe2',
        L: '#55d9f8', H: '#adf6ff', W: '#ffffff', B: '#e2fbff',
      },
      rows: [
        '.......KKK.......',
        '....KHHHWWLLK....',
        '...KHHHWWWLLLK...',
        '..KHHHWWLLLLMMK..',
        '.KHHWWLLLLLMMMDK.',
        'KHWWLLLLMMMMMDDDK',
        'KWWLLLLLMMMMMDDDK',
        'KKKKKKKKKKKKKKKKK',
        '.KLLLLLMMMMMDDDK.',
        '..KLLLLMMMMMDDK..',
        '...KLLLMMMMDDK...',
        '....KLLLMMMDK....',
        '.....KLLMMDK.....',
        '......KMMDK......',
        '.......KDK.......',
        '........K........',
      ],
    },
    bag: {
      palette: {
        K: '#352238', D: '#765035', d: '#89613f', M: '#a77a4b',
        L: '#cda061', H: '#edcd8a', R: '#ffd866', F: '#c8923d', W: '#fff3bd',
      },
      rows: [
        '.......KKKKK.......',
        '......KLLHLLK......',
        '.....KLLHLLMLK.....',
        '....KKRRRRRRRKK....',
        '....KRRRRRRRRRK....',
        '.....KKKKKKKKK.....',
        '...KLLLLLLLLLMMK...',
        '..KHHLLLLLLLLMMMK..',
        '.KHHLLLLLLLLLLMMMK.',
        'KHHLLLLLLLLLLMMMMDK',
        'KHHLLLLLLLLLMMMMMDK',
        'KHLLLLLLLLLLMMMMMDK',
        'KHLLLLLLLLLMMMMMMDK',
        'KLLLLLLLLLLMMMMMMDK',
        'KLLLLLLLLLMMMMMMDDK',
        'KLLLLLLLLMMMMMDDDDK',
        'KLLLLLLLMMMMMMDDDDK',
        '.KHHLLLLLLLMMMDDDK.',
        '..KHHLLLLLMMDDDDK..',
        '...KHHLLLMMDDDDK...',
        '.....KKKKKKKKK.....',
      ],
    },
    tnt: {
      palette: {
        K: '#332035', D: '#8a2035', d: '#b4283c', M: '#df3743',
        L: '#ff5c4d', H: '#ffb08a', W: '#fff1c2', w: '#e7d19a',
        F: '#e0a23c', f: '#a86427', C: '#75efff', Y: '#ffe65e', O: '#ff9f3f',
      },
      rows: [
        '..............Y.Y..',
        '.............YCCY..',
        '..............CC...',
        '.............KFFK..',
        '............KFFK...',
        '..KKKKKKKKKKKFFKK..',
        '.KHHLLLKKHHLLKKMKK.',
        '.KHLLMMKKHLLMKKMDK.',
        '.KLLMMMKKLLMMKKMDK.',
        '.KWWWWWWWWWWWWWWwK.',
        '.KWwwwwwwwwwwwwwWK.',
        '.KWWWWWWWWWWWWWWwK.',
        '.KWWwwwwwwwwwwwwWK.',
        '.KLLMMMKKLLMMKKMDK.',
        '.KLLMMMKKLLMMKKMDK.',
        '.KMMMMDKKMMMDDKKDDK',
        '.KDDDDDKKDDDDDKKDDK',
        '..KKKKKKKKKKKKKKKK.',
      ],
    },
  };

  const MICRO_FONT = {
    T: ['111', '010', '010', '010', '010'],
    N: ['101', '111', '111', '111', '101'],
  };

  const GLYPHS = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
    '.': ['00000', '00000', '00000', '00000', '00000', '00110', '00110'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  };

  function normalizeRows(rows) {
    const width = Math.max(...rows.map((r) => r.length));
    return rows.map((row) => {
      if (row.length >= width) return row;
      const missing = width - row.length;
      const left = Math.floor(missing / 2);
      return '.'.repeat(left) + row + '.'.repeat(missing - left);
    });
  }

  /* ==================================================================== */
  /* 2. 像素网格（用于矿工、云朵等需要程序化绘制的精灵）                  */
  /* ==================================================================== */

  class PixelGrid {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.cells = new Array(width * height).fill(null);
    }
    set(x, y, ch) {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return this;
      this.cells[y * this.width + x] = ch;
      return this;
    }
    get(x, y) {
      if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
      return this.cells[y * this.width + x];
    }
    rect(x, y, w, h, ch) {
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) this.set(xx, yy, ch);
      }
      return this;
    }
    ellipse(cx, cy, rx, ry, ch, x0 = 0, y0 = 0, x1 = this.width - 1, y1 = this.height - 1) {
      for (let y = Math.max(0, y0); y <= Math.min(this.height - 1, y1); y++) {
        for (let x = Math.max(0, x0); x <= Math.min(this.width - 1, x1); x++) {
          const dx = (x + 0.5 - cx) / rx;
          const dy = (y + 0.5 - cy) / ry;
          if (dx * dx + dy * dy <= 1) this.set(x, y, ch);
        }
      }
      return this;
    }
    /** Bresenham 方块线，thick 为线宽（像素）。 */
    line(x0, y0, x1, y1, ch, thick = 1) {
      let x = Math.round(x0);
      let y = Math.round(y0);
      const tx = Math.round(x1);
      const ty = Math.round(y1);
      const dx = Math.abs(tx - x);
      const dy = Math.abs(ty - y);
      const sx = x < tx ? 1 : -1;
      const sy = y < ty ? 1 : -1;
      let err = dx - dy;
      const off = -Math.floor(thick / 2);
      for (let guard = 0; guard < 2000; guard++) {
        for (let iy = 0; iy < thick; iy++) {
          for (let ix = 0; ix < thick; ix++) this.set(x + off + ix, y + off + iy, ch);
        }
        if (x === tx && y === ty) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x += sx; }
        if (e2 < dx) { err += dx; y += sy; }
      }
      return this;
    }
    /** 以中心线绘制粗线（更适合圆角肢体）。 */
    stroke(x0, y0, x1, y1, radius, ch) {
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = Math.round(x0 + (x1 - x0) * t);
        const cy = Math.round(y0 + (y1 - y0) * t);
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx * dx + dy * dy <= radius * radius + radius * 0.6) this.set(cx + dx, cy + dy, ch);
          }
        }
      }
      return this;
    }
    outline(ch, diagonal = false) {
      const copy = this.cells.slice();
      const at = (x, y) => (x >= 0 && y >= 0 && x < this.width && y < this.height ? copy[y * this.width + x] : null);
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          if (at(x, y)) continue;
          let edge = at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1);
          if (!edge && diagonal) edge = at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1);
          if (edge) this.cells[y * this.width + x] = ch;
        }
      }
      return this;
    }
    toRows() {
      const rows = [];
      for (let y = 0; y < this.height; y++) {
        let row = '';
        for (let x = 0; x < this.width; x++) row += this.cells[y * this.width + x] || '.';
        rows.push(row);
      }
      return rows;
    }
    toCanvas(palette) {
      const canvas = document.createElement('canvas');
      canvas.width = this.width;
      canvas.height = this.height;
      const ctx = canvas.getContext('2d');
      for (let y = 0; y < this.height; y++) {
        for (let x = 0; x < this.width; x++) {
          const ch = this.cells[y * this.width + x];
          if (!ch) continue;
          const color = palette[ch];
          if (!color) continue;
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 1, 1);
        }
      }
      return canvas;
    }
  }

  /* ==================================================================== */
  /* 3. 矿工「老金」：一像素一像素搭出来的角色                            */
  /* ==================================================================== */

  const MINER_WIDTH = 47;
  const MINER_HEIGHT = 42;
  const MINER_PALETTE = {
    K: '#2b2035', // 深色描边
    Y: '#ffe36b', H: '#ffd13b', h: '#e69824', g: '#b86b1b', // 安全帽
    l: '#8c5a24', G: '#fffbd0', L: '#fff29b', W: '#ffffff', // 头灯
    S: '#ffd0a4', s: '#efac7f', n: '#dc8868', B: '#fff3dd', b: '#d8bda0', w: '#fffdf2', // 皮肤 / 胡须
    E: '#2b2035', e: '#fff8ea', // 眼睛
    R: '#e94d3d', r: '#b7313c', p: '#ff7860', // 红衬衫
    D: '#3578d3', d: '#2350a0', C: '#6eb0f6', c: '#245da8', // 牛仔背带裤
    T: '#74432d', t: '#a46743', o: '#3b242e', // 皮靴
    F: '#ffd447', f: '#d98a1c', // 扣子
  };

  /** 老金的层级顺序：后画的覆盖先画的。 */
  function buildMinerGrid() {
    const g = new PixelGrid(MINER_WIDTH, MINER_HEIGHT);

    // ---- 腿和靴子 ----
    // 左腿（画面左侧，稍微外撇）
    g.rect(11, 35, 10, 8, 'K');
    g.rect(12, 35, 8, 6, 'D');
    g.rect(13, 35, 2, 5, 'C');
    g.rect(18, 35, 2, 6, 'd');
    g.rect(10, 39, 12, 3, 'T');
    g.rect(10, 38, 11, 1, 'K');
    g.rect(12, 39, 5, 1, 't');
    g.rect(9, 41, 14, 1, 'K').rect(10, 40, 11, 1, 'o');
    // 右腿（向前迈半步）
    g.rect(21, 35, 10, 8, 'K');
    g.rect(22, 35, 8, 6, 'D');
    g.rect(23, 35, 2, 5, 'C');
    g.rect(28, 35, 2, 6, 'd');
    g.rect(21, 39, 13, 3, 'T');
    g.rect(21, 38, 12, 1, 'K');
    g.rect(23, 39, 5, 1, 't');
    g.rect(20, 41, 16, 1, 'K').rect(22, 40, 12, 1, 'o');

    // ---- 身体：圆滚滚的红衬衫 ----
    g.ellipse(20, 33.5, 13.5, 8.2, 'K', 3, 26, 40, 41);
    g.ellipse(20, 33.5, 12.2, 7.1, 'R', 4, 26, 39, 40);
    g.ellipse(16.5, 30.8, 7, 3.4, 'p', 6, 26, 30, 36);
    g.ellipse(28.5, 35.2, 4.2, 3.8, 'r', 21, 30, 35, 40);
    // 背带裤前片
    g.rect(13, 30, 15, 10, 'K');
    g.rect(14, 30, 13, 9, 'D');
    g.rect(15, 31, 3, 8, 'C');
    g.rect(24, 31, 2, 7, 'c');
    g.rect(16, 34, 8, 4, 'd');
    g.rect(17, 34, 6, 3, 'D');
    // 背带
    g.rect(13, 27, 4, 4, 'K'); g.rect(14, 27, 2, 4, 'D');
    g.rect(24, 27, 4, 4, 'K'); g.rect(25, 27, 2, 4, 'D');
    // 金色扣子
    g.rect(13, 30, 3, 3, 'K'); g.rect(14, 30, 2, 2, 'F');
    g.rect(24, 30, 3, 3, 'K'); g.rect(25, 30, 2, 2, 'F');

    // ---- 左手：叉腰 ----
    g.stroke(10, 30, 5, 33, 4, 'K');
    g.stroke(10, 30, 6, 33, 2, 'R');
    g.stroke(5, 33, 9, 37, 4, 'K');
    g.stroke(6, 34, 9, 37, 2, 'R');
    g.ellipse(9.5, 37.2, 3.2, 2.6, 'K');
    g.ellipse(9.5, 37.0, 2.2, 1.8, 'S');
    g.set(9, 37, 's');

    // ---- 右臂：伸向绞盘，稳稳握住摇柄 ----
    g.stroke(29, 31, 35, 34, 4.8, 'K');
    g.stroke(29, 31, 35, 34, 3.3, 'R');
    g.stroke(31, 30, 34, 32, 1.6, 'p');
    g.stroke(35, 34, 42, 32, 4.3, 'K');
    g.stroke(35, 34, 42, 32, 2.9, 'R');
    g.stroke(35, 33, 40, 31.5, 1.1, 'p');
    // 手套
    g.ellipse(42.4, 31.8, 4.0, 3.5, 'K');
    g.ellipse(42.2, 31.6, 3.0, 2.6, 'S');
    g.set(41, 31, 's'); g.set(42, 30, 's');
    g.line(40, 29, 44, 29, 'K');
    g.line(44, 29, 45, 31, 'K');
    g.set(43, 30, 'w'); g.set(44, 31, 'w');

    // ---- 围巾 / 红领巾（系在脖子，尾端随风飘）----
    g.line(28, 26, 34, 28, 'K', 4);
    g.line(28, 26, 34, 28, 'r', 2);
    g.ellipse(31, 28.4, 3.8, 2.6, 'K');
    g.ellipse(30.7, 28.2, 2.8, 1.7, 'R');
    g.line(34, 28, 38, 30, 'K', 3);
    g.line(34, 28, 37, 29, 'R', 2);
    g.set(37, 31, 'K');
    g.set(37, 30, 'r');

    // ---- 后脑与耳朵 ----
    g.ellipse(15.2, 18.5, 3.0, 3.4, 'K');
    g.ellipse(15.2, 18.5, 2.1, 2.5, 'S');
    g.set(15, 19, 's');

    // ---- 大胡子（先画底轮廓和阴影）----
    g.ellipse(21.5, 22.6, 11.0, 8.6, 'K', 8, 13, 35, 31);
    g.ellipse(21.5, 22.2, 9.8, 7.4, 'B', 9, 13, 34, 30);
    // 胡须底部的层次和阴影
    g.ellipse(23.8, 25.2, 6.8, 4.0, 'b', 15, 21, 33, 31);
    g.ellipse(22.2, 23.8, 8.2, 4.8, 'B', 12, 18, 31, 30);
    // 胡须纹理
    g.line(16, 24, 18, 27, 'b'); g.line(21, 25, 21, 28, 'b');
    g.line(26, 25, 25, 28, 'b'); g.line(29, 24, 28, 26, 'b');
    g.line(14, 22, 16, 23, 'w', 2); g.line(24, 20, 29, 21, 'w', 2);

    // ---- 脸 ----
    g.ellipse(22.5, 16.9, 8.9, 8.1, 'K');
    g.ellipse(22.5, 16.9, 7.8, 7.0, 'S');
    // 脸颊阴影、腮红
    g.ellipse(25.8, 19.0, 4.0, 3.2, 's');
    g.ellipse(23.2, 16.4, 6.0, 5.0, 'S');
    g.ellipse(25.8, 18.5, 2.0, 1.2, 'n');
    // 鬓角
    g.rect(15, 13, 2, 5, 'B').set(16, 17, 'b');
    // 粗眉毛 + 眼睛：坚定地看向矿脉
    g.line(23, 12, 27, 12, 'B', 2);
    g.line(24, 13, 27, 13, 'b', 1);
    g.rect(24, 14, 3, 3, 'E');
    g.set(26, 14, 'e');
    g.rect(25, 15, 1, 1, 'e');
    // 鼻子
    g.ellipse(29.5, 17.3, 2.6, 2.3, 'K');
    g.ellipse(29.3, 17.1, 1.9, 1.6, 'S');
    g.set(30, 17, 's');
    // 上唇被胡子遮住，微微上扬的嘴角
    g.set(27, 21, 'K'); g.set(28, 21, 'n');

    // ---- 大八字胡：左右两撇 ----
    g.ellipse(18.2, 20.6, 6.8, 3.4, 'K');
    g.ellipse(18.2, 20.3, 5.9, 2.6, 'B');
    g.ellipse(18.4, 19.8, 4.8, 1.4, 'w');
    g.ellipse(27.6, 20.6, 5.2, 3.1, 'K');
    g.ellipse(27.6, 20.3, 4.3, 2.3, 'B');
    g.ellipse(27.8, 19.6, 3.2, 1.2, 'w');
    g.line(23, 21, 23, 22, 'K');
    g.line(23, 19, 24, 20, 'b');

    // ---- 安全帽：大圆顶 + 宽帽檐 ----
    g.ellipse(21.5, 9.0, 13.6, 9.2, 'K', 2, 0, 39, 15);
    g.ellipse(21.5, 8.6, 12.4, 8.1, 'H', 3, 0, 38, 15);
    // 高光弧
    g.ellipse(18.2, 6.1, 8.4, 4.6, 'Y', 9, 0, 30, 12);
    g.ellipse(15.8, 4.5, 4.7, 2.0, 'Y', 9, 1, 29, 8);
    g.line(12, 9, 14, 6, 'W', 1); g.line(15, 5, 17, 4, 'W', 1);
    // 右侧暗部
    g.ellipse(31.2, 10.3, 3.1, 4.6, 'h', 26, 5, 34, 14);
    g.ellipse(33.0, 11.5, 1.5, 2.3, 'g', 29, 7, 34, 14);
    // 帽檐
    g.rect(5, 11, 33, 3, 'K');
    g.rect(6, 11, 31, 2, 'H');
    g.rect(7, 11, 21, 1, 'Y');
    g.set(6, 11, null); g.set(37, 11, null);
    // 帽檐下的阴影压住额头
    g.rect(14, 14, 15, 1, 's');

    // ---- 矿灯：头盔正前方的圆灯 ----
    g.ellipse(23.0, 6.0, 4.5, 4.5, 'K');
    g.ellipse(23.0, 6.0, 3.5, 3.5, 'l');
    g.ellipse(23.0, 6.0, 2.6, 2.6, 'G');
    g.rect(21, 3, 2, 1, 'h');
    g.rect(21, 4, 2, 2, 'W');
    g.set(25, 7, 'L'); g.set(21, 8, 'L');
    // 灯周围一点暖光
    g.set(19, 3, 'Y'); g.set(28, 4, 'Y'); g.set(17, 7, 'Y');

    return g;
  }

  /* ==================================================================== */
  /* 4. 云朵：椭圆并集 + 底部渐变，生成 4 种像素云                        */
  /* ==================================================================== */

  function makeCloudGrid(width, height, parts) {
    const g = new PixelGrid(width, height);
    const inside = (x, y) => {
      for (const [cx, cy, rx, ry] of parts) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) return true;
      }
      return false;
    };
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!inside(x, y)) continue;
        let ch = 'W';
        // 底部/右下边缘用浅蓝描出体积感
        if (!inside(x, y + 2) || !inside(x + 1, y + 1)) ch = 'S';
        else if (!inside(x, y + 1) || (!inside(x, y + 3) && !inside(x - 1, y + 2))) ch = 'L';
        else if (!inside(x + 1, y) || !inside(x + 2, y + 1)) ch = 'L';
        // 顶部亮面保留纯白
        if (inside(x, y + 3) && inside(x - 1, y + 1) && inside(x + 1, y + 1) && inside(x, y - 1)) ch = 'W';
        g.set(x, y, ch);
      }
    }
    return g.toRows();
  }

  const CLOUD_DATA = {
    big: {
      rows: makeCloudGrid(62, 24, [
        [12, 16, 9, 5.5], [23, 12, 10.5, 8.5], [36, 10, 11.5, 9], [48, 15, 9.5, 6], [31, 17, 23, 5.2],
      ]),
      palette: { W: '#ffffff', L: '#eaf8ff', S: '#bfe5fa' },
    },
    medium: {
      rows: makeCloudGrid(44, 18, [
        [9, 12, 7, 4.5], [18, 8.5, 8.5, 6.5], [28, 8, 8, 6], [35, 12, 6.5, 4.2], [21, 12.5, 16, 4.2],
      ]),
      palette: { W: '#ffffff', L: '#e9f8ff', S: '#b9e2f9' },
    },
    small: {
      rows: makeCloudGrid(30, 13, [
        [8, 8, 6, 3.8], [15.5, 6, 7.2, 5], [22.5, 8, 5.3, 3.8], [15, 9.3, 12, 2.5],
      ]),
      palette: { W: '#ffffff', L: '#effaff', S: '#c4e8fb' },
    },
    wisp: {
      rows: makeCloudGrid(24, 9, [
        [6, 6, 5, 2.5], [13, 4.5, 6.5, 3.6], [19, 6, 4, 2.4], [12, 6.5, 10, 1.8],
      ]),
      palette: { W: '#f4fcff', L: '#dcf3ff', S: '#b7e2f8' },
    },
    far: {
      rows: makeCloudGrid(36, 11, [
        [8, 7, 7, 3], [17, 5, 7.5, 4.6], [26, 7, 7, 3], [18, 7.5, 15, 2.3],
      ]),
      palette: { W: '#e4f6ff', L: '#cdeeff', S: '#a9dcf7' },
    },
  };

  /* ==================================================================== */
  /* 5. 构建浏览器精灵缓存                                                */
  /* ==================================================================== */

  function rowsToCanvas(rows, palette) {
    const normalized = normalizeRows(rows);
    const width = normalized[0].length;
    const height = normalized.length;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const ch = normalized[y][x];
        if (ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return canvas;
  }

  function stampMicroText(ctx, text, x, y, color) {
    let cursor = x;
    for (const letter of text) {
      const glyph = MICRO_FONT[letter];
      if (glyph) {
        ctx.fillStyle = color;
        for (let gy = 0; gy < glyph.length; gy++) {
          for (let gx = 0; gx < glyph[gy].length; gx++) {
            if (glyph[gy][gx] === '1') ctx.fillRect(cursor + gx, y + gy, 1, 1);
          }
        }
        cursor += (glyph[0]?.length || 3) + 1;
      } else cursor += 2;
    }
  }

  function stampGlyph(ctx, glyph, x, y, color) {
    ctx.fillStyle = color;
    for (let gy = 0; gy < glyph.length; gy++) {
      for (let gx = 0; gx < glyph[gy].length; gx++) {
        if (glyph[gy][gx] === '1') ctx.fillRect(x + gx, y + gy, 1, 1);
      }
    }
  }

  const sprites = {};

  function buildSprites() {
    if (typeof document === 'undefined') return sprites;
    for (const [name, def] of Object.entries(SPRITE_DATA)) {
      sprites[name] = rowsToCanvas(def.rows, def.palette);
    }

    // 神秘袋上的像素问号
    if (sprites.bag) {
      const bagCtx = sprites.bag.getContext('2d');
      const glyph = GLYPHS['?'];
      const gw = glyph[0].length;
      const gx = Math.round((sprites.bag.width - gw) / 2);
      stampGlyph(bagCtx, glyph, gx + 1, 11, '#ffebad');
      stampGlyph(bagCtx, glyph, gx, 10, '#5a332b');
    }

    // 炸药上的 TNT 字样
    if (sprites.tnt) {
      const tntCtx = sprites.tnt.getContext('2d');
      const labelWidth = 11;
      const tx = Math.round((sprites.tnt.width - labelWidth) / 2);
      stampMicroText(tntCtx, 'TNT', tx, 9, '#47212e');
    }

    // 云朵
    for (const [name, def] of Object.entries(CLOUD_DATA)) {
      sprites['cloud_' + name] = rowsToCanvas(def.rows, def.palette);
    }

    // 矿工
    sprites.miner = buildMinerGrid().toCanvas(MINER_PALETTE);
    return sprites;
  }

  if (typeof document !== 'undefined') buildSprites();

  /* ==================================================================== */
  /* 6. 通用像素绘制工具                                                  */
  /* ==================================================================== */

  function drawSprite(ctx, name, x, y, flip = false) {
    const sprite = sprites[name];
    if (!sprite) return;
    x = Math.round(x);
    y = Math.round(y);
    if (!flip) {
      ctx.drawImage(sprite, x, y);
      return;
    }
    ctx.save();
    ctx.translate(x + sprite.width, y);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, 0, 0);
    ctx.restore();
  }

  /** 用 5×7 像素字体绘制带描边的文字，居中于 (x, y)。 */
  function drawPixelText(ctx, text, x, y, color, outline = '#2b2035') {
    text = String(text).toUpperCase();
    const widths = [];
    let total = 0;
    for (const ch of text) {
      const glyph = GLYPHS[ch] || GLYPHS[' '];
      const w = glyph[0].length;
      widths.push(w);
      total += w + 1;
    }
    total -= 1;
    const startX = Math.round(x - total / 2);
    const draw = (ox, oy, fill) => {
      let cursor = startX + ox;
      for (let i = 0; i < text.length; i++) {
        const glyph = GLYPHS[text[i]] || GLYPHS[' '];
        const w = glyph[0].length;
        ctx.fillStyle = fill;
        for (let gy = 0; gy < glyph.length; gy++) {
          for (let gx = 0; gx < w; gx++) {
            if (glyph[gy][gx] === '1') ctx.fillRect(cursor + gx, Math.round(y) + oy + gy, 1, 1);
          }
        }
        cursor += w + 1;
      }
    };
    if (outline) {
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox || oy) draw(ox, oy, outline);
        }
      }
    }
    draw(0, 0, color);
  }

  function measurePixelText(text) {
    let total = 0;
    for (const ch of String(text).toUpperCase()) {
      const glyph = GLYPHS[ch] || GLYPHS[' '];
      total += glyph[0].length + 1;
    }
    return Math.max(0, total - 1);
  }

  return {
    SPRITE_DATA,
    CLOUD_DATA,
    GLYPHS,
    MICRO_FONT,
    MINER_PALETTE,
    PixelGrid,
    normalizeRows,
    buildMinerGrid,
    makeCloudGrid,
    sprites,
    buildSprites,
    drawSprite,
    drawPixelText,
    measurePixelText,
    stampMicroText,
    stampGlyph,
  };
});
