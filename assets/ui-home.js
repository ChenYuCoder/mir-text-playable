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
    var m = App.state.metrics || { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0, bossKills: 0 };
    return '' +
      '<div class="home-metrics">' +
        '<div class="metric"><span>游玩时长</span><b id="homePlayTime">' + UI.formatDuration(m.playMs) + '</b></div>' +
        '<div class="metric"><span>击杀怪物</span><b>' + fmt(m.kills) + '</b></div>' +
        '<div class="metric"><span>首领击杀</span><b>' + fmt(m.bossKills || 0) + '</b></div>' +
        '<div class="metric"><span>战斗次数</span><b>' + fmt(m.battles) + '</b></div>' +
        '<div class="metric"><span>阵亡次数</span><b>' + fmt(m.deaths) + '</b></div>' +
        '<div class="metric"><span>装备掉落</span><b>' + fmt(m.drops) + '</b></div>' +
      '</div>';
  }

  function neckLuckText() {
    var F = C.FORMULA;
    return Object.keys(C.SERIES).map(function (key) {
      return C.SERIES[key].name.replace('套', '') + ' '
        + F.neckLuck(key, 'white') + '~' + F.neckLuck(key, 'yellow');
    }).join(' / ');
  }

  function qualityWeightText() {
    var order = ['white', 'green', 'blue', 'purple', 'yellow'];
    var label = { white: '白', green: '绿', blue: '蓝', purple: '紫', yellow: '黄' };
    var w = C.DROP.QUALITY_WEIGHTS;
    function one(tier) {
      return order.map(function (k) { return (w[tier][k] || 0); }).join('/');
    }
    return '白怪 ' + one('white') + '，蓝怪 ' + one('blue') + '，红怪(首领) ' + one('red')
      + '（按白/绿/蓝/紫/黄）；首领极品爆率显著更高';
  }

  function rulesHtml() {
    var rates = C.ENHANCE.RATES;
    return '' +
      '<article class="panel home-rules">' +
        '<header class="panel-head"><h3>规则速查</h3><span>所有数值都写在 assets/config.js，改一处即全站生效</span></header>' +
        '<div class="rule-groups">' +
          '<section class="rule-group"><h4>战斗</h4><ul class="rule-list">' +
            '<li><b>战力公式</b>' + UI.powerFormulaText() + '；玩家与怪物共用，战力比≈1 即势均力敌</li>' +
            '<li><b>伤害公式</b>' + UI.damageFormulaText() + '；玩家先手，先手击杀时对方当回合不反击</li>' +
            '<li><b>结算</b>失败保留 ' + B.DEFEAT_KEEP_HP + ' 血、扣 '
              + Math.round(B.DEFEAT_GOLD_LOSS * 100) + '% 金币、无掉落</li>' +
          '</ul></section>' +
          '<section class="rule-group"><h4>装备与掉落</h4><ul class="rule-list">' +
            '<li><b>部位分工</b>武器只加攻击、衣服只加防御、头盔只加血量、项链只有幸运（无攻防）</li>' +
            '<li><b>五档稀有度</b>白 1.00 / 绿 1.30 / 蓝 1.75 / 紫 2.05 / 黄 2.35（属性预算倍率）；白→黄逐档增强</li>' +
            '<li><b>掉落权重</b>' + qualityWeightText() + '</li>' +
            '<li><b>幸运</b>仅项链提供，按套装依次递增：' + neckLuckText() + '（每套内白→黄递增）；每点幸运把攻击发挥下限抬高约 '
              + C.FORMULA.luckPerPointPct().toFixed(2) + '%，满 ' + C.FORMULA.luckCap() + ' 幸运接近刀刀上限，不放大攻击数值</li>' +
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
            '<li><b>推荐战力</b>' + C.MAPS.map(function (m) { return m.name + ' ' + m.base; }).join(' / ') + '；无等级限制，战力不足可强闯但风险高</li>' +
            '<li><b>进入难度</b>简单/普通/困难只改变白/蓝/红刷新占比（简单偏白、困难偏稀有）；稀有怪战力、经验、掉落更高，越难越险也越肥</li>' +
            '<li><b>地图</b>进入与刷新怪单同价，切换难度按新概率重刷同价；进城只能走地图内「返回比奇城」</li>' +
            '<li><b>升级</b>经验满即升级、血量回满，等级无上限；升级经验 = ' + C.LEVEL.EXP_BASE + ' + ' + C.LEVEL.EXP_COEF + ' × 等级^' + C.LEVEL.EXP_POWER + '</li>' +
            '<li><b>怪物经验</b>地图基础经验 × (1 + ' + C.REWARD.EXP_LEVEL_RATE + '×(怪等级−1)) × 品质系数（白 1 / 蓝 ' + C.REWARD.EXP_QUALITY.blue + ' / 红 ' + C.REWARD.EXP_QUALITY.red + '）</li>' +
            '<li><b>怪物等级</b>' + C.MAPS.map(function (m) { return m.name + ' Lv.' + m.mobLevel[0] + '~' + m.mobLevel[1]; }).join(' / ') + '</li>' +
            '<li><b>存档</b>云端存档 v' + C.SAVE_VERSION + '；游戏数据存服务端，本地仅保留登录令牌，换设备登录即可继续</li>' +
            '<li><b>排行榜</b>战力 / 等级 / 首领击杀三榜，战力由服务端按统一公式实时计算</li>' +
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
            '<span class="hint">账号 ' + UI.fmt(App.account || '') + ' · 进度实时同步云端，换设备登录即可继续冒险。</span>' +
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
