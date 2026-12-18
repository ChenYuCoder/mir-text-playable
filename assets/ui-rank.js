/* 排行榜页：战力榜 / 等级榜 / 首领击杀榜，数据来自服务端（战力由后端按统一公式重算） */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var fmt = UI.fmt;

  var TABS = [
    { key: 'power', label: '战力排行榜', unit: '战力' },
    { key: 'level', label: '等级排行榜', unit: '级' },
    { key: 'boss', label: '首领击杀榜', unit: '只' }
  ];
  var current = 'power';
  var cache = {};
  var loading = false;

  function fmtValue(tab, v) {
    return tab.key === 'level' ? ('Lv.' + fmt(v)) : fmt(v);
  }

  function rowsHtml(tab, data) {
    if (!data.list || !data.list.length) {
      return '<p class="rank-empty">暂无玩家数据，成为第一个登榜的人吧。</p>';
    }
    return data.list.map(function (r) {
      var rankCls = r.rank <= 3 ? ' top' + r.rank : '';
      var medal = r.rank === 1 ? '①' : r.rank === 2 ? '②' : r.rank === 3 ? '③' : r.rank;
      return '<div class="rank-row' + (r.isMe ? ' me' : '') + rankCls + '">' +
        '<span class="rank-no">' + medal + '</span>' +
        '<span class="rank-name">' + escapeHtml(r.name) + (r.isMe ? ' <em>我</em>' : '') + '</span>' +
        '<span class="rank-value">' + fmtValue(tab, r.value) + '</span>' +
      '</div>';
    }).join('');
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function meHtml(tab, data) {
    if (!data.me) return '';
    return '<div class="rank-me-card">' +
      '<span>我的排名</span>' +
      '<b>第 ' + data.me.rank + ' 名</b>' +
      '<span>' + tab.unit + ' ' + fmtValue(tab, data.me.value) + '</span>' +
      (data.total ? '<small>共 ' + fmt(data.total) + ' 位玩家</small>' : '') +
    '</div>';
  }

  function skeletonHtml() {
    return '<div class="rank-loading">正在拉取云端榜单…</div>';
  }

  function tabBarHtml() {
    return '<div class="rank-tabs" role="tablist">' + TABS.map(function (t) {
      return '<button class="rank-tab' + (t.key === current ? ' active' : '') +
        '" data-rank-tab="' + t.key + '">' + t.label + '</button>';
    }).join('') + '</div>';
  }

  UI.pages.rank = function () {
    var tab = TABS.filter(function (t) { return t.key === current; })[0];
    var data = cache[current];
    return '' +
      '<div class="page-head">' +
        '<div><h2 class="page-title">玛法排行榜</h2>' +
          '<p class="page-sub">全服玩家实时排名 · 战力由服务端按统一公式计算</p></div>' +
      '</div>' +
      '<div class="rank-wrap">' +
        '<div class="panel rank-panel">' +
          tabBarHtml() +
          '<div class="rank-list" id="rankList">' +
            (data ? rowsHtml(tab, data) + meHtml(tab, data) : skeletonHtml()) +
          '</div>' +
          '<p class="rank-note">榜单每 30 秒自动刷新；首领击杀为累计击败红色首领怪的次数。</p>' +
        '</div>' +
      '</div>';
  };

  function load(force) {
    if (loading) return;
    if (cache[current] && !force) return;
    loading = true;
    var key = current;
    window.MIR.api.leaderboard(key).then(function (data) {
      cache[key] = data;
      loading = false;
      if (UI.App.page === 'rank') UI.render();
    }).catch(function (err) {
      loading = false;
      if (UI.App.page === 'rank') {
        var box = UI.qs('#rankList');
        if (box) box.innerHTML = '<div class="rank-loading err">' +
          (err && err.message ? escapeHtml(err.message) : '榜单加载失败') + '</div>';
      }
    });
  }

  function switchTab(key) {
    if (TABS.map(function (t) { return t.key; }).indexOf(key) < 0) return;
    if (key === current) return;
    current = key;
    UI.render();
    load(false);
  }

  UI.rankPage = {
    load: load,
    switchTab: switchTab,
    invalidate: function () { cache = {}; },
    current: function () { return current; }
  };
})();
