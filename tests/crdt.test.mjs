/**
 * CRDT 离线协同测试
 *
 * 核心是三条代数性质（用随机操作做大量抽样，而不是只挑一两个例子）：
 *   幂等  a ⊕ a = a
 *   交换  a ⊕ b = b ⊕ a
 *   结合  (a ⊕ b) ⊕ c = a ⊕ (b ⊕ c)
 * 只要这三条成立，任意同步顺序、任意重传都能收敛。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../domain.js';

/** 确定性 PRNG（mulberry32）：失败可复现，不依赖 Math.random。 */
function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BEDS = ['9', '7', '8', '3'];
const ENTRIES = [
  () => ({ kind: 'temp', value: { celsius: 36.4 + Math.random() * 0.8 }, source: '护理员观察', period: '早上' }),
  () => ({ kind: 'bp', value: { systolic: 125, diastolic: 80 }, source: '护理员观察', period: '早上' }),
  () => ({ kind: 'meal', value: { status: '正常', note: '八成饱' }, source: '护理员观察', period: '早上' }),
  () => ({ kind: 'urine', value: { status: '正常' }, source: '护理员观察', period: '早上' })
];

function applyRandomOp(state, random, tag) {
  const roll = random();
  if (roll < 0.62) {
    const entry = ENTRIES[Math.floor(random() * ENTRIES.length)]();
    return d.saveBatch(state, {
      id: tag + '-' + Math.floor(random() * 1e9),
      bed: BEDS[Math.floor(random() * BEDS.length)],
      date: d.BUSINESS_DATE,
      entries: [entry],
      quote: '随机离线录入',
      input: 'crdt-test',
      source: entry.source,
      reviewed: true,
      autoCheckRound: random() < 0.5
    });
  }
  if (roll < 0.82) {
    return d.checkOffRound(state, BEDS[Math.floor(random() * BEDS.length)], { reason: '随机核销', via: '测试' });
  }
  if (roll < 0.92) {
    return d.triggerDemoAlert(state, 'bathroom');
  }
  return d.simulateCrossFloor(state);
}

function buildReplica(deviceId) {
  const state = d.createDemo();
  state.deviceId = deviceId;
  return state;
}

test('CRDT：随机构造两个离线副本，合并顺序不影响结果（交换律）', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const random = makeRandom(seed);
    const a = buildReplica('device-A');
    const b = buildReplica('device-B');
    for (let i = 0; i < 6; i++) applyRandomOp(a, random, 'A' + seed + '_' + i);
    for (let i = 0; i < 6; i++) applyRandomOp(b, random, 'B' + seed + '_' + i);
    const check = d.checkConvergence(a, b);
    assert.equal(check.commutative, true, 'seed ' + seed + ' 交换律失败');
    assert.equal(d.replicasConverged(check.left, check.right), true);
  }
});

test('CRDT：幂等（重复合并同一副本不改变状态）', () => {
  const random = makeRandom(7);
  const a = buildReplica('device-A');
  for (let i = 0; i < 5; i++) applyRandomOp(a, random, 'idem' + i);
  const once = d.mergeStates(a, a);
  const twice = d.mergeStates(once, once);
  assert.equal(d.replicasConverged(twice, once), true);
  // 再把自己的旧版本"重传"一次，结果不变（重复同步是安全的）
  assert.equal(d.replicasConverged(d.mergeStates(once, a), once), true);
});

test('CRDT：结合律（三个副本任意合并顺序结果一致）', () => {
  for (let seed = 41; seed <= 50; seed++) {
    const random = makeRandom(seed);
    const a = buildReplica('device-A');
    const b = buildReplica('device-B');
    const c = buildReplica('device-C');
    for (let i = 0; i < 4; i++) applyRandomOp(a, random, 'A' + seed + i);
    for (let i = 0; i < 4; i++) applyRandomOp(b, random, 'B' + seed + i);
    for (let i = 0; i < 4; i++) applyRandomOp(c, random, 'C' + seed + i);
    const left = d.mergeStates(d.mergeStates(a, b), c);
    const right = d.mergeStates(a, d.mergeStates(b, c));
    assert.equal(d.replicasConverged(left, right), true, 'seed ' + seed + ' 结合律失败');
  }
});

