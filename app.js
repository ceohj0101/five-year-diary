/* 같은날 — 5년 일기
 * 같은 날짜를 5년 동안 한 페이지에 쌓아 가는 일기.
 * 기록은 이 기기(localStorage)에 먼저 저장되고, GitHub 비공개 저장소와 연결하면
 * 날짜별 JSON 파일로 커밋되어 폰·PC가 같은 일기를 보게 된다.
 */
'use strict';

const APP_VERSION = '1.0.0';
const DEFAULT_REPO = 'ceohj0101/five-year-diary-data';
const NEW_REPO_URL = 'https://github.com/new?name=five-year-diary-data&visibility=private&description=' + encodeURIComponent('같은날 5년 일기 데이터 (비공개)');
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new?name=' + encodeURIComponent('같은날 일기') + '&description=' + encodeURIComponent('같은날 5년 일기 동기화 전용') + '&expires_in=366&contents=write';
const API = 'https://api.github.com';

/* ---------------- 저장(브라우저) ---------------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};

/* ---------------- 도구 ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const pad = (n) => String(n).padStart(2, '0');
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const isTouch = window.matchMedia && matchMedia('(pointer: coarse)').matches;

function el(tag, attrs, ...children) {
  const e = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

const ICONS = {
  book: '<path d="M3.5 5.8c0-.9.7-1.6 1.6-1.6h4.4c1.4 0 2.5 1.1 2.5 2.5v13.1c0-1-.9-1.9-1.9-1.9H5.1c-.9 0-1.6-.7-1.6-1.6z"/><path d="M20.5 5.8c0-.9-.7-1.6-1.6-1.6h-4.4c-1.4 0-2.5 1.1-2.5 2.5v13.1c0-1 .9-1.9 1.9-1.9h5c.9 0 1.6-.7 1.6-1.6z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  pages: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 8.5h7M8.5 12h7M8.5 15.5h4"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  left: '<path d="m14.5 5-7 7 7 7"/>',
  right: '<path d="m9.5 5 7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3-5-3.5-5-1.2C7 8 9 8 12 8zM12 8c1.5-3 5-3.5 5-1.2C17 8 15 8 12 8z"/>',
  person: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
  list: '<path d="M10 7h10M10 12h10M10 17h10"/><path d="m3.5 7 1.3 1.3L7.3 6M3.5 12l1.3 1.3L7.3 11M3.5 17l1.3 1.3L7.3 16"/>',
  heart: '<path d="M12 19.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z"/>',
  year: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 12.5h8M8 16h5"/>',
  note: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5V8h5M9 12h7M9 15.5h5"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>',
  sync: '<path d="M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1"/><path d="M17.5 3.5v3.4h-3.4M6.5 20.5v-3.4h3.4"/>',
};
function icon(name, cls = 'ic') {
  const s = document.createElement('span');
  s.className = cls;
  s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  return s;
}
function iconBtn(name, label, onclick, cls = 'iconbtn') {
  return el('button', { class: cls, type: 'button', 'aria-label': label, title: label, onclick }, icon(name));
}
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

/* 날짜 */
function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
function validDate(y, m, d) { return new Date(y, m - 1, d).getMonth() === m - 1; }
function todayParts() { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }; }
function mdOf(m, d) { return pad(m) + '-' + pad(d); }
function todayMD() { const t = todayParts(); return mdOf(t.m, t.d); }
const MD_LIST = (() => { const a = []; for (let m = 1; m <= 12; m++) { const dim = new Date(2028, m, 0).getDate(); for (let d = 1; d <= dim; d++) a.push(mdOf(m, d)); } return a; })();
function cmpDay(y, m, d, t) { return Math.sign((y * 10000 + m * 100 + d) - (t.y * 10000 + t.m * 100 + t.d)); }
function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
function fmtDate(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[1]}.${m[2]}.${m[3]}` : ''; }
function fmtTime(ms) { if (!ms) return ''; const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }

/* 문자열 ↔ base64 (한글 안전) */
function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(String(b64 || '').replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/* ---------------- 데이터 ----------------
 * entries/YYYY/MM.json  { "01": "그날의 일기", ... }       (키 단위 병합)
 * notes/MM.json         { "01": "이날의 메모", ... }       (키 단위 병합)
 * records/yearly.json   { "2027": "1년 한 페이지" }        (키 단위 병합)
 * records/personal.json { "text": "나에 대한 메모" }       (키 단위 병합)
 * records/gifts.json, addresses.json, lists.json, favorites.json  (파일 통째로)
 */
const PATH_OK = /^(entries\/\d{4}\/\d{2}|notes\/\d{2}|records\/(yearly|gifts|addresses|lists|favorites|personal))\.json$/;
const isKeyed = (p) => /^(entries|notes)\//.test(p) || p === 'records/yearly.json' || p === 'records/personal.json';
const entryPath = (y, m) => `entries/${y}/${pad(m)}.json`;
const notePath = (m) => `notes/${pad(m)}.json`;

const Store = {
  docs: LS.get('gn:docs', {}),   // path -> { data, sha }
  dirty: LS.get('gn:dirty', {}), // path -> { rev, keys?: {k: value|null}, whole?: true }
  _pt: null,
  get(path, fallback) { const d = this.docs[path]; return d && d.data != null ? d.data : fallback; },
  persist() { clearTimeout(this._pt); this._pt = setTimeout(() => this.persistNow(), 250); },
  persistNow() {
    clearTimeout(this._pt);
    const ok = LS.set('gn:docs', this.docs) && LS.set('gn:dirty', this.dirty);
    if (!ok && !this._warned) { this._warned = true; toast('기기 저장 공간이 부족해요. 백업을 내보내 두세요.'); }
  },
  setKey(path, key, value, silent) {
    const doc = this.docs[path] || (this.docs[path] = { data: {}, sha: null });
    if (!doc.data || typeof doc.data !== 'object' || Array.isArray(doc.data)) doc.data = {};
    const v = value === '' || value == null ? null : String(value);
    if (v == null) delete doc.data[key]; else doc.data[key] = v;
    const dd = this.dirty[path] || (this.dirty[path] = { rev: 0, keys: {} });
    dd.keys = dd.keys || {};
    dd.keys[key] = v;
    dd.rev = (dd.rev || 0) + 1;
    this.persist();
    if (!silent) Sync.schedule();
  },
  setWhole(path, data, silent) {
    const doc = this.docs[path] || (this.docs[path] = { data: null, sha: null });
    doc.data = data;
    const dd = this.dirty[path] || (this.dirty[path] = { rev: 0 });
    dd.whole = true;
    dd.rev = (dd.rev || 0) + 1;
    this.persist();
    if (!silent) Sync.schedule();
  },
  mergeRemote(path, remote, sha) {
    const dirt = this.dirty[path];
    const doc = this.docs[path];
    if (isKeyed(path) && (!remote || typeof remote !== 'object' || Array.isArray(remote))) remote = {};
    if (!dirt) { this.docs[path] = { data: remote, sha }; return; }
    if (dirt.whole) { this.docs[path] = { data: doc && doc.data != null ? doc.data : remote, sha }; return; }
    const merged = Object.assign({}, remote);
    for (const [k, v] of Object.entries(dirt.keys || {})) { if (v == null) delete merged[k]; else merged[k] = v; }
    this.docs[path] = { data: merged, sha };
  },
  hasDirty() { return Object.keys(this.dirty).length > 0; },
};

/* ---------------- GitHub 동기화 ---------------- */
const Sync = {
  auth: LS.get('gn:auth', null),      // { owner, repo, token, branch }
  lastSync: LS.get('gn:lastSync', 0),
  state: 'local',
  running: false, again: false, againPull: false, timer: null, lastPull: 0,
  get connected() { return !!(this.auth && this.auth.token && this.auth.owner && this.auth.repo); },
  repoPath(a = this.auth) { return `/repos/${encodeURIComponent(a.owner)}/${encodeURIComponent(a.repo)}`; },
  async api(method, url, body, auth = this.auth) {
    let res;
    try {
      res = await fetch(API + url, {
        method,
        cache: 'no-store',
        headers: Object.assign({
          Authorization: 'Bearer ' + auth.token,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        }, body ? { 'Content-Type': 'application/json' } : {}),
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) { const err = new Error('network'); err.status = 0; throw err; }
    let json = null;
    try { json = await res.json(); } catch (e) { /* empty */ }
    if (!res.ok) { const err = new Error((json && json.message) || 'HTTP ' + res.status); err.status = res.status; throw err; }
    return json;
  },
  setState(s) {
    this.state = s;
    const chip = $('#syncchip');
    if (chip) { chip.dataset.s = s; $('b', chip).textContent = SYNC_LABEL[s] || ''; }
    const line = $('#syncline');
    if (line && S.view === 'set') renderSettingsStatus(line);
  },
  idleState() {
    if (!this.connected) return 'local';
    if (!navigator.onLine) return 'offline';
    return Store.hasDirty() ? 'pending' : 'ok';
  },
  schedule(delay = 2500) {
    if (!this.connected) { this.setState('local'); return; }
    if (this.state !== 'saving') this.setState(navigator.onLine ? 'pending' : 'offline');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.run(), delay);
  },
  flush() { clearTimeout(this.timer); return this.run(); },
  async run(opts = {}) {
    const pull = !!opts.pull;
    if (!this.connected) { this.setState('local'); return; }
    if (!navigator.onLine) { this.setState('offline'); return; }
    if (this.running) { this.again = true; this.againPull = this.againPull || pull; return; }
    this.running = true;
    let failed = null;
    try {
      if (pull) await this.pull();
      if (Store.hasDirty()) { this.setState('saving'); await this.push(); }
      this.lastSync = Date.now();
      LS.set('gn:lastSync', this.lastSync);
    } catch (e) {
      failed = e;
      console.warn('[같은날] 동기화 실패', e);
    } finally {
      this.running = false;
      Store.persistNow();
      if (failed) {
        const s = failed.status;
        this.setState(s === 401 || s === 403 || s === 404 ? 'auth' : (s === 0 && !navigator.onLine ? 'offline' : 'error'));
        if (s !== 401 && s !== 403 && s !== 404) { clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), 30000); }
      } else {
        this.setState(this.idleState());
      }
      if (this.again) { const p = this.againPull; this.again = false; this.againPull = false; this.run({ pull: p }); }
    }
  },
  async pull() {
    this.lastPull = Date.now();
    let tree;
    try {
      tree = await this.api('GET', `${this.repoPath()}/git/trees/${encodeURIComponent(this.auth.branch || 'main')}?recursive=1`);
    } catch (e) {
      if (e.status === 409) return; // 비어 있는 저장소
      throw e;
    }
    const want = (tree.tree || []).filter((t) => t.type === 'blob' && PATH_OK.test(t.path) && (!Store.docs[t.path] || Store.docs[t.path].sha !== t.sha));
    let changed = 0;
    const queue = want.slice();
    const worker = async () => {
      while (queue.length) {
        const t = queue.shift();
        const blob = await this.api('GET', `${this.repoPath()}/git/blobs/${t.sha}`);
        let data;
        try { data = JSON.parse(b64decode(blob.content)); } catch (e) { continue; }
        Store.mergeRemote(t.path, data, t.sha);
        changed++;
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker()]);
    if (changed) { Store.persistNow(); refreshAfterPull(); }
  },
  async push() {
    for (const p of Object.keys(Store.dirty)) await this.pushPath(p);
  },
  async pushPath(p) {
    if (!PATH_OK.test(p)) { delete Store.dirty[p]; return; }
    const url = `${this.repoPath()}/contents/${p.split('/').map(encodeURIComponent).join('/')}`;
    for (let attempt = 0; attempt < 4; attempt++) {
      const doc = Store.docs[p];
      const dirt = Store.dirty[p];
      if (!doc || !dirt) return;
      const rev = dirt.rev;
      const body = {
        message: commitMessage(p, dirt),
        content: b64encode(JSON.stringify(doc.data == null ? {} : doc.data, null, 2) + '\n'),
      };
      if (doc.sha) body.sha = doc.sha;
      try {
        const res = await this.api('PUT', url, body);
        doc.sha = res && res.content ? res.content.sha : doc.sha;
        if (Store.dirty[p] && Store.dirty[p].rev === rev) delete Store.dirty[p];
        Store.persist();
        return;
      } catch (e) {
        if (e.status !== 409 && e.status !== 422) throw e;
        // 다른 기기가 먼저 저장함 → 최신본을 받아 내 변경분을 얹어서 다시 저장
        let cur = null;
        try { cur = await this.api('GET', url); } catch (e2) { if (e2.status !== 404) throw e2; }
        if (cur && cur.sha) {
          let data = null;
          try { data = JSON.parse(b64decode(cur.content)); } catch (e3) { data = isKeyed(p) ? {} : null; }
          Store.mergeRemote(p, data, cur.sha);
        } else if (doc) {
          doc.sha = null;
        }
      }
    }
    const err = new Error('저장 충돌이 계속돼요'); err.status = 409; throw err;
  },
  async connect(owner, repo, token) {
    const auth = { owner, repo, token, branch: 'main' };
    const info = await this.api('GET', this.repoPath(auth), null, auth);
    if (!info.private) { const e = new Error('public'); e.status = 'public'; throw e; }
    auth.branch = info.default_branch || 'main';
    // 쓰기 권한 확인 겸 연결 기록 남기기
    const mark = `${this.repoPath(auth)}/contents/gatnal.json`;
    let sha;
    try { const cur = await this.api('GET', mark, null, auth); sha = cur.sha; } catch (e) { if (e.status !== 404) throw e; }
    const body = {
      message: '같은날 앱 연결',
      content: b64encode(JSON.stringify({ app: '같은날 — 5년 일기', schema: 1, lastConnected: new Date().toISOString() }, null, 2) + '\n'),
    };
    if (sha) body.sha = sha;
    await this.api('PUT', mark, body, auth);
    this.auth = auth;
    LS.set('gn:auth', auth);
    await this.run({ pull: true });
  },
  disconnect() {
    clearTimeout(this.timer);
    this.auth = null;
    LS.del('gn:auth');
    this.setState('local');
  },
};
const SYNC_LABEL = { local: '이 기기에 저장', ok: '동기화됨', saving: '저장 중…', pending: '저장 대기', offline: '오프라인', error: '동기화 오류', auth: '연결 확인 필요' };

function commitMessage(p, dirt) {
  const keys = Object.keys(dirt.keys || {}).sort();
  let m;
  if ((m = /^entries\/(\d{4})\/(\d{2})\.json$/.exec(p))) {
    return keys.length === 1 ? `일기 ${m[1]}-${m[2]}-${keys[0]}` : `일기 ${m[1]}-${m[2]} (${keys.join(', ')}일)`;
  }
  if ((m = /^notes\/(\d{2})\.json$/.exec(p))) return `이날의 메모 ${m[1]}월 ${keys.join(', ')}일`;
  const names = { 'records/yearly.json': '1년 한 페이지', 'records/gifts.json': '선물 기록', 'records/addresses.json': '주소록', 'records/lists.json': '나만의 리스트', 'records/favorites.json': '좋아하는 것', 'records/personal.json': '나에 대한 메모' };
  return `기록장: ${names[p] || p}`;
}

/* ---------------- 화면 상태와 주소 ---------------- */
const S = {
  view: 'day', md: todayMD(), diaryTab: 'years', calYear: null, rec: null, recId: null, anim: null,
  start: Number(LS.get('gn:start', 2027)) || 2027,
};
const years = () => [0, 1, 2, 3, 4].map((i) => S.start + i);

function parseRoute() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (e) { return x; } });
  const [v, a, b] = parts;
  if (v === 'cal') return { view: 'cal', calYear: /^\d{4}$/.test(a || '') ? Number(a) : null };
  if (v === 'rec') return { view: 'rec', rec: a || null, recId: b || null };
  if (v === 'set') return { view: 'set' };
  if (v === 'day' && MD_LIST.includes(a)) return { view: 'day', md: a };
  return { view: 'day', md: todayMD() };
}
function go(hash, replace) {
  const url = '#/' + hash;
  if (replace) { history.replaceState(history.state && history.state.ov ? null : history.state, '', url); render(); }
  else if (location.hash === url) render();
  else location.hash = url;
}

function render() {
  const r = parseRoute();
  S.view = r.view;
  if (r.md) S.md = r.md;
  if (r.view === 'cal') S.calYear = r.calYear;
  S.rec = r.rec || null;
  S.recId = r.recId || null;
  for (const t of $$('.tab')) t.classList.toggle('on', t.dataset.tab === S.view);
  const view = $('#view');
  view.replaceChildren();
  ({ day: viewDay, cal: viewCal, rec: viewRec, set: viewSet })[S.view]();
  requestAnimationFrame(autosizeAll);
}

function setAppbar(...items) {
  $('#appbar').replaceChildren(el('div', { class: 'appbar-row' }, ...items));
}
function syncChip() {
  return el('button', { class: 'sync', id: 'syncchip', type: 'button', 'data-s': Sync.state, onclick: () => go('set'), 'aria-label': '동기화 상태' }, el('i'), el('b', { class: 'sync-t' }, SYNC_LABEL[Sync.state] || ''));
}

/* 종이(모눈) 입력칸 */
function paperArea({ path, key, value, placeholder, tall, label }) {
  const ta = el('textarea', { class: 'paper' + (tall ? ' tall' : ''), rows: 1, placeholder, 'aria-label': label || placeholder, spellcheck: 'false', 'data-path': path, 'data-key': key });
  ta.value = value || '';
  ta.addEventListener('input', () => { autosize(ta); Store.setKey(path, key, ta.value); });
  ta.addEventListener('blur', () => { if (Store.dirty[path]) Sync.schedule(700); });
  return ta;
}
function autosize(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; }
function autosizeAll() { for (const ta of $$('textarea.paper')) autosize(ta); }

/* ---------------- 오늘(5년 같은 날) ---------------- */
function viewDay() {
  const [m, d] = S.md.split('-').map(Number);
  const t = todayParts();
  const tmd = mdOf(t.m, t.d);
  setAppbar(
    el('div', { class: 'brand' }, '같은날'),
    syncChip(),
    S.md !== tmd ? el('button', { class: 'pill accent', type: 'button', onclick: () => { S.anim = null; go('day/' + tmd, true); } }, '오늘') : null,
    iconBtn('search', '검색', openSearch),
  );
  const v = $('#view');
  const calTarget = years().includes(t.y) ? t.y : S.start;
  v.append(el('div', { class: 'datenav' },
    iconBtn('left', '이전 날', () => shiftDay(-1)),
    el('button', { class: 'datetitle', type: 'button', 'aria-label': '달력에서 날짜 고르기', onclick: () => go('cal/' + calTarget) },
      el('b', null, `${m}월 ${d}일`),
      el('span', null, `${S.start} — ${S.start + 4} · 다섯 번의 같은 날`)),
    iconBtn('right', '다음 날', () => shiftDay(1)),
  ));

  if (t.y < S.start) {
    const dday = daysBetween(new Date(t.y, t.m - 1, t.d), new Date(S.start, 0, 1));
    v.append(el('div', { class: 'banner' }, el('span', null, el('b', null, `${S.start}년 1월 1일 시작 · D-${dday}`), ' — 미리 써 봐도 괜찮아요.')));
  } else if (t.y > S.start + 4) {
    v.append(el('div', { class: 'banner' }, el('span', null, el('b', null, '다섯 해를 모두 채웠어요.'), ' 설정에서 새 5년을 시작할 수 있어요.')));
  }

  const segBtn = (k, label) => el('button', { type: 'button', role: 'tab', class: S.diaryTab === k ? 'on' : '', 'aria-selected': S.diaryTab === k ? 'true' : 'false', onclick: (e) => { S.diaryTab = k; $('#spread').classList.toggle('show-memo', k === 'memo'); for (const b of $$('.diary-seg button')) { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); } requestAnimationFrame(autosizeAll); } }, label);
  v.append(el('div', { class: 'seg diary-seg', role: 'tablist' }, segBtn('years', '다섯 해'), segBtn('memo', '이날의 메모')));

  const spread = el('div', { class: 'spread' + (S.diaryTab === 'memo' ? ' show-memo' : '') + (S.anim ? ' anim-' + S.anim : ''), id: 'spread' });
  S.anim = null;
  const left = el('section', { class: 'page page-years', 'aria-label': '다섯 해' });
  for (const y of years()) {
    const ok = validDate(y, m, d);
    const isToday = y === t.y && S.md === tmd;
    const row = el('div', { class: 'yrow' + (isToday ? ' is-today' : '') + (ok ? '' : ' is-off') });
    let wd = null;
    if (ok) { const w = new Date(y, m - 1, d).getDay(); wd = el('span', { class: 'wd' + (w === 0 ? ' sun' : w === 6 ? ' sat' : '') }, WD[w] + '요일'); }
    row.append(el('div', { class: 'yrow-head' }, el('span', { class: 'yr' }, String(y)), wd,
      el('div', { class: 'yrow-meta' }, isToday ? el('span', { class: 'today-badge' }, '오늘') : null)));
    if (!ok) {
      row.append(el('div', { class: 'offnote' }, `${y}년에는 2월 29일이 없어요`));
    } else {
      const path = entryPath(y, m);
      const key = pad(d);
      const when = cmpDay(y, m, d, t);
      row.append(paperArea({
        path, key,
        value: Store.get(path, {})[key] || '',
        placeholder: when === 0 ? '오늘 하루를 한 줄로' : when < 0 ? '이날의 기록' : '아직 오지 않은 날',
        label: `${y}년 ${m}월 ${d}일 일기`,
      }));
    }
    left.append(row);
  }
  const right = el('section', { class: 'page page-memo', 'aria-label': '이날의 메모' },
    el('div', { class: 'page-head' }, el('b', null, '이날의 메모'), el('span', null, '5년 내내 이어 쓰는 페이지')),
    paperArea({ path: notePath(m), key: pad(d), value: Store.get(notePath(m), {})[pad(d)] || '', placeholder: '칸이 모자란 이야기, 해마다 다시 볼 메모…', tall: true, label: `${m}월 ${d}일 메모` }));
  spread.append(left, right);
  v.append(spread, el('p', { class: 'hint' }, isTouch ? '좌우로 밀면 어제·내일로 넘어가요' : '← → 키로 날짜 이동 · Ctrl+K 검색'));
  attachSwipe(spread);
}
function shiftDay(delta) {
  const i = MD_LIST.indexOf(S.md);
  const next = MD_LIST[(i + delta + MD_LIST.length) % MD_LIST.length];
  S.anim = delta > 0 ? 'l' : 'r';
  if (Store.hasDirty()) Sync.schedule(600);
  go('day/' + next, true);
}
function attachSwipe(node) {
  let sx = 0, sy = 0, st = 0, track = false;
  node.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { track = false; return; }
    const p = e.touches[0]; sx = p.clientX; sy = p.clientY; st = Date.now();
    track = !(e.target === document.activeElement && e.target.tagName === 'TEXTAREA');
  }, { passive: true });
  node.addEventListener('touchend', (e) => {
    if (!track) return;
    track = false;
    const p = e.changedTouches[0];
    const dx = p.clientX - sx, dy = p.clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.5 && Date.now() - st < 700) shiftDay(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* ---------------- 달력 ---------------- */
function hasEntry(y, m, d) { const v = Store.get(entryPath(y, m), {})[pad(d)]; return !!(v && v.trim()); }
function countYear(y) { let n = 0; for (let m = 1; m <= 12; m++) { const o = Store.get(entryPath(y, m), {}); for (const v of Object.values(o)) if (v && String(v).trim()) n++; } return n; }

function viewCal() {
  const t = todayParts();
  const yrs = years();
  const y = yrs.includes(S.calYear) ? S.calYear : (yrs.includes(t.y) ? t.y : S.start);
  setAppbar(el('h1', null, '달력'), syncChip(), iconBtn('search', '검색', openSearch));
  const v = $('#view');
  v.append(el('div', { class: 'chips', role: 'tablist' }, yrs.map((yy) => el('button', { class: 'chip' + (yy === y ? ' on' : ''), type: 'button', role: 'tab', onclick: () => go('cal/' + yy, true) }, String(yy)))));
  const n = countYear(y);
  const total = yrs.reduce((a, yy) => a + countYear(yy), 0);
  const days = isLeap(y) ? 366 : 365;
  v.append(el('div', { class: 'stat' },
    el('div', null, el('b', null, `${n}일`), el('span', null, `${y}년에 쓴 날`)),
    el('div', null, el('b', null, `${Math.round((n / days) * 100)}%`), el('span', null, '한 해 채움')),
    el('div', null, el('b', null, `${total}일`), el('span', null, '다섯 해 전체')),
  ));
  const months = el('div', { class: 'months' });
  for (let m = 1; m <= 12; m++) {
    const grid = el('div', { class: 'mgrid' });
    ['월', '화', '수', '목', '금', '토', '일'].forEach((h, i) => grid.append(el('div', { class: 'h' + (i === 6 ? ' sun' : i === 5 ? ' sat' : '') }, h)));
    const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    for (let i = 0; i < offset; i++) grid.append(el('div'));
    const dim = new Date(y, m, 0).getDate();
    for (let d = 1; d <= dim; d++) {
      const cls = 'dcell' + (hasEntry(y, m, d) ? ' has' : '') + (y === t.y && m === t.m && d === t.d ? ' today' : '');
      grid.append(el('button', { class: cls, type: 'button', 'aria-label': `${y}년 ${m}월 ${d}일`, onclick: () => go('day/' + mdOf(m, d)) }, String(d)));
    }
    months.append(el('section', { class: 'month' }, el('h3', null, `${m}월`), grid));
  }
  v.append(months);
}

/* ---------------- 기록장 ---------------- */
const REC = {
  yearly: { title: '1년 한 페이지', sub: '해마다 돌아보는 한 장', icon: 'year', path: 'records/yearly.json' },
  gifts: { title: '선물 기록', sub: '주고받은 마음', icon: 'gift', path: 'records/gifts.json' },
  people: { title: '주소록', sub: '소중한 사람들의 연락처', icon: 'person', path: 'records/addresses.json' },
  lists: { title: '나만의 리스트', sub: '가고 싶은 곳, 읽을 책…', icon: 'list', path: 'records/lists.json' },
  favs: { title: '좋아하는 것', sub: '5년 동안 취향은 어떻게 바뀔까', icon: 'heart', path: 'records/favorites.json' },
  me: { title: '나에 대한 메모', sub: '나에 관한 이것저것', icon: 'note', path: 'records/personal.json' },
};
const DEFAULT_PROMPTS = ['요즘 자주 듣는 노래', '가장 좋아하는 음식', '단골 가게', '아끼는 물건', '가장 가 보고 싶은 곳', '요즘 빠져 있는 것', '힘이 되는 한마디', '올해의 책 또는 영화'];
const arr = (p) => { const v = Store.get(p, []); return Array.isArray(v) ? v : []; };
function favDoc() {
  const v = Store.get(REC.favs.path, null);
  if (v && Array.isArray(v.prompts)) return { prompts: v.prompts, answers: v.answers || {} };
  return { prompts: DEFAULT_PROMPTS.map((q, i) => ({ id: 'p' + i, q })), answers: {} };
}
const clone = (o) => JSON.parse(JSON.stringify(o));

function recSub(key) {
  switch (key) {
    case 'yearly': { const o = Store.get(REC.yearly.path, {}); const n = years().filter((y) => (o[y] || '').trim()).length; return n ? `${n}개 해 작성` : REC.yearly.sub; }
    case 'gifts': { const n = arr(REC.gifts.path).length; return n ? `${n}개 기록` : REC.gifts.sub; }
    case 'people': { const n = arr(REC.people.path).length; return n ? `${n}명` : REC.people.sub; }
    case 'lists': { const n = arr(REC.lists.path).length; return n ? `리스트 ${n}개` : REC.lists.sub; }
    case 'favs': { const f = favDoc(); return `질문 ${f.prompts.length}개 · 해마다 답하기`; }
    case 'me': { const t = (Store.get(REC.me.path, {}).text || '').trim(); return t ? t.split('\n')[0].slice(0, 30) : REC.me.sub; }
    default: return '';
  }
}

function viewRec() {
  if (!S.rec || !REC[S.rec]) {
    setAppbar(el('h1', null, '기록장'), syncChip(), iconBtn('search', '검색', openSearch));
    const v = $('#view');
    v.append(el('p', { class: 'small' }, '수첩 맨 뒤의 페이지들처럼, 날짜와 상관없이 모아 두는 기록이에요.'));
    const cards = el('div', { class: 'cards' });
    for (const [k, r] of Object.entries(REC)) {
      cards.append(el('button', { class: 'card', type: 'button', onclick: () => go('rec/' + k) },
        el('span', { class: 'cic' }, icon(r.icon)),
        el('span', { class: 'ct' }, el('b', null, r.title), el('span', null, recSub(k))),
        icon('right', 'ic chev')));
    }
    v.append(cards);
    return;
  }
  const r = REC[S.rec];
  const backBtn = el('button', { class: 'backbtn', type: 'button', onclick: () => go(S.rec === 'lists' && S.recId ? 'rec/lists' : 'rec', true) }, icon('left'), S.rec === 'lists' && S.recId ? '리스트' : '기록장');
  const v = $('#view');
  const wrap = el('div', { class: 'narrow' });
  v.append(wrap);

  if (S.rec === 'yearly') {
    const t = todayParts();
    const yrs = years();
    const y = yrs.includes(Number(S.recId)) ? Number(S.recId) : (yrs.includes(t.y) ? t.y : S.start);
    setAppbar(backBtn, el('h1', null, r.title), syncChip());
    wrap.append(el('div', { class: 'chips' }, yrs.map((yy) => el('button', { class: 'chip' + (yy === y ? ' on' : ''), type: 'button', onclick: () => go(`rec/yearly/${yy}`, true) }, String(yy)))));
    wrap.append(el('div', { class: 'paper-sheet' },
      el('div', { class: 'page-head' }, el('b', null, `${y}년`), el('span', null, '한 해를 한 장에')),
      paperArea({ path: r.path, key: String(y), value: Store.get(r.path, {})[String(y)] || '', placeholder: `${y}년은 어떤 해였나요? 목표, 잘한 일, 아쉬운 일, 내년의 나에게…`, tall: true, label: `${y}년 한 페이지` })));
    return;
  }
  if (S.rec === 'me') {
    setAppbar(backBtn, el('h1', null, r.title), syncChip());
    wrap.append(el('div', { class: 'paper-sheet' },
      paperArea({ path: r.path, key: 'text', value: Store.get(r.path, {}).text || '', placeholder: '신발 사이즈, 커피 취향, 자주 가는 곳, 나만의 버릇, 기억해 둘 숫자들…', tall: true, label: '나에 대한 메모' })));
    return;
  }
  if (S.rec === 'gifts') {
    setAppbar(backBtn, el('h1', null, r.title), syncChip());
    const items = arr(r.path).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    if (!items.length) wrap.append(el('div', { class: 'empty' }, el('b', null, '아직 기록이 없어요'), '받은 선물, 준 선물을 남겨 두면 다음 생일·기념일에 도움이 돼요.'));
    else wrap.append(el('div', { class: 'list' }, items.map((it) => el('button', { class: 'row', type: 'button', onclick: () => editGift(it) },
      el('span', { class: 'tag ' + (it.dir === 'out' ? 'out' : 'in') }, it.dir === 'out' ? '줌' : '받음'),
      el('span', { class: 'rt' }, el('b', null, [it.who, it.what].filter(Boolean).join(' · ') || '(내용 없음)'), it.memo ? el('span', null, it.memo) : null),
      el('span', { class: 'rside' }, fmtDate(it.date))))));
    v.append(el('button', { class: 'fab', type: 'button', onclick: () => editGift(null) }, icon('plus'), '기록 추가'));
    return;
  }
  if (S.rec === 'people') {
    setAppbar(backBtn, el('h1', null, r.title), syncChip());
    const items = arr(r.path).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ko'));
    if (!items.length) wrap.append(el('div', { class: 'empty' }, el('b', null, '아직 아무도 없어요'), '연하장 보낼 주소, 기억해 둘 생일을 모아 두세요.'));
    else wrap.append(el('div', { class: 'list' }, items.map((it) => el('button', { class: 'row', type: 'button', onclick: () => editPerson(it) },
      el('span', { class: 'rt' }, el('b', null, it.name || '(이름 없음)'), el('span', null, [it.phone, it.address].filter(Boolean).join(' · ') || ' ')),
      el('span', { class: 'rside' }, it.birthday ? '생일 ' + it.birthday.slice(5).replace('-', '.') : '')))));
    v.append(el('button', { class: 'fab', type: 'button', onclick: () => editPerson(null) }, icon('plus'), '사람 추가'));
    return;
  }
  if (S.rec === 'lists') {
    const lists = arr(r.path);
    const cur = S.recId ? lists.find((l) => l.id === S.recId) : null;
    if (!cur) {
      setAppbar(backBtn, el('h1', null, r.title), syncChip());
      if (!lists.length) wrap.append(el('div', { class: 'empty' }, el('b', null, '리스트를 만들어 보세요'), '가고 싶은 곳, 읽고 싶은 책, 올해 해 볼 일…'));
      else wrap.append(el('div', { class: 'list' }, lists.map((l) => {
        const items = l.items || [];
        const done = items.filter((i) => i.done).length;
        return el('button', { class: 'row', type: 'button', onclick: () => go('rec/lists/' + l.id) },
          el('span', { class: 'rt' }, el('b', null, l.title || '(제목 없음)'), el('span', null, items.length ? `${items.length}개 중 ${done}개 완료` : '비어 있음')),
          icon('right', 'ic chev'));
      })));
      v.append(el('button', { class: 'fab', type: 'button', onclick: () => newList() }, icon('plus'), '새 리스트'));
      return;
    }
    setAppbar(backBtn, el('h1', null, cur.title || '리스트'), syncChip());
    const update = (fn) => { const all = clone(arr(r.path)); const l = all.find((x) => x.id === cur.id); if (!l) return; l.items = l.items || []; fn(l, all); Store.setWhole(r.path, all); render(); };
    const box = el('div', { class: 'list' });
    for (const it of cur.items || []) {
      box.append(el('div', { class: 'check' + (it.done ? ' done' : '') },
        el('button', { class: 'box', type: 'button', 'aria-label': it.done ? '완료 취소' : '완료', onclick: () => update((l) => { const x = l.items.find((i) => i.id === it.id); if (x) x.done = !x.done; }) }, it.done ? icon('check') : null),
        el('div', { class: 'txt' }, it.text),
        iconBtn('x', '삭제', () => update((l) => { l.items = l.items.filter((i) => i.id !== it.id); }), 'del')));
    }
    const inp = el('input', { class: 'input', type: 'text', placeholder: '항목 추가', enterkeyhint: 'done', 'aria-label': '항목 추가' });
    const add = () => { const text = inp.value.trim(); if (!text) return; update((l) => { l.items.push({ id: uid(), text, done: false }); }); setTimeout(() => { const n = $('.addline input'); if (n) n.focus(); }, 30); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); add(); } });
    box.append(el('div', { class: 'addline' }, inp, el('button', { class: 'btn primary', type: 'button', onclick: add }, '추가')));
    wrap.append(box);
    wrap.append(el('div', { class: 'btnrow' },
      el('button', { class: 'btn', type: 'button', onclick: () => openForm({ title: '리스트 이름', fields: [{ key: 'title', label: '이름' }], value: { title: cur.title }, onSave: (val) => { if (!val.title.trim()) return '이름을 적어 주세요'; update((l) => { l.title = val.title.trim(); }); } }) }, '이름 바꾸기'),
      el('button', { class: 'btn danger', type: 'button', onclick: () => { if (!confirm(`「${cur.title}」 리스트를 지울까요?`)) return; Store.setWhole(r.path, clone(arr(r.path)).filter((l) => l.id !== cur.id)); go('rec/lists', true); } }, '리스트 삭제')));
    return;
  }
  if (S.rec === 'favs') {
    setAppbar(backBtn, el('h1', null, r.title), syncChip());
    const f = favDoc();
    const t = todayParts();
    wrap.append(el('p', { class: 'small' }, '같은 질문에 해마다 답해 두면, 5년 뒤 취향이 어떻게 변했는지 한눈에 보여요.'));
    for (const p of f.prompts) {
      const card = el('div', { class: 'fav' }, el('div', { class: 'fav-q' }, el('b', null, p.q),
        iconBtn('x', '질문 지우기', () => {
          if (!confirm(`「${p.q}」 질문과 답을 지울까요?`)) return;
          const d = clone(favDoc()); d.prompts = d.prompts.filter((x) => x.id !== p.id); delete d.answers[p.id];
          Store.setWhole(r.path, d); render();
        }, 'del')));
      for (const y of years()) {
        const inp = el('input', { type: 'text', placeholder: '—', 'aria-label': `${y}년 ${p.q}` });
        inp.value = ((f.answers[p.id] || {})[y]) || '';
        inp.addEventListener('input', () => {
          const d = clone(favDoc());
          d.answers[p.id] = d.answers[p.id] || {};
          if (inp.value) d.answers[p.id][y] = inp.value; else delete d.answers[p.id][y];
          Store.setWhole(r.path, d);
        });
        card.append(el('label', { class: 'fav-a' + (y === t.y ? ' cur' : '') }, el('span', null, String(y)), inp));
      }
      wrap.append(card);
    }
    v.append(el('button', { class: 'fab', type: 'button', onclick: () => openForm({ title: '질문 추가', fields: [{ key: 'q', label: '질문', placeholder: '예: 요즘 가장 자주 입는 옷' }], onSave: (val) => { const q = (val.q || '').trim(); if (!q) return '질문을 적어 주세요'; const d = clone(favDoc()); d.prompts.push({ id: uid(), q }); Store.setWhole(r.path, d); render(); } }) }, icon('plus'), '질문 추가'));
  }
}

function editGift(it) {
  const p = REC.gifts.path;
  openForm({
    title: it ? '선물 기록' : '선물 기록 추가',
    value: it ? clone(it) : { dir: 'in', date: new Date().toISOString().slice(0, 10) },
    fields: [
      { key: 'dir', label: '구분', type: 'seg', options: [['in', '받은 선물'], ['out', '준 선물']] },
      { key: 'date', label: '날짜', type: 'date' },
      { key: 'who', label: '누구', placeholder: '예: 엄마, 김대리' },
      { key: 'what', label: '무엇을', placeholder: '예: 머플러' },
      { key: 'memo', label: '메모', type: 'textarea', placeholder: '계기, 답례 여부 등' },
    ],
    onSave: (val) => {
      if (!(val.who || '').trim() && !(val.what || '').trim()) return '누구 또는 무엇을 적어 주세요';
      const all = clone(arr(p));
      const rec = { id: it ? it.id : uid(), dir: val.dir === 'out' ? 'out' : 'in', date: val.date || '', who: (val.who || '').trim(), what: (val.what || '').trim(), memo: (val.memo || '').trim() };
      const i = all.findIndex((x) => x.id === rec.id);
      if (i >= 0) all[i] = rec; else all.push(rec);
      Store.setWhole(p, all); render();
    },
    onDelete: it ? () => { Store.setWhole(p, clone(arr(p)).filter((x) => x.id !== it.id)); render(); } : null,
  });
}
function editPerson(it) {
  const p = REC.people.path;
  openForm({
    title: it ? (it.name || '연락처') : '사람 추가',
    value: it ? clone(it) : {},
    fields: [
      { key: 'name', label: '이름' },
      { key: 'phone', label: '전화번호', type: 'tel', inputmode: 'tel' },
      { key: 'address', label: '주소' },
      { key: 'birthday', label: '생일', type: 'date' },
      { key: 'memo', label: '메모', type: 'textarea' },
    ],
    extra: it && it.phone ? el('a', { class: 'btn block', href: 'tel:' + String(it.phone).replace(/[^\d+]/g, '') }, '전화 걸기') : null,
    onSave: (val) => {
      if (!(val.name || '').trim()) return '이름을 적어 주세요';
      const all = clone(arr(p));
      const rec = { id: it ? it.id : uid(), name: val.name.trim(), phone: (val.phone || '').trim(), address: (val.address || '').trim(), birthday: val.birthday || '', memo: (val.memo || '').trim() };
      const i = all.findIndex((x) => x.id === rec.id);
      if (i >= 0) all[i] = rec; else all.push(rec);
      Store.setWhole(p, all); render();
    },
    onDelete: it ? () => { Store.setWhole(p, clone(arr(p)).filter((x) => x.id !== it.id)); render(); } : null,
  });
}
function newList() {
  openForm({
    title: '새 리스트', fields: [{ key: 'title', label: '이름', placeholder: '예: 가 보고 싶은 곳' }],
    onSave: (val) => {
      const title = (val.title || '').trim();
      if (!title) return '이름을 적어 주세요';
      const all = clone(arr(REC.lists.path));
      const id = uid();
      all.push({ id, title, items: [] });
      Store.setWhole(REC.lists.path, all);
      setTimeout(() => go('rec/lists/' + id), 0);
    },
  });
}

/* ---------------- 설정 ---------------- */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if (S.view === 'set') render(); });
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function renderSettingsStatus(line) {
  const ok = Sync.connected && (Sync.state === 'ok' || Sync.state === 'pending' || Sync.state === 'saving');
  const bad = Sync.state === 'auth' || Sync.state === 'error';
  line.className = 'status-line' + (ok ? ' ok' : bad ? ' bad' : '');
  let text;
  if (!Sync.connected) text = '연결 안 됨 — 지금은 이 기기에만 저장돼요';
  else if (Sync.state === 'auth') text = `${Sync.auth.owner}/${Sync.auth.repo} — 토큰이나 권한을 확인해 주세요`;
  else if (Sync.state === 'error') text = `${Sync.auth.owner}/${Sync.auth.repo} — 잠시 후 다시 시도해요`;
  else if (Sync.state === 'offline') text = `${Sync.auth.owner}/${Sync.auth.repo} — 오프라인, 연결되면 올려요`;
  else text = `${Sync.auth.owner}/${Sync.auth.repo} · ${SYNC_LABEL[Sync.state]}${Sync.lastSync ? ' · 마지막 ' + fmtTime(Sync.lastSync) : ''}`;
  line.replaceChildren(el('i'), el('span', null, text));
}

function viewSet() {
  setAppbar(el('h1', null, '설정'), syncChip());
  const v = $('#view');
  const wrap = el('div', { class: 'narrow' });
  v.append(wrap);

  /* GitHub 연결 */
  const g = el('section', { class: 'setgroup' }, el('h3', null, 'GitHub 동기화'),
    el('p', null, '일기를 내 GitHub 비공개 저장소에 저장해서 폰과 PC가 같은 일기를 봐요. 쓸 때마다 커밋(저장 기록)으로 남아요.'));
  const line = el('div', { id: 'syncline' });
  renderSettingsStatus(line);
  g.append(line);
  if (Sync.connected) {
    g.append(el('div', { class: 'btnrow' },
      el('button', { class: 'btn primary', type: 'button', onclick: async (e) => { e.currentTarget.disabled = true; await Sync.run({ pull: true }); toast(Sync.state === 'ok' ? '동기화했어요' : SYNC_LABEL[Sync.state]); render(); } }, icon('sync'), '지금 동기화'),
      el('button', { class: 'btn', type: 'button', onclick: () => { if (!confirm('이 기기에서 GitHub 연결을 끊을까요? 일기는 저장소와 이 기기에 그대로 남아요.')) return; Sync.disconnect(); render(); } }, '연결 끊기')));
    if (Sync.state === 'auth') g.append(connectForm(Sync.auth.owner + '/' + Sync.auth.repo));
  } else {
    g.append(el('ol', { class: 'steps' },
      el('li', null, 'GitHub에서 ', el('a', { href: NEW_REPO_URL, target: '_blank', rel: 'noopener' }, '새 저장소'), '를 만들어요. 이름 ', el('code', null, 'five-year-diary-data'), ', 꼭 ', el('b', null, 'Private'), '으로.'),
      el('li', null, el('a', { href: TOKEN_URL, target: '_blank', rel: 'noopener' }, '토큰 만들기'), ' 화면(이름·권한이 미리 채워져 있어요)에서 Repository access를 ', el('b', null, 'Only select repositories → five-year-diary-data'), ' 하나만 고르고 Generate.'),
      el('li', null, '만든 토큰(github_pat_로 시작하는 열쇠 문자열)을 아래에 붙여 넣어요. 폰·PC에서 각각 한 번씩.')));
    g.append(connectForm(DEFAULT_REPO));
  }
  g.append(el('p', { class: 'small' }, '토큰은 이 기기 안에만 보관되고, GitHub 말고 다른 곳으로는 보내지 않아요.'));
  wrap.append(g);

  /* 일기 설정 */
  const startSel = el('select', { 'aria-label': '시작 연도' });
  for (let y = 2020; y <= 2036; y++) startSel.append(el('option', { value: y, selected: y === S.start ? true : null }, `${y} — ${y + 4}`));
  startSel.addEventListener('change', () => { S.start = Number(startSel.value); LS.set('gn:start', S.start); toast(`${S.start}–${S.start + 4}년 일기로 바꿨어요`); render(); });
  const fontSel = el('select', { 'aria-label': '글자 크기' }, el('option', { value: 'm' }, '보통'), el('option', { value: 'l' }, '크게'));
  fontSel.value = LS.get('gn:font', 'm');
  fontSel.addEventListener('change', () => { LS.set('gn:font', fontSel.value); applyFont(); });
  wrap.append(el('section', { class: 'setgroup' }, el('h3', null, '일기'),
    el('div', { class: 'setrow' }, el('span', { class: 'k' }, '다섯 해'), startSel),
    el('div', { class: 'setrow' }, el('span', { class: 'k' }, '글자 크기'), fontSel),
    el('p', { class: 'small' }, '다섯 해를 바꿔도 이미 쓴 일기는 지워지지 않아요. 연도별로 따로 저장돼요.')));

  /* 앱처럼 쓰기 */
  const app = el('section', { class: 'setgroup' }, el('h3', null, '앱처럼 쓰기'));
  if (isStandalone()) app.append(el('p', null, '지금 앱으로 쓰고 있어요. 👍'));
  else {
    app.append(el('p', null, '홈 화면에 추가하면 주소창 없이 진짜 앱처럼 열려요.'));
    if (installPrompt) app.append(el('button', { class: 'btn primary block', type: 'button', onclick: async () => { installPrompt.prompt(); try { await installPrompt.userChoice; } catch (e) { /* ignore */ } installPrompt = null; render(); } }, '앱 설치'));
    else if (isIOS) app.append(el('ol', { class: 'steps' }, el('li', null, 'Safari 아래쪽 공유 버튼(네모에 위 화살표)을 눌러요.'), el('li', null, '「홈 화면에 추가」를 눌러요.'), el('li', null, '홈 화면의 「같은날」로 열고, 설정에서 GitHub를 한 번 더 연결해요. (iPhone은 앱과 Safari의 저장 공간이 따로예요)')));
    else app.append(el('p', { class: 'small' }, '크롬 메뉴(⋮) → 「앱 설치」 또는 「홈 화면에 추가」.'));
  }
  wrap.append(app);

  /* 백업 */
  const file = el('input', { type: 'file', accept: 'application/json,.json', class: 'sr', 'aria-label': '백업 파일 고르기' });
  file.addEventListener('change', () => { if (file.files && file.files[0]) importBackup(file.files[0]); file.value = ''; });
  wrap.append(el('section', { class: 'setgroup' }, el('h3', null, '백업'),
    el('p', null, '모든 일기와 기록장을 파일 하나로 내려받거나, 그 파일에서 되살려요.'),
    el('div', { class: 'btnrow' },
      el('button', { class: 'btn', type: 'button', onclick: exportBackup }, icon('download'), '내보내기'),
      el('button', { class: 'btn', type: 'button', onclick: () => file.click() }, icon('upload'), '가져오기')),
    file,
    el('div', { class: 'btnrow' }, el('button', { class: 'btn danger block', type: 'button', onclick: wipeDevice }, '이 기기에서 일기 지우기'))));

  wrap.append(el('p', { class: 'ver' }, `같은날 ${APP_VERSION} · 같은 날짜를 다섯 번 쓰는 일기`));
}

function connectForm(repoValue) {
  const repo = el('input', { type: 'text', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', placeholder: '아이디/저장소이름' });
  repo.value = repoValue || '';
  const tok = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'github_pat_…' });
  const msg = el('p', { class: 'small', role: 'alert' });
  const btn = el('button', { class: 'btn primary block', type: 'button' }, 'GitHub 연결');
  btn.addEventListener('click', async () => {
    const m = /^([\w.-]+)\/([\w.-]+)$/.exec(repo.value.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, ''));
    if (!m) { msg.textContent = '저장소는 「아이디/저장소이름」 형태로 적어 주세요.'; return; }
    const token = tok.value.trim();
    if (!token) { msg.textContent = '토큰을 붙여 넣어 주세요.'; return; }
    btn.disabled = true; msg.textContent = '확인하는 중…';
    try {
      await Sync.connect(m[1], m[2], token);
      toast('GitHub에 연결했어요');
      render();
    } catch (e) {
      btn.disabled = false;
      msg.textContent = e.status === 'public' ? '공개(Public) 저장소예요. 일기가 누구에게나 보일 수 있어서 연결하지 않았어요. Private 저장소로 해 주세요.'
        : e.status === 401 ? '토큰이 맞지 않아요. 다시 복사해서 붙여 넣어 주세요.'
          : e.status === 404 ? '저장소를 찾지 못했어요. 이름이 맞는지, 토큰에 이 저장소를 골랐는지 확인해 주세요.'
            : e.status === 403 ? '권한이 부족해요. 토큰의 Contents 권한을 Read and write로 해 주세요.'
              : e.status === 0 ? '인터넷 연결을 확인해 주세요.'
                : '연결하지 못했어요: ' + e.message;
    }
  });
  return el('div', null,
    el('label', { class: 'field' }, el('span', null, '저장소'), repo),
    el('label', { class: 'field' }, el('span', null, '토큰'), tok),
    btn, msg);
}

function exportBackup() {
  const out = { app: '같은날', version: APP_VERSION, exportedAt: new Date().toISOString(), start: S.start, docs: {} };
  for (const [p, d] of Object.entries(Store.docs)) if (PATH_OK.test(p) && d && d.data != null) out.docs[p] = d.data;
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `같은날-백업-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('백업 파일을 내려받았어요');
}
async function importBackup(f) {
  let data;
  try { data = JSON.parse(await f.text()); } catch (e) { toast('백업 파일을 읽지 못했어요'); return; }
  const docs = data && typeof data.docs === 'object' && data.docs ? data.docs : null;
  if (!docs) { toast('같은날 백업 파일이 아니에요'); return; }
  const paths = Object.keys(docs).filter((p) => PATH_OK.test(p));
  if (!paths.length) { toast('가져올 내용이 없어요'); return; }
  if (!confirm(`${paths.length}개 파일을 가져올까요?\n같은 날짜에 적힌 글은 백업 내용으로 바뀌어요.`)) return;
  for (const p of paths) {
    const v = docs[p];
    if (isKeyed(p)) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
      for (const [k, val] of Object.entries(v)) if (typeof val === 'string') Store.setKey(p, k, val, true);
    } else if (p === REC.favs.path) {
      if (v && Array.isArray(v.prompts)) Store.setWhole(p, v, true);
    } else if (Array.isArray(v)) {
      Store.setWhole(p, v, true);
    }
  }
  Store.persistNow();
  Sync.schedule(500);
  toast('백업을 가져왔어요');
  render();
}
function wipeDevice() {
  const warn = Sync.connected
    ? (Store.hasDirty() ? '아직 GitHub에 올라가지 않은 글이 있어요. 그래도 이 기기에서 지울까요?' : '이 기기에서 일기와 연결 정보를 지울까요? GitHub 저장소의 일기는 그대로 남아요.')
    : '이 기기에만 저장된 일기예요. 지우면 되살릴 수 없어요. 정말 지울까요?';
  if (!confirm(warn)) return;
  ['gn:docs', 'gn:dirty', 'gn:auth', 'gn:lastSync'].forEach(LS.del);
  location.replace(location.pathname);
}
function applyFont() { document.documentElement.dataset.font = LS.get('gn:font', 'm') === 'l' ? 'l' : 'm'; requestAnimationFrame(autosizeAll); }

