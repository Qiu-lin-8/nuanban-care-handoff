import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, parseCare, queryCare, analyze, day, series, buildHandoff, accept } from '../care-model.js';
import { verifyChain } from '../domain.js';

test('三十天按餐保存，缺失与零分开，今日饮水可回查', () => {
  const db = initial(),
    rows = db.records.filter((r) => r.bed === '7');
  assert.equal(db.people.length, 12);
  assert.equal(series(rows, 'meal', 30).length, 30);
  assert.deepEqual(series(rows, 'meal', 2), [3, 1]);
  assert.deepEqual(series([], 'walk', 2), [null, null]);
  const result = queryCare(db, ['7', '8'], '王玉兰今天的饮水');
  assert.equal(result.rows.length, 2);
  assert.match(result.text, /350 ml/);
  assert.ok(result.rows.every((r) => r.bed === '7' && r.date === day()));
  assert.equal(queryCare(db, ['7', '8'], '17床饮水').rows.length, 0);
});
test('一句话提取多项记录，拒绝错人和多床', () => {
  const db = initial();
  const out = parseCare(db, '7', '王玉兰喝了一百五十毫升水，散步二十分钟，心情挺好');
  assert.deepEqual(
    out.entries.map((r) => r.kind),
    ['water', 'walk', 'mood'],
  );
  assert.equal(out.entries[0].n, 150);
  assert.equal(out.entries[1].n, 20);
  assert.throws(() => parseCare(db, '7', '李国强吃了半碗'));
  assert.throws(() => parseCare(db, '7', '8床喝水150ml'));
  assert.throws(() => parseCare(db, '7', '7床8床都已巡视'));
});
test('保留晚班约定，不把已完成的询问变成任务', () => {
  const db = initial();
  assert.match(parseCare(db, '7', '7床晚饭只吃了半碗，她说想晚点再吃，交班后再问问').task, /再问问/);
  assert.equal(parseCare(db, '7', '已经问过了，不用再问').task, '');
});
test('分析保留来源，缺少完整日期不对比', () => {
  const rows = initial()
    .records.filter((r) => r.bed === '7' && r.kind === 'water')
    .sort((a, b) => b.date.localeCompare(a.date));
  assert.ok(analyze(rows)[0].rows.every((r) => r.id && r.date < day()));
  assert.deepEqual(analyze(rows.filter((r) => r.date !== day(-2))), []);
});
test('交班签收转派，原始快照保留，不能重复签收', () => {
  const db = initial();
  const h = buildHandoff(db, 0, '请核对任务');
  db.handoffs.push(h);
  assert.throws(() => accept(db, 1));
  accept(db, 2);
  assert.equal(db.tasks[0].owner, 2);
  assert.equal(h.items.tasks[0].owner, 0);
  assert.deepEqual(verifyChain(db.handoffs), []);
  assert.throws(() => accept(db, 2));
  const next = buildHandoff(db, 2, '');
  assert.equal(next.items.records.length, 0);
  assert.equal(next.items.tasks.length, 2);
});
test('摘要被修改时拒绝签收', () => {
  const db = initial();
  db.handoffs.push(buildHandoff(db, 0, ''));
  db.handoffs[0].items.tasks[0].title = '已更改';
  assert.throws(() => accept(db, 2));
});
