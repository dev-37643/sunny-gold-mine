/*
 * 云端金矿 · 纯逻辑游戏引擎
 * 不依赖 DOM / Canvas / 音频，便于在 Node 中进行规则测试与自动试玩。
 */
(function (root, factory) {
  const CG = root.CloudGold || (typeof require === 'function' ? require('./config.js') : null);
  if (typeof require === 'function' && !CG.buildLevel) Object.assign(CG, require('./levels.js'));
  const api = factory(CG);
  root.CloudGold = Object.assign(root.CloudGold || {}, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CG) {
  'use strict';

  const { VIEW, HOOK, RULES, pullSpeed } = CG;
  const EPSILON = 1e-7;
  const MAX_STEP = 0.05;

  /**
   * 线段 p0 → p1 与圆（center, radius）的首次相交参数 t ∈ [0, 1]。
   * 使用扫掠圆检测，避免高速抓钩在低帧率下穿过小矿石。
   */
  function sweepCircle(p0, p1, cx, cy, radius) {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const fx = p0.x - cx;
    const fy = p0.y - cy;
    const c = fx * fx + fy * fy - radius * radius;
    if (c <= 0) return 0;
    const a = dx * dx + dy * dy;
    if (a <= EPSILON) return null;
    const b = 2 * (fx * dx + fy * dy);
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sqrtDisc = Math.sqrt(disc);
    const t = (-b - sqrtDisc) / (2 * a);
    return t >= 0 && t <= 1 ? t : null;
  }

  class GoldMinerEngine {
    constructor(options = {}) {
      this._levelBuilder = options.levelBuilder || CG.buildLevel;
      this._listeners = new Map();
      this._resetState();
      this._setupLevel(0, 0);
      this.phase = 'title';
      // 标题画面的抓钩先歪向一侧，视觉上更灵动。
      this.hook.phase = -0.7;
      this.hook.angle = Math.sin(this.hook.phase) * this.level.swingAmplitude;
      this._updateTip();
    }

    /* ------------------------------------------------------------------ */
    /* 事件                                                                */
    /* ------------------------------------------------------------------ */

    on(type, listener) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(listener);
      return () => this._listeners.get(type)?.delete(listener);
    }

    emit(type, payload) {
      const listeners = this._listeners.get(type);
      if (!listeners) return;
      for (const listener of Array.from(listeners)) listener(payload);
    }

    /* ------------------------------------------------------------------ */
    /* 生命周期                                                            */
    /* ------------------------------------------------------------------ */

    _resetState() {
      this.phase = 'title';
      this.level = null;
      this.items = [];
      this.levelIndex = 0;
      this.bankroll = 0;
      this.levelEntryBankroll = 0;
      this.earnings = 0;
      this.timeLeft = RULES.baseTime;
      this.elapsed = 0;
      this.lastTimeBonus = 0;
      this.timeBonus = 0;
      this._lastTickSecond = Math.ceil(RULES.baseTime);
      this.stats = this._freshStats();
      this.hook = {
        state: 'swing',
        phase: 0,
        angle: 0,
        length: HOOK.idleLength,
        attached: null,
        offsetX: 0,
        offsetY: 0,
        tipX: VIEW.anchor.x,
        tipY: VIEW.anchor.y + HOOK.idleLength,
      };
    }

    _freshStats() {
      return {
        shots: 0,
        hits: 0,
        catches: 0,
        bestHaul: 0,
        collected: { gold: 0, rock: 0, gem: 0, bag: 0, tnt: 0 },
      };
    }

    _setupLevel(index, bankroll) {
      const level = this._levelBuilder(index);
      this.level = level;
      this.levelIndex = index;
      this.items = level.items.map((item) => ({ ...item, collected: false, attached: false }));
      this.bankroll = Math.max(0, Math.floor(Number(bankroll) || 0));
      this.levelEntryBankroll = this.bankroll;
      this.earnings = 0;
      this.timeLeft = level.timeLimit;
      this.elapsed = 0;
      this.lastTimeBonus = 0;
      this.timeBonus = 0;
      this._lastTickSecond = Math.ceil(level.timeLimit);
      this.stats = this._freshStats();
      this.hook = {
        state: 'swing',
        phase: 0,
        angle: 0,
        length: HOOK.idleLength,
        attached: null,
        offsetX: 0,
        offsetY: 0,
        tipX: VIEW.anchor.x,
        tipY: VIEW.anchor.y + HOOK.idleLength,
      };
    }

    /** 开始某一关；金币跨关继承，但本关收入与目标从零开始计算。 */
    startLevel(index, bankroll = 0) {
      this._setupLevel(Math.max(0, Math.floor(index)), bankroll);
      this.phase = 'playing';
      this._updateTip();
      this.emit('start', { level: this.level, bankroll: this.bankroll });
      return this.level;
    }

    /** 开始新的一局（从第一关、$0 开始）。 */
    startRun() {
      return this.startLevel(0, 0);
    }

    /** 失败后以进入本关时的资产重试，避免反复刷同一关的金币。 */
    retryLevel() {
      return this.startLevel(this.levelIndex, this.levelEntryBankroll);
    }

    pause() {
      if (this.phase !== 'playing') return false;
      this.phase = 'paused';
      this.emit('pause', {});
      return true;
    }

    resume() {
      if (this.phase !== 'paused') return false;
      this.phase = 'playing';
      this.emit('resume', {});
      return true;
    }

    /* ------------------------------------------------------------------ */
    /* 查询                                                                */
    /* ------------------------------------------------------------------ */

    get progress() {
      const goal = this.level ? this.level.goal : 1;
      return Math.max(0, Math.min(1, this.earnings / goal));
    }

    get timeLeftWhole() {
      return Math.max(0, Math.ceil(this.timeLeft - 1e-9));
    }

    get attachedItem() {
      if (!this.hook.attached) return null;
      return this.items.find((item) => item.uid === this.hook.attached) || null;
    }

    /** 当前角度下，抓钩中心允许到达的最大绳长（撞到画布边界为止）。 */
    maxLengthForAngle(angle) {
      const dx = Math.sin(angle);
      const dy = Math.cos(angle);
      let limit = HOOK.maxLength;
      if (dx > EPSILON) limit = Math.min(limit, (VIEW.rightX - VIEW.anchor.x) / dx);
      else if (dx < -EPSILON) limit = Math.min(limit, (VIEW.leftX - VIEW.anchor.x) / dx);
      if (dy > EPSILON) limit = Math.min(limit, (VIEW.floorY - VIEW.anchor.y) / dy);
      else if (dy < -EPSILON) limit = Math.min(limit, (VIEW.anchor.y - 6) / -dy);
      return Math.max(HOOK.idleLength, limit);
    }

    tipAt(angle, length) {
      return {
        x: VIEW.anchor.x + Math.sin(angle) * length,
        y: VIEW.anchor.y + Math.cos(angle) * length,
      };
    }

    _updateTip() {
      const tip = this.tipAt(this.hook.angle, this.hook.length);
      this.hook.tipX = tip.x;
      this.hook.tipY = tip.y;
    }

    /* ------------------------------------------------------------------ */
    /* 输入                                                                */
    /* ------------------------------------------------------------------ */

    /** 放钩。只有摆荡状态可以出钩，其余时刻返回 false。 */
    fire() {
      if (this.phase !== 'playing' || this.hook.state !== 'swing') return false;
      this.hook.state = 'extend';
      this.hook.attached = null;
      this.hook.phase %= CG.TAU;
      this.stats.shots += 1;
      this.emit('fire', { angle: this.hook.angle, length: this.hook.length });
      return true;
    }

    /* ------------------------------------------------------------------ */
    /* 主更新                                                              */
    /* ------------------------------------------------------------------ */

    update(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;

      if (this.phase === 'title') {
        const step = Math.min(dt, MAX_STEP);
        this.hook.phase += step * this.level.swingSpeed;
        this.hook.angle = Math.sin(this.hook.phase) * this.level.swingAmplitude;
        this.hook.length = HOOK.idleLength;
        this._updateTip();
        return;
      }

      if (this.phase !== 'playing') return;

      // 单帧最大 50ms：即使浏览器短暂卡顿，也不会让抓钩瞬移或计时器一次跳掉数秒。
      const step = Math.min(dt, MAX_STEP);
      this.elapsed += step;

      this.timeLeft = Math.max(0, this.timeLeft - step);
      const tickSecond = Math.ceil(this.timeLeft);
      if (tickSecond !== this._lastTickSecond) {
        this._lastTickSecond = tickSecond;
        if (tickSecond > 0 && tickSecond <= 10) this.emit('tick', { seconds: tickSecond });
      }
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this._failLevel();
        return;
      }

      this._updateHook(step);
    }

    _updateHook(dt) {
      const hook = this.hook;

      if (hook.state === 'swing') {
        hook.phase += dt * this.level.swingSpeed;
        hook.angle = Math.sin(hook.phase) * this.level.swingAmplitude;
        hook.length = HOOK.idleLength;
        this._updateTip();
        return;
      }

      if (hook.state === 'extend') {
        const maxLen = this.maxLengthForAngle(hook.angle);
        const prevLen = hook.length;
        const nextLen = Math.min(prevLen + HOOK.extendSpeed * dt, maxLen);
        const p0 = this.tipAt(hook.angle, prevLen);
        const p1 = this.tipAt(hook.angle, nextLen);

        const hit = this._firstCollision(p0, p1);
        if (hit) {
          const hitLen = prevLen + (nextLen - prevLen) * hit.t;
          const tip = this.tipAt(hook.angle, hitLen);
          hook.length = hitLen;
          hook.tipX = tip.x;
          hook.tipY = tip.y;
          this._attach(hit.item, tip);
          return;
        }

        hook.length = nextLen;
        this._updateTip();
        if (nextLen >= maxLen - 1e-6 || maxLen <= prevLen + 1e-6) {
          hook.state = 'retract';
          this.emit('miss', { x: hook.tipX, y: hook.tipY });
        }
        return;
      }

      if (hook.state === 'retract') {
        if (!hook.attached) {
          hook.length -= HOOK.returnSpeed * dt;
          if (hook.length <= HOOK.idleLength) {
            hook.length = HOOK.idleLength;
            hook.state = 'swing';
            this._updateTip();
            this.emit('swing', {});
          } else {
            this._updateTip();
          }
          return;
        }

        const item = this.attachedItem;
        if (!item) {
          hook.attached = null;
          hook.state = 'retract';
          return;
        }
        const speed = pullSpeed(item.weight);
        hook.length = Math.max(HOOK.idleLength, hook.length - speed * dt);
        const tip = this.tipAt(hook.angle, hook.length);
        hook.tipX = tip.x;
        hook.tipY = tip.y;
        item.x = tip.x + hook.offsetX;
        item.y = tip.y + hook.offsetY;

        if (hook.length <= HOOK.collectLength + 1e-6) {
          this._collect(item);
        }
      }
    }

    _firstCollision(p0, p1) {
      let best = null;
      for (const item of this.items) {
        if (item.collected || item.attached) continue;
        const t = sweepCircle(p0, p1, item.x, item.y, item.radius + HOOK.tipRadius);
        if (t !== null && (best === null || t < best.t)) {
          best = { item, t };
        }
      }
      return best;
    }

    _attach(item, tip) {
      const hook = this.hook;
      item.attached = true;
      hook.attached = item.uid;
      hook.offsetX = item.x - tip.x;
      hook.offsetY = item.y - tip.y;
      hook.state = 'retract';
      this.stats.hits += 1;
      this.emit('attach', {
        item: {
          uid: item.uid,
          type: item.type,
          kind: item.kind,
          name: item.name,
          value: item.value,
          weight: item.weight,
          x: item.x,
          y: item.y,
        },
      });
    }

    _collect(item) {
      const hook = this.hook;
      const x = item.x;
      const y = item.y;
      item.collected = true;
      item.attached = false;
      hook.attached = null;
      hook.offsetX = 0;
      hook.offsetY = 0;
      hook.state = 'retract';

      this.stats.catches += 1;
      const kind = item.kind;
      this.stats.collected[kind] = (this.stats.collected[kind] || 0) + 1;

      let value = item.value;
      if (value < 0) {
        const penalty = -value;
        this.earnings = Math.max(0, this.earnings - penalty);
        this.bankroll = Math.max(0, this.bankroll - penalty);
      } else {
        value = Math.max(0, value);
        this.earnings += value;
        this.bankroll += value;
        if (value > this.stats.bestHaul) this.stats.bestHaul = value;
      }

      this.emit('collect', {
        item: {
          uid: item.uid,
          type: item.type,
          kind,
          name: item.name,
          value,
          x,
          y,
        },
        x,
        y,
        value,
        kind,
        earnings: this.earnings,
        bankroll: this.bankroll,
        goal: this.level.goal,
      });

      if (this.phase === 'playing' && this.earnings >= this.level.goal) {
        this._clearLevel();
      }
    }

    _clearLevel() {
      if (this.phase !== 'playing') return;
      this.phase = 'clear';
      this.timeBonus = Math.max(0, Math.ceil(this.timeLeft - 1e-9)) * RULES.timeBonusPerSecond;
      this.lastTimeBonus = this.timeBonus;
      this.bankroll += this.timeBonus;
      this.emit('clear', {
        level: this.level,
        earnings: this.earnings,
        timeLeft: this.timeLeft,
        timeBonus: this.timeBonus,
        bankroll: this.bankroll,
        stats: this.stats,
      });
    }

    _failLevel() {
      if (this.phase !== 'playing') return;
      this.phase = 'over';
      this.hook.state = 'retract';
      this.emit('timeup', {
        level: this.level,
        earnings: this.earnings,
        bankroll: this.bankroll,
        shortfall: Math.max(0, this.level.goal - this.earnings),
        stats: this.stats,
      });
    }
  }

  return { GoldMinerEngine, sweepCircle };
});
