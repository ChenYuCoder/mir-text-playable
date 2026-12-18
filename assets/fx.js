/* 声音与画面反馈：Web Audio 合成音效 + 战斗伤害数字/抖动/闪光（无外部资源） */
(function (root) {
  'use strict';
  var C = root.MIR_CONFIG;
  var enabled = true;
  try { enabled = localStorage.getItem(C.STORAGE.SOUND_KEY) !== 'off'; } catch (err) { /* ignore */ }

  var actx = null;
  function ctx() {
    if (!enabled) return null;
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      if (!actx) actx = new AC();
      if (actx.state === 'suspended') actx.resume();
      return actx;
    } catch (err) {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slide) {
    var a = ctx();
    if (!a) return;
    try {
      var osc = a.createOscillator();
      var gain = a.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, a.currentTime);
      if (slide) osc.frequency.exponentialRampToValueAtTime(slide, a.currentTime + dur);
      gain.gain.setValueAtTime(0.0001, a.currentTime);
      gain.gain.exponentialRampToValueAtTime(vol || 0.04, a.currentTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      osc.connect(gain);
      gain.connect(a.destination);
      osc.start();
      osc.stop(a.currentTime + dur + 0.02);
    } catch (err) { /* ignore */ }
  }

  function seq(notes, step, type, vol) {
    if (!enabled) return;
    notes.forEach(function (f, i) {
      setTimeout(function () { tone(f, step * 0.9, type, vol); }, i * step * 1000);
    });
  }

  var battleTimers = [];

  function clearBattle() {
    battleTimers.forEach(function (t) { clearTimeout(t); });
    battleTimers = [];
  }

  function spawn(layer, text, cls) {
    if (!layer) return;
    var el = document.createElement('span');
    el.className = 'dmg-float ' + cls;
    el.textContent = text;
    el.style.left = (32 + Math.random() * 36) + '%';
    el.style.top = (24 + Math.random() * 30) + '%';
    layer.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 1000);
  }

  function shake(el) {
    if (!el) return;
    el.classList.remove('fx-shake');
    void el.offsetWidth;
    el.classList.add('fx-shake');
  }

  function flash(el, cls) {
    if (!el) return;
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, 700);
  }

  root.FX = {
    isEnabled: function () { return enabled; },
    setEnabled: function (v) {
      enabled = !!v;
      try { localStorage.setItem(C.STORAGE.SOUND_KEY, enabled ? 'on' : 'off'); } catch (err) { /* ignore */ }
    },
    toggle: function () {
      root.FX.setEnabled(!enabled);
      if (enabled) root.FX.click();
      return enabled;
    },
    click: function () { tone(520, 0.05, 'square', 0.022, 700); },
    hit: function () { tone(170, 0.08, 'triangle', 0.05, 70); },
    coin: function () { seq([988, 1319], 0.06, 'square', 0.028); },
    enhanceSuccess: function () { seq([659, 880, 1175], 0.07, 'triangle', 0.04); },
    enhanceFail: function () { seq([220, 165], 0.12, 'sawtooth', 0.045); },
    win: function () { seq([523, 659, 784, 1046], 0.09, 'triangle', 0.04); },
    lose: function () { seq([330, 262, 196, 147], 0.12, 'sawtooth', 0.032); },
    retreat: function () { seq([392, 330], 0.1, 'triangle', 0.03); },
    stopBattle: clearBattle,
    /* 战斗结算动画：逐回合飘伤害数字 + 受击抖动 + 胜负音效 */
    playBattle: function (result, modal, layer) {
      clearBattle();
      if (!result) return;
      var logs = result.logs || [];
      var step = logs.length > 16 ? Math.ceil(logs.length / 16) : 1;
      var n = 0;
      logs.forEach(function (l, i) {
        if (i % step) return;
        var delay = (n++) * 110;
        battleTimers.push(setTimeout(function () {
          spawn(layer, '-' + l.playerDamage, 'out');
          if (l.monsterDamage > 0) {
            spawn(layer, '-' + l.monsterDamage, 'in');
            shake(modal);
          }
          tone(180, 0.045, 'triangle', 0.03, 90);
        }, delay));
      });
      var end = n * 110 + 160;
      battleTimers.push(setTimeout(function () {
        if (result.win) {
          if (modal) {
            modal.classList.add('fx-win');
            setTimeout(function () { modal.classList.remove('fx-win'); }, 900);
          }
          root.FX.win();
        } else if (result.retreat) {
          root.FX.retreat();
        } else {
          flash(modal, 'fx-lose');
          root.FX.lose();
        }
      }, end));
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
