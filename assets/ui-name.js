/* 首次进入：角色命名（空名称不可进入） */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var C = window.MIR_CONFIG;

  function open(opts) {
    opts = opts || {};
    App.awaitName = true;
    UI.el.nameLayer.hidden = false;
    UI.el.nameInput.value = '';
    UI.el.nameError.textContent = '';
    UI.el.nameNotice.textContent = opts.notice || '';
    UI.el.nameNotice.hidden = !opts.notice;
    setTimeout(function () { UI.el.nameInput.focus(); }, 40);
  }

  function isOpen() {
    return UI.el.nameLayer && !UI.el.nameLayer.hidden;
  }

  function submit() {
    var input = UI.el.nameInput;
    var name = (input.value || '').trim();
    if (!name) {
      UI.el.nameError.textContent = '名称不能为空，请输入后再进入';
      input.focus();
      return;
    }
    if (name.length > C.UI.NAME_MAX) name = name.slice(0, C.UI.NAME_MAX);
    App.state.name = name;
    App.awaitName = false;
    UI.el.nameLayer.hidden = true;
    UI.save();
    UI.render();
    UI.toast('欢迎，' + name);
    window.FX.click();
  }

  UI.namePrompt = {
    open: open,
    submit: submit,
    isOpen: isOpen
  };
})();
