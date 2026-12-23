/*
 * 云端金矿 · 芯片音效引擎
 * 不加载任何音频文件，全部用 Web Audio API 即时合成。
 * 浏览器要求首次发声必须来自用户手势：main.js 在点击 / 按键时调用 unlock()。
 */
(function (root, factory) {
  const api = factory();
  root.CloudGold = Object.assign(root.CloudGold || {}, api);
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = false;
      this._noiseCache = new Map();
    }

    unlock() {
      if (typeof window === 'undefined') return;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      try {
        if (!this.ctx) {
          this.ctx = new AudioCtor();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.62;
          this.master.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
          const resume = this.ctx.resume();
          if (resume && typeof resume.catch === 'function') resume.catch(() => {});
        }
      } catch (error) {
        this.ctx = null;
        this.master = null;
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.62;
    }

    toggleMuted() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    /** 单个振荡器音符。freq 可带 slideTo 形成滑音。 */
    tone({ freq, duration = 0.1, type = 'square', volume = 0.05, delay = 0.0, slideTo = null, attack = 0.006 }) {
      if (!this.ctx || !this.master || this.muted) return;
      try {
        const ctx = this.ctx;
        const start = ctx.currentTime + Math.max(0, delay);
        const end = start + duration;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freq), start);
        if (slideTo) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), end);
        }
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(volume, start + Math.min(attack, duration * 0.3));
        gain.gain.exponentialRampToValueAtTime(0.0001, end + 0.012);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(end + 0.03);
      } catch (error) { /* 音效失败不影响游戏 */ }
    }

    /** 过滤噪声，用于爆炸和撞击。 */
    noise({ duration = 0.2, volume = 0.1, delay = 0.0, frequency = 1200, q = 0.8, type = 'lowpass' }) {
      if (!this.ctx || !this.master || this.muted) return;
      try {
        const ctx = this.ctx;
        const key = duration.toFixed(2);
        let buffer = this._noiseCache.get(key);
        if (!buffer) {
          const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
          buffer = ctx.createBuffer(1, length, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
          this._noiseCache.set(key, buffer);
        }
        const start = ctx.currentTime + Math.max(0, delay);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = type;
        filter.frequency.setValueAtTime(frequency, start);
        filter.Q.value = q;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        source.start(start);
        source.stop(start + duration + 0.02);
      } catch (error) { /* 忽略 */ }
    }

    /** 事件名与引擎/main 中的映射保持一致。 */
    play(name, payload = {}) {
      if (!this.ctx || this.muted) return;
      const kind = payload.kind || payload.item?.kind || 'gold';
      switch (name) {
        case 'click':
          this.tone({ freq: 760, slideTo: 1040, duration: 0.055, type: 'square', volume: 0.035 });
          break;
        case 'start':
          [392, 523.25, 659.25, 783.99].forEach((f, i) => {
            this.tone({ freq: f, duration: 0.11, type: 'square', volume: 0.036, delay: i * 0.075 });
          });
          break;
        case 'fire':
          this.tone({ freq: 720, slideTo: 240, duration: 0.13, type: 'square', volume: 0.05 });
          this.tone({ freq: 360, slideTo: 170, duration: 0.12, type: 'triangle', volume: 0.05, delay: 0.01 });
          break;
        case 'attach':
          if (kind === 'rock') {
            this.tone({ freq: 150, slideTo: 82, duration: 0.11, type: 'triangle', volume: 0.1 });
            this.noise({ duration: 0.07, volume: 0.055, frequency: 520 });
          } else if (kind === 'gem') {
            this.tone({ freq: 1318.5, duration: 0.08, type: 'triangle', volume: 0.055 });
            this.tone({ freq: 1760, duration: 0.11, type: 'triangle', volume: 0.05, delay: 0.045 });
            this.tone({ freq: 2637, duration: 0.1, type: 'sine', volume: 0.03, delay: 0.08 });
          } else if (kind === 'tnt') {
            this.tone({ freq: 230, slideTo: 180, duration: 0.08, type: 'triangle', volume: 0.045 });
          } else {
            this.tone({ freq: 880, duration: 0.045, type: 'square', volume: 0.035 });
            this.tone({ freq: 1174.7, slideTo: 1480, duration: 0.085, type: 'triangle', volume: 0.065, delay: 0.03 });
          }
          break;
        case 'miss':
          this.tone({ freq: 165, slideTo: 110, duration: 0.085, type: 'triangle', volume: 0.045 });
          this.noise({ duration: 0.045, volume: 0.035, frequency: 700 });
          break;
        case 'collect':
          this._playCollect(kind);
          break;
        case 'tick':
          this.tone({ freq: 1046, duration: 0.035, type: 'square', volume: 0.028 });
          break;
        case 'clear':
          [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
            this.tone({ freq: f, duration: i === 4 ? 0.36 : 0.14, type: 'square', volume: i === 4 ? 0.048 : 0.038, delay: i * 0.095 });
            this.tone({ freq: f / 2, duration: i === 4 ? 0.36 : 0.14, type: 'triangle', volume: 0.04, delay: i * 0.095 });
          });
          this.tone({ freq: 1568, duration: 0.3, type: 'triangle', volume: 0.03, delay: 0.5 });
          break;
        case 'timeup':
          [392, 329.63, 261.63, 196].forEach((f, i) => {
            this.tone({ freq: f, duration: 0.22, type: 'triangle', volume: 0.075, delay: i * 0.17 });
            this.tone({ freq: f, duration: 0.2, type: 'square', volume: 0.023, delay: i * 0.17 });
          });
          break;
        default:
          break;
      }
    }

    _playCollect(kind) {
      if (kind === 'gold') {
        [659.25, 880, 1108.73, 1318.51].forEach((f, i) => {
          this.tone({ freq: f, duration: i === 3 ? 0.16 : 0.07, type: 'square', volume: 0.043, delay: i * 0.06 });
          this.tone({ freq: f * 2, duration: 0.07, type: 'triangle', volume: 0.03, delay: i * 0.06 });
        });
      } else if (kind === 'gem') {
        [1046.5, 1318.51, 1567.98, 2093, 2637.02].forEach((f, i) => {
          this.tone({ freq: f, duration: i === 4 ? 0.26 : 0.1, type: 'triangle', volume: 0.065, delay: i * 0.052 });
          this.tone({ freq: f * 0.5, duration: 0.09, type: 'sine', volume: 0.035, delay: i * 0.052 });
        });
      } else if (kind === 'rock') {
        this.tone({ freq: 196, slideTo: 130, duration: 0.13, type: 'triangle', volume: 0.095 });
        this.tone({ freq: 147, slideTo: 98, duration: 0.14, type: 'triangle', volume: 0.07, delay: 0.07 });
        this.noise({ duration: 0.11, volume: 0.055, frequency: 480 });
      } else if (kind === 'bag') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone({ freq: f, duration: i === 3 ? 0.22 : 0.085, type: 'triangle', volume: 0.075, delay: i * 0.075 });
          this.tone({ freq: f * 2, duration: 0.065, type: 'square', volume: 0.018, delay: i * 0.075 });
        });
      } else if (kind === 'tnt') {
        this.noise({ duration: 0.42, volume: 0.2, frequency: 620, q: 0.6 });
        this.tone({ freq: 155, slideTo: 42, duration: 0.42, type: 'sawtooth', volume: 0.11 });
        this.tone({ freq: 84, slideTo: 38, duration: 0.35, type: 'square', volume: 0.06, delay: 0.02 });
      }
    }
  }

  return { SoundEngine };
});
