/* 传奇 · 文字版 —— 后端服务
 * Node 原生 http + node:sqlite，零外部依赖。
 * 职责：账号注册/登录、token 会话、云存档、排行榜。
 * 战力/等级/首领击杀由后端从存档重新计算，口径与前端完全一致（复用 config.js / stats.js）。 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { DatabaseSync } = require('node:sqlite');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const DB_PATH = process.env.MIR_DB_PATH || path.join(DATA_DIR, 'mir.db');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1000; // 一年免登录
const MAX_BODY = 2 * 1024 * 1024; // 2MB

/* 后台管理：固定管理员账号，密码以 scrypt 加盐哈希保存（源码内不放明文）。
 * 可用环境变量 MIR_ADMIN_ACCOUNT / MIR_ADMIN_SALT / MIR_ADMIN_HASH 覆盖。 */
const ADMIN_ACCOUNT = process.env.MIR_ADMIN_ACCOUNT || 'vichen';
const ADMIN_SALT = process.env.MIR_ADMIN_SALT || 'd876d93e575cc7e867b580105e697f88';
const ADMIN_HASH = process.env.MIR_ADMIN_HASH
  || '201926c9d269b9d338d0aa3ff2966213c096eac19359cf34442f57e19f2bb04d37dcacf013d2c735d3e3dc6eb1b24a05a784b35736ba4bf4c735cad06d9a1a75';
const ADMIN_TTL_MS = 12 * 60 * 60 * 1000; // 管理会话 12 小时
const ADMIN_MAX_FAILS = 5;
const ADMIN_LOCK_MS = 5 * 60 * 1000;
const adminFails = new Map(); // key -> { count, until }

/* 复用前端纯计算与存档模块：保证战力公式、存档清洗只有一份真相。
 * 加载顺序与 index.html 一致（后面的模块依赖前面的全局对象）。 */
['config.js', 'util.js', 'stats.js', 'items.js', 'maps.js', 'battle.js', 'shop.js', 'state.js']
  .forEach(function (f) { require(path.join(ROOT, 'assets', f)); });
