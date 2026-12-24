/*
 * 云端金矿 · 像素渲染器
 * 负责把引擎状态画到 480 × 270 的画布上：阶梯渐变天空、像素云、远山、
 * 浮空矿场剖面、矿工与绞盘、抓钩、矿石、粒子和像素弹字。
 */
(function (root, factory) {
  const CG = root.CloudGold || {};
  const api = factory(CG);
  root.CloudGold = Object.assign(root.CloudGold || {}, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CG) {
  'use strict';

  const { VIEW } = CG;
  const Art = CG.Art || CG;
  const W = VIEW.width;
  const H = VIEW.height;
  const HORIZON = VIEW.horizon;
  const TAU = Math.PI * 2;
  const MINER_POS = { x: 158, y: 83 };

  const SKY_BANDS = [
    { y: 0, color: '#1687da' },
    { y: 21, color: '#1d96e2' },
    { y: 42, color: '#29a4e9' },
    { y: 63, color: '#3db3ee' },
    { y: 82, color: '#5dc3f2' },
    { y: 99, color: '#86d4f6' },
    { y: 112, color: '#b5e8fb' },
  ];

  const SOIL_BANDS = [
    { y: 150, color: '#8c4f3d', prev: '#9d5d45', amp: 2.2, freq: 0.046, phase: 0.7, light: '#b57657', dark: '#724033' },
    { y: 173, color: '#7b4337', prev: '#8c4f3d', amp: 2.0, freq: 0.056, phase: 2.0, light: '#9e634e', dark: '#623531' },
    { y: 197, color: '#6b3a32', prev: '#7b4337', amp: 2.6, freq: 0.041, phase: 4.1, light: '#8b5345', dark: '#552d30' },
    { y: 221, color: '#5c3030', prev: '#6b3a32', amp: 1.8, freq: 0.06, phase: 1.3, light: '#7a4540', dark: '#48272f' },
    { y: 245, color: '#4d2930', prev: '#5c3030', amp: 1.5, freq: 0.05, phase: 3.2, light: '#673a3a', dark: '#3d212e' },
  ];

  const PARTICLES_BY_KIND = {
    gold: ['#fff8b8', '#ffe05a', '#ffbd32', '#fffce8'],
    gem: ['#ffffff', '#b8fbff', '#65e6ff', '#ffe5ef'],
    rock: ['#d6dce7', '#a9b3c2', '#7e8799', '#f0f3f8'],
    bag: ['#fff1b5', '#ffd455', '#f0a93c', '#fffbe4'],
    tnt: ['#fff5ba', '#ffb13c', '#ff5a3f', '#e84736', '#fffdf0', '#5e3540'],
  };

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function px(ctx, x, y, color, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function fillPixelCircle(ctx, cx, cy, radius, color) {
    ctx.fillStyle = color;
    const r2 = radius * radius;
    const x0 = Math.floor(cx - radius);
    const x1 = Math.ceil(cx + radius);
    const y0 = Math.floor(cy - radius);
    const y1 = Math.ceil(cy + radius);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        if (dx * dx + dy * dy <= r2) ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  /** 在整数像素上画一条粗线，避免 canvas 反锯齿带来的模糊边缘。 */
  function drawPixelLine(ctx, x0, y0, x1, y1, color, thickness = 1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2));
    const offset = Math.floor(thickness / 2);
    ctx.fillStyle = color;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = Math.round(x0 + dx * t) - offset;
      const y = Math.round(y0 + dy * t) - offset;
      ctx.fillRect(x, y, thickness, thickness);
    }
  }

  function strokePixelPath(ctx, points, color, thickness) {
    for (let i = 0; i < points.length - 1; i++) {
      drawPixelLine(ctx, points[i].x, points[i].y, points[i + 1].x, points[i + 1].y, color, thickness);
    }
  }

  function drawTwinkle(ctx, cx, cy, size, color, core = '#ffffff') {
    cx = Math.round(cx);
    cy = Math.round(cy);
    ctx.fillStyle = color;
    ctx.fillRect(cx - size, cy, size * 2 + 1, 1);
    ctx.fillRect(cx, cy - size, 1, size * 2 + 1);
    if (size >= 2) {
      ctx.fillRect(cx - 1, cy - 1, 1, 1);
      ctx.fillRect(cx + 1, cy - 1, 1, 1);
      ctx.fillRect(cx - 1, cy + 1, 1, 1);
      ctx.fillRect(cx + 1, cy + 1, 1, 1);
    }
    ctx.fillStyle = core;
    ctx.fillRect(cx, cy, 1, 1);
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.reducedMotion = typeof window !== 'undefined'
        && typeof window.matchMedia === 'function'
        && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.time = 0;
      this.particles = [];
      this.popups = [];
      this.shake = 0;
      this.shakeDuration = 0.38;
      // 命中顿挫（hit-stop）：钻石被抓到瞬间冻结画面制造“卡一下”的手感
      this.hitstop = 0;
      this.flash = 0; // 全屏白光强度 0~1
      this.flashColor = '#ffffff';

      this.skyCanvas = this._buildSky();
      this.mountainsCanvas = this._buildMountains();
      this.clouds = this._createClouds();
      this.birds = [
        { x: 118, y: 64, speed: 8.5, flap: 0.0 },
        { x: 316, y: 52, speed: 6.2, flap: 0.31 },
      ];
      this.terrainCanvas = null;
      this.level = null;
    }

    /* ------------------------------------------------------------------ */
    /* 关卡资源准备                                                        */
    /* ------------------------------------------------------------------ */

    prepareLevel(level) {
      this.level = level;
      this.terrainCanvas = this._buildTerrain(level);
      this.resetEffects();
    }

    resetEffects() {
      this.particles = [];
      this.popups = [];
      this.shake = 0;
      this.hitstop = 0;
      this.flash = 0;
    }

    /* ------------------------------------------------------------------ */
    /* 静态背景：天空、太阳                                                */
    /* ------------------------------------------------------------------ */

    _buildSky() {
      const canvas = makeCanvas(W, HORIZON);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = SKY_BANDS[0].color;
      ctx.fillRect(0, 0, W, HORIZON);

      for (let i = 1; i < SKY_BANDS.length; i++) {
        const band = SKY_BANDS[i];
        ctx.fillStyle = band.color;
        ctx.fillRect(0, band.y, W, HORIZON - band.y);
        // 两条 2 像素高的棋盘格作为色带之间的像素抖动过渡
        ctx.fillStyle = SKY_BANDS[i - 1].color;
        for (let yy = band.y; yy < Math.min(HORIZON, band.y + 2); yy++) {
          for (let xx = yy % 2; xx < W; xx += 2) ctx.fillRect(xx, yy, 1, 1);
        }
        ctx.fillStyle = band.color;
        for (let xx = (band.y - 1) % 2; xx < W; xx += 2) ctx.fillRect(xx, band.y - 1, 1, 1);
      }

      // ---- 像素太阳 ----
      const sx = 426;
      const sy = 76;
      // 光晕：几圈低透明度暖黄
      ctx.fillStyle = 'rgba(255, 239, 166, 0.10)';
      this._alphaDisk(ctx, sx, sy, 27);
      ctx.fillStyle = 'rgba(255, 236, 142, 0.16)';
      this._alphaDisk(ctx, sx, sy, 22);
      ctx.fillStyle = 'rgba(255, 232, 120, 0.24)';
      this._alphaDisk(ctx, sx, sy, 18);
      // 光芒
      const ray = '#ffe982';
      px(ctx, sx - 32, sy - 1, ray, 6, 2);
      px(ctx, sx + 26, sy - 1, ray, 6, 2);
      px(ctx, sx - 1, sy - 33, ray, 2, 6);
      px(ctx, sx - 1, sy + 27, ray, 2, 6);
      for (const [dx, dy] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) {
        px(ctx, sx + dx - 2, sy + dy - 2, ray, 4, 4);
      }
      // 主体：三层暖黄色阶梯
      fillPixelCircle(ctx, sx, sy, 15, '#ffe27a');
      fillPixelCircle(ctx, sx - 0.4, sy - 0.4, 13.8, '#ffdf5c');
      fillPixelCircle(ctx, sx - 1.4, sy - 1.4, 11.6, '#ffeb8c');
      fillPixelCircle(ctx, sx - 3.4, sy - 3.4, 8.2, '#fff4b5');
      fillPixelCircle(ctx, sx - 4.6, sy - 4.6, 4.9, '#fffbe2');
      // 右侧一点暖橙月牙阴影
      ctx.fillStyle = 'rgba(244, 154, 40, 0.30)';
      for (let y = 0; y < HORIZON; y++) {
        for (let x = 0; x < W; x++) {
          const dx = x + 0.5 - sx;
          const dy = y + 0.5 - sy;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d <= 14.8 && d > 13.2 && dx > 2.6) ctx.fillRect(x, y, 1, 1);
        }
      }
      return canvas;
    }

    _alphaDisk(ctx, cx, cy, radius) {
      const r2 = radius * radius;
      for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y++) {
        for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x++) {
          const dx = x + 0.5 - cx;
          const dy = y + 0.5 - cy;
          if (dx * dx + dy * dy <= r2) ctx.fillRect(x, y, 1, 1);
        }
      }
    }

    /* ------------------------------------------------------------------ */
    /* 分层像素山脉                                                        */
    /* ------------------------------------------------------------------ */

    _buildMountains() {
      const canvas = makeCanvas(W, HORIZON + 1);
      const ctx = canvas.getContext('2d');
      const layers = [
        {
          minAltitude: 5,
          base: '#72c3eb',
          shade: '#5eb2e4',
          snowLit: '#effbff',
          snowShade: '#cdeefc',
          peaks: [
            { x: 28, h: 25, w: 76 },
            { x: 108, h: 38, w: 86 },
            { x: 190, h: 24, w: 64 },
            { x: 314, h: 29, w: 76 },
            { x: 421, h: 36, w: 91 },
            { x: 478, h: 20, w: 60 },
          ],
        },
        {
          minAltitude: 4,
          base: '#4b9dd9',
          shade: '#3a89cd',
          snowLit: '#c7ecfb',
          snowShade: '#9bd9f4',
          peaks: [
            { x: 6, h: 16, w: 80 },
            { x: 88, h: 22, w: 67 },
            { x: 166, h: 13, w: 55 },
            { x: 348, h: 19, w: 72 },
            { x: 451, h: 26, w: 85 },
          ],
        },
      ];

      for (const layer of layers) {
        for (let x = 0; x < W; x++) {
          let best = layer.minAltitude;
          let bestPeak = null;
          for (const peak of layer.peaks) {
            const distance = Math.abs(x - peak.x) / peak.w;
            if (distance >= 1) continue;
            const shape = 1 - distance;
            let altitude = peak.h * (shape * (0.86 + 0.14 * shape));
            // 细微的锯齿让山脊更像手绘像素，而不是平滑矢量
            altitude += Math.sin((x + peak.x) * 0.47) * 0.85 + Math.sin(x * 0.19 + peak.x) * 0.55;
            if (altitude > best) {
              best = altitude;
              bestPeak = peak;
            }
          }
          const top = Math.round(HORIZON - best);
          const isLeftFacing = bestPeak ? x < bestPeak.x : false;
          let color = isLeftFacing ? layer.shade : layer.base;

          let snowDepth = 0;
          if (bestPeak) {
            const ratio = best / bestPeak.h;
            if (ratio >= 0.64) {
              snowDepth = Math.min(8, 1 + Math.floor((ratio - 0.64) / 0.36 * 7));
            }
          }
          ctx.fillStyle = color;
          ctx.fillRect(x, top, 1, HORIZON + 1 - top);
          if (snowDepth > 0) {
            ctx.fillStyle = isLeftFacing ? layer.snowShade : layer.snowLit;
            ctx.fillRect(x, top, 1, snowDepth);
            // 雪线下面留一个像素的冷色过渡
            const edgeX = top + snowDepth;
            if ((x + edgeX) % 3 === 0) {
              ctx.fillStyle = isLeftFacing ? '#b2e0f7' : '#dff6ff';
              ctx.fillRect(x, edgeX, 1, 1);
            }
          }
        }
      }
      return canvas;
    }

    /* ------------------------------------------------------------------ */
    /* 云与飞鸟                                                            */
    /* ------------------------------------------------------------------ */

    _createClouds() {
      return [
        // 远景小云（位于山脉后方）
        { type: 'far', x: 4, y: 66, speed: 1.8, layer: 'far' },
        { type: 'far', x: 82, y: 50, speed: 2.0, layer: 'far' },
        { type: 'far', x: 166, y: 78, speed: 1.6, layer: 'far' },
        { type: 'far', x: 214, y: 49, speed: 1.9, layer: 'far' },
        { type: 'far', x: 300, y: 60, speed: 2.3, layer: 'far' },
        { type: 'far', x: 396, y: 56, speed: 1.7, layer: 'far' },
        { type: 'far', x: 452, y: 82, speed: 2.1, layer: 'far' },
        // 主云层：大白积云、中云、小云、薄云
        { type: 'big', x: 18, y: 44, speed: 4.6, layer: 'main' },
        { type: 'medium', x: 100, y: 78, speed: 5.6, layer: 'main' },
        { type: 'wisp', x: 158, y: 39, speed: 3.8, layer: 'main' },
        { type: 'big', x: 306, y: 40, speed: 3.9, layer: 'main' },
        { type: 'small', x: 368, y: 93, speed: 6.1, layer: 'main' },
        { type: 'medium', x: 440, y: 27, speed: 5.2, layer: 'main' },
        { type: 'small', x: 224, y: 86, speed: 5.8, layer: 'main' },
      ];
    }

    _drawClouds(ctx) {
      for (const cloud of this.clouds) {
        const sprite = Art.sprites['cloud_' + cloud.type];
        if (!sprite) continue;
        ctx.drawImage(sprite, Math.round(cloud.x), Math.round(cloud.y));
      }
    }

    _drawBirds(ctx) {
      ctx.fillStyle = 'rgba(34, 92, 143, 0.78)';
      for (const bird of this.birds) {
        const x = Math.round(bird.x);
        const y = Math.round(bird.y + Math.sin(bird.flap * TAU) * 1.2);
        const up = Math.sin(bird.flap * TAU) >= 0;
        if (up) {
          ctx.fillRect(x - 3, y - 1, 2, 1);
          ctx.fillRect(x - 1, y, 1, 1);
          ctx.fillRect(x, y, 1, 1);
          ctx.fillRect(x + 1, y, 1, 1);
          ctx.fillRect(x + 2, y - 1, 2, 1);
        } else {
          ctx.fillRect(x - 3, y + 1, 2, 1);
          ctx.fillRect(x - 1, y, 1, 1);
          ctx.fillRect(x, y, 1, 1);
          ctx.fillRect(x + 1, y, 1, 1);
          ctx.fillRect(x + 2, y + 1, 2, 1);
        }
      }
    }

    /* ------------------------------------------------------------------ */
    /* 地下剖面与地表装饰                                                  */
    /* ------------------------------------------------------------------ */

    _buildTerrain(level) {
      const canvas = makeCanvas(W, H);
      const ctx = canvas.getContext('2d');
      const rng = CG.makeRng((level.terrainSeed ^ 0x5bd1e995) >>> 0);

      // 1) 土壤底色 + 波浪形地层
      ctx.fillStyle = '#9d5d45';
      ctx.fillRect(0, HORIZON, W, H - HORIZON);
      for (const band of SOIL_BANDS) {
        ctx.fillStyle = band.color;
        for (let x = 0; x < W; x++) {
          const top = Math.round(
            band.y + Math.sin(x * band.freq + band.phase) * band.amp
            + Math.sin(x * band.freq * 2.31 + band.phase * 1.7) * 0.65
          );
          ctx.fillRect(x, top, 1, H - top);
        }
        // 过渡：在边界掺入上一层的像素，形成抖动土层
        ctx.fillStyle = band.prev;
        for (let x = 0; x < W; x++) {
          const top = Math.round(
            band.y + Math.sin(x * band.freq + band.phase) * band.amp
            + Math.sin(x * band.freq * 2.31 + band.phase * 1.7) * 0.65
          );
          if ((x + top) % 3 === 0) ctx.fillRect(x, top, 1, 1);
          if ((x + top * 2) % 5 === 0) ctx.fillRect(x, top - 1, 1, 1);
        }
      }

      // 2) 深浅不一的砂砾、石子和细小裂纹
      const pebbleColors = ['#b57657', '#a86a4f', '#8b5444', '#724033', '#5d3431', '#4e2a30'];
      for (let i = 0; i < 150; i++) {
        const x = Math.floor(rng() * W);
        const y = Math.floor(HORIZON + 12 + rng() * (H - HORIZON - 14));
        const depth = Math.min(pebbleColors.length - 1, Math.floor((y - 134) / 24));
        const light = rng() < 0.46;
        const color = light ? pebbleColors[Math.max(0, depth - 1)] : pebbleColors[Math.min(pebbleColors.length - 1, depth + 2)];
        ctx.fillStyle = color;
        const kind = rng();
        if (kind < 0.62) {
          ctx.fillRect(x, y, 1, 1);
        } else if (kind < 0.88) {
          ctx.fillRect(x, y, 2, 1);
          if (rng() < 0.45) ctx.fillRect(x + 1, y + 1, 1, 1);
        } else {
          ctx.fillRect(x, y, 3, 2);
          ctx.fillRect(x + 1, y - 1, 1, 1);
          if (light) ctx.fillStyle = '#d9a27f', ctx.fillRect(x, y - 1, 1, 1);
        }
      }
      // 细裂纹
      ctx.strokeStyle = 'rgba(68, 36, 34, 0.45)';
      for (let i = 0; i < 7; i++) {
        let x = 30 + rng() * (W - 60);
        let y = 150 + rng() * 100;
        ctx.fillStyle = 'rgba(68, 36, 34, 0.42)';
        for (let s = 0; s < 10; s++) {
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
          x += rng() < 0.5 ? 1 : -1;
          y += rng() < 0.62 ? 1 : 0;
        }
      }
      // 底部稍微压暗
      for (let x = 0; x < W; x += 2) {
        ctx.fillStyle = 'rgba(46, 24, 36, 0.22)';
        const top = 261 + ((x / 2) % 3 === 0 ? 1 : 0);
        ctx.fillRect(x, top, 1, H - top);
        ctx.fillRect(x + 1, H - 3, 1, 3);
      }

      // 3) 草根
      const roots = [
        [[74, 130], [72, 138], [68, 145], [70, 151], [66, 156]],
        [[72, 138], [78, 143], [81, 150]],
        [[402, 130], [405, 138], [401, 145], [405, 151]],
        [[405, 138], [398, 143], [394, 147]],
      ];
      for (const path of roots) {
        drawPixelLine(ctx, path[0][0], path[0][1], path[1][0], path[1][1], '#57342d', 2);
        drawPixelLine(ctx, path[1][0], path[1][1], path[2][0], path[2][1], '#57342d', 1);
        for (let i = 3; i < path.length; i++) {
          drawPixelLine(ctx, path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], '#57342d', 1);
        }
      }

      // 4) 草地：草叶、草皮、高光与阴影
      const tufts = [12, 28, 40, 64, 90, 128, 150, 287, 300, 322, 345, 364, 386, 418, 446, 468];
      for (const tx of tufts) {
        const h = 2 + Math.floor(rng() * 3);
        px(ctx, tx - 2, HORIZON - h + 1, '#3a9e55', 1, h + 1);
        px(ctx, tx, HORIZON - h - 1, '#6bd964', 1, h + 2);
        px(ctx, tx + 2, HORIZON - h + 1, '#4bb35c', 1, h + 1);
        px(ctx, tx + 1, HORIZON - 1, '#b4ef85', 1, 1);
      }
      // 草皮主体
      px(ctx, 0, HORIZON, '#2f8d51', W, 11);
      px(ctx, 0, HORIZON, '#4bb65b', W, 8);
      px(ctx, 0, HORIZON, '#67d466', W, 5);
      px(ctx, 0, HORIZON, '#93ea79', W, 2);
      // 草皮顶部的亮点与深浅变化
      for (let x = 0; x < W; x++) {
        const n = (x * 7 + level.terrainSeed) % 17;
        if (n === 1) px(ctx, x, HORIZON + 2, '#b9f48a', 2, 1);
        if (n === 4) px(ctx, x, HORIZON + 3, '#3fa858', 2, 1);
        if (n === 8) px(ctx, x, HORIZON + 5, '#55c15f', 3, 1);
        if (n === 11) px(ctx, x, HORIZON + 8, '#3b9f56', 2, 1);
        if (n === 13) px(ctx, x, HORIZON + 8, '#277b4c', 1, 2);
        if (n === 15) px(ctx, x, HORIZON + 7, '#7ddf70', 1, 1);
      }
      // 草皮底边的锯齿与垂下的草根
      for (let x = 0; x < W; x++) {
        const n = (x * 13 + level.terrainSeed) % 23;
        if (n < 3) px(ctx, x, HORIZON + 11, '#2b7d4d', 1, 1 + (n % 2));
        if (n === 9) px(ctx, x, HORIZON + 11, '#3f9a57', 2, 1);
        if (n === 17) px(ctx, x, HORIZON + 10, '#986046', 1, 2);
      }
      px(ctx, 0, HORIZON + 11, 'rgba(57, 32, 34, 0.35)', W, 1);

      // 5) 小野花
      this._drawFlower(ctx, 48, HORIZON - 2, '#fff6d5', '#ffbd3d');
      this._drawFlower(ctx, 139, HORIZON - 3, '#ffd5e3', '#fff2a8');
      this._drawFlower(ctx, 306, HORIZON - 2, '#fff6d5', '#ffbd3d');
      this._drawFlower(ctx, 336, HORIZON - 3, '#c8e8ff', '#fff6b1');
      this._drawFlower(ctx, 408, HORIZON - 2, '#ffd5e3', '#ffe36b');
      this._drawFlower(ctx, 458, HORIZON - 3, '#fff6d5', '#ffbd3d');

      // 6) 木制绞盘架（矿工由 renderer 单独绘制在它前方）
      this._drawCrane(ctx);

      return canvas;
    }

    _drawFlower(ctx, x, baseY, petal, center) {
      px(ctx, x, baseY, '#2f8d51', 1, HORIZON - baseY);
      px(ctx, x - 1, baseY + 2, '#4bb65b', 1, 1);
      px(ctx, x + 1, baseY + 1, '#6bd964', 1, 1);
      const cy = baseY - 2;
      px(ctx, x, cy - 1, petal, 1, 1);
      px(ctx, x - 1, cy, petal, 1, 1);
      px(ctx, x + 1, cy, petal, 1, 1);
      px(ctx, x, cy + 1, petal, 1, 1);
      px(ctx, x, cy, center, 1, 1);
    }

    _drawCrane(ctx) {
      const K = '#342333';
      const WOOD_D = '#6c3c2f';
      const WOOD_M = '#965b3b';
      const WOOD_L = '#c78a52';
      const WOOD_H = '#e3ac66';

      // 立柱（先画，横梁和转轮会压在上面）
      px(ctx, 272, 82, K, 12, 43);
      px(ctx, 273, 83, WOOD_D, 10, 41);
      px(ctx, 274, 83, WOOD_M, 3, 41);
      px(ctx, 274, 84, WOOD_L, 1, 39);
      px(ctx, 281, 84, '#5a322d', 1, 39);
      // 木纹
      for (const [gx, gy, gw] of [[277, 91, 3], [276, 101, 2], [278, 107, 2], [276, 121, 3], [278, 126, 2]]) {
        px(ctx, gx, gy, WOOD_D, gw, 1);
      }
      // 底座加宽
      px(ctx, 269, 122, K, 18, 3);
      px(ctx, 270, 123, WOOD_M, 16, 1);
      px(ctx, 271, 123, WOOD_L, 5, 1);

      // 斜撑
      drawPixelLine(ctx, 275, 103, 256, 88, K, 5);
      drawPixelLine(ctx, 275, 102, 257, 88, WOOD_M, 3);
      drawPixelLine(ctx, 275, 101, 259, 89, WOOD_L, 1);

      // 顶部横梁
      px(ctx, 233, 78, K, 51, 11);
      px(ctx, 234, 79, WOOD_D, 49, 9);
      px(ctx, 235, 79, WOOD_M, 47, 5);
      px(ctx, 236, 79, WOOD_L, 45, 2);
      px(ctx, 236, 80, WOOD_H, 43, 1);
      px(ctx, 235, 86, WOOD_D, 47, 1);
      for (const gx of [244, 252, 260, 268, 275]) px(ctx, gx, 83, WOOD_D, 3, 1);
      for (const gx of [249, 256, 265, 271]) px(ctx, gx, 85, '#59342d', 2, 1);
      // 梁端金属包角
      px(ctx, 233, 78, K, 3, 11);
      px(ctx, 234, 80, '#e0a94e', 1, 7);
      px(ctx, 281, 78, K, 3, 11);
      px(ctx, 282, 80, '#d89a45', 1, 7);

      // 滑轮（绳子的锚点就在它的正下方）
      fillPixelCircle(ctx, 241, 85, 6.4, K);
      fillPixelCircle(ctx, 241, 85, 5.4, '#9a612e');
      fillPixelCircle(ctx, 241, 85, 4.6, '#e2a43e');
      fillPixelCircle(ctx, 241, 85, 3.4, '#ffd263');
      fillPixelCircle(ctx, 241, 85, 2.1, '#8f592c');
      fillPixelCircle(ctx, 241, 85, 1.3, '#ffeeb0');
      px(ctx, 238, 82, '#fff0a6');
      px(ctx, 240, 89, '#5a352c', 2, 1);

      // 摇柄转轮（略低于抓钩的右摆顶点，避免爪子在视觉上和转轮粘在一起）
      fillPixelCircle(ctx, 279, 118, 9.8, K);
      fillPixelCircle(ctx, 279, 118, 9.0, '#6e3d2e');
      fillPixelCircle(ctx, 279, 118, 7.9, WOOD_M);
      fillPixelCircle(ctx, 279, 118, 6.8, '#b17645');
      // 转轮辐条/外环
      fillPixelCircle(ctx, 279, 118, 4.7, '#8d5637');
      fillPixelCircle(ctx, 279, 118, 3.8, '#e2a645');
      fillPixelCircle(ctx, 279, 118, 2.2, '#7c4a2c');
      fillPixelCircle(ctx, 279, 118, 1.2, '#ffe695');
      for (const [dx, dy] of [[-7, 0], [7, 0], [0, -7], [0, 7], [-4, -4], [4, 4], [4, -4], [-4, 4]]) {
        px(ctx, 279 + dx, 118 + dy, '#6b3d2d', 1, 1);
      }
      // 摇柄连杆：从转轮中心伸向矿工戴着皮手套的手
      px(ctx, 197, 113, K, 83, 7);
      px(ctx, 198, 114, WOOD_L, 80, 3);
      px(ctx, 198, 114, WOOD_H, 55, 1);
      px(ctx, 198, 117, WOOD_D, 77, 1);
    }

    /* ------------------------------------------------------------------ */
    /* 矿石                                                                */
    /* ------------------------------------------------------------------ */

    _drawShadow(ctx, item) {
      const rx = Math.max(3, item.radius * 0.92);
      const ry = Math.max(1.5, item.radius * 0.32);
      const cx = item.x;
      const cy = item.y + item.radius * 0.68;
      ctx.fillStyle = 'rgba(42, 22, 34, 0.24)';
      for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
        for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
          if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
            ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
          }
        }
      }
    }

    _drawItem(ctx, item, floating) {
      const sprite = Art.sprites[item.sprite];
      if (!sprite) return;
      if (!floating) this._drawShadow(ctx, item);
      const x = Math.round(item.x - sprite.width / 2);
      const y = Math.round(item.y - sprite.height / 2);
      Art.drawSprite(ctx, item.sprite, x, y, Boolean(item.flip));

      // 金块与宝石的高光闪烁
      if (item.kind === 'gold' || item.kind === 'gem') {
        const period = item.kind === 'gem' ? 2.3 : 2.9;
        const phase = (this.time * 0.92 + item.uid * 0.67 + item.x * 0.023) % period;
        if (phase < 0.34) {
          const wave = phase / 0.34;
          const size = wave < 0.24 || wave > 0.76 ? 1 : 2;
          let gx = item.x - item.radius * 0.34;
          let gy = item.y - item.radius * 0.38;
          let color = '#fffbd1';
          if (item.kind === 'gem') {
            gx = item.kind === 'ruby' ? item.x - 2 : item.x + 1;
            gy = item.y - 3;
            color = item.kind === 'ruby' ? '#ffe9dc' : '#e7ffff';
          }
          drawTwinkle(ctx, gx, gy, size, color);
        }
      }
    }

    _drawItems(ctx, engine) {
      for (const item of engine.items) {
        if (item.collected || item.attached) continue;
        this._drawItem(ctx, item, false);
      }
    }

    /* ------------------------------------------------------------------ */
    /* 抓钩                                                                */
    /* ------------------------------------------------------------------ */

    _drawHook(ctx, engine) {
      const hook = engine.hook;
      const anchor = VIEW.anchor;
      const tip = { x: hook.tipX, y: hook.tipY };
      const dir = { x: Math.sin(hook.angle), y: Math.cos(hook.angle) };
      const perp = { x: dir.y, y: -dir.x };
      const at = (u, t) => ({
        x: tip.x + perp.x * u + dir.x * t,
        y: tip.y + perp.y * u + dir.y * t,
      });

      // 绳索：深色描边 + 麻绳本体 + 高光小点
      const stem = at(0, -6);
      drawPixelLine(ctx, anchor.x, anchor.y, stem.x, stem.y, '#4a2d2c', 4);
      drawPixelLine(ctx, anchor.x, anchor.y, stem.x, stem.y, '#efd18e', 2);
      const dx = stem.x - anchor.x;
      const dy = stem.y - anchor.y;
      const len = Math.hypot(dx, dy);
      for (let s = 5; s < len - 3; s += 5) {
        const tx = Math.round(anchor.x + (dx * s) / len);
        const ty = Math.round(anchor.y + (dy * s) / len);
        px(ctx, tx, ty, '#b98954');
      }
      for (let s = 2; s < len - 2; s += 10) {
        const tx = Math.round(anchor.x + (dx * s) / len);
        const ty = Math.round(anchor.y + (dy * s) / len);
        px(ctx, tx, ty, '#fff4cb');
      }

      // 吊环：连接钢爪与绳索的黄铜铆钉
      const collar = at(0, -5);
      fillPixelCircle(ctx, collar.x + 0.5, collar.y + 0.5, 3.4, '#2a263c');
      fillPixelCircle(ctx, collar.x + 0.5, collar.y + 0.5, 2.3, '#f2b544');
      fillPixelCircle(ctx, collar.x, collar.y - 0.2, 1.1, '#fff1a1');

      // 中轴钢杆
      strokePixelPath(ctx, [at(0, -9), at(0, 0)], '#252a43', 4);
      strokePixelPath(ctx, [at(0, -9), at(0, 0)], '#7f93ab', 2);
      drawPixelLine(ctx, at(-0.35, -8).x, at(-0.35, -8).y, at(-0.35, -2).x, at(-0.35, -2).y, '#edf5fb', 1);

      // 两片弯爪：先粗描边，再叠金属亮面
      for (const side of [-1, 1]) {
        const pts = [
          at(side * 1.3, -3.5),
          at(side * 4.1, -1.2),
          at(side * 6.5, 1.4),
          at(side * 7.1, 4.4),
          at(side * 6.0, 6.9),
          at(side * 4.3, 8.1),
        ];
        strokePixelPath(ctx, pts, '#252a43', 4);
        strokePixelPath(ctx, pts, '#8499b0', 2);
        strokePixelPath(ctx, pts.slice(0, 4), '#d9e5ee', 1);
        strokePixelPath(ctx, pts.slice(4), '#a9bbce', 1);
        // 爪尖一点反光
        const last = pts[pts.length - 1];
        px(ctx, last.x - 0.5, last.y, '#f5fbff');
      }
    }

    /* ------------------------------------------------------------------ */
    /* 粒子与飘字                                                          */
    /* ------------------------------------------------------------------ */

    onAttach(payload) {
      const item = payload.item;
      const colors = PARTICLES_BY_KIND[item.kind] || PARTICLES_BY_KIND.rock;

      // 钻石命中：顿挫停顿 + 星芒爆闪 + 屏幕震动（日漫式“叮！”时刻）
      if (item.kind === 'gem') {
        this.hitstop = 0.09; // 冻结约 90ms，制造顿挫感
        this.flash = 0.85;
        this.flashColor = item.type === 'diamond' ? '#d9fdff' : '#ffe6ec';
        this.shake = 0.22; // 轻量震动，避免与 TNT 爆炸震动混淆

        // 星芒爆闪：一圈放射状粒子 + 中心高亮
        for (let i = 0; i < 22; i++) {
          const angle = (i / 22) * TAU;
          const speed = 30 + Math.random() * 70;
          this.particles.push({
            x: item.x, y: item.y,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            gravity: 40, life: 0.32 + Math.random() * 0.28, age: 0,
            size: Math.random() < 0.4 ? 2 : 1,
            color: colors[Math.floor(Math.random() * colors.length)],
            twinkle: true, // 星芒粒子会闪烁
          });
        }
        // 中心白色十字星芒
        this.particles.push({
          x: item.x, y: item.y, vx: 0, vy: 0, gravity: 0,
          life: 0.22, age: 0, size: 0,
          color: '#ffffff', star: { size: 5 },
        });
        return;
      }

      for (let i = 0; i < 4; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const speed = 18 + Math.random() * 36;
        this.particles.push({
          x: item.x, y: item.y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          gravity: 90, life: 0.22 + Math.random() * 0.2, age: 0,
          size: Math.random() < 0.35 ? 2 : 1,
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }
    }

    onMiss(payload) {
      for (let i = 0; i < 5; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
        const speed = 12 + Math.random() * 28;
        this.particles.push({
          x: payload.x, y: payload.y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 8,
          gravity: 120, life: 0.22 + Math.random() * 0.22, age: 0,
          size: 1, color: i % 2 ? '#d5a379' : '#a56f58',
        });
      }
    }

    onCollect(payload) {
      const kind = payload.kind;
      const colors = PARTICLES_BY_KIND[kind] || PARTICLES_BY_KIND.gold;
      const count = kind === 'tnt' ? 38 : kind === 'gem' ? 22 : kind === 'gold' ? 17 : kind === 'bag' ? 19 : 10;
      for (let i = 0; i < count; i++) {
        let angle;
        let speed;
        if (kind === 'tnt') {
          angle = Math.random() * TAU;
          speed = 24 + Math.random() * 125;
        } else {
          angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.35;
          speed = 24 + Math.random() * (kind === 'rock' ? 52 : 86);
        }
        this.particles.push({
          x: payload.x + (Math.random() - 0.5) * (kind === 'tnt' ? 12 : 8),
          y: payload.y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (kind === 'tnt' ? 10 : 22),
          gravity: kind === 'tnt' ? 200 : 185,
          life: 0.42 + Math.random() * (kind === 'tnt' ? 0.55 : 0.44),
          age: 0,
          size: kind === 'tnt' ? (Math.random() < 0.55 ? 2 : 3) : (Math.random() < 0.3 ? 2 : 1),
          color: colors[Math.floor(Math.random() * colors.length)],
        });
      }

      if (kind === 'tnt') {
        this.shake = this.shakeDuration;
      }

      let color = '#ffe36e';
      let outline = '#4b241c';
      if (kind === 'gem') {
        color = payload.item && payload.item.type === 'diamond' ? '#b6f8ff' : '#ffc7c7';
        outline = '#15294e';
      } else if (kind === 'rock') {
        color = '#e8eef6';
        outline = '#22243a';
      } else if (kind === 'bag') {
        color = '#fff0a6';
        outline = '#4b2f27';
      } else if (kind === 'tnt') {
        color = '#ff9a82';
        outline = '#3b1830';
      }
      const text = payload.value < 0 ? '-$' + Math.abs(payload.value) : '+$' + payload.value;
      this.popups.push({
        text,
        color,
        outline,
        x: Math.max(38, Math.min(W - 38, payload.x)),
        y: Math.max(142, Math.min(242, payload.y - 6)),
        age: 0,
        duration: 1.2,
      });
    }

    update(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      const step = Math.min(dt, 0.05);
      this.time += step;
      const motion = this.reducedMotion ? 0.22 : 1;

      // 顿挫期间冻结动画推进，制造“卡一下”的手感
      const frozen = this.hitstop > 0;
      if (frozen) {
        this.hitstop = Math.max(0, this.hitstop - step);
      }
      if (this.flash > 0) this.flash = Math.max(0, this.flash - step * 6);

      if (!frozen) {
        for (const cloud of this.clouds) {
          const sprite = Art.sprites['cloud_' + cloud.type];
          const width = sprite ? sprite.width : 40;
          cloud.x += cloud.speed * motion * step;
          if (cloud.x > W + 22) cloud.x -= W + width + 44;
        }
        for (const bird of this.birds) {
          bird.x += bird.speed * motion * step;
          bird.flap = (bird.flap + step * (this.reducedMotion ? 1.4 : 3.1)) % 1;
          if (bird.x > W + 8) bird.x = -8;
        }

        for (const particle of this.particles) {
          particle.age += step;
          particle.x += particle.vx * step;
          particle.y += particle.vy * step;
          particle.vy += particle.gravity * step;
          particle.vx *= Math.pow(0.985, step * 60);
        }
        this.particles = this.particles.filter((p) => p.age < p.life && p.y < H + 6 && p.x > -6 && p.x < W + 6);

        for (const popup of this.popups) popup.age += step;
        this.popups = this.popups.filter((p) => p.age < p.duration);
        if (this.shake > 0) this.shake = Math.max(0, this.shake - step);
      }
    }

    _drawParticles(ctx) {
      for (const p of this.particles) {
        if (p.age > p.life * 0.78 && Math.floor(p.age * 48) % 2 === 0) continue;

        // 中心白色十字星芒
        if (p.star) {
          const s = p.star.size;
          const cx = Math.round(p.x);
          const cy = Math.round(p.y);
          const t = p.age / p.life;
          const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
          ctx.globalAlpha = Math.max(0, fade);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx - s, cy, s * 2 + 1, 1);
          ctx.fillRect(cx, cy - s, 1, s * 2 + 1);
          if (s >= 3) {
            ctx.fillRect(cx - s + 1, cy - s + 1, 1, 1);
            ctx.fillRect(cx + s - 1, cy - s + 1, 1, 1);
            ctx.fillRect(cx - s + 1, cy + s - 1, 1, 1);
            ctx.fillRect(cx + s - 1, cy + s - 1, 1, 1);
          }
          ctx.fillStyle = '#eaffff';
          ctx.fillRect(cx, cy, 1, 1);
          ctx.globalAlpha = 1;
          continue;
        }

        // 星芒闪烁粒子
        if (p.twinkle && Math.floor(p.age * 40) % 3 === 0) {
          ctx.fillStyle = '#ffffff';
        } else {
          ctx.fillStyle = p.color;
        }
        px(ctx, p.x, p.y, ctx.fillStyle, p.size, p.size);
      }
    }

    _drawPopups(ctx) {
      for (const popup of this.popups) {
        const t = popup.age / popup.duration;
        const rise = Math.round(27 * (1 - (1 - t) * (1 - t)));
        Art.drawPixelText(ctx, popup.text, popup.x, popup.y - rise, popup.color, popup.outline);
      }
    }

    /* ------------------------------------------------------------------ */
    /* 渲染入口                                                            */
    /* ------------------------------------------------------------------ */

    render(engine) {
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = false;

      let shakeX = 0;
      let shakeY = 0;
      if (this.shake > 0 && !this.reducedMotion) {
        const amount = 4 * (this.shake / this.shakeDuration);
        shakeX = Math.round((Math.random() * 2 - 1) * amount);
        shakeY = Math.round((Math.random() * 2 - 1) * amount);
      }
      ctx.save();
      ctx.translate(shakeX, shakeY);

      // 天空与太阳
      ctx.drawImage(this.skyCanvas, 0, 0);
      // 云在山的后面：远云→主云→飞鸟→远山
      this._drawClouds(ctx);
      this._drawBirds(ctx);
      ctx.drawImage(this.mountainsCanvas, 0, 0);

      // 地表、绞盘、土层
      if (this.terrainCanvas) ctx.drawImage(this.terrainCanvas, 0, 0);

      // 再补一点太阳光芒的闪烁
      if (!this.reducedMotion) {
        const tw = Math.floor(this.time * 2.2) % 4;
        const sx = 426;
        const sy = 76;
        if (tw === 0) { px(ctx, sx - 37, sy - 2, '#fff6bd', 2, 2); px(ctx, sx + 36, sy + 3, '#fff6bd', 1, 1); }
        else if (tw === 2) { px(ctx, sx + 34, sy - 2, '#fff6bd', 2, 2); px(ctx, sx - 39, sy + 2, '#fff6bd', 1, 1); }
      }

      this._drawItems(ctx, engine);
      this._drawHook(ctx, engine);

      const carried = engine.attachedItem;
      if (carried) this._drawItem(ctx, carried, true);

      // 老金属于前景：绳索从矿工身后经过，角色脸部和胡须轮廓始终清晰。
      // （绞盘已烘焙进地表缓存，绳索与抓钩在它前面绘制。）
      Art.drawSprite(ctx, 'miner', MINER_POS.x, MINER_POS.y, false);

      this._drawParticles(ctx);
      this._drawPopups(ctx);

      ctx.restore();

      // 全屏白光爆闪（钻石命中）
      if (this.flash > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.flash);
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  }

  return { Renderer, MINER_POS };
});
