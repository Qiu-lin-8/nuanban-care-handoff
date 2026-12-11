#!/usr/bin/env node
/**
 * 举证链校验器（阶段 G）
 *
 * 用法：
 *   node scripts/verify-chain.mjs                     # 自检：构造链 → 校验 → 篡改 → 校验
 *   node scripts/verify-chain.mjs <handoffs.json>     # 校验导出的交接单数组
 *
 * 退出码：0 链完整；1 校验失败（可直接接入 CI 作为"审计单未被改动"的守门员）。
 */
import { readFileSync } from 'node:fs';
import { createDemo, draftHandoff, publishHandoff, verifyChain, auditDigest } from '../domain.js';

const report = problems => {
  if (!problems.length) {
    console.log('✅ 哈希链校验通过：所有交接单摘要与链接关系一致。');
    return true;
  }
  console.log('❌ 哈希链校验失败，共 ' + problems.length + ' 处：');
  for (const problem of problems) {
    console.log('   · V' + problem.version + ' — ' + problem.reason);
  }
  return false;
};

const file = process.argv[2];

if (file) {
  const handoffs = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(handoffs)) {
    console.error('输入必须是交接单数组（handoffs[]）。');
    process.exit(1);
  }
  process.exit(report(verifyChain(handoffs)) ? 0 : 1);
}

// ---- 自检模式 -------------------------------------------------------------
console.log('— 自检模式：构造 3 张交接单并校验 —');
const state = createDemo();
for (let i = 0; i < 3; i++) {
  publishHandoff(state, draftHandoff(state));
}
state.handoffs.forEach(handoff => {
  console.log(`   V${handoff.version}  ${handoff.hash}  prev=${(handoff.prevHash || 'GENESIS').slice(0, 12)}…  全摘要=${handoff.hashFull.slice(0, 12)}…`);
});

const ok = report(verifyChain(state.handoffs));

console.log('\n— 篡改测试：改动 V2 的一条记录项 —');
state.handoffs[1].items = { ...state.handoffs[1].items, tamperedAt: new Date().toISOString() };
const tampered = report(verifyChain(state.handoffs));

if (ok && !tampered) {
  console.log('\n自检结论：链完整时通过，被篡改时能定位到具体版本。');
  process.exit(0);
}
console.error('\n自检失败：校验器行为不符合预期。');
process.exit(1);