/* ---------------- 덧창(시트·검색) ---------------- */
function pushOverlay(node) {
  $('#overlay-root').append(node);
  history.pushState({ ov: true }, '', location.href);
}
function closeOverlay() {
  if (!$('#overlay-root').children.length) return;
  if (history.state && history.state.ov) history.back();
  else $('#overlay-root').lastElementChild.remove();
}
window.addEventListener('popstate', () => {
  const root = $('#overlay-root');
  if (root.children.length) root.lastElementChild.remove();
});
const overlayOpen = () => $('#overlay-root').children.length > 0;

function openSheet(title, ...content) {
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'grab' }),
    el('div', { class: 'sheet-head' }, el('h2', null, title), iconBtn('x', '닫기', closeOverlay)),
    ...content);
  const scrim = el('div', { class: 'scrim' }, sheet);
  scrim.addEventListener('click', (e) => { if (e.target === scrim) closeOverlay(); });
  pushOverlay(scrim);
  if (!isTouch) setTimeout(() => { const f = sheet.querySelector('input:not([type=hidden]), textarea'); if (f) f.focus(); }, 60);
}
function openForm({ title, fields, value, onSave, onDelete, extra }) {
  const vals = Object.assign({}, value || {});
  const body = [];
  for (const f of fields) {
    if (f.type === 'seg') {
      const wrap = el('div', { class: 'segpick' });
      for (const [v, l] of f.options) {
        const b = el('button', { type: 'button', class: vals[f.key] === v ? 'on' : '' }, l);
        b.addEventListener('click', () => { vals[f.key] = v; for (const c of wrap.children) c.classList.toggle('on', c === b); });
        wrap.append(b);
      }
      body.push(el('div', { class: 'field' }, el('span', null, f.label), wrap));
    } else {
      const inp = f.type === 'textarea' ? el('textarea', { placeholder: f.placeholder || '' }) : el('input', { type: f.type || 'text', inputmode: f.inputmode || null, autocomplete: 'off', placeholder: f.placeholder || '' });
      inp.value = vals[f.key] || '';
      inp.addEventListener('input', () => { vals[f.key] = inp.value; });
      if (f.type !== 'textarea') inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save.click(); } });
      body.push(el('label', { class: 'field' }, el('span', null, f.label), inp));
    }
  }
  const save = el('button', { type: 'button', class: 'btn primary' }, '저장');
  save.addEventListener('click', () => { const err = onSave(vals); if (err) { toast(err); return; } closeOverlay(); });
  const row = el('div', { class: 'btnrow' });
  if (onDelete) row.append(el('button', { type: 'button', class: 'btn danger', onclick: () => { if (!confirm('지울까요?')) return; onDelete(); closeOverlay(); } }, '삭제'));
  row.append(save);
  openSheet(title, ...body, extra ? el('div', { class: 'btnrow' }, extra) : null, row);
}

