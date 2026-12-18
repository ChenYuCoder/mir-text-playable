/* 首页：角色概览、冒险数据、规则速查 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var C = window.MIR_CONFIG;
  var B = C.BATTLE;
  var fmt = UI.fmt;

  function heroStatsHtml() {
    var state = App.state;
    var stats = window.MIR.stats.totalStats(state);
    return '' +
      '<div class="hero-stats">' +
        '<div><span>等级</span><b>Lv.' + state.level + '</b></div>' +
        '<div><span>攻击</span><b>' + fmt(stats.atk) + '</b></div>' +
        '<div><span>防御</span><b>' + fmt(stats.def) + '</b></div>' +
        '<div><span>血量上限</span><b>' + fmt(stats.hp) + '</b></div>' +
        '<div class="accent"><span>战斗力</span><b>' + fmt(window.MIR.stats.playerPower(state)) + '</b></div>' +
      '</div>';
  }

  function metricsHtml() {
    var m = App.state.metrics || { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0 };
    return '' +
      '<div class="home-metrics">' +
        '<div class="metric"><span>游玩时长</span><b id="homePlayTime">' + UI.formatDuration(m.playMs) + '</b></div>' +
        '<div class="metric"><span>击杀怪物</span><b>' + fmt(m.kills) + '</b></div>' +
        '<div class="metric"><span>战斗次数</span><b>' + fmt(m.battles) + '</b></div>' +
        '<div class="metric"><span>阵亡次数</span><b>' + fmt(m.deaths) + '</b></div>' +
        '<div class="metric"><span>装备掉落</span><b>' + fmt(m.drops) + '</b></div>' +
      '</div>';
  }

  function rulesHtml() {
    var rates = C.ENHANCE.RATES;
    return '' +
      '<article class="panel home-rules">' +
        '<header class="panel-head"><h3>规则速查</h3><span>所有数值都写在 assets/config.js，改一处即全站生效</span></header>' +
        '<div class="rule-groups">' +
          '<section class="rule-group"><h4>战斗</h4><ul class="rule-list">' +
            '<li><b>战力公式</b>' + UI.powerFormulaText() + '；玩家与怪物共用同一公式</li>' +
            '<li><b>伤害公式</b>' + UI.damageFormulaText() + '；玩家先手，先手击杀时对方当回合不反击</li>' +
            '<li><b>结算</b>失败保留 ' + B.DEFEAT_KEEP_HP + ' 血、扣 '
              + Math.round(B.DEFEAT_GOLD_LOSS * 100) + '% 金币、无掉落</li>' +
          '</ul></section>' +
          '<section class="rule-group"><h4>装备与掉落</h4><ul class="rule-list">' +
            '<li><b>五档稀有度</b>白 1.00 / 绿 1.30 / 蓝 1.75 / 紫 2.05 / 黄 2.35（属性预算倍率）；白→黄逐档增强，同级黄装不足以碾压高两级地图</li>' +
            '<li><b>掉落权重</b>白怪 60/28/10/2/0，蓝怪 18/38/32/10/2，红怪 0/20/40/28/12（按白/绿/蓝/紫/黄）</li>' +
            '<li><b>幸运</b>仅项链提供，按稀有度白 1 / 绿 2 / 蓝 3 / 紫 4 / 黄 5，无全局上限；只作用于玩家，先乘攻击再减防御</li>' +
            '<li><b>项链</b>不可强化；铁匠铺与装备详情都不提供强化入口</li>' +
            '<li><b>掉落件数</b>' + UI.dropRuleText() + '</li>' +
            '<li><b>套装</b>' + C.MAPS.length + ' 图依次掉落：' + UI.seriesNames().join(' / ') + '</li>' +
            '<li><b>出售</b>强化每 +1，出售价 +' + Math.round(C.ENHANCE.SELL_BONUS * 100) + '%（基础售价 × 加成）</li>' +
          '</ul></section>' +
          '<section class="rule-group"><h4>强化与商店</h4><ul class="rule-list">' +
            '<li><b>强化</b>每级 +' + Math.round(C.ENHANCE.PER_LEVEL * 100) + '% 属性，上限 +' + C.ENHANCE.CAP
              + '；项链不可强化</li>' +
            '<li><b>成功率</b>目标 +1~+3 必成，之后递减：+4 ' + Math.round(rates[3] * 100) + '%、+7 '
              + Math.round(rates[6] * 100) + '%、+10 ' + Math.round(rates[9] * 100) + '%、+15 ' + Math.round(rates[14] * 100) + '%</li>' +
            '<li><b>失败</b>强化等级 -1（最低 +0），金币照扣，装备不碎</li>' +
            '<li><b>费用</b>强化 ' + C.ENHANCE.COST_BASE + ' + ' + C.ENHANCE.COST_STEP + '×当前等级；客栈 '
              + C.REST.BASE + ' + ' + C.REST.PER_LEVEL + '×等级</li>' +
          '</ul></section>' +
          '<section class="rule-group"><h4>地图与成长</h4><ul class="rule-list">' +
            '<li><b>等级门槛</b>' + C.MAPS.map(function (m) { return m.name + ' Lv.' + m.minLevel; }).join(' / ') + '；低于门槛不能进入</li>' +
            '<li><b>地图</b>进入与刷新怪单同价，按图收费；进城只能走地图内「返回比奇城」</li>' +
            '<li><b>升级</b>经验满即升级、血量回满，等级无上限；升级经验 = ' + C.LEVEL.EXP_BASE + ' + ' + C.LEVEL.EXP_COEF + ' × 等级^' + C.LEVEL.EXP_POWER + '</li>' +
            '<li><b>怪物经验</b>地图基础经验 × (1 + ' + C.REWARD.EXP_LEVEL_RATE + '×(怪等级−1)) × 品质系数（白 1 / 蓝 ' + C.REWARD.EXP_QUALITY.blue + ' / 红 ' + C.REWARD.EXP_QUALITY.red + '）</li>' +
            '<li><b>怪物等级</b>' + C.MAPS.map(function (m) { return m.name + ' Lv.' + m.mobLevel[0] + '~' + m.mobLevel[1]; }).join(' / ') + '</li>' +
            '<li><b>存档</b>版本 v' + C.SAVE_VERSION + '；v3~v5 旧档可迁移，更早版本自动重置</li>' +
          '</ul></section>' +
        '</div>' +
      '</article>';
  }

  UI.pages.home = function () {
    var state = App.state;
    var cta = state.level > 1 ? '继续冒险' : '踏入玛法大陆';
    return '' +
      '<div class="home-page">' +
        '<div class="home-hero">' +
          '<p class="eyebrow">MIR · TEXT EDITION</p>' +
          '<h1 class="game-title">传奇<span>文字版</span></h1>' +
          '<p class="tagline">一柄剑，一座城，一片荒野。</p>' +
          '<p class="lede">战士单职业 · 无技能 · 三属性 · ' + C.MAPS.length + ' 张地图 ' + C.MAPS.length + ' 套装备</p>' +
          '<div class="hero-actions">' +
            '<button class="btn primary lg" data-go="town">' + cta + '</button>' +
            '<span class="hint">进度实时保存在本机浏览器，刷新或关闭页面都不会丢失。</span>' +
          '</div>' +
          heroStatsHtml() +
          metricsHtml() +
        '</div>' +
        '<div class="rule-grid">' +
          '<article class="rule-card span-2"><h4>品质与套装</h4>' +
            '<p class="q-line">怪物 <span class="q-white">白 普通</span><span class="q-blue">蓝 精英</span><span class="q-red">红 首领</span></p>' +
            '<p class="q-line">装备 <span class="q-white">白</span><span class="q-green">绿</span><span class="q-blue">蓝</span><span class="q-purple">紫</span><span class="q-yellow">黄</span> · '
              + C.MAPS.length + ' 图对应 ' + C.MAPS.length + ' 套</p>' +
            '<p>' + UI.seriesNames().join(' → ') + '，逐图换装推进。</p></article>' +
        '</div>' +
        rulesHtml() +
      '</div>';
  };
})();
