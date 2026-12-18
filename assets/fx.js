/* 声音与画面反馈：Web Audio 合成古朴金石音效（编钟/石磬/古筝）+ 战斗伤害数字/抖动/闪光（无外部资源） */
(function (root) {
  'use strict';
  var C = root.MIR_CONFIG;
  var enabled = true; // 声音偏好由账号云端存档管理（state.prefs.sound），FX 只管内存状态

  /* ---------------- 音频图 ---------------- */
  var actx = null, master = null, sfxBus = null, verb = null;

  /* 程序生成的短混响脉冲，给金石之声一点厅堂余韵 */
  function makeVerb(a) {
    try {
      var conv = a.createConvolver();
      var len = Math.floor(a.sampleRate * 1.1);
      var buf = a.createBuffer(2, len, a.sampleRate);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      conv.buffer = buf;
      return conv;
    } catch (err) { return null; }
  }

  function initAudio() {
    if (actx) return true;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    try {
      actx = new AC();
      master = actx.createGain(); master.gain.value = 0.9;
      master.connect(actx.destination);
      sfxBus = actx.createGain(); sfxBus.gain.value = enabled ? 1 : 0;
      sfxBus.connect(master);
      verb = makeVerb(actx);
      if (verb) {
        var vg = actx.createGain(); vg.gain.value = 0.22;
        verb.connect(vg); vg.connect(master);
      }
      return true;
    } catch (err) { actx = null; return false; }
  }

  /* 乐器泛音结构：[频率倍数, 音量比, 波形]
     编钟含非整数倍泛音，石磬偏单一基频，古筝为整数倍谐波 —— 这是古朴音色的关键 */
  var BELL  = [[1, 1, 'sine'], [2, 0.5, 'sine'], [2.4, 0.24, 'triangle'], [3, 0.14, 'sine'], [4.5, 0.07, 'sine']];
  var STONE = [[1, 1, 'triangle'], [2.4, 0.32, 'sine']];
  var PLUCK = [[1, 1, 'triangle'], [2, 0.45, 'sine'], [3, 0.2, 'sine']];

  /* 一次敲击：基频 + 泛音叠加，快速起音、指数衰减 */
  function strike(freq, dur, partials, vol, withVerb, attack) {
    if (!enabled || !initAudio()) return;
    if (actx.state === 'suspended') { try { actx.resume(); } catch (err) { /* ignore */ } }
    var a = actx, t = a.currentTime;
    var atk = attack || 0.005;
    try {
      partials.forEach(function (p) {
        var osc = a.createOscillator();
        var g = a.createGain();
        osc.type = p[2];
        osc.frequency.setValueAtTime(freq * p[0], t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * p[1]), t + atk);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g); g.connect(sfxBus);
        if (withVerb && verb) g.connect(verb);
        osc.start(t); osc.stop(t + dur + 0.03);
      });
    } catch (err) { /* ignore */ }
  }

  /* 依序列敲击（音符数组可为数字或 null 休止） */
  function sequence(notes, step, partials, vol, dur, withVerb) {
    if (!enabled) return;
    notes.forEach(function (f, i) {
      if (!f) return;
      setTimeout(function () { strike(f, dur || step * 1.6, partials, vol, withVerb); }, i * step * 1000);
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
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1000);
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
      if (sfxBus && actx) {
        try { sfxBus.gain.setTargetAtTime(enabled ? 1 : 0, actx.currentTime, 0.04); } catch (err) { /* ignore */ }
      }
    },
    toggle: function () {
      root.FX.setEnabled(!enabled);
      if (enabled) root.FX.click();
      return enabled;
    },
    /* 轻敲石磬：干脆、古朴的界面点击声 */
    click: function () { strike(494, 0.1, STONE, 0.032, false); },
    /* 刀剑闷击：每回合的打击声 */
    hit: function () { strike(150, 0.12, STONE, 0.05, false); },
    /* 金属相击：金币叮当 */
    coin: function () { sequence([880, 1318.5], 0.09, PLUCK, 0.04, 0.22, true); },
    /* 古筝上行：强化成功 */
    enhanceSuccess: function () { sequence([523.25, 659.25, 783.99], 0.09, PLUCK, 0.05, 0.3, true); },
    /* 石磬闷响：强化失败 */
    enhanceFail: function () { strike(196, 0.24, STONE, 0.05, true); },
    /* 编钟齐鸣：胜利 */
    win: function () { sequence([440, 523.25, 659.25, 880], 0.13, BELL, 0.055, 0.75, true); },
    /* 低沉钟声下行：败北 */
    lose: function () { sequence([329.63, 261.63, 196], 0.17, BELL, 0.05, 0.7, true); },
    /* 短促石磬：撤退 */
    retreat: function () { sequence([392, 329.63], 0.13, STONE, 0.038, 0.28, false); },
    stopBattle: clearBattle,
    /* 战斗结算动画：逐回合飘伤害数字 + 受击抖动 + 胜负音效 */
    playBattle: function (result, modal, layer) {
      clearBattle();
      if (!result) return;
      var logs = result.logs || [];
      var stride = logs.length > 16 ? Math.ceil(logs.length / 16) : 1;
      var n = 0;
      logs.forEach(function (l, i) {
        if (i % stride) return;
        var delay = (n++) * 110;
        battleTimers.push(setTimeout(function () {
          spawn(layer, '-' + l.playerDamage, 'out');
          if (l.monsterDamage > 0) {
            spawn(layer, '-' + l.monsterDamage, 'in');
            shake(modal);
          }
          strike(170, 0.09, STONE, 0.035, false);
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
