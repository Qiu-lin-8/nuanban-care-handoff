#!/usr/bin/env node
/**
 * 选择性披露举证包的独立验真器（第三方视角）
 *
 * 用法：
 *   node scripts/verify-disclosure.mjs package.json
 *   node scripts/verify-disclosure.mjs <(curl -s ...)      # 也可从管道喂
 *
 * 它只做两件事，且不需要访问院内任何系统：
 *   1) 用 record 字段重算叶子哈希，比对 pkg.leafHash
 *   2) 沿兄弟路径重算到根，比对 pkg.root
 * 两步都过 → 该条记录确实在册且未被改动；同时它看不到任何其他记录。
 */
import { readFileSync } from 'node:fs';
import { sha256Hex, recordLeafHash, verifyMerkleProof } from '../domain.js';

try {
  process.stdout.write('');
} catch { /* 忽略 */ }

const file = process.argv[2];
if (!file) {
  console.error('用法：node scripts/verify-disclosure.mjs <package.json>');
  process.exit(2);
}

let pkg;
try {
  pkg = JSON.parse(readFileSync(file, 'utf8'));
} catch (error) {
  console.error('❌ 不是合法 JSON：' + error.message);
  process.exit(2);
}

const required = ['businessDate', 'root', 'leafCount', 'record', 'leafHash', 'path'];
const missing = required.filter(key => pkg[key] === undefined);
if (missing.length) {
  console.error('❌ 举证包缺字段：' + missing.join(', '));
  process.exit(2);
}

console.log('举证包信息');
console.log('  业务日      :', pkg.businessDate);
console.log('  楼层        :', pkg.floor ?? '-');
console.log('  当日记录数  :', pkg.leafCount);
console.log('  Merkle 根   :', pkg.root);
console.log('  披露的记录  :', (pkg.record.bed ?? '?') + ' 床 · ' + pkg.record.kind + ' · ' + pkg.record.date);
console.log('  证明路径    :', pkg.path.length + ' 层');

// 1) 记录内容 → 叶子哈希
const recomputedLeaf = recordLeafHash({
  id: pkg.record.id,
  bed: pkg.record.bed,
  kind: pkg.record.kind,
  date: pkg.record.date,
  version: pkg.record.version ?? 1,
  value: pkg.record.value,
  by: pkg.record.by,
  timestamp: pkg.record.timestamp
});
const leafOk = recomputedLeaf === pkg.leafHash;
console.log('\n[1] 记录 → 叶子哈希 :', leafOk ? '✅ 一致' : '❌ 不一致');
if (!leafOk) {
  console.log('    重算:', recomputedLeaf);
  console.log('    声称:', pkg.leafHash);
}

// 2) 叶子哈希 + 兄弟路径 → 根
const rootOk = verifyMerkleProof(pkg.leafHash, pkg.path, pkg.root);
console.log('[2] 路径 → Merkle 根 :', rootOk ? '✅ 一致' : '❌ 不一致');

// 附加：确认只泄露一条记录
const leakedBeds = new Set(JSON.stringify(pkg).match(/"bed":"\d+"/g) ?? []);
console.log('[3] 明文记录条数    :', leakedBeds.size, leakedBeds.size <= 1 ? '✅ 未泄露其他床位' : '❌ 疑似含多条记录');

if (leafOk && rootOk) {
  console.log('\n结论：✅ 举证有效 — 该条记录在册且未被改动（无需访问院内系统）。');
  process.exit(0);
}
console.log('\n结论：❌ 举证失败 — 记录或证明与根哈希不符。');
process.exit(1);
