export const BUSINESS_DATE = '2026-12-04';
export const LEVELS = ['高', '中', '低'];
export const FIELDS = { stool: '大便', urine: '小便', bp: '血压', rounds: '巡视', event: '不适记录' };
export const REQUIRED = ['stool', 'urine', 'bp', 'rounds'];
export const FIXTURES = {
  routine: '7床今天大便两次，小便正常，早上血压136/82，巡视正常',
  correct: '刚才是9床，大便改成一次',
  alias: '窗边床巡视正常',
  urine: '今天小便三次',
  event: '9床刚才说头晕，情况我还没有核实'
};

export function createDemo() {
  let index = 0;
  const records = [];
  const routine = {
    stool: { count: 1 },
    urine: { status: '正常' },
    bp: { systolic: 123, diastolic: 76 },
    rounds: { status: '正常' }
  };
  const add = (bed, keys, date) => {
    for (const kind of keys) {
      records.push({ id: 'seed-' + (++index), batch: 'seed-' + bed + '-' + date, bed, kind,
        value: routine[kind], date, period: '早上', source: '护理员观察', input: '模拟种子',
        by: '日班护理员', version: 1, prior: [], timestamp: '2026-12-04T09:00:00+08:00',
        shift: '日班', quote: '' });
    }
  };
  add('7', ['stool', 'urine', 'rounds'], BUSINESS_DATE);
  add('8', ['stool', 'bp', 'rounds'], BUSINESS_DATE);
  add('3', REQUIRED, BUSINESS_DATE);
  add('9', ['rounds', 'bp'], '2026-12-03');
  return {
    beds: [{ id: '7', code: '7', level: '高', active: true },
      { id: '9', code: '9', level: '高', active: true },
      { id: '8', code: '8', level: '中', active: true },
      { id: '3', code: '3', level: '低', active: true }],
    records, aliases: [], shift: '日班', handoffs: [], font: '', revision: 0
  };
}

