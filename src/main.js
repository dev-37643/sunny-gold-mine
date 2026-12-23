/*
 * 云端金矿 · 浏览器入口
 * 把纯逻辑引擎、Canvas 渲染器、Web Audio 音效与 DOM 界面粘合在一起。
 */
(function () {
  'use strict';

  const CG = window.CloudGold;
  if (!CG || !CG.GoldMinerEngine || !CG.Renderer) {
    const note = document.createElement('div');
    note.className = 'noscript-note';
    note.textContent = '游戏脚本加载失败，请刷新页面重试。';
    document.body.appendChild(note);
    return;
  }

  const { GoldMinerEngine, Renderer, SoundEngine, buildLevel } = CG;
  const STORAGE_KEY = 'cloudGold.save.v1';

  const $ = (id) => document.getElementById(id);
  const dom = {
    frame: $('gameFrame'),
    canvas: $('gameCanvas'),
    hud: $('hud'),
    hudLevelNo: $('hudLevelNo'),
    hudLevelName: $('hudLevelName'),
    hudBankroll: $('hudBankroll'),
    hudGoal: $('hudGoal'),
    hudEarnings: $('hudEarnings'),
    hudTime: $('hudTime'),
    goalBar: $('goalBar'),
    goalFill: $('goalFill'),
    timerCard: $('timerCard'),
    screenTitle: $('screenTitle'),
    screenPause: $('screenPause'),
    screenClear: $('screenClear'),
    screenOver: $('screenOver'),
    btnStart: $('btnStart'),
    btnPause: $('btnPause'),
    btnMute: $('btnMute'),
    btnShootTouch: $('btnShootTouch'),
    btnResume: $('btnResume'),
    btnRestartLevel: $('btnRestartLevel'),
    btnNextLevel: $('btnNextLevel'),
    btnRetry: $('btnRetry'),
    btnHome: $('btnHome'),
    bestTitle: $('bestTitle'),
    liveRegion: $('liveRegion'),
    clearStars: $('clearStars'),
    clearSub: $('clearSub'),
    clearEarnings: $('clearEarnings'),
    clearTimeLeft: $('clearTimeLeft'),
    clearBonus: $('clearBonus'),
    clearBankroll: $('clearBankroll'),
    nextName: $('nextName'),
    nextGoal: $('nextGoal'),
    overSub: $('overSub'),
    overEarnings: $('overEarnings'),
    overLevel: $('overLevel'),
    overBest: $('overBest'),
    overBankroll: $('overBankroll'),
    overTip: $('overTip'),
  };

  /* ---------------------------------------------------------------------- */
  /* 本地记录：最佳资产与静音偏好                                            */
  /* ---------------------------------------------------------------------- */

  function loadSave() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      return parsed;
    } catch (error) {
      return {};
    }
  }

  const saved = loadSave();
  let bestBankroll = Number.isFinite(saved.bestBankroll) ? Math.max(0, Math.floor(saved.bestBankroll)) : 0;
  const initiallyMuted = Boolean(saved.muted);

  const engine = new GoldMinerEngine();
  const renderer = new Renderer(dom.canvas);
  const audio = new SoundEngine();
  audio.setMuted(initiallyMuted);

  renderer.prepareLevel(engine.level);

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        bestBankroll,
        muted: audio.muted,
      }));
    } catch (error) { /* 隐私模式或 file:// 禁用存储时忽略 */ }
  }

  /* ---------------------------------------------------------------------- */
  /* 文案与 HUD                                                              */
  /* ---------------------------------------------------------------------- */

  function formatMoney(value) {
    const rounded = Math.round(Number(value) || 0);
    const sign = rounded < 0 ? '-' : '';
    return sign + '$' + Math.abs(rounded).toLocaleString('en-US');
  }

  let liveTimer = null;
  function announce(message) {
    if (!dom.liveRegion) return;
    window.clearTimeout(liveTimer);
    dom.liveRegion.textContent = '';
    liveTimer = window.setTimeout(() => { dom.liveRegion.textContent = message; }, 45);
  }

  const hudCache = {};

  function setText(node, key, value) {
    if (hudCache[key] === value) return;
    hudCache[key] = value;
    node.textContent = value;
  }

  function syncHud(force = false) {
    const level = engine.level;
    const goal = level.goal;
    const progress = Math.max(0, Math.min(1, engine.earnings / goal));
    const percent = (progress * 100).toFixed(1) + '%';
    const secs = engine.timeLeftWhole;

    setText(dom.hudLevelNo, 'levelNo', String(level.number).padStart(2, '0'));
    setText(dom.hudLevelName, 'levelName', level.name);
    setText(dom.hudBankroll, 'bankroll', formatMoney(engine.bankroll));
    setText(dom.hudGoal, 'goal', formatMoney(goal));
    setText(dom.hudEarnings, 'earnings', formatMoney(engine.earnings));
    setText(dom.hudTime, 'time', String(secs).padStart(2, '0'));

    if (force || hudCache.percent !== percent) {
      hudCache.percent = percent;
      dom.goalFill.style.width = percent;
    }
    const earnedNow = String(Math.max(0, engine.earnings));
    if (force || hudCache.ariaNow !== earnedNow) {
      hudCache.ariaNow = earnedNow;
      dom.goalBar.setAttribute('aria-valuenow', earnedNow);
    }
    if (force || hudCache.ariaMax !== String(goal)) {
      hudCache.ariaMax = String(goal);
      dom.goalBar.setAttribute('aria-valuemax', String(goal));
      dom.goalBar.setAttribute('aria-valuetext', '已赚 ' + formatMoney(engine.earnings) + '，目标 ' + formatMoney(goal));
    }
    const low = engine.phase === 'playing' && engine.timeLeft <= 10.0;
    if (hudCache.low !== low) {
      hudCache.low = low;
      dom.timerCard.classList.toggle('is-low', low);
    }
  }

  function updateTitleRecord() {
    dom.bestTitle.textContent = formatMoney(bestBankroll);
  }

  function updateMuteButton() {
    const muted = audio.muted;
    dom.btnMute.classList.toggle('is-muted', muted);
    dom.btnMute.setAttribute('aria-pressed', String(muted));
    dom.btnMute.setAttribute('aria-label', muted ? '开启音效' : '关闭音效');
    dom.btnMute.title = muted ? '开启音效 (M)' : '静音 (M)';
  }

  function updateBest() {
    if (engine.bankroll > bestBankroll) {
      bestBankroll = engine.bankroll;
      saveState();
      updateTitleRecord();
    }
  }

  /* ---------------------------------------------------------------------- */
  /* 界面状态切换                                                            */
  /* ---------------------------------------------------------------------- */

  const modalScreens = {
    paused: dom.screenPause,
    clear: dom.screenClear,
    over: dom.screenOver,
  };

  function focusSoon(target, expectedPhase) {
    window.requestAnimationFrame(() => {
      if (engine.phase !== expectedPhase) return;
      try { target.focus({ preventScroll: true }); } catch (error) { target.focus(); }
    });
  }

  function syncPhaseUI() {
    const phase = engine.phase;
    dom.frame.dataset.phase = phase;
    document.body.dataset.phase = phase;

    dom.screenTitle.hidden = phase !== 'title';
    for (const key of Object.keys(modalScreens)) {
      modalScreens[key].hidden = key !== phase;
    }

    const showHud = phase === 'playing';
    dom.hud.setAttribute('aria-hidden', String(!showHud));
    dom.hud.inert = !showHud;

    if (phase === 'playing') {
      hudCache.low = null;
      const active = document.activeElement;
      if (active && typeof active.blur === 'function' && active !== document.body) active.blur();
    } else if (phase === 'paused') {
      focusSoon(dom.btnResume, 'paused');
    } else if (phase === 'clear') {
      focusSoon(dom.btnNextLevel, 'clear');
    } else if (phase === 'over') {
      focusSoon(dom.btnRetry, 'over');
    }
    syncHud(true);
  }

  /* ---------------------------------------------------------------------- */
  /* 弹窗内容                                                                */
  /* ---------------------------------------------------------------------- */

  function fillStars(timeLeft, timeLimit) {
    const ratio = timeLimit > 0 ? timeLeft / timeLimit : 0;
    const earned = ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : 1;
    dom.clearStars.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const star = document.createElement('span');
      star.textContent = '★';
      if (i < earned) star.className = 'is-on';
      dom.clearStars.appendChild(star);
    }
  }

  function showClearResult(payload) {
    const level = payload.level;
    fillStars(payload.timeLeft, level.timeLimit);
    dom.clearSub.textContent = '第 ' + level.number + ' 关 · ' + level.name;
    dom.clearEarnings.textContent = formatMoney(payload.earnings);
    dom.clearTimeLeft.textContent = String(Math.max(0, Math.ceil(payload.timeLeft - 1e-9)));
    dom.clearBonus.textContent = '+' + formatMoney(payload.timeBonus);
    dom.clearBankroll.textContent = formatMoney(payload.bankroll);

    let nextLevel = null;
    try { nextLevel = buildLevel(level.index + 1); } catch (error) { nextLevel = null; }
    dom.nextName.textContent = nextLevel ? '第 ' + nextLevel.number + ' 关 · ' + nextLevel.name : '更深的矿脉';
    dom.nextGoal.textContent = nextLevel ? formatMoney(nextLevel.goal) : '???';
  }

  function showOverResult(payload) {
    const level = payload.level;
    const missing = Math.max(0, level.goal - payload.earnings);
    dom.overSub.textContent = '第 ' + level.number + ' 关 · ' + level.name + (missing > 0 ? '：还差 ' + formatMoney(missing) + ' 就达标了' : '：就差一点点！');
    dom.overEarnings.textContent = formatMoney(payload.earnings) + ' / ' + formatMoney(level.goal);
    dom.overLevel.textContent = '第 ' + level.number + ' 关';
    dom.overBest.textContent = formatMoney(bestBankroll);
    dom.overBankroll.textContent = formatMoney(payload.bankroll);
    dom.overTip.textContent = '小提示：' + level.tip;
  }

  /* ---------------------------------------------------------------------- */
  /* 引擎事件 → 声音 / 画面 / 界面                                           */
  /* ---------------------------------------------------------------------- */

  engine.on('start', (payload) => {
    renderer.prepareLevel(payload.level);
    syncPhaseUI();
    syncHud(true);
  });

  engine.on('fire', () => {
    audio.play('fire');
  });

  engine.on('attach', (payload) => {
    audio.play('attach', payload);
    renderer.onAttach(payload);
  });

  engine.on('miss', (payload) => {
    audio.play('miss');
    renderer.onMiss(payload);
  });

  engine.on('collect', (payload) => {
    renderer.onCollect(payload);
    audio.play('collect', payload);
    updateBest();

    if (payload.kind === 'tnt') {
      announce('哎呀，是炸药！损失 ' + formatMoney(Math.abs(payload.value)));
    } else if (payload.kind === 'bag') {
      announce('神秘袋里是 ' + formatMoney(payload.value) + '！');
    } else {
      announce(payload.item.name + '，加 ' + formatMoney(payload.value) + '。本关已赚 ' + formatMoney(payload.earnings));
    }
  });

  engine.on('tick', (payload) => {
    audio.play('tick', payload);
  });

  engine.on('clear', (payload) => {
    updateBest();
    audio.play('clear');
    showClearResult(payload);
    syncPhaseUI();
    announce('目标达成！本关收入 ' + formatMoney(payload.earnings) + '，总资产 ' + formatMoney(payload.bankroll));
  });

  engine.on('timeup', (payload) => {
    updateBest();
    audio.play('timeup');
    showOverResult(payload);
    syncPhaseUI();
    announce('时间到！本关收入 ' + formatMoney(payload.earnings) + '，目标 ' + formatMoney(payload.level.goal));
  });

  engine.on('pause', syncPhaseUI);
  engine.on('resume', syncPhaseUI);

  /* ---------------------------------------------------------------------- */
  /* 玩家操作                                                                */
  /* ---------------------------------------------------------------------- */

  function startNewRun() {
    if (engine.phase !== 'title') return;
    audio.unlock();
    audio.play('start');
    engine.startRun();
  }

  function pauseGame() {
    if (engine.pause()) audio.play('click');
  }

  function resumeGame() {
    if (engine.resume()) audio.play('click');
  }

  function nextLevel() {
    if (engine.phase !== 'clear') return;
    audio.unlock();
    audio.play('click');
    engine.startLevel(engine.levelIndex + 1, engine.bankroll);
  }

  function retryLevel() {
    if (engine.phase !== 'over') return;
    audio.unlock();
    audio.play('click');
    engine.retryLevel();
  }

  function restartCurrentLevel() {
    if (engine.phase !== 'paused') return;
    audio.unlock();
    audio.play('click');
    engine.startLevel(engine.levelIndex, engine.levelEntryBankroll);
  }

  function restartFromScratch() {
    if (engine.phase !== 'over') return;
    audio.unlock();
    audio.play('click');
    engine.startRun();
  }

  function toggleMute() {
    audio.unlock();
    const nowMuted = audio.toggleMuted();
    updateMuteButton();
    saveState();
    if (!nowMuted) audio.play('click');
    announce(nowMuted ? '音效已关闭' : '音效已开启');
  }

  function tryShoot() {
    if (engine.phase !== 'playing') return;
    engine.fire();
  }

  dom.btnStart.addEventListener('click', (event) => {
    event.preventDefault();
    startNewRun();
  });
  dom.btnPause.addEventListener('click', (event) => {
    event.preventDefault();
    audio.unlock();
    pauseGame();
  });
  dom.btnMute.addEventListener('click', (event) => {
    event.preventDefault();
    toggleMute();
  });
  dom.btnResume.addEventListener('click', (event) => {
    event.preventDefault();
    audio.unlock();
    resumeGame();
  });
  dom.btnRestartLevel.addEventListener('click', (event) => {
    event.preventDefault();
    restartCurrentLevel();
  });
  dom.btnNextLevel.addEventListener('click', (event) => {
    event.preventDefault();
    nextLevel();
  });
  dom.btnRetry.addEventListener('click', (event) => {
    event.preventDefault();
    retryLevel();
  });
  dom.btnHome.addEventListener('click', (event) => {
    event.preventDefault();
    restartFromScratch();
  });
  dom.btnShootTouch.addEventListener('click', (event) => {
    event.preventDefault();
    audio.unlock();
    tryShoot();
  });

  dom.canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    if (engine.phase !== 'playing') return;
    event.preventDefault();
    audio.unlock();
    tryShoot();
  });

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const code = event.code;

    if (code === 'KeyM') {
      if (event.repeat) return;
      event.preventDefault();
      toggleMute();
      return;
    }
    if (event.repeat) return;

    switch (engine.phase) {
      case 'title':
        if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          event.preventDefault();
          startNewRun();
        }
        break;
      case 'playing':
        if (code === 'Space' || code === 'ArrowDown' || code === 'KeyS' || code === 'Enter' || code === 'NumpadEnter') {
          event.preventDefault();
          audio.unlock();
          tryShoot();
        } else if (code === 'KeyP' || code === 'Escape') {
          event.preventDefault();
          pauseGame();
        }
        break;
      case 'paused':
        if (code === 'KeyP' || code === 'Escape' || code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          event.preventDefault();
          resumeGame();
        } else if (code === 'KeyR') {
          event.preventDefault();
          restartCurrentLevel();
        }
        break;
      case 'clear':
        if (code === 'Enter' || code === 'NumpadEnter') {
          event.preventDefault();
          nextLevel();
        }
        break;
      case 'over':
        if (code === 'Enter' || code === 'NumpadEnter') {
          event.preventDefault();
          retryLevel();
        }
        break;
      default:
        break;
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.phase === 'playing') engine.pause();
  });

  /* ---------------------------------------------------------------------- */
  /* 主循环                                                                  */
  /* ---------------------------------------------------------------------- */

  let lastTimestamp = performance.now();

  function frame(now) {
    const rawDt = Math.max(0, Math.min(0.25, (now - lastTimestamp) / 1000));
    lastTimestamp = now;

    if (engine.phase === 'playing') {
      // 将一帧拆成最多 50ms 的子步，既保持真实时间流速，也防止抓钩穿模。
      let remaining = rawDt;
      while (remaining > 1e-6 && engine.phase === 'playing') {
        const step = Math.min(remaining, 0.05);
        engine.update(step);
        remaining -= step;
      }
    } else if (engine.phase === 'title') {
      engine.update(rawDt);
    }

    renderer.update(rawDt);
    renderer.render(engine);
    syncHud();
    window.requestAnimationFrame(frame);
  }

  /* ---------------------------------------------------------------------- */
  /* 初始化                                                                  */
  /* ---------------------------------------------------------------------- */

  updateTitleRecord();
  updateMuteButton();
  syncPhaseUI();
  window.requestAnimationFrame(frame);

  // 调试 / 自动化验收入口（不参与正常玩法逻辑）。
  window.CloudGoldGame = { engine, renderer, audio };
})();