const C = globalThis.MIR_CONFIG;
const MIR = globalThis.MIR;

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account TEXT NOT NULL UNIQUE,
    pass_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS saves (
    user_id INTEGER PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
`);

/* ---------------- 工具 ---------------- */
function now() { return Date.now(); }

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('BODY_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error('BAD_JSON'));
      }
    });
    req.on('error', reject);
  });
}

/* scrypt 加盐哈希 */
function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}
function makeSalt() { return crypto.randomBytes(16).toString('hex'); }
function verifyPassword(password, salt, expected) {
  const actual = hashPassword(password, salt);
  const a = Buffer.from(actual, 'hex');
  const b = Buffer.from(String(expected), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function newToken() { return crypto.randomBytes(24).toString('hex'); }

function createSession(userId) {
  const token = newToken();
  const t = now();
  db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(token, userId, t, t + TOKEN_TTL_MS);
  return token;
}

function userFromToken(req, url) {
  /* token 优先从 query 取（兼容会剥离 Authorization 头的反向代理），其次 header */
  const header = req.headers.authorization || '';
  const bearer = /^Bearer\s+(.+)$/i.exec(header);
  const token = (url && url.searchParams.get('token'))
    || req.headers['x-auth-token']
    || (bearer ? bearer[1] : '');
  if (!token) return null;
  const row = db.prepare(`
    SELECT u.id, u.account, u.name, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `).get(token);
  if (!row) return null;
  if (Number(row.expires_at) < now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return { id: row.id, account: row.account, name: row.name, token: token };
}

function safeEqualStr(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/* 管理端会话：同样优先读 query 参数，兼容会剥离请求头的反向代理 */
function adminFromToken(req, url) {
  const token = (url && url.searchParams.get('token'))
    || req.headers['x-admin-token']
    || '';
  if (!token) return null;
  const row = db.prepare('SELECT token, expires_at FROM admin_sessions WHERE token = ?').get(String(token));
  if (!row) return null;
  if (Number(row.expires_at) < now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(String(token));
    return null;
  }
  return { token: String(token) };
}

function adminFailKey(req) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
  return ip;
}
function adminLocked(req) {
  const rec = adminFails.get(adminFailKey(req));
  return !!(rec && rec.until > now());
}
function adminFail(req) {
  const key = adminFailKey(req);
  const rec = adminFails.get(key) || { count: 0, until: 0 };
  rec.count += 1;
  if (rec.count >= ADMIN_MAX_FAILS) {
    rec.until = now() + ADMIN_LOCK_MS;
    rec.count = 0;
  }
  adminFails.set(key, rec);
}
function adminFailClear(req) { adminFails.delete(adminFailKey(req)); }

/* 用后端口径清洗存档：品牌名/账号不可被存档覆盖 */
function sanitizePlayer(raw, user) {
  let player;
  try {
    player = MIR.state.normalizeState(raw && typeof raw === 'object' ? raw : {});
  } catch (e) {
    player = MIR.state.createPlayer();
  }
  player.name = user.name; // 角色名以账号资料为准，防止存档篡改显示名
  if (!player.metrics) player.metrics = { playMs: 0, battles: 0, kills: 0, deaths: 0, drops: 0, bossKills: 0 };
  if (typeof player.metrics.bossKills !== 'number' || !isFinite(player.metrics.bossKills)) player.metrics.bossKills = 0;
  player.metrics.bossKills = Math.max(0, Math.min(999999999, Math.floor(player.metrics.bossKills)));
  return player;
}

function getSave(userId) {
  const row = db.prepare('SELECT data, updated_at FROM saves WHERE user_id = ?').get(userId);
  if (!row) return null;
  try {
    return { player: JSON.parse(row.data), updatedAt: Number(row.updated_at) };
  } catch (e) {
    return null;
  }
}

function ensureSave(userId, player) {
  const t = now();
  db.prepare(`
    INSERT INTO saves (user_id, data, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
  `).run(userId, JSON.stringify(player), t);
  return t;
}

/* ---------------- API ---------------- */
function apiRegister(req, res, body) {
  const account = String(body.account || '').trim().toLowerCase();
  const password = String(body.password || '');
  const name = String(body.name || '').trim();

  if (!/^[a-z0-9_]{3,20}$/.test(account)) {
    return sendJson(res, 400, { error: '账号需为 3~20 位字母、数字或下划线' });
  }
  if (password.length < 6 || password.length > 64) {
    return sendJson(res, 400, { error: '密码需为 6~64 位' });
  }
  if (!name || name.length > C.UI.NAME_MAX) {
    return sendJson(res, 400, { error: '角色名需为 1~' + C.UI.NAME_MAX + ' 个字符' });
  }
  if (db.prepare('SELECT 1 FROM users WHERE account = ?').get(account)) {
    return sendJson(res, 409, { error: '该账号已注册，请直接登录' });
  }

  const salt = makeSalt();
  const passHash = hashPassword(password, salt);
  const t = now();
  let userId;
  try {
    const result = db.prepare(
      'INSERT INTO users (account, pass_hash, salt, name, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(account, passHash, salt, name, t);
    userId = Number(result.lastInsertRowid);
  } catch (e) {
    return sendJson(res, 409, { error: '该账号已注册，请直接登录' });
  }

  const player = MIR.state.createPlayer();
  player.name = name;
  ensureSave(userId, player);
  const token = createSession(userId);
  return sendJson(res, 200, { token, account, name, player });
}

function apiLogin(req, res, body) {
  const account = String(body.account || '').trim().toLowerCase();
  const password = String(body.password || '');
  const row = db.prepare('SELECT id, account, name, pass_hash, salt FROM users WHERE account = ?').get(account);
  if (!row || !verifyPassword(password, String(row.salt), String(row.pass_hash))) {
    return sendJson(res, 401, { error: '账号或密码错误' });
  }
  let saved = getSave(row.id);
  if (!saved) {
    const player = MIR.state.createPlayer();
    player.name = row.name;
    ensureSave(row.id, player);
    saved = { player };
  }
  const player = sanitizePlayer(saved.player, { name: row.name });
  const token = createSession(row.id);
  return sendJson(res, 200, { token, account: row.account, name: row.name, player });
}

function apiMe(req, res, user) {
  const saved = getSave(user.id);
  if (!saved) return sendJson(res, 404, { error: '存档不存在' });
  const player = sanitizePlayer(saved.player, user);
  return sendJson(res, 200, {
    account: user.account,
    name: user.name,
    player,
    savedAt: saved.updatedAt
  });
}

function apiSave(req, res, user, body) {
  if (!body.player || typeof body.player !== 'object') {
    return sendJson(res, 400, { error: '存档数据无效' });
  }
  const player = sanitizePlayer(body.player, user);
  const t = ensureSave(user.id, player);
  return sendJson(res, 200, { ok: true, savedAt: t });
}

function apiLogout(req, res, user) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(user.token);
  return sendJson(res, 200, { ok: true });
}

function boardValue(player, type) {
  if (type === 'power') return MIR.stats.playerPower(player);
  if (type === 'level') return Number(player.level) || 1;
  if (type === 'boss') return Number(player.metrics && player.metrics.bossKills) || 0;
  return 0;
}

function apiLeaderboard(req, res, url, user) {
  const type = ['power', 'level', 'boss'].indexOf(url.searchParams.get('type')) >= 0
    ? url.searchParams.get('type') : 'power';
  const rows = db.prepare(`
    SELECT u.id, u.name, s.data
    FROM saves s JOIN users u ON u.id = s.user_id
  `).all();

  const scored = [];
  for (const row of rows) {
    let player;
    try { player = JSON.parse(row.data); } catch (e) { continue; }
    if (!player || typeof player !== 'object') continue;
    // 战力由后端用统一公式重算，不信任客户端上报的数字
    const value = boardValue(player, type);
    scored.push({ id: row.id, name: row.name, value, isMe: !!(user && user.id === row.id) });
  }
  scored.sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    return String(a.name).localeCompare(String(b.name), 'zh');
  });

  const list = scored.slice(0, 50).map((s, i) => ({
    rank: i + 1, name: s.name, value: s.value, isMe: s.isMe
  }));

  let me = null;
  if (user) {
    const idx = scored.findIndex((s) => s.id === user.id);
    if (idx >= 0) {
      me = { rank: idx + 1, name: scored[idx].name, value: scored[idx].value };
    }
  }
  return sendJson(res, 200, { type, list, me, total: scored.length });
}

/* ---------------- 后台管理 ---------------- */
function apiAdminLogin(req, res, body) {
  if (adminLocked(req)) {
    return sendJson(res, 429, { error: '尝试次数过多，请 5 分钟后再试' });
  }
  const account = String(body.account || '').trim();
  const password = String(body.password || '');
  const ok = safeEqualStr(account, ADMIN_ACCOUNT)
    && verifyPassword(password, ADMIN_SALT, ADMIN_HASH);
  if (!ok) {
    adminFail(req);
    return sendJson(res, 401, { error: '账号或密码错误' });
  }
  adminFailClear(req);
  const token = newToken();
  const t = now();
  db.prepare('INSERT INTO admin_sessions (token, created_at, expires_at) VALUES (?, ?, ?)')
    .run(token, t, t + ADMIN_TTL_MS);
  // 顺手清理过期管理会话
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(t);
  return sendJson(res, 200, { token, expiresIn: ADMIN_TTL_MS });
}

/* 列表数值口径与排行榜一致：战力由后端按统一公式从存档重算 */
function adminRow(u, s) {
  let player = null;
  if (s && s.data) {
    try { player = JSON.parse(s.data); } catch (e) { player = null; }
  }
  const metrics = (player && player.metrics) || {};
  return {
    id: Number(u.id),
    account: String(u.account),
    name: String(u.name),
    level: Math.max(1, Number(player && player.level) || 1),
    playMs: Math.max(0, Number(metrics.playMs) || 0),
    power: player ? boardValue(player, 'power') : 0,
    bossKills: Math.max(0, Number(metrics.bossKills) || 0),
    createdAt: Number(u.created_at) || 0,
    savedAt: s ? Number(s.updated_at) || 0 : 0
  };
}

function apiAdminUsers(req, res) {
  const rows = db.prepare(`
    SELECT u.id, u.account, u.name, u.created_at, s.data, s.updated_at
    FROM users u LEFT JOIN saves s ON s.user_id = u.id
    ORDER BY u.created_at DESC, u.id DESC
  `).all();
  const list = rows.map((r) => adminRow(r, r));
  const summary = {
    total: list.length,
    totalPlayMs: list.reduce((a, b) => a + b.playMs, 0),
    totalBossKills: list.reduce((a, b) => a + b.bossKills, 0),
    maxPower: list.reduce((a, b) => Math.max(a, b.power), 0),
    active7d: list.filter((x) => x.savedAt && now() - x.savedAt <= 7 * 24 * 60 * 60 * 1000).length
  };
  return sendJson(res, 200, { list, summary, serverTime: now() });
}

function apiAdminDelete(req, res, body) {
  const id = Number(body.userId);
  if (!Number.isInteger(id) || id <= 0) return sendJson(res, 400, { error: '用户 ID 无效' });
  const row = db.prepare('SELECT id, account, name FROM users WHERE id = ?').get(id);
  if (!row) return sendJson(res, 404, { error: '该用户不存在或已被删除' });
  try {
    db.exec('BEGIN IMMEDIATE;');
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM saves WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    db.exec('COMMIT;');
  } catch (e) {
    try { db.exec('ROLLBACK;'); } catch (e2) { /* ignore */ }
    return sendJson(res, 500, { error: '删除失败，数据未改动' });
  }
  return sendJson(res, 200, { ok: true, deleted: { id: row.id, account: row.account, name: row.name } });
}

function apiAdminLogout(req, res, admin) {
  db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(admin.token);
  return sendJson(res, 200, { ok: true });
}

/* ---------------- 静态文件 ---------------- */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function serveStatic(req, res, url) {
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch (e) { pathname = '/'; }
  if (pathname === '/') pathname = '/index.html';
  // 防目录穿越：解析后必须仍在 ROOT 内
  const filePath = path.resolve(ROOT, '.' + pathname);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    return sendJson(res, 403, { error: '禁止访问' });
  }
  const rel = path.relative(ROOT, filePath);
  if (rel.split(path.sep)[0] === 'server' || rel.split(path.sep)[0] === 'data') {
    return sendJson(res, 403, { error: '禁止访问' });
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return sendJson(res, 404, { error: '页面不存在' });
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=0',
      'X-Content-Type-Options': 'nosniff'
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ---------------- 路由 ---------------- */
async function handleApi(req, res, url) {
  const p = url.pathname;
  if (p === '/api/ping' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, time: now(), version: C.SAVE_VERSION });
  }

  const needsAuth = ['/api/me', '/api/save', '/api/logout'];
  const user = userFromToken(req, url);

  if (p === '/api/register' && req.method === 'POST') {
    return apiRegister(req, res, await readBody(req));
  }
  if (p === '/api/login' && req.method === 'POST') {
    return apiLogin(req, res, await readBody(req));
  }
  if (p === '/api/leaderboard' && req.method === 'GET') {
    return apiLeaderboard(req, res, url, user);
  }
  if (p === '/api/admin/login' && req.method === 'POST') {
    return apiAdminLogin(req, res, await readBody(req));
  }
  if (p.indexOf('/api/admin/') === 0) {
    const admin = adminFromToken(req, url);
    if (!admin) return sendJson(res, 401, { error: '管理会话已失效，请重新登录' });
    if (p === '/api/admin/users' && req.method === 'GET') return apiAdminUsers(req, res);
    if (p === '/api/admin/delete' && req.method === 'POST') {
      return apiAdminDelete(req, res, await readBody(req));
    }
    if (p === '/api/admin/logout' && req.method === 'POST') return apiAdminLogout(req, res, admin);
    return sendJson(res, 404, { error: '接口不存在' });
  }
  if (needsAuth.indexOf(p) >= 0 && !user) {
    return sendJson(res, 401, { error: '登录已失效，请重新登录' });
  }
  if (p === '/api/me' && req.method === 'GET') return apiMe(req, res, user);
  if (p === '/api/save' && req.method === 'POST') {
    return apiSave(req, res, user, await readBody(req));
  }
  if (p === '/api/logout' && req.method === 'POST') return apiLogout(req, res, user);

  return sendJson(res, 404, { error: '接口不存在' });
}

const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, 'http://localhost'); } catch (e) {
    return sendJson(res, 400, { error: '请求地址无效' });
  }
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url).catch((err) => {
      const code = err && err.message === 'BODY_TOO_LARGE' ? 413
        : err && err.message === 'BAD_JSON' ? 400 : 500;
      if (!res.headersSent) sendJson(res, code, { error: '请求处理失败' });
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: '方法不支持' });
  }
  serveStatic(req, res, url);
});

server.listen(PORT, HOST, () => {
  console.log('传奇文字版后端已启动: http://' + HOST + ':' + PORT);
  console.log('数据库: ' + DB_PATH);
});