function openSearch() {
  if (overlayOpen()) return;
  const input = el('input', { type: 'search', placeholder: '일기 검색', 'aria-label': '일기 검색', enterkeyhint: 'search', autocomplete: 'off' });
  const res = el('div', { class: 'search-res' });
  const panel = el('div', { class: 'search', role: 'dialog', 'aria-modal': 'true', 'aria-label': '검색' },
    el('div', { class: 'search-top' }, input, el('button', { type: 'button', onclick: closeOverlay }, '닫기')), res);
  pushOverlay(panel);
  const run = () => runSearch(input.value, res);
  input.addEventListener('input', debounce(run, 120));
  run();
  setTimeout(() => input.focus(), 50);
}
function runSearch(q, box) {
  q = q.trim();
  box.replaceChildren();
  if (!q) { box.append(el('div', { class: 'empty' }, el('b', null, '무엇을 찾을까요?'), '다섯 해의 일기, 이날의 메모, 1년 한 페이지에서 찾아요.')); return; }
  const lq = q.toLowerCase();
  const hits = [];
  for (const [p, doc] of Object.entries(Store.docs)) {
    const data = doc && doc.data;
    if (!data || typeof data !== 'object') continue;
    let m;
    if ((m = /^entries\/(\d{4})\/(\d{2})\.json$/.exec(p))) {
      for (const [dd, text] of Object.entries(data)) {
        if (typeof text !== 'string' || !text.toLowerCase().includes(lq)) continue;
        const w = new Date(+m[1], +m[2] - 1, +dd).getDay();
        hits.push({ sort: m[1] + m[2] + dd, label: `${m[1]}.${m[2]}.${dd} ${WD[w]}요일`, text, to: 'day/' + m[2] + '-' + dd });
      }
    } else if ((m = /^notes\/(\d{2})\.json$/.exec(p))) {
      for (const [dd, text] of Object.entries(data)) {
        if (typeof text !== 'string' || !text.toLowerCase().includes(lq)) continue;
        hits.push({ sort: '0000' + m[1] + dd, label: `${+m[1]}월 ${+dd}일 · 이날의 메모`, text, to: 'day/' + m[1] + '-' + dd });
      }
    } else if (p === REC.yearly.path) {
      for (const [y, text] of Object.entries(data)) {
        if (typeof text !== 'string' || !text.toLowerCase().includes(lq)) continue;
        hits.push({ sort: y + '9999', label: `${y}년 한 페이지`, text, to: 'rec/yearly/' + y });
      }
    }
  }
  hits.sort((a, b) => b.sort.localeCompare(a.sort));
  if (!hits.length) { box.append(el('div', { class: 'empty' }, el('b', null, '찾는 글이 없어요'), `「${q}」이(가) 들어간 기록이 아직 없어요.`)); return; }
  box.append(el('p', { class: 'small' }, `${hits.length}개 찾음`));
  for (const h of hits.slice(0, 200)) {
    const i = h.text.toLowerCase().indexOf(lq);
    const s = Math.max(0, i - 24);
    const pre = (s > 0 ? '…' : '') + h.text.slice(s, i);
    const post = h.text.slice(i + q.length, i + q.length + 90);
    box.append(el('button', { class: 'sr-item', type: 'button', onclick: () => { $('#overlay-root').replaceChildren(); history.replaceState(null, '', '#/' + h.to); render(); } },
      el('small', null, h.label), el('p', null, pre, el('mark', null, h.text.slice(i, i + q.length)), post)));
  }
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2300);
}

