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

  /* 云端存档：串行化保存，避免静默定时器并发堆积；失败可重试 */
  var saveState = { inflight: false, pending: false, lastOk: 0, failCount: 0 };

  function stampSaved() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    var hint = UI.el.saveHint;
    if (!hint) return;
    hint.textContent = '云端已保存 ' + hh + ':' + mm + ':' + ss;
    hint.classList.remove('offline');
    hint.classList.add('flash');
    setTimeout(function () { hint.classList.remove('flash'); }, C.UI.SAVE_FLASH_MS);
  }

  function save(silent) {
    if (App.awaitName || !App.state || !window.MIR.api.isLoggedIn()) return;
    if (saveState.inflight) { saveState.pending = true; return; }
    saveState.inflight = true;
    var snapshot = App.state; // 上报当时的状态快照，后续变更由 pending 再触发
    window.MIR.api.save(snapshot).then(function () {
      saveState.inflight = false;
      saveState.lastOk = Date.now();
      saveState.failCount = 0;
      if (!silent) stampSaved();
      if (saveState.pending) { saveState.pending = false; save(true); }
    }).catch(function (err) {
      saveState.inflight = false;
      saveState.failCount += 1;
      if (UI.el.saveHint) {
        UI.el.saveHint.textContent = '云端连接失败，重试中';
        UI.el.saveHint.classList.add('offline');
      }
      if (err && err.status === 401) {
        // 令牌失效：回落登录界面，提示重新登录
        if (typeof UI.handleSessionLost === 'function') UI.handleSessionLost();
      } else {
        setTimeout(function () { save(true); }, Math.min(15000, 1000 * saveState.failCount));
      }
    });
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
    return '攻击×' + C.POWER.ATK + ' + 防御×' + C.POWER.DEF + ' + 血量上限×' + C.POWER.HP
      + ' + 幸运×' + (C.POWER.LUCK || 0);
  }

  function damageFormulaText() {
    return '攻击×[' + Math.round(C.BATTLE.ROLL_MIN * 100) + '%+幸运×' + C.FORMULA.luckPerPointPct().toFixed(2) + '%~' + Math.round(C.BATTLE.ROLL_MAX * 100)
      + '%] − 有效防御×' + Math.round(C.BATTLE.ROLL_MIN * 100) + '%~' + Math.round(C.BATTLE.ROLL_MAX * 100)
      + '%，有效防御 = min(防御, 攻击×' + C.BATTLE.DEF_CAP_RATIO + ')，保底 ' + C.BATTLE.MIN_DAMAGE + ' 点；幸运只抬攻击下限，不放大攻击';
  }

  function dropRuleText() {
    var d = C.DROP.COUNT;
    var white = Math.round((d.white.chance || 0) * 100);
    var blueExtra = Math.round((d.blue.extraChance || 0) * 100);
    var redExtra = Math.round((d.red.extraChance || 0) * 100);
    var guaranteeShort = { white: '白', green: '绿', blue: '蓝', purple: '紫', yellow: '黄' };
    var guaranteed = C.DROP.GUARANTEE && C.DROP.GUARANTEE.red;
    var guaranteeLabel = guaranteed ? (guaranteeShort[guaranteed] || guaranteed) : '';
    return '白 ' + white + '% 一件；蓝必掉 1' + (blueExtra ? ' + ' + blueExtra + '% 额外' : '')
      + '；红（首领）必掉 ' + d.red.base + (redExtra ? ' + ' + redExtra + '% 额外' : '')
      + ' 件' + (guaranteeLabel ? '，且保底 1 件 ' + guaranteeLabel + ' 以上' : '');
  }

  function seriesNames() {
    return C.MAPS.map(function (m) { return m.setName.replace('套', ''); });
  }

  /* 进入难度：标签与当前难度下某图的白/蓝/红占比（整数且和为 100） */
  function modeLabel(modeKey) {
    return C.FORMULA.difficultyMode(modeKey).label;
  }

  function tierPills(map, modeKey) {
    var w = window.MIR.maps.tierWeightsOf(map, modeKey);
    var white = Math.round(w.white);
    var blue = Math.round(w.blue);
    var red = 100 - white - blue;
    return '<span class="tier-pill q-white">白 ' + white + '%</span>' +
      '<span class="tier-pill q-blue">蓝 ' + blue + '%</span>' +
      '<span class="tier-pill q-red">红 ' + red + '%</span>';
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
    /* 非首页启用「应用式固定视口」布局：body 不滚动，页面区内部承载 */
    document.body.dataset.page = App.page;
    document.body.classList.toggle('compact', App.page !== 'home');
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
    if (next === 'rank' && UI.rankPage) UI.rankPage.load(false);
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
    /* 登录态：偏好写入存档上云，本地不落任何游戏/偏好数据；未登录态：临时记忆外观 */
    if (App.state && !App.awaitName) {
      if (!App.state.prefs) App.state.prefs = {};
      App.state.prefs.theme = theme;
      if (opts.persist !== false) save(true);
    } else {
      try { localStorage.setItem(C.STORAGE.THEME_KEY, theme); } catch (err) { /* ignore */ }
    }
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
        if (!App.state.metrics) App.state.metrics = { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0, bossKills: 0 };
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
    /* 榜单在排行榜页时每 30 秒静默刷新 */
    setInterval(function () {
      if (App.page === 'rank' && UI.rankPage) UI.rankPage.load(true);
    }, 30000);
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
    btn.textContent = on ? '声音：开' : '声音：关';
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function boot() {
    UI.el = {
      layer: qs('#modalLayer'),
      confirmLayer: qs('#confirmLayer'),
      confirmText: qs('#confirmText'),
      confirmOk: qs('[data-confirm-ok]'),
      authLayer: qs('#authLayer'),
      view: qs('#view'),
      statusbar: qs('#statusbar'),
      toast: qs('#toast'),
      saveHint: qs('#saveHint'),
      verChip: qs('#verChip'),
      soundBtn: qs('#soundBtn'),
      loading: qs('#cloudLoading')
    };

    if (UI.el.verChip) {
      UI.el.verChip.textContent = 'v' + C.SAVE_VERSION;
      UI.el.verChip.title = '云端存档 v' + C.SAVE_VERSION + ' · 游戏数据存于服务端，本地仅保留登录令牌';
    }

    /* 未登录时的临时外观（登录后以云端 prefs 覆盖） */
    var params = new URLSearchParams(location.search);
    var savedTheme = null;
    try { savedTheme = localStorage.getItem(C.STORAGE.THEME_KEY); } catch (err) { /* ignore */ }
    applyTheme(params.get('theme') || savedTheme || 'immersive', { url: false, persist: false });

    bootstrap();
  }

  /* 异步启动：有令牌→恢复云端存档；无令牌/失效→显示登录注册界面 */
  function bootstrap() {
    App.awaitName = true; // 登录完成前锁定存档与操作
    var api = window.MIR.api;

    function showAuth(notice) {
      App.state = window.MIR.state.createPlayer();
      App.awaitName = true;
      if (UI.el.loading) UI.el.loading.hidden = true;
      UI.render();
      if (UI.authPrompt) UI.authPrompt.open({ notice: notice || '' });
    }

    function enterGame(account, player, welcomeMsg) {
      App.state = player;
      App.account = account;
      App.awaitName = false;
      App.page = 'home';
      App.inField = false;
      App.result = null;
      if (UI.el.loading) UI.el.loading.hidden = true;
      if (UI.el.authLayer) UI.el.authLayer.hidden = true;

      /* 应用云端偏好 */
      var prefs = player.prefs || {};
      var theme = prefs.theme || 'immersive';
      applyTheme(theme, { url: false, persist: false });
      var soundOn = prefs.sound !== 'off';
      if (window.FX) window.FX.setEnabled(soundOn);
      updateSoundBtn();

      render();
      startPlayClock();
      /* 本地只保留登录令牌：清掉旧档与临时外观偏好（偏好已随账号上云） */
      if (window.MIR.state.hasLegacySave()) window.MIR.state.clearLegacySave();
      try {
        localStorage.removeItem(C.STORAGE.THEME_KEY);
        localStorage.removeItem(C.STORAGE.SOUND_KEY);
      } catch (err) { /* ignore */ }
      save(true);
      if (window.FX) window.FX.coin();
      if (welcomeMsg) toast(welcomeMsg);
    }

    /* 登录/注册成功后由此进入游戏（ui-name.js 调用） */
    UI.onAuthenticated = function (data, isRegister) {
      enterGame(data.account, data.player, (isRegister ? '欢迎，' : '欢迎回来，') + data.name);
    };

    if (!api.isLoggedIn()) {
      showAuth(window.MIR.state.hasLegacySave()
        ? '检测到本机旧版单机存档。请用账号登录后开启云端存档（旧进度不会自动迁移）。' : '');
      return;
    }

    if (UI.el.loading) UI.el.loading.hidden = false;
    api.me().then(function (data) {
      enterGame(data.account, data.player);
    }).catch(function (err) {
      api.setToken('');
      showAuth(err && err.status === 401
        ? '登录已失效，请重新登录。' : '云端连接失败，请检查网络后重试或登录。');
    });
  }

  /* 令牌失效回调：由 api 401 触发 */
  UI.handleSessionLost = function () {
    window.MIR.api.setToken('');
    App.awaitName = true;
    if (UI.authPrompt) UI.authPrompt.open({ notice: '登录已失效，请重新登录。' });
  };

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
  UI.modeLabel = modeLabel;
  UI.tierPills = tierPills;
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
