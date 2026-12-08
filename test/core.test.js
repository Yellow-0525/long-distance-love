'use strict';

/* 只测 core.js 里的纯逻辑，不需要浏览器。 node test/core.test.js */

const assert = require('node:assert');
const core = require('../core.js');

let passed = 0;
function ok(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => { passed++; console.log('  ok  ' + name); })
    .catch((e) => { console.error('  FAIL ' + name + '\n     ' + (e && e.message)); process.exitCode = 1; });
}

async function main() {
  // ---- 日期 ----
  await ok('parseDay 认得 YYYY-MM-DD', () => {
    const d = core.parseDay('2026-11-14');
    assert.strictEqual(d.getFullYear(), 2026);
    assert.strictEqual(d.getMonth(), 10);
    assert.strictEqual(d.getDate(), 14);
    assert.strictEqual(d.getHours(), 0);
  });

  await ok('parseDay 拒绝乱七八糟的输入', () => {
    assert.strictEqual(core.parseDay(''), null);
    assert.strictEqual(core.parseDay('2026/11/14'), null);
    assert.strictEqual(core.parseDay('2026-11'), null);
    assert.strictEqual(core.parseDay(null), null);
  });

  await ok('dayDiff 按自然日算', () => {
    const a = core.parseDay('2026-11-01');
    const b = core.parseDay('2026-11-14');
    assert.strictEqual(core.dayDiff(a, b), 13);
    assert.strictEqual(core.dayDiff(b, a), -13);
    assert.strictEqual(core.dayDiff(a, a), 0);
  });

  await ok('today0 归零到当天 0 点', () => {
    const t = core.today0(new Date(2026, 10, 14, 23, 59, 59).getTime());
    assert.strictEqual(t.getHours(), 0);
    assert.strictEqual(t.getMinutes(), 0);
    assert.strictEqual(t.getDate(), 14);
  });

  await ok('跨月跨年的天数', () => {
    assert.strictEqual(
      core.dayDiff(core.parseDay('2025-12-25'), core.parseDay('2026-01-03')), 9);
  });

  // ---- 距离 ----
  await ok('北京到上海约 1067 公里', () => {
    const d = core.km(core.CITIES['北京'], core.CITIES['上海']);
    assert.ok(d > 1030 && d < 1110, '得到 ' + d);
  });

  await ok('长沙到北京约 1340 公里', () => {
    const d = core.km(core.CITIES['长沙'], core.CITIES['北京']);
    assert.ok(d > 1280 && d < 1420, '得到 ' + d);
  });

  await ok('同城距离为 0', () => {
    assert.ok(core.km(core.CITIES['长沙'], core.CITIES['长沙']) < 0.001);
  });

  await ok('coordOf 认不出城市就返回 null', () => {
    assert.ok(core.coordOf('长沙'));
    assert.strictEqual(core.coordOf('不存在的城市'), null);
    assert.strictEqual(core.coordOf(''), null);
    assert.strictEqual(core.coordOf(undefined), null);
  });

  await ok('城市表里的坐标都在中国范围', () => {
    for (const [name, c] of Object.entries(core.CITIES)) {
      assert.ok(c[0] > 15 && c[0] < 55, name + ' 纬度越界: ' + c[0]);
      assert.ok(c[1] > 73 && c[1] < 136, name + ' 经度越界: ' + c[1]);
    }
  });

  // ---- 相对时间 ----
  await ok('relativeTime 分档', () => {
    const now = Date.now();
    assert.strictEqual(core.relativeTime(now - 5000, now), '刚刚');
    assert.strictEqual(core.relativeTime(now - 5 * 60000, now), '5 分钟前');
    assert.strictEqual(core.relativeTime(now - 3 * 3600000, now), '3 小时前');
    assert.strictEqual(core.relativeTime(now - 2 * 86400000, now), '2 天前');
  });

  // ---- 合并 ----
  await ok('mergeState 留言取并集，不丢任何一条', () => {
    const remote = { updatedAt: 100, a: { name: '甲' }, notes: [{ id: '1', at: 1, text: 'R1' }] };
    const local = { updatedAt: 200, a: { name: '乙' }, notes: [{ id: '2', at: 2, text: 'L1' }] };
    const m = core.mergeState(remote, local);
    assert.strictEqual(m.notes.length, 2);
    assert.deepStrictEqual(m.notes.map((n) => n.id), ['1', '2']);
    assert.strictEqual(m.a.name, '乙', '标量应该跟更新的那一端');
    assert.strictEqual(m.updatedAt, 200);
  });

  await ok('mergeState 远端更新时标量用远端', () => {
    const remote = { updatedAt: 900, next: '2026-12-01', notes: [] };
    const local = { updatedAt: 100, next: '2026-11-01', notes: [] };
    assert.strictEqual(core.mergeState(remote, local).next, '2026-12-01');
  });

  await ok('mergeState 同一 id 不重复', () => {
    const n = { id: 'x', at: 1, text: 'hi' };
    const m = core.mergeState({ updatedAt: 1, notes: [n] }, { updatedAt: 2, notes: [n] });
    assert.strictEqual(m.notes.length, 1);
  });

  await ok('mergeState 空值兜底', () => {
    assert.strictEqual(core.mergeState(null, { a: 1 }).a, 1);
    assert.strictEqual(core.mergeState({ a: 2 }, null).a, 2);
  });

  // ---- 加密 ----
  const PASS = '长沙见';
  const room1 = await core.roomIdFrom(PASS);
  const room2 = await core.roomIdFrom(PASS);
  const room3 = await core.roomIdFrom(PASS + 'x');

  await ok('同一个暗号算出同一个房间号', () => {
    assert.strictEqual(room1, room2);
    assert.match(room1, /^[0-9a-f]{24}$/);
  });

  await ok('不同暗号算出不同房间号', () => {
    assert.notStrictEqual(room1, room3);
  });

  const key1 = await core.deriveKey(PASS, room1);
  const key2 = await core.deriveKey(PASS, room1);

  await ok('加密后能解回原样', async () => {
    const src = { a: { name: '申儿' }, notes: [{ id: '1', text: '想你了 ❤️', at: 1 }] };
    const blob = await core.encryptJSON(src, key1);
    assert.ok(blob.startsWith('v1.'), '格式前缀: ' + blob.slice(0, 6));
    assert.ok(!blob.includes('想你了'), '密文里不该出现明文');
    assert.deepStrictEqual(await core.decryptJSON(blob, key2), src);
  });

  await ok('同一份数据两次加密结果不同（IV 随机）', async () => {
    const src = { a: 1 };
    assert.notStrictEqual(
      await core.encryptJSON(src, key1),
      await core.encryptJSON(src, key1));
  });

  await ok('暗号不对解不开', async () => {
    const blob = await core.encryptJSON({ secret: 1 }, key1);
    const wrong = await core.deriveKey('猜的暗号', room1);
    await assert.rejects(() => core.decryptJSON(blob, wrong));
  });

  await ok('被篡改的密文解不开', async () => {
    const blob = await core.encryptJSON({ a: 1 }, key1);
    const parts = blob.split('.');
    const bytes = core.fromB64(parts[2]);
    bytes[0] = bytes[0] ^ 0xff;
    await assert.rejects(() => core.decryptJSON('v1.' + parts[1] + '.' + core.toB64(bytes), key1));
  });

  console.log('\n' + passed + ' 项通过' + (process.exitCode ? '，有失败' : ''));
}

main();
