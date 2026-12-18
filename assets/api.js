/* 云端 API 客户端：账号鉴权 + 云存档 + 排行榜。
 * 本地只保留 token（localStorage），游戏数据一律以服务端返回为准。 */
(function (root) {
  'use strict';
  var TOKEN_KEY = 'mir_token';

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (err) { return ''; }
  }
  function setToken(t) {
    try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (err) { /* ignore */ }
  }

  function request(path, opts) {
    opts = opts || {};
    var headers = { 'Content-Type': 'application/json' };
    var token = getToken();
    /* 同时用 query 参数与 header 携带 token：兼容会剥离 Authorization 的反向代理 */
    if (token) {
      headers.Authorization = 'Bearer ' + token;
      headers['X-Auth-Token'] = token;
      path += (path.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(token);
    }
    return fetch(path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store'
    }).then(function (resp) {
      return resp.text().then(function (text) {
        var data = {};
        try { data = text ? JSON.parse(text) : {}; } catch (err) { data = {}; }
        if (!resp.ok) {
          var err = new Error(data.error || ('请求失败 (' + resp.status + ')'));
          err.status = resp.status;
          err.data = data;
          throw err;
        }
        return data;
      });
    });
  }

  var API = {
    TOKEN_KEY: TOKEN_KEY,
    getToken: getToken,
    setToken: setToken,
    isLoggedIn: function () { return !!getToken(); },
    ping: function () { return request('/api/ping'); },
    register: function (account, password, name) {
      return request('/api/register', { method: 'POST', body: { account: account, password: password, name: name } })
        .then(function (d) { if (d.token) setToken(d.token); return d; });
    },
    login: function (account, password) {
      return request('/api/login', { method: 'POST', body: { account: account, password: password } })
        .then(function (d) { if (d.token) setToken(d.token); return d; });
    },
    logout: function () {
      return request('/api/logout', { method: 'POST' }).catch(function () {})
        .then(function () { setToken(''); });
    },
    me: function () { return request('/api/me'); },
    save: function (player) {
      return request('/api/save', { method: 'POST', body: { player: player } });
    },
    leaderboard: function (type) {
      return request('/api/leaderboard?type=' + encodeURIComponent(type || 'power'));
    }
  };

  root.MIR = root.MIR || {};
  root.MIR.api = API;
  root.API = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