test('CRDT：离线期间双方新增的记录一条都不丢', () => {
  const a = buildReplica('device-A');
  const b = buildReplica('device-B');
  d.saveBatch(a, {
    id: 'offline-a1', bed: '9', date: d.BUSINESS_DATE,
    entries: [{ kind: 'temp', value: { celsius: 36.7 }, source: '护理员观察' }],
    quote: 'A 离线录入', reviewed: true, autoCheckRound: false
  });
  d.saveBatch(b, {
    id: 'offline-b1', bed: '8', date: d.BUSINESS_DATE,
    entries: [{ kind: 'temp', value: { celsius: 37.9 }, source: '护理员观察' }],
    quote: 'B 离线录入', reviewed: true, autoCheckRound: false
  });
  const merged = d.mergeStates(a, b);
  const ids = new Set(merged.records.map(record => record.id));
  assert.equal(ids.has('offline-a1-temp'), true);
  assert.equal(ids.has('offline-b1-temp'), true);
  // 合并后两条都能被 currentRecords 看见（不同床位，不冲突）
  assert.equal(d.currentRecords(merged, '9').get('temp').value.celsius, 36.7);
  assert.equal(d.currentRecords(merged, '8').get('temp').value.celsius, 37.9);
});

test('CRDT：同一批次被两端重复录入只保留一份', () => {
  const a = buildReplica('device-A');
  const b = buildReplica('device-B');
  const draft = {
    id: 'same-batch', bed: '7', date: d.BUSINESS_DATE,
    entries: [{ kind: 'temp', value: { celsius: 36.6 }, source: '护理员观察' }],
    quote: '同一批', reviewed: true, autoCheckRound: false
  };
  d.saveBatch(a, draft);
  d.saveBatch(b, draft);
  const merged = d.mergeStates(a, b);
  const hits = merged.records.filter(record => record.id === 'same-batch-temp');
  assert.equal(hits.length, 1);
});

test('CRDT：预警状态按业务单调前进，不会被旧状态回退', () => {
  const a = buildReplica('device-A');
  const b = buildReplica('device-B');
  const alertA = d.triggerDemoAlert(a, 'bathroom');
  // A 侧继续推进到"已到场"
  alertA.status = 'arrived';
  alertA.arrivedAt = '22:40';
  alertA.responseSec = 60;
  a.clock++;
  const merged = d.mergeStates(a, b);   // B 侧仍停在 pending
  const mergedAlert = merged.alerts.find(item => item.id === alertA.id);
  assert.equal(mergedAlert.status, 'arrived', '不应被旧的 pending 覆盖');
  assert.equal(mergedAlert.responseSec, 60);
});

test('CRDT：预警时间轴合并后不重复、不丢步', () => {
  const a = buildReplica('device-A');
  const b = buildReplica('device-B');
  const alertA = d.triggerDemoAlert(a, 'bathroom');
  // 第一次同步：B 拿到这条预警
  b.alerts = JSON.parse(JSON.stringify(a.alerts));
  const alertB = b.alerts.find(item => item.id === alertA.id);
  alertB.timeline.push({ time: '22:45', source: 'B 终端', text: 'B 端补充记录' });
  alertA.timeline.push({ time: '22:46', source: 'A 终端', text: 'A 端补充记录' });
  const merged = d.mergeStates(a, b);
  const timeline = merged.alerts.find(item => item.id === alertA.id).timeline;
  const keys = new Set(timeline.map(step => step.time + '|' + step.text));
  assert.equal(keys.size, timeline.length, '时间轴不应有重复步');
  assert.ok(timeline.some(step => /B 端补充/.test(step.text)));
  assert.ok(timeline.some(step => /A 端补充/.test(step.text)));
});

test('CRDT：两端都核销了同一张床，合并后巡视状态一致', () => {
  const a = buildReplica('device-A');
  const b = buildReplica('device-B');
  d.checkOffRound(a, '9', { reason: 'A 端核销' });
  d.checkOffRound(b, '9', { reason: 'B 端核销' });
  const merged = d.mergeStates(a, b);
  const bed9 = merged.beds.find(bed => bed.id === '9');
  assert.equal(bed9.roundState.elapsedMin, 0);
  // 两端的核销日志都保留（可追溯谁在哪核销过）
  const logs = merged.roundLogs.filter(log => log.bed === '9' && /端核销/.test(log.reason));
  assert.ok(logs.length >= 2, '两端核销日志都应保留，实际 ' + logs.length);
});

test('CRDT：合并结果可直接用于后续业务（不是死数据）', () => {
  const random = makeRandom(99);
  const a = buildReplica('device-A');
  const b = buildReplica('device-B');
  for (let i = 0; i < 8; i++) applyRandomOp(a, random, 'post' + i);
  for (let i = 0; i < 8; i++) applyRandomOp(b, random, 'postB' + i);
  const merged = d.mergeStates(a, b);
  // 合并后仍能正常算完成率、生成交接单、过哈希校验
  const count = d.completion(merged, '9');
  assert.ok(count.done >= 0 && count.done <= 6);
  const draft = d.draftHandoff(merged);
  assert.doesNotThrow(() => d.publishHandoff(merged, draft));
  assert.deepEqual(d.verifyChain(merged.handoffs), []);
});
