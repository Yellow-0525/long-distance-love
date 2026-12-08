/* app.js —— 界面与数据层。全部依赖 core.js 里的纯逻辑。 */
(function () {
  'use strict';

  const {
    CITIES, coordOf, km, parseDay, today0, dayDiff,
    relativeTime, mergeState, roomIdFrom, deriveKey, encryptJSON, decryptJSON
  } = window.LDL;

  // ====== 想开云同步，就把下面两行填上（见 README） ======
  const SYNC_URL = '';   // 例如 https://abcdefgh.supabase.co
  const SYNC_KEY = '';   // Supabase 的 anon public key
  const CLOUD = Boolean(SYNC_URL && SYNC_KEY);

  const K = { state: 'ldl:state:v1', me: 'ldl:me', pass: 'ldl:pass' };
  const POLL_MS = 8000;

  const $ = (sel) => document.querySelector(sel);

  let state = readState();
  let me = localStorage.getItem(K.me) || 'a';
  let pass = localStorage.getItem(K.pass) || '';
  const cloud = { on: false, key: null, room: null, timer: 0 };
  let toastTimer = 0;

  // ---------- 存储 ----------

  function readState() {
    try {
      const raw = localStorage.getItem(K.state);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeState() {
    try {
      localStorage.setItem(K.state, JSON.stringify(state));
    } catch (e) {
      toast('本机存储写入失败');
    }
  }

  function blankState() {
    return {
      v: 1, a: { name: '', city: '' }, b: { name: '', city: '' },
      since: '', last: '', next: '', place: '', notes: [], updatedAt: 0
    };
  }

  // ---------- 小工具 ----------

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
  }

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function fmtDay(d) {
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function show(name) {
    $('#screen-home').hidden = name !== 'home';
    $('#screen-edit').hidden = name !== 'edit';
    window.scrollTo(0, 0);
  }

  // ---------- 渲染 ----------

  function render() {
    const nameA = state.a.name || '我';
    const nameB = state.b.name || 'TA';

    $('#couple').textContent = nameA + ' & ' + nameB;

    // 在一起多少个自然日（含当天）
    const since = parseDay(state.since);
    const together = since ? dayDiff(since, today0()) + 1 : null;
    if (together != null && together > 0) {
      $('#together').textContent = '在一起第 ' + together + ' 天';
      $('#days-together').innerHTML = together + '<small>天</small>';
    } else {
      $('#together').textContent = '';
      $('#days-together').innerHTML = '<small>还没填纪念日</small>';
    }

    // 两地距离
    const pa = coordOf(state.a.city);
    const pb = coordOf(state.b.city);
    if (pa && pb) {
      const d = Math.round(km(pa, pb));
      $('#dist').innerHTML = d.toLocaleString('zh-CN') + '<small>km</small>';
    } else {
      $('#dist').innerHTML = '<small>选一下城市</small>';
    }

    // 见面倒计时
    const next = parseDay(state.next);
    const last = parseDay(state.last);
    const daysEl = $('#days');
    const unitEl = $('#unit');

    if (next) {
      const n = dayDiff(today0(), next);   // >0 还没到，0 就是今天，<0 已经过去
      if (n > 0) {
        $('#hero-label').textContent = '距离下次见面';
        daysEl.textContent = n;
        unitEl.textContent = '天';
      } else if (n === 0) {
        $('#hero-label').textContent = '下次见面';
        daysEl.textContent = '今天';
        unitEl.textContent = '';
      } else {
        $('#hero-label').textContent = '上次见面';
        daysEl.textContent = -n;
        unitEl.textContent = '天前';
      }
      $('#meet-meta').textContent = fmtDay(next) + (state.place ? ' · ' + state.place : '');
    } else {
      $('#hero-label').textContent = '距离下次见面';
      daysEl.textContent = '--';
      unitEl.textContent = '天';
      $('#meet-meta').textContent = '在设置里填下次见面日期';
    }

    // 等待进度：上次见面 → 下次见面，已经走了多少
    if (last && next && next.getTime() > last.getTime()) {
      const total = dayDiff(last, next);
      const done = Math.max(0, Math.min(total, dayDiff(last, today0()) || 0));
      $('#bar').style.width = (total ? (done / total) * 100 : 0).toFixed(1) + '%';
      $('#bar-label').textContent = '这轮等待已过 ' + done + ' / ' + total + ' 天';
    } else {
      $('#bar').style.width = '0%';
      $('#bar-label').textContent = '';
    }
  }

  function renderNotes() {
    const list = $('#note-list');
    const notes = (state.notes || []).slice(-10).reverse();
    list.innerHTML = '';

    if (!notes.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = '还没有留言，说第一句吧';
      list.appendChild(li);
      return;
    }

    for (const n of notes) {
      const isA = n.who !== 'b';
      const name = isA ? (state.a.name || '我') : (state.b.name || 'TA');
      const li = document.createElement('li');
      li.className = 'note ' + (isA ? 'a' : 'b');

      const av = document.createElement('span');
      av.className = 'avatar';
      av.textContent = name.slice(0, 1);

      const body = document.createElement('div');
      body.className = 'note-body';

      const txt = document.createElement('p');
      txt.className = 'text';
      txt.textContent = n.text;

      const time = document.createElement('p');
      time.className = 'time';
      time.textContent = name + ' · ' + relativeTime(n.at);

      body.appendChild(txt);
      body.appendChild(time);
      li.appendChild(av);
      li.appendChild(body);

      if (n.who === me) {
        const del = document.createElement('button');
        del.className = 'del';
        del.type = 'button';
        del.textContent = '×';
        del.title = '删除';
        del.addEventListener('click', () => removeNote(n.id));
        li.appendChild(del);
      }
      list.appendChild(li);
    }
  }

  function setDot(kind, title) {
    const dot = $('#sync-dot');
    dot.className = 'sync-dot' + (kind ? ' ' + kind : '');
    dot.title = title;
  }

  // ---------- 留言 ----------

  function addNote(text) {
    state.notes = state.notes || [];
    state.notes.push({ id: newId(), who: me, text: text, at: Date.now() });
    state.updatedAt = Date.now();
    writeState();
    renderNotes();
    push();
  }

  function removeNote(id) {
    state.notes = (state.notes || []).filter((n) => n.id !== id);
    state.updatedAt = Date.now();
    writeState();
    renderNotes();
    push();
  }

  // ---------- 云同步（可选） ----------

  function headers(extra) {
    return Object.assign({ apikey: SYNC_KEY, Authorization: 'Bearer ' + SYNC_KEY }, extra || {});
  }

  async function initCloud() {
    stopCloud();
    if (!CLOUD) { setDot('', '本地模式：只存在这台手机上'); return; }
    if (!pass) { setDot('', '没填暗号：只存在这台手机上'); return; }
    if (!window.crypto || !crypto.subtle) {
      setDot('err', '需要 https 或 localhost 才能同步');
      return;
    }
    try {
      cloud.room = await roomIdFrom(pass);
      cloud.key = await deriveKey(pass, cloud.room);
      cloud.on = true;
      await pull();
      cloud.timer = setInterval(pull, POLL_MS);
    } catch (e) {
      cloud.on = false;
      setDot('err', '同步没起来：' + (e.message || e));
    }
  }

  function stopCloud() {
    if (cloud.timer) clearInterval(cloud.timer);
    cloud.timer = 0;
    cloud.on = false;
    cloud.key = null;
    cloud.room = null;
  }

  async function pull() {
    if (!cloud.on) return;
    try {
      const url = SYNC_URL + '/rest/v1/rooms?id=eq.' + cloud.room + '&select=payload';
      const res = await fetch(url, { headers: headers() });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const rows = await res.json();
      if (!rows.length) { setDot('on', '已连接，还没上传过'); return; }

      const remote = await decryptJSON(rows[0].payload, cloud.key);
      const merged = mergeState(remote, state);
      if (JSON.stringify(merged) !== JSON.stringify(state)) {
        state = merged;
        writeState();
        render();
        renderNotes();
      }
      setDot('on', '已同步');
    } catch (e) {
      setDot('err', '读取失败：' + (e.message || e));
    }
  }

  async function push() {
    if (!cloud.on) return;
    try {
      const payload = await encryptJSON(state, cloud.key);
      const body = JSON.stringify([{
        id: cloud.room, payload: payload, updated_at: new Date().toISOString()
      }]);
      const res = await fetch(SYNC_URL + '/rest/v1/rooms?on_conflict=id', {
        method: 'POST',
        headers: headers({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: body
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setDot('on', '已同步');
    } catch (e) {
      setDot('err', '保存失败：' + (e.message || e));
    }
  }

  // ---------- 设置页 ----------

  function fillCities() {
    const dl = $('#city-list');
    for (const name of Object.keys(CITIES).sort((x, y) => x.localeCompare(y, 'zh-Hans-CN'))) {
      const opt = document.createElement('option');
      opt.value = name;
      dl.appendChild(opt);
    }
  }

  function syncWhoOptions() {
    const a = $('#name-a').value.trim() || '第一个人';
    const b = $('#name-b').value.trim() || '第二个人';
    const sel = $('#who');
    const cur = sel.value || me;
    sel.innerHTML = '<option value="a">' + esc(a) + '（我）</option>' +
                    '<option value="b">' + esc(b) + '（我）</option>';
    sel.value = cur === 'b' ? 'b' : 'a';
  }

  function openEdit(first) {
    $('#edit-title').textContent = first ? '先填这几件事' : '设置';
    $('#edit-sub').textContent = first
      ? '填完点保存，就有一个每天都在更新的首页'
      : (CLOUD ? '两台手机填一样的名字和暗号，就会看到同一份数据' : '改动只保存在这台手机上');
    $('#back').hidden = Boolean(first);
    $('#reset').hidden = Boolean(first);
    $('#save').textContent = first ? '保存并开始' : '保存';

    $('#name-a').value = state.a.name || '';
    $('#name-b').value = state.b.name || '';
    $('#city-a').value = state.a.city || '';
    $('#city-b').value = state.b.city || '';
    $('#since').value = state.since || '';
    $('#last').value = state.last || '';
    $('#next').value = state.next || '';
    $('#place').value = state.place || '';
    $('#pass').value = pass;
    $('#sync-field').hidden = !CLOUD;

    syncWhoOptions();
    $('#who').value = me === 'b' ? 'b' : 'a';
    show('edit');
  }

  function saveForm() {
    const nameA = $('#name-a').value.trim();
    const nameB = $('#name-b').value.trim();
    if (!nameA || !nameB) { toast('两个人的名字都要填'); return; }

    state.a = { name: nameA, city: $('#city-a').value.trim() };
    state.b = { name: nameB, city: $('#city-b').value.trim() };
    state.since = $('#since').value || '';
    state.last = $('#last').value || '';
    state.next = $('#next').value || '';
    state.place = $('#place').value.trim();
    state.updatedAt = Date.now();

    me = $('#who').value === 'b' ? 'b' : 'a';
    localStorage.setItem(K.me, me);

    if (CLOUD) {
      const nextPass = $('#pass').value.trim();
      const changed = nextPass !== pass;
      pass = nextPass;
      if (pass) localStorage.setItem(K.pass, pass);
      else localStorage.removeItem(K.pass);
      if (changed) { stopCloud(); }
    }

    writeState();
    show('home');
    render();
    renderNotes();
    if (CLOUD) { initCloud(); }
    toast('已保存');
  }

  // ---------- 启动 ----------

  function bind() {
    $('#to-edit').addEventListener('click', () => openEdit(false));
    $('#back').addEventListener('click', () => { show('home'); render(); renderNotes(); });

    $('#name-a').addEventListener('input', syncWhoOptions);
    $('#name-b').addEventListener('input', syncWhoOptions);

    $('#form').addEventListener('submit', (e) => { e.preventDefault(); saveForm(); });

    $('#note-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('#note-input');
      const text = input.value.trim();
      if (!text) return;
      input.value = '';
      addNote(text);
    });

    $('#reset').addEventListener('click', () => {
      if (!confirm('清掉这台手机上的全部数据？云端不受影响。')) return;
      stopCloud();
      localStorage.removeItem(K.state);
      localStorage.removeItem(K.me);
      localStorage.removeItem(K.pass);
      location.reload();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state) { render(); renderNotes(); pull(); }
    });
  }

  function boot() {
    fillCities();
    bind();

    if (!state) {
      state = blankState();
      openEdit(true);
    } else {
      show('home');
      render();
      renderNotes();
      initCloud();
    }

    // 跨过零点时把倒计时和「几小时前」刷新一下
    setInterval(() => {
      if (!state || $('#screen-home').hidden) return;
      render();
      renderNotes();
    }, 60000);
  }

  boot();
})();
