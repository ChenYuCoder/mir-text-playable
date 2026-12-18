/* 账号入口：登录 / 注册切换与提交（云端账号体系） */
(function () {
  'use strict';
  var UI = window.UI;
  var App = UI.App;
  var API = window.MIR.api;
  var mode = 'login';
  var submitting = false;

  function el(id) { return document.getElementById(id); }

  function setMode(next) {
    mode = next === 'register' ? 'register' : 'login';
    var reg = mode === 'register';
    if (el('tabLogin')) el('tabLogin').classList.toggle('active', !reg);
    if (el('tabRegister')) el('tabRegister').classList.toggle('active', reg);
    if (el('authName')) el('authName').hidden = !reg;
    if (el('authSubmit')) el('authSubmit').textContent = reg ? '注册并进入' : '登录';
    if (el('authPassword')) el('authPassword').setAttribute('autocomplete', reg ? 'new-password' : 'current-password');
    if (el('authTip')) el('authTip').textContent = reg
      ? '已有账号？切换到「登录」继续冒险。'
      : '尚无账号？切换到「注册」创建角色。';
    if (el('authError')) el('authError').textContent = '';
    setTimeout(function () { var a = el('authAccount'); if (a) a.focus(); }, 30);
  }

  function open(opts) {
    opts = opts || {};
    App.awaitName = true;
    if (UI.el.authLayer) UI.el.authLayer.hidden = false;
    if (el('authNotice')) {
      el('authNotice').textContent = opts.notice || '';
      el('authNotice').hidden = !opts.notice;
    }
    if (el('authError')) el('authError').textContent = '';
    if (el('authAccount')) el('authAccount').value = '';
    if (el('authPassword')) el('authPassword').value = '';
    if (el('authName')) el('authName').value = '';
    setMode('login');
  }

  function isOpen() { return UI.el.authLayer && !UI.el.authLayer.hidden; }

  function fail(msg) {
    if (el('authError')) el('authError').textContent = msg || '操作失败，请重试';
    submitting = false;
  }

  function submit() {
    if (submitting) return;
    var account = (el('authAccount').value || '').trim().toLowerCase();
    var password = el('authPassword').value || '';
    var name = (el('authName').value || '').trim();
    if (el('authError')) el('authError').textContent = '';

    if (!account) return fail('请输入账号');
    if (!password) return fail('请输入密码');
    if (mode === 'register' && !name) return fail('请输入角色名');

    var btn = el('authSubmit');
    submitting = true;
    if (btn) { btn.disabled = true; btn.textContent = mode === 'register' ? '注册中…' : '登录中…'; }
    var p = mode === 'register'
      ? API.register(account, password, name)
      : API.login(account, password);

    p.then(function (data) {
      submitting = false;
      if (btn) { btn.disabled = false; btn.textContent = mode === 'register' ? '注册并进入' : '登录'; }
      if (UI.onAuthenticated) UI.onAuthenticated(data, mode === 'register');
    }).catch(function (err) {
      submitting = false;
      if (btn) { btn.disabled = false; btn.textContent = mode === 'register' ? '注册并进入' : '登录'; }
      fail(err && err.message ? err.message : '云端连接失败，请稍后重试');
    });
  }

  /* 供 ui-core 注入：认证成功后的进入游戏动作 */
  UI.onAuthenticated = null;
  UI.authPrompt = { open: open, submit: submit, isOpen: isOpen, setMode: setMode, getMode: function () { return mode; } };
})();
