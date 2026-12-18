/* 装备详情弹窗 */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var fmt = UI.fmt;

  function renderModal() {
    if (!App.modalCtx) return;
    var item = App.modalCtx.item;
    var source = App.modalCtx.source;
    var qs = UI.qs;

    var name = qs('#mName');
    name.textContent = item.name;
    name.className = 'q-' + item.quality;

    qs('#mSub').textContent = item.slotLabel + ' · ' + item.type + ' · ' + item.seriesName;

    var st = window.MIR.items.itemStats(item);
    qs('#mStats').innerHTML = [
      ['攻击', st.atk], ['防御', st.def], ['血量上限', st.hp], ['幸运', st.luck]
    ].filter(function (row) { return row[1] > 0; }).map(function (row) {
      return '<div class="stat-line"><span>' + row[0] + '</span><b>+' + row[1] + '</b></div>';
    }).join('') || '<div class="stat-line"><span>属性</span><b>无</b></div>';

    qs('#mPower').textContent = '+' + window.MIR.items.itemPower(item);
    qs('#mEnhance').textContent = item.slot === 'neck' ? '不可强化' : '强化 +' + item.enhance;
    qs('#mPrice').textContent = fmt(window.MIR.items.sellPrice(item));
    qs('#mSellNote').textContent = '基础售价 ' + fmt(item.value) + ' 金 · 强化每 +1 售价 +'
      + Math.round(window.MIR_CONFIG.ENHANCE.SELL_BONUS * 100) + '%';

    var actions;
    if (source === 'bag') {
      actions = '<button class="btn primary" data-modal-action="equip">装备</button>' +
        '<button class="btn" data-modal-action="sell">出售</button>' +
        '<button class="btn ghost" data-close-modal>关闭</button>';
    } else {
      actions = '<button class="btn primary" data-modal-action="unequip">卸下</button>' +
        (item.slot === 'neck' ? '' : '<button class="btn" data-go="town">去铁匠铺</button>') +
        '<button class="btn ghost" data-close-modal>关闭</button>';
    }
    qs('#mActions').innerHTML = actions;

    var modal = qs('.modal');
    modal.classList.toggle('gold-modal', item.quality === 'yellow');
    if (App.theme === 'moyu') {
      modal.style.borderColor = '#e5e7eb';
    } else {
      modal.style.borderColor = item.quality === 'yellow' ? 'rgba(255,204,51,.75)'
        : item.quality === 'purple' ? 'rgba(167,139,250,.65)'
        : item.quality === 'blue' ? 'rgba(74,163,255,.6)'
        : item.quality === 'green' ? 'rgba(82,214,122,.55)'
        : 'rgba(212,175,106,.5)';
    }
  }

  UI.modal = { render: renderModal };
})();
