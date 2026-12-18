/* UI 基座：全局状态、渲染调度、路由与地图进出、主题、存档提示、游玩时长 */
(function () {
  'use strict';
  var C = window.MIR_CONFIG;
  var U = window.MIR.util;
  var UI = window.UI = window.UI || {};

  UI.pages = UI.pages || {};
  UI.el = {};
  UI.App = {
    state: null,
    page: 'home',
    result: null,
    modalCtx: null,
    theme: 'immersive',
    inField: false,
    awaitName: false
  };
  var App = UI.App;
  var toastTimer = null;
  var confirmCb = null;
  var lastTick = 0;
  var playTimer = null;

  function qs(sel) { return document.querySelector(sel); }
  function qsa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
  function fmt(n) { return U.fmt(n); }

  function formatDuration(ms) {
    var total = Math.floor((ms || 0) / 1000);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    if (h > 0) return h + ' 小时 ' + m + ' 分';
    if (m > 0) return m + ' 分 ' + s + ' 秒';
    return s + ' 秒';
  }

  function closeConfirm() {
    confirmCb = null;
    if (UI.el.confirmLayer) UI.el.confirmLayer.hidden = true;
  }

  function openConfirm(opts) {
    opts = opts || {};
    confirmCb = typeof opts.onOk === 'function' ? opts.onOk : null;
    if (UI.el.confirmText) UI.el.confirmText.textContent = opts.text || '';
    if (UI.el.confirmOk) UI.el.confirmOk.textContent = opts.okText || '确认';
    if (UI.el.confirmLayer) UI.el.confirmLayer.hidden = false;
  }

  function acceptConfirm() {
    var cb = confirmCb;
    closeConfirm();
    if (cb) cb();
  }

  function confirmIsOpen() {
    return !!(UI.el.confirmLayer && !UI.el.confirmLayer.hidden);
  }

  function toast(msg, type) {
    var el = UI.el.toast;
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast show' + (type ? ' toast-' + type : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, C.UI.TOAST_MS);
  }

  function save(silent) {
    if (App.awaitName) return;
    try {
      window.MIR.state.savePlayer(App.state);
      if (silent) return;
      var d = new Date();
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      var ss = String(d.getSeconds()).padStart(2, '0');
      var hint = UI.el.saveHint;
      if (hint) {
        hint.textContent = '已保存 ' + hh + ':' + mm + ':' + ss;
        hint.classList.add('flash');
        setTimeout(function () { hint.classList.remove('flash'); }, C.UI.SAVE_FLASH_MS);
      }
    } catch (err) {
      if (UI.el.saveHint) UI.el.saveHint.textContent = '本地存档不可用';
    }
  }

  function statText(stats) {
    var parts = [];
    if (stats.atk) parts.push('攻击 +' + stats.atk);
    if (stats.def) parts.push('防御 +' + stats.def);
    if (stats.hp) parts.push('血量 +' + stats.hp);
    if (stats.luck) parts.push('幸运 +' + stats.luck);
    return parts.length ? parts.join(' · ') : '无属性';
  }

  function bottleClass(key) {
    return key === 'mid' ? 'mid' : key === 'large' ? 'large' : 'small';
  }

  /* 规则文案统一从配置生成，首页与角色页共用 */
  function powerFormulaText() {
    return '攻击×' + C.POWER.ATK + ' + 防御×' + C.POWER.DEF + ' + 血量上限×' + C.POWER.HP;
  }

  function damageFormulaText() {
    return '(攻击×(1+幸运/100)×' + Math.round(C.BATTLE.ROLL_MIN * 100) + '%~' + Math.round(C.BATTLE.ROLL_MAX * 100)
      + '% − 有效防御×' + Math.round(C.BATTLE.ROLL_MIN * 100) + '%~' + Math.round(C.BATTLE.ROLL_MAX * 100)
      + '%)，有效防御 = min(防御, 攻击×' + C.BATTLE.DEF_CAP_RATIO + ')，保底 ' + C.BATTLE.MIN_DAMAGE + ' 点';
  }

  function dropRuleText() {
    var d = C.DROP.COUNT;
    var white = Math.round((d.white.chance || 0) * 100);
    var blueExtra = Math.round((d.blue.extraChance || 0) * 100);
    return '白 ' + white + '% 一件；蓝必掉' + (blueExtra ? ' + ' + blueExtra + '% 额外' : '')
      + '；红必掉 ' + (d.red.base || 0) + ' 件';
  }

  function seriesNames() {
    return C.MAPS.map(function (m) { return m.setName.replace('套', ''); });
  }

  function statusHtml() {
    var state = App.state;
    var stats = window.MIR.stats.totalStats(state);
    var power = window.MIR.stats.playerPower(state);
    var pct = U.clamp(state.hp / stats.hp * 100, 0, 100);
    return '' +
      '<div class="hero-id"><span class="hero-name">' + state.name + '</span><span class="lv-chip">Lv.' + state.level + '</span></div>' +
      '<div class="power-chip">战力 <b>' + fmt(power) + '</b></div>' +
      '<div class="hp">' +
        '<div class="hp-text">血量 ' + fmt(state.hp) + ' / ' + fmt(stats.hp) + '</div>' +
        '<div class="hpbar' + (pct < 35 ? ' low' : '') + '"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
      '</div>' +
      '<div class="res-chips">' +
        '<span>金币 ' + fmt(state.gold) + '</span>' +
        '<span>小血瓶 ×' + state.potions.small + '</span>' +
        '<span>中血瓶 ×' + state.potions.mid + '</span>' +
        '<span class="' + (state.potions.large ? '' : 'dim') + '">大血瓶 ×' + state.potions.large + '</span>' +
      '</div>';
  }

  function pageHtml() {
    var fn = UI.pages[App.page] || UI.pages.home;
    return fn();
  }

  function render() {
    UI.el.statusbar.innerHTML = statusHtml();
    UI.el.view.innerHTML = pageHtml();
    qsa('.gnav').forEach(function (b) {
      var go = b.dataset.go;
      var locked = (go === 'town' && App.inField)
        || (go === 'home' && App.inField)
        || (go === 'map' && !App.inField);
      b.classList.toggle('active', go === App.page);
      b.classList.toggle('locked', locked);
      b.setAttribute('aria-disabled', locked ? 'true' : 'false');
      b.title = locked
        ? (go === 'map' ? '请到比奇城传送阵进入地图' : '已出城：请用地图内的「返回比奇城」回城')
        : '';
    });
  }

  function setPage(next, opts) {
    opts = opts || {};
    if (App.inField && (next === 'town' || next === 'home') && !opts.returnTown) {
      toast('已出城，请用地图内的「返回比奇城」回城');
      return;
    }
    if (next === 'map' && !App.inField) {
      toast('请到比奇城传送阵进入地图');
      return;
    }
    App.page = next;
    UI.el.layer.hidden = true;
    App.modalCtx = null;
    render();
    if (opts.scroll !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function returnTown() {
    App.inField = false;
    App.result = null;
    setPage('town', { returnTown: true });
  }

  function applyTheme(theme, opts) {
    opts = opts || {};
    if (theme !== 'moyu') theme = 'immersive';
    App.theme = theme;
    document.body.classList.toggle('theme-moyu', theme === 'moyu');
    qsa('.theme-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.theme === theme);
    });
    try { localStorage.setItem(C.STORAGE.THEME_KEY, theme); } catch (err) { /* ignore */ }
    if (opts.url !== false) {
      var params = new URLSearchParams(location.search);
      if (theme === 'moyu') params.set('theme', 'moyu');
      else params.delete('theme');
      var search = params.toString();
      try {
        history.replaceState(null, '', location.pathname + (search ? '?' + search : ''));
      } catch (err) {
        /* file:// 等环境下不允许改地址栏，忽略即可 */
      }
    }
    if (App.modalCtx && UI.modal) UI.modal.render();
  }

  function afterChange(msg, rerender) {
    save();
    if (rerender !== false) render();
    if (msg) toast(msg);
  }

  /* 游玩时长：定时累计并静默存档，离开页面时再补一次 */
  function addPlayTime() {
    var now = Date.now();
    if (lastTick) {
      var d = now - lastTick;
      if (d > 0 && d < 300000) {
        if (!App.state.metrics) App.state.metrics = { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0 };
        App.state.metrics.playMs += d;
      }
    }
    lastTick = now;
  }

  function startPlayClock() {
    lastTick = Date.now();
    playTimer = setInterval(function () {
      addPlayTime();
      save(true);
      var el = qs('#homePlayTime');
      if (el) el.textContent = formatDuration(App.state.metrics.playMs);
    }, C.UI.PLAY_TICK_MS);
    window.addEventListener('beforeunload', function () {
      addPlayTime();
      save(true);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        addPlayTime();
        save(true);
      }
    });
  }

  function updateSoundBtn() {
    var btn = UI.el.soundBtn;
    if (!btn) return;
    var on = window.FX.isEnabled();
    btn.textContent = on ? '音效：开' : '音效：关';
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function boot() {
    UI.el = {
      layer: qs('#modalLayer'),
      confirmLayer: qs('#confirmLayer'),
      confirmText: qs('#confirmText'),
      confirmOk: qs('[data-confirm-ok]'),
      nameLayer: qs('#nameLayer'),
      nameInput: qs('#nameInput'),
      nameError: qs('#nameError'),
      nameNotice: qs('#nameNotice'),
      view: qs('#view'),
      statusbar: qs('#statusbar'),
      toast: qs('#toast'),
      saveHint: qs('#saveHint'),
      verChip: qs('#verChip'),
      soundBtn: qs('#soundBtn')
    };

    var res = window.MIR.state.loadResult();
    App.state = res.player;
    App.fresh = res.fresh;
    App.versionReset = res.reset;
    App.migrated = !!res.migrated;
    App.awaitName = !!(res.fresh || res.reset);

    if (UI.el.verChip) {
      UI.el.verChip.textContent = 'v' + C.SAVE_VERSION;
      UI.el.verChip.title = '存档版本 v' + C.SAVE_VERSION + '（v5 旧档可迁移，更早版本自动重置）';
    }
    updateSoundBtn();

    var params = new URLSearchParams(location.search);
    var savedTheme = null;
    try { savedTheme = localStorage.getItem(C.STORAGE.THEME_KEY); } catch (err) { /* ignore */ }
    applyTheme(params.get('theme') || savedTheme || 'immersive', { url: false });
    save();
    render();
    startPlayClock();

    if (res.fresh || res.reset) {
      var notice = '';
      if (res.reset) {
        notice = '存档版本已升级到 v' + C.SAVE_VERSION
          + (res.oldVersion ? '（旧档 v' + res.oldVersion + '）' : '')
          + '，旧进度已重置，请重新取名。';
      }
      UI.namePrompt.open({ notice: notice });
    } else if (res.migrated) {
      toast('存档已迁移到 v' + C.SAVE_VERSION + '：等级上限取消，升级经验与怪物等级/经验按新规则重算，怪单已刷新');
    }
  }

  UI.qs = qs;
  UI.qsa = qsa;
  UI.fmt = fmt;
  UI.formatDuration = formatDuration;
  UI.toast = toast;
  UI.confirm = { open: openConfirm, close: closeConfirm, accept: acceptConfirm, isOpen: confirmIsOpen };
  UI.save = save;
  UI.statText = statText;
  UI.bottleClass = bottleClass;
  UI.powerFormulaText = powerFormulaText;
  UI.damageFormulaText = damageFormulaText;
  UI.dropRuleText = dropRuleText;
  UI.seriesNames = seriesNames;
  UI.statusHtml = statusHtml;
  UI.render = render;
  UI.pageHtml = pageHtml;
  UI.setPage = setPage;
  UI.returnTown = returnTown;
  UI.applyTheme = applyTheme;
  UI.afterChange = afterChange;
  UI.updateSoundBtn = updateSoundBtn;
  UI.boot = boot;
})();