export const bedCode = (state, id) => state.beds.find(bed => bed.id === id)?.code ?? '未知';
export const sortedBeds = state => state.beds.filter(bed => bed.active).toSorted(
  (a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || Number(a.code) - Number(b.code));
export const openEvents = state => state.records.filter(record => record.kind === 'event' && record.value.followUp !== '已关闭');
export const role = state => state.shift + '护理员';

export function currentRecords(state, id, date = BUSINESS_DATE) {
  const current = new Map();
  for (const record of state.records) {
    if (record.bed === id && record.date === date && REQUIRED.includes(record.kind)) current.set(record.kind, record);
  }
  return current;
}

export function completion(state, id) {
  const current = currentRecords(state, id);
  const missing = REQUIRED.filter(kind => !current.has(kind) || current.get(kind).value.status === '未知' || current.get(kind).value.status === '未测');
  return { current, missing, done: REQUIRED.length - missing.length };
}

export function totals(state) {
  const beds = sortedBeds(state);
  const missing = beds.flatMap(bed => completion(state, bed.id).missing.map(kind => ({ bed: bed.id, kind })));
  return { done: beds.length * REQUIRED.length - missing.length, total: beds.length * REQUIRED.length,
    missing, events: openEvents(state) };
}

const NUM = '[0-9零〇一二两三四五六七八九十百千]+';
const DIGITS = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const UNITS = { 十: 10, 百: 100, 千: 1000 };

export function numberOf(raw) {
  if (/^\d+$/.test(raw)) return Number(raw);
  if (Array.from(raw).every(c => c in DIGITS)) return Number(Array.from(raw, c => DIGITS[c]).join(''));
  let value = 0;
  let digit = null;
  for (const char of raw) {
    if (char in DIGITS) digit = DIGITS[char];
    else if (char in UNITS) {
      value += (digit ?? 1) * UNITS[char];
      digit = null;
    } else return NaN;
  }
  return value + (digit ?? 0);
}

export const CONCERNS = /(?:不(?:太|大)?舒服|不适|头晕|胸闷|胸痛|腹痛|肚子疼|头痛|呼吸困难|喘不过气|摔倒|跌倒|出血|呕吐|意识不清|反应较慢|精神差|异常)/g;
const cleanAlias = alias => alias.normalize('NFKC').replace(/\s+/g, '').trim();
const careTerms = /(?:大便|排便|小便|排尿|血压|巡视|巡查)/;

export function requiresReview(text) {
  for (const match of text.matchAll(CONCERNS)) {
    const preceding = text.slice(Math.max(0, match.index - 10), match.index);
    if (!/(?:未诉|未见|未发现|没有|否认|无|没(?:有)?说)(?:任何|明显)?$/.test(preceding)) return true;
  }
  return false;
}

export function parseUtterance(input, state, context = {}) {
  const text = input.normalize('NFKC').trim();
  const bedMention = new RegExp('(?:' + '(' + NUM + ')\\s*(?:号\\s*)?(?:床位|床)|(?:床位|床号)\\s*(' + NUM + '))', 'g');
  const codes = [...new Set(Array.from(text.matchAll(bedMention), match => String(numberOf(match[1] ?? match[2]))))];
  const active = sortedBeds(state);
  const matching = state.aliases.filter(alias => alias.by === role(state) && cleanAlias(text).includes(alias.alias) && active.some(bed => bed.id === alias.bed));
  const aliasBeds = [...new Set(matching.map(alias => alias.bed))];
  const issues = [];
  let bed = context.bed ?? '';
  let suggested = '';
  if (codes.length > 1) {
    const correction = new RegExp('(?:不是|说错了)[^。]*?(?:是|改成|改为)\\s*(' + NUM + ')\\s*(?:号\\s*)?床').exec(text);
    if (correction && codes.length === 2) {
      suggested = active.find(item => item.code === String(numberOf(correction[1])))?.id ?? '';
      if (!suggested) issues.push('更正后的床号不存在，请核对。');
    } else issues.push('听到多个床号，请拆成单床录入。');
    bed = '';
  } else if (codes.length === 1) {
    const mentioned = active.find(item => item.code === codes[0]);
    if (!mentioned) {
      issues.push('床号不在当前护理区，请选择有效床位。');
      bed = '';
    } else if (context.bed && mentioned.id !== context.bed) {
      issues.push('口述床号与入口床位不同，请选择正确的床位。');
      suggested = mentioned.id;
      bed = '';
    } else bed = mentioned.id;
  } else if (aliasBeds.length) {
    bed = '';
    suggested = aliasBeds.length === 1 ? aliasBeds[0] : '';
    issues.push(suggested ? '根据常用称呼找到建议床位，请确认。' : '常用称呼有多个匹配，请选择床位。');
  }
  const chunks = text.split(/[，,。！？；;\n]+/).flatMap(clause => {
    let period = '';
    const markers = Array.from(clause.matchAll(/(?:大便|排便|小便|排尿|血压|巡视|巡查)/g));
    const segments = markers.length > 1 ? markers.map((marker, index) =>
      clause.slice(index ? marker.index : 0, markers[index + 1]?.index)) : [clause];
    return segments.map(part => {
      period = /早上|上午|早晨/.test(part) ? '早上' : /下午/.test(part) ? '下午' :
        /晚上|晚间|昨晚/.test(part) ? '晚上' : /刚才/.test(part) ? '刚才' : period;
      return { part: part.trim(), period };
    });
  }).filter(chunk => chunk.part);
  const entries = new Map();
  const date = /昨天|昨日|昨晚/.test(text) ? '2026-12-03' : BUSINESS_DATE;
  for (const { part, period } of chunks) {
    let kind = ['stool', 'urine', 'bp', 'rounds'].find((_, index) => [/大便|排便/, /小便|排尿/, /血压/, /巡视|巡查/][index].test(part));
    if (!kind && chunks.length === 1 && context.kind) kind = context.kind;
    if (!kind || kind === 'event') continue;
    let value = {};
    if (/未测|没测|未量|没量/.test(part)) value = { status: '未测' };
    else if (/未知|不清楚|不确定|没看到/.test(part)) value = { status: '未知' };
    else if (kind === 'bp') {
      const pair = new RegExp('(' + NUM + ')\\s*(?:[/、]|比|对|和|杠|-|\\s)\\s*(' + NUM + ')').exec(part);
      if (pair) value = { systolic: numberOf(pair[1]), diastolic: numberOf(pair[2]) };
      else {
        const high = new RegExp('(?:收缩压|高压)\\s*(' + NUM + ')').exec(part);
        const low = new RegExp('(?:舒张压|低压)\\s*(' + NUM + ')').exec(part);
        if (high || low) value = { systolic: high ? numberOf(high[1]) : null, diastolic: low ? numberOf(low[1]) : null };
      }
    } else if (kind === 'stool' || kind === 'urine') {
      const count = new RegExp('(' + NUM + ')\\s*(?:次|回)').exec(part);
      if (count) value.count = /又|新增|再(?:拉|尿|排)/.test(part) ? null : numberOf(count[1]);
      else if (/没有|未排|没拉|没尿/.test(part)) value.count = 0;
      if (/正常|无异常/.test(part)) value.status = '正常';
      else if (/异常/.test(part)) value.status = '有异常';
    } else if (/正常|无异常/.test(part)) value = { status: '正常' };
    else if (/异常/.test(part)) value = { status: '有异常' };
    else if (/已巡|完成/.test(part)) value = { status: '已巡视' };
    const previous = entries.get(kind);
    if (previous && JSON.stringify(previous.value) !== JSON.stringify(value)) {
      issues.push('同一句里有不同的' + FIELDS[kind] + '内容，请核对。');
      value = {};
    }
    entries.set(kind, { kind, value, period, evidence: part });
  }
  const needsReview = requiresReview(text);
  if (needsReview) {
    const eventPart = text.split(/[，,。！？；;\n]+/).find(part => requiresReview(part)) ?? text;
    const source = /(?:说|自述|表示|反映)/.test(eventPart) ? '本人自述' : '待确认';
    entries.set('event', { kind: 'event', value: { note: eventPart.replace(bedMention, '').replace(/^(?:刚才)?(?:说|自述|表示|反映)/, '').trim(), followUp: '待现场核实' }, period: /刚才/.test(eventPart) ? '刚才' : '', evidence: eventPart, source });
  }
  if (!entries.size && !context.correction && !careTerms.test(text)) issues.push('未找到记录项，可手动添加。');
  return { bed, suggested, entries: Array.from(entries.values()), issues, date, needsReview,
    bedAmbiguous: codes.length > 1 && !suggested, text };
}

export function valueText(kind, value) {
  if (kind === 'event') return value.note || '未填写';
  if (value.status === '未知' || value.status === '未测') return value.status;
  if (kind === 'bp') return value.systolic != null && value.diastolic != null ? value.systolic + '/' + value.diastolic + ' mmHg' : '待确认';
  if (kind === 'stool' || kind === 'urine') {
    return value.count != null ? value.count + ' 次' + (value.status ? ' · ' + value.status : '') : value.status || '待确认';
  }
  return value.status || '待确认';
}

export function validateEntry(entry) {
  const { kind, value } = entry;
  const issue = '请核对' + (FIELDS[kind] ?? '记录') + '字段。';
  if (!Object.hasOwn(FIELDS, kind)) return issue;
  if (kind === 'event') {
    if (!String(value.note ?? '').trim() || !['待现场核实', '待跟进'].includes(value.followUp) ||
      !['本人自述', '护理员观察', '他人转述', '待确认'].includes(entry.source ?? '')) return '请填写并复核不适内容、来源和跟进状态。';
    return '';
  }
  if (['未知', '未测'].includes(value.status)) return '';
  if (kind === 'bp') {
    if (![value.systolic, value.diastolic].every(n => Number.isInteger(n) && n > 0 && n <= 999)) return '请核对血压的两个数字，或选择未测。';
  } else if (kind === 'rounds') {
    if (!['正常', '已巡视', '有异常'].includes(value.status)) return issue;
  } else if ((value.count != null && (!Number.isInteger(value.count) || value.count < 0 || value.count > 999)) ||
             (value.count == null && !['正常', '有异常'].includes(value.status))) return issue;
  return '';
}

export function saveBatch(state, draft) {
  if (!sortedBeds(state).some(bed => bed.id === draft.bed)) throw new Error('请确认有效床位。');
  if (!draft.entries.length || !draft.date || !draft.id) throw new Error('请至少填写一项记录。');
  if (new Set(draft.entries.map(entry => entry.kind)).size !== draft.entries.length) throw new Error('请仅保留同类事项的一条记录。');
  const anomalies = draft.entries.find(entry => entry.kind === 'event');
  if ((draft.needsReview || draft.entries.some(entry => entry.value.status === '有异常') || requiresReview(draft.quote ?? '')) && !anomalies) throw new Error('请保留并人工核对不适记录。');
  if (anomalies && !draft.reviewed) throw new Error('请先人工核对不适记录。');
  for (const entry of draft.entries) {
    const issue = validateEntry(entry);
    if (issue) throw new Error(issue);
  }

  if (draft.correction) {
    const target = state.records.filter(record => record.batch === draft.correction.batch);
    const alreadySaved = target.length && target.every(record => record.lastOperation === draft.id);
    if (alreadySaved) return draft.correction.batch;
    if (!target.length || target.length !== Object.keys(draft.correction.versions).length || target.some(record => record.version !== draft.correction.versions[record.id])) {
      throw new Error('记录已变化，请重新打开再更正。');
    }
    const destination = currentRecords(state, draft.bed, draft.date);
    const conflict = target.some(record => record.bed !== draft.bed && record.kind !== 'event' && destination.has(record.kind) &&
      destination.get(record.kind).batch !== record.batch);
    if (conflict && !draft.replaceConflict) throw new Error('目标床已有同日记录。请核对并确认以本次更正作为最新记录。');
    const updated = target.map(record => {
      const entry = draft.entries.find(item => item.kind === record.kind);
      if (!entry) throw new Error('更正时需保留原有记录项。');
      const { prior, ...before } = record;
      return { ...record, ...entry, bed: draft.bed, date: draft.date, version: record.version + 1,
        period: entry.period, prior: [...prior, before], lastOperation: draft.id,
        revisedAt: new Date().toISOString(), revisedBy: role(state), correctionQuote: draft.quote,
        value: record.kind === 'event' ? { ...entry.value, closeNote: undefined } : entry.value };
    });
    const extra = draft.entries.filter(entry => !target.some(record => record.kind === entry.kind));
    if (extra.some(entry => entry.kind !== 'event')) throw new Error('请另外提交新增的日常记录。');
    const followUps = extra.map(entry => ({
      ...entry, id: draft.id + '-event', bed: draft.bed, version: 1, prior: [], batch: draft.correction.batch,
      date: draft.date, quote: draft.quote, input: draft.input, by: role(state),
      shift: state.shift, timestamp: new Date().toISOString(), lastOperation: draft.id
    }));
    const unaffected = state.records.filter(record => record.batch !== draft.correction.batch);
    state.records = [...unaffected, ...updated, ...followUps];
    state.revision++;
    return draft.correction.batch;
  }

  if (state.records.some(record => record.batch === draft.id)) return draft.id;
  const additions = draft.entries.map(entry => ({
    ...entry, id: draft.id + '-' + entry.kind, bed: draft.bed, version: 1, prior: [], batch: draft.id,
    date: draft.date, quote: draft.quote, input: draft.input, by: role(state),
    source: entry.source || '护理员观察', shift: state.shift, timestamp: new Date().toISOString()
  }));
  state.records.push(...additions);
  state.revision++;
  return draft.id;
}

export function rememberAlias(state, name, bed) {
  const alias = cleanAlias(name);
  if (!alias || alias.length > 24 || /[0-9]/.test(alias) || new RegExp(NUM + '\\s*(?:号)?床').test(alias) ||
    /^(?:床|号床|床位|这床|那床)$/.test(alias)) throw new Error('请输入明确的非数字称呼，例如「窗边床」。');
  if (!sortedBeds(state).some(item => item.id === bed)) throw new Error('请确认有效床位。');
  const by = role(state);
  state.aliases = state.aliases.filter(entry => entry.alias !== alias || entry.by !== by);
  state.aliases.push({ alias, bed, by });
}

export function summaryItems(state) {
  const counts = totals(state);
  const followUps = counts.events.map(record => ({
    bed: record.bed, ref: record.id, version: record.version, text: '「' + record.value.note + '」 · ' + record.source + ' · ' + record.value.followUp
  }));
  const missing = counts.missing.map(item => {
    const recorded = currentRecords(state, item.bed).get(item.kind);
    const reason = recorded && ['未测', '未知'].includes(recorded.value.status) ? ' · ' + recorded.value.status : '';
    return { bed: item.bed, text: '缺' + FIELDS[item.kind] + reason };
  });
  const recorded = state.records.filter(record => record.shift === '日班' && record.date === BUSINESS_DATE &&
      record.kind !== 'event' && (record.input !== '模拟种子' || record.version > 1));
  const keyRecords = recorded.filter(record => currentRecords(state, record.bed).get(record.kind)?.id === record.id).map(record => ({
    bed: record.bed, ref: record.id, version: record.version,
    text: [record.period, FIELDS[record.kind], valueText(record.kind, record.value), record.version > 1 ? '已更正' : ''].filter(Boolean).join(' · ')
  }));
  return { followUps, missing, keyRecords };
}

export function draftHandoff(state) {
  if (state.shift !== '日班') throw new Error('请用日班身份生成交接。');
  const last = state.handoffs.at(-1);
  return { version: (last?.version ?? 0) + 1, sourceRevision: state.revision,
    notes: last?.notes ?? '', items: summaryItems(state) };
}

export function publishHandoff(state, draft) {
  if (state.shift !== '日班') throw new Error('请用日班身份发布。');
  const latest = state.handoffs.at(-1);
  if (draft.sourceRevision !== state.revision || draft.version !== (latest?.version ?? 0) + 1) {
    throw new Error('记录或交接版本已有更新，请重新生成。');
  }
  state.handoffs.push({ ...draft, items: summaryItems(state), publishedAt: new Date().toISOString(), author: role(state), receivedAt: '', receiver: '' });
}

export function receiveHandoff(state, version) {
  if (state.shift !== '晚班') throw new Error('请用晚班身份确认接班。');
  const latest = state.handoffs.at(-1);
  if (!latest || latest.version !== version || latest.sourceRevision !== state.revision) throw new Error('交接内容已变化，请交班人更新。');
  if (latest.receivedAt) return;
  latest.receivedAt = new Date().toISOString();
  latest.receiver = role(state);
}

export function speechText(state, handoff) {
  const bedNumber = item => Array.from(bedCode(state, item.bed), digit => '零一二三四五六七八九'[Number(digit)] ?? digit).join('');
  const section = (label, list) => label + '。' + (list.length ? list.map(item => bedNumber(item) + '床，' + item.text).join('。') : '无') + '。';
  return (section('待跟进', handoff.items.followUps) + section('待补录', handoff.items.missing) +
    section('本班记录', handoff.items.keyRecords) + (handoff.notes ? '交接备注。' + handoff.notes : '')).replace(/(\d+)\/(\d+)\s*mmHg/g, '$1，$2 毫米汞柱').replaceAll('·', '，');
}
