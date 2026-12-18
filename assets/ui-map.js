/* 怪物地图：怪单、等级、难度、进入/刷新入口 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var C = window.MIR_CONFIG;
  var fmt = UI.fmt;

  function difficultyNote() {
    var list = C.BATTLE.DIFFICULTY;
    var parts = [];
    var prev = 0;
    list.forEach(function (d, i) {
      if (!isFinite(d.max)) {
        parts.push('&gt;' + prev + ' ' + d.label);
      } else {
        parts.push((i === 0 ? '≤' : prev + '~') + d.max + ' ' + d.label);
        prev = d.max;
      }
    });
    return '难度 = 怪物战力 ÷ 我的战力：' + parts.join('｜') + '。';
  }

  UI.pages.map = function () {
    var state = App.state;
    var map = window.MIR.maps.mapById(state.mapId) || C.MAPS[0];
    var power = window.MIR.stats.playerPower(state);
    var stats = window.MIR.stats.totalStats(state);
    var lowHp = state.hp < stats.hp * C.UI.HP_LOW_RATIO;
    var canRefresh = state.gold >= map.refresh;
    var weights = map.weights;

    var rows = state.monsters.map(function (m) {
      var diff = window.MIR.maps.difficulty(m.power, power);
      var qualityLabel = m.tier === 'red' ? '首领' : m.tier === 'blue' ? '精英' : '';
      var qualityTag = qualityLabel ? '<span class="tag q-' + m.tier + '">' + qualityLabel + '</span>' : '';
      return '<div class="monster-row">' +
        '<i class="qbar ' + m.tier + '"></i>' +
        '<div class="monster-name"><b class="q-' + m.tier + '">' + m.name + ' <span class="mob-lv">Lv.' + m.level + '</span>（战力 ' + fmt(m.power) + '）</b>' + qualityTag + '</div>' +
        '<span class="tag q-' + m.tier + '">' + m.type + '</span>' +
        '<span class="mstats">' + m.atk + ' / ' + m.def + ' / ' + fmt(m.hp) + '</span>' +
        '<em class="diff ' + diff.key + '">' + diff.label + '</em>' +
        '<button class="btn small" data-challenge="' + m.id + '">挑战</button>' +
      '</div>';
    }).join('');

    if (!rows) {
      rows = '<div class="empty-state"><b>这片区域暂时没有怪物</b><p>点击下方「刷新怪物」重新搜寻。</p>' +
        '<button class="btn primary" data-refresh>刷新怪物 · ' + map.refresh + ' 金币</button></div>';
    }

    return '' +
      '<div class="page-head">' +
        '<div><h2 class="page-title">怪物地图</h2>' +
          '<p class="page-sub">' + C.MAPS.length + ' 张野外区域对应 ' + C.MAPS.length
            + ' 套装备；进入与刷新同价，本页只保留「返回比奇城」与「刷新怪物」两个动作。</p></div>' +
        '<div class="chips">' +
          '<span class="chip">我的战力 <b class="q-yellow">' + fmt(power) + '</b></span>' +
          '<span class="chip">本图套装 <b>' + map.setName + '</b></span>' +
          '<span class="chip">推荐 Lv.' + window.MIR.maps.minLevelOf(map) + '</span>' +
          '<span class="chip">怪物 Lv.' + map.mobLevel[0] + '~' + map.mobLevel[1] + '</span>' +
          '<span class="chip">基准 ' + map.base + ' · 白 ' + weights.white + '% / 蓝 ' + weights.blue + '% / 红 ' + weights.red + '%</span>' +
        '</div>' +
      '</div>' +
      (lowHp ? '<div class="warn-bar">重伤在身（' + state.hp + ' / ' + stats.hp + '），建议先回比奇城补给。<button class="btn small" data-go="town">回城补给</button></div>' : '') +
      '<div class="map-toolbar">' +
        '<div class="map-current">' +
          '<span class="map-label">当前地图</span>' +
          '<b>' + map.name + '</b>' +
          '<small>' + map.setName + ' · ' + map.monsters.map(function (m) { return m.type; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(' / ') + ' · 进入/刷新 ' + map.refresh + ' 金</small>' +
        '</div>' +
        '<div class="map-actions">' +
          '<button class="btn" data-return-town>返回比奇城</button>' +
          '<button class="btn primary" data-refresh' + (canRefresh ? '' : ' disabled') + '>刷新怪物 · ' + map.refresh + ' 金币</button>' +
        '</div>' +
      '</div>' +
      '<p class="map-note">进入本图与刷新怪单消耗相同：每次 <b>' + map.refresh + ' 金币</b>（进入时已扣）；刷新重新随机 '
        + C.MONSTER.COUNT + ' 只怪；金币不足时不可进入/刷新；列表清空自动补怪不收费。</p>' +
      '<div class="monster-list">' +
        '<div class="monster-head"><span></span><span>怪物（Lv · 战力）</span><span>种类</span><span>攻 / 防 / 血</span><span>难度</span><span></span></div>' +
        rows +
      '</div>' +
      '<p class="footnote">' + difficultyNote() + '胜利后该怪从列表移除，失败可原地再战。</p>';
  };
})();