/* 다른 기기에서 받은 내용 반영 (쓰는 중인 칸은 건드리지 않음) */
function refreshAfterPull() {
  const active = document.activeElement;
  const editingInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');
  if (overlayOpen()) return;
  const paperOnly = S.view === 'day' || (S.view === 'rec' && (S.rec === 'yearly' || S.rec === 'me'));
  if (paperOnly) {
    for (const ta of $$('textarea.paper')) {
      if (ta === active) continue;
      const v = Store.get(ta.dataset.path, {})[ta.dataset.key] || '';
      if (ta.value !== v) { ta.value = v; autosize(ta); }
    }
  } else if (!editingInput) {
    const y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }
}

/* ---------------- 시작 ---------------- */
function boot() {
  for (const s of $$('[data-icon]')) s.replaceWith(icon(s.dataset.icon));
  for (const t of $$('.tab')) {
    t.addEventListener('click', () => {
      const k = t.dataset.tab;
      if (k === 'day') go('day/' + (S.view === 'day' ? todayMD() : S.md), true);
      else if (k === 'cal') go('cal' + (S.calYear ? '/' + S.calYear : ''), true);
      else go(k, true);
      window.scrollTo(0, 0);
    });
  }
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); return; }
    if (e.key === 'Escape' && overlayOpen()) { closeOverlay(); return; }
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || overlayOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (S.view === 'day' && e.key === 'ArrowLeft') shiftDay(-1);
    else if (S.view === 'day' && e.key === 'ArrowRight') shiftDay(1);
    else if (e.key === 't' || e.key === 'T') go('day/' + todayMD(), true);
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('resize', debounce(autosizeAll, 150));
  window.addEventListener('online', () => Sync.run({ pull: true }));
  window.addEventListener('offline', () => Sync.setState(Sync.idleState()));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { Store.persistNow(); if (Store.hasDirty()) Sync.flush(); }
    else if (Date.now() - Sync.lastPull > 15000) Sync.run({ pull: true });
  });
  window.addEventListener('pagehide', () => Store.persistNow());
  setInterval(() => { if (document.visibilityState === 'visible' && Sync.connected) Sync.run({ pull: true }); }, 90000);

  applyFont();
  Sync.state = Sync.idleState();
  render();
  if (Sync.connected) Sync.run({ pull: true });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
