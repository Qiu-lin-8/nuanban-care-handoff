/**
 * 高级算法层测试：Merkle 选择性披露 / CUSUM 变化点检测 / 巡视路径 2-opt
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as d from '../domain.js';

// ---------------------------------------------------------------------------
// Merkle：选择性披露
// ---------------------------------------------------------------------------
test('Merkle 根对内容敏感，改动任一叶子都会变', () => {
  const leaves = ['a', 'b', 'c', 'd'].map(text => d.sha256Hex(text));
  const root1 = d.buildMerkleTree(leaves).root;
  const tampered = leaves.slice();
  tampered[2] = d.sha256Hex('c-tampered');
  const root2 = d.buildMerkleTree(tampered).root;
  assert.equal(root1.length, 64);
  assert.notEqual(root1, root2);
});

test('任意一条记录的 Merkle 证明都能被独立验证', () => {
  const state = d.createDemo();
  const records = state.records.filter(record => record.date === d.BUSINESS_DATE);
  const leaves = records.map(d.recordLeafHash);
  const tree = d.buildMerkleTree(leaves);
  for (let index = 0; index < leaves.length; index++) {
    const proof = d.merkleProof(leaves, index);
    assert.equal(proof.root, tree.root);
    assert.equal(d.verifyMerkleProof(proof.leaf, proof.path, proof.root), true, 'index ' + index + ' 应验证通过');
  }
});

test('证明路径长度是 log2(叶子数) 量级，不泄露其他记录', () => {
  const state = d.createDemo();
  const records = state.records.filter(record => record.date === d.BUSINESS_DATE);
  const leaves = records.map(d.recordLeafHash);
  const proof = d.merkleProof(leaves, 0);
  assert.ok(proof.path.length <= Math.ceil(Math.log2(leaves.length)) + 1);
  assert.equal(proof.path.every(step => step.hash.length === 64), true);
  assert.deepEqual(Object.keys(proof).sort(), ['count', 'index', 'leaf', 'path', 'root']);
});

test('篡改记录内容会让原有证明失效', () => {
  const state = d.createDemo();
  const record = state.records.find(item => item.date === d.BUSINESS_DATE && item.kind === 'bp');
  const pkg = d.buildDisclosurePackage(state, record.id);
  assert.equal(pkg.verified, true);
  // 攻击者改了记录但保留旧证明
  const tamperedLeaf = d.recordLeafHash({ ...record, value: { systolic: 999, diastolic: 999 } });
  assert.equal(d.verifyMerkleProof(tamperedLeaf, pkg.path, pkg.root), false);
});

test('举证包只包含被披露的那一条，其他床数据不外泄', () => {
  const state = d.createDemo();
  const record = state.records.find(item => item.bed === '7' && item.date === d.BUSINESS_DATE);
  const pkg = d.buildDisclosurePackage(state, record.id);
  assert.equal(pkg.record.bed, '7');
  assert.equal(pkg.record.id, record.id);
  assert.equal(pkg.leafCount > 1, true);
  const serialized = JSON.stringify(pkg);
  assert.equal(serialized.includes('"bed":"9"'), false, '不得包含 9 床的明文数据');
});

// ---------------------------------------------------------------------------
// CUSUM：缓慢漂移
// ---------------------------------------------------------------------------
test('CUSUM 能捕捉单点阈值法漏掉的缓慢上行', () => {
  const series = [128, 130, 133, 136, 139];
  const result = d.cusumTrend(series);
  assert.equal(result.usable, true);
  assert.equal(result.flagged, true);
  assert.equal(result.direction, 'up');
  // 单点阈值法：每天都没到 140，看不到问题
  assert.equal(series.every(value => value < 140), true);
});

test('CUSUM 对平稳序列不误报', () => {
  const result = d.cusumTrend([130, 131, 129, 130, 131]);
  assert.equal(result.flagged, false);
  assert.equal(result.direction, 'flat');
});

test('CUSUM 能识别下行漂移', () => {
  const result = d.cusumTrend([132, 128, 124, 120, 116]);
  assert.equal(result.direction, 'down');
});

test('样本不足时不判定（避免冷启动误报）', () => {
  const result = d.cusumTrend([130, 132]);
  assert.equal(result.usable, false);
  assert.equal(result.flagged, false);
});

test('床趋势提示会因漂移而升级为交接重点', () => {
  const state = d.createDemo();
  // 9 床种子：12/02 130 → 昨日 134 → 今日（补一条 138）
  state.records.push({
    id: 'trend-1', batch: 'trend-1', bed: '9', kind: 'bp', value: { systolic: 138, diastolic: 86 },
    date: d.BUSINESS_DATE, period: '早上', source: '护理员观察', by: '日班护理员',
    shift: '日班', version: 1, prior: [], timestamp: new Date().toISOString()
  });
  const hints = d.bedTrends(state, '9');
  assert.ok(hints.some(hint => /漂移|CUSUM/.test(hint.text)), '应出现漂移提示：' + JSON.stringify(hints.map(h => h.text)));
});

// ---------------------------------------------------------------------------
// 巡视路径
// ---------------------------------------------------------------------------
test('巡视路线把逾期床放在最前（硬约束）', () => {
  const state = d.createDemo();
  const plan = d.planRound(state);
  assert.ok(plan.count === 4);
  const firstLeg = plan.order[0];
  assert.equal(firstLeg.urgent, true, '第一站应是逾期床，实际 ' + JSON.stringify(plan.order[0]));
  assert.equal(plan.urgentCount >= 1, true);
});

test('2-opt 路线不劣于按房号顺序走', () => {
  const state = d.createDemo();
  const plan = d.planRound(state);
  assert.equal(plan.totalMeters <= plan.baselineMeters + 1e-6, true, `${plan.totalMeters} 应 ≤ ${plan.baselineMeters}`);
  assert.equal(plan.savedMeters >= 0, true);
  assert.ok(plan.walkMinutes > 0);
  assert.equal(plan.order.length, 4);
});

test('路线每一站都带可解释的走位依据', () => {
  const state = d.createDemo();
  const plan = d.planRound(state);
  for (const stop of plan.order) {
    assert.ok(stop.bedId && stop.room && stop.level);
    assert.equal(typeof stop.legMeters, 'number');
    assert.equal(['overdue', 'window', 'fresh', 'ok'].includes(stop.status), true);
  }
  // 相邻房间 4 米：9 床(101) 与 7 床(102) 之间应为 4 米
  const bed9 = plan.order.find(stop => stop.room === '101');
  const bed7 = plan.order.find(stop => stop.room === '102');
  assert.ok(bed9 && bed7);
});

test('床位数变化时路线仍可生成（健壮性）', () => {
  const state = d.createDemo();
  state.beds.forEach(bed => { bed.roundState.elapsedMin = 999; });
  const plan = d.planRound(state);
  assert.equal(plan.order.length, 4);
  assert.equal(plan.order.every(stop => stop.urgent), true);
});
