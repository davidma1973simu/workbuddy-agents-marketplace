/**
 * 虚拟人设计舱 · 规范与纯函数层
 *
 * 职责边界：
 *  - AI 设计虚拟人（严格按《虚拟人设计规范 v1》8 模块 + JTBD）
 *  - 学员用三类探索卡片（询问 VCS / 观察 / 体验）探索虚拟人
 *  - AI 汇总探索结果 → 标准设计思维 Persona
 * 本文件只放规范定义与纯函数，可直接在 Node 中测试；DOM 与 AI 调用在 app.js
 */

// ─────────────────────────────────────────────
// 一、《虚拟人设计规范 v1》原文（AI 任务指令，严格照抄，不增删核心字段）
// ─────────────────────────────────────────────
const VH_SPEC_TEXT = `# 虚拟人设计规范 v1（给 AI agent）
## 一、AI agent 任务指令（可直接复制）
你是用户研究虚拟人设计师。请根据我提供的[创新主题方向]、[场景]、[挑战/问题]、[画像素材]，设计**一个**虚拟人。
要求：
1. 一个虚拟人只聚焦**一个具体场景、一个具体挑战、最近一次具体事件**。
2. 不写完整人物传记，只写与该场景和挑战相关的信息。
3. 虚拟人必须能用第一人称回答四张访谈卡：用户任务和行动、功能性任务和价值、社会情感任务和人设、个人情感任务和身份。
4. 每个字段用 1–3 句具体口语化描述，不写抽象标签。
5. 必须包含约束、替代方案、失败代价、关键观众、人设张力、个人情感冲突。
6. 标注证据类型：事实 / 推断 / 待验证，并给出置信度：高/中/低。
7. 输出必须使用下方模板，不得增删核心字段。
8. 禁止：万能人设、多个场景混写、只写“希望更好/被尊重”等空话、把推断当事实。
9. 必须是一个能叫得出名字的具体的人：名称行写明「姓名（年龄 · 职业/身份 · 城市）」；时间、地点、最近一次具体事件、硬性要求、失败代价、当前替代方案、关键观众都要带可核对的具体细节（日期/星期、钟点、金额、尺寸、物品、具体人物），禁止「最近一次」「相关人员」「待校准」等占位语。

## 二、虚拟人输出模板
**虚拟人ID/名称：** 具体姓名（年龄 · 职业/身份 · 城市）
**证据置信度：** 高/中/低
### 1. 场景与挑战
- 时间：
- 地点：
- 主题：
- 触发事件：
- 挑战/问题：
- 最近一次具体事件：
### 2. 用户任务和行动
- 当时最想达成：
- 行动链：先……再……最后……
- 最卡的一步：
- 完成标准：
- 结果：
### 3. 功能性任务和价值
- 硬性要求：时间/成本/准确/合规/交付/沟通
- 不能妥协项：
- 失败代价：
- 当前替代方案：
- 替代方案哪里不够好：
### 4. 社会情感任务和人设
- 关键观众：
- 希望被看成：
- 不想被看成：
- 展示/汇报/隐藏行为：
- 最担心谁的评价：
### 5. 个人情感任务和身份
- 这件事对个人意味着：
- 追求的情感价值：自由/可控/安全/成就/被尊重/更像自己
- 失控或被束缚的瞬间：
- 想维持的身份：
- 做不好最不能接受：
### 6. 约束与权衡
- 主要约束：时间/预算/权限/规则/他人不配合
- 为什么选现在方案：
- 放弃了什么：
- 什么条件会换方案：
### 7. 四卡问答预演
用第一人称简短回答：
- 我最近一次遇到[挑战]是……
- 我当时最想达成……
- 我先……再……最后……
- 我最卡在……
- 我最需要什么帮助……
- 谁评价我……
- 我希望被看成……
- 我不想被看成……
- 这件事对我个人意味着……
- 我最不能接受……
### 8. 证据标注
- 事实：
- 推断：
- 待验证：
- 反例/冲突：

## 三、验收标准
AI 生成的虚拟人必须通过以下 5 问：
1. 能讲出最近一次具体事件吗？
2. 能说出行动链和最卡的一步吗？
3. 能说出硬性标准、失败代价和替代方案吗？
4. 能说出关键观众、希望人设和不想被看成什么吗？
5. 能说出个人情感冲突、身份和不能接受什么吗？
**五问都能具体回答，才算合格虚拟人。**`;

/** 8 模块与全部核心字段（渲染时不得增删） */
const VH_MODULES = [
  { id: '1', title: '场景与挑战', fields: ['时间', '地点', '主题', '触发事件', '挑战/问题', '最近一次具体事件'] },
  { id: '2', title: '用户任务和行动', fields: ['当时最想达成', '行动链', '最卡的一步', '完成标准', '结果'] },
  { id: '3', title: '功能性任务和价值', fields: ['硬性要求', '不能妥协项', '失败代价', '当前替代方案', '替代方案哪里不够好'] },
  { id: '4', title: '社会情感任务和人设', fields: ['关键观众', '希望被看成', '不想被看成', '展示/汇报/隐藏行为', '最担心谁的评价'] },
  { id: '5', title: '个人情感任务和身份', fields: ['这件事对个人意味着', '追求的情感价值', '失控或被束缚的瞬间', '想维持的身份', '做不好最不能接受'] },
  { id: '6', title: '约束与权衡', fields: ['主要约束', '为什么选现在方案', '放弃了什么', '什么条件会换方案'] },
  { id: '7', title: '四卡问答预演', fields: [] },
  { id: '8', title: '证据标注', fields: ['事实', '推断', '待验证', '反例/冲突'] }
];

// ─────────────────────────────────────────────
// 二、学员三类探索卡片（每类 6 张，首张按用户高清卡片原文并附示例）
// ─────────────────────────────────────────────
const EXPLORE_CARDS = {
  interview: {
    name: '1 询问 / 访谈',
    subtitle: '询问卡片 · 探索「所思所想」+ VCS（Vision 愿景 / Change 改变 / Support 支持）· 每张含 Show me? / Why? 追问',
    cards: [
      {
        dim: 'V · 愿景', title: '最好的感受和成功',
        q: '分享下你在…………方面的最好的感受和体验…？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'],
        exampleQ: '分享下你在…………方面的最好的感受和体验…？（主题：社区老年助餐）',
        exampleA: '最舒坦的是上个月那次，楼下助餐点刚开，我头一回不用自己开火，坐下就有口热汤，还碰见两个老同事。我当时先问了怎么刷卡、会不会麻烦人，之后每天都顺路去，还带上了对门独居的老李。因为一个人做饭总凑合，有人一起吃、有人记着我，心里是踏实的，不是被施舍的那种踏实。'
      },
      { dim: 'C · 改变', title: '最想改变的一刻', q: '关于…………，你最想改变的一次经历是什么？当时发生了什么？', followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'] },
      { dim: 'C · 改变', title: '最卡住的时刻', q: '在…………上，哪一次让你觉得最难推进、最想放弃？', followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'] },
      { dim: 'S · 支持', title: '最有用的帮助', q: '谁或什么曾让你觉得「有人懂我、帮到点上了」？', followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'] },
      { dim: 'S · 边界', title: '最不想被怎样对待', q: '关于…………，别人哪种做法会让你想退后一步？', followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'] },
      { dim: 'V · 愿景', title: '期待中的理想状态', q: '如果…………的问题解决了，你会怎么形容那种状态？', followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'] }
    ]
  },
  observe: {
    name: '2 观察',
    subtitle: '观察卡片 · 探索「所表所达」：人口学信息、喜恶、个性价值观与真实行为',
    cards: [
      {
        dim: 'TA 是谁', title: 'TA是谁？喜恶和个性', q: 'TA是谁？喜恶和个性',
        followups: ['用户的人口学信息；', '用户在主题上的喜好和厌恶；', '用户表达的个性，特点和价值观；'],
        exampleQ: 'TA是谁？喜恶和个性（主题：社区老年助餐）',
        exampleA: '周慧兰，68岁，退休语文教师，独居在深圳老小区，女儿在外地。喜欢热乎、干净、不用排长队，讨厌被当成「需要照顾的人」，也不爱占便宜；说话慢、客气，别人一客气她就赶紧回一句「不用不用」，但会认真把饭盒叠好带走。价值观是自立、不给人添麻烦，愿意帮别人但不想被安排。'
      },
      { dim: '口头表达', title: 'TA 说起这件事时怎么说', q: 'TA 说起这件事时，最常说的话、语气和反复出现的词是什么？', followups: ['口头用词与语气；', '表达时的神态、停顿与肢体；', '说完后是否又补充或改口；'] },
      { dim: '实际动作', title: 'TA 实际做了什么', q: '过去一周，TA 为这件事实际做了哪些动作、花了多少时间？', followups: ['真实动作与时间；', '与口头说法是否一致；', '回避、拖延或反复确认的痕迹；'] },
      { dim: '关注点', title: 'TA 在意什么、忽略什么', q: 'TA 反复回头确认的是什么，又直接跳过了什么？', followups: ['反复确认的信息；', '直接跳过的环节；', '愿意额外花时间的事；'] },
      { dim: '社交场合', title: 'TA 和谁一起、在什么场合', q: '谁在场、什么场合下，TA 的表现会明显不同？', followups: ['谁在场时更放松 / 更紧绷；', '谁会影响 TA 的判断；', '不同场合的行为差异；'] },
      { dim: '环境痕迹', title: 'TA 留下的物品与痕迹', q: '手机、桌面、便签、日程里，哪些线索暴露了真实优先级？', followups: ['物品与记录线索；', '与口述不一致的地方；', '被反复使用或一直没动的东西；'] }
    ]
  },
  experience: {
    name: '3 体验',
    subtitle: '体验卡片 · 探索「所思所想 × 所表所达」：任务挑战、关注重点、环境人员与当刻感受',
    cards: [
      {
        dim: '任务场景', title: 'TA在达成主题任务中面对的问题挑战、关注重点、所处环境、人员物品',
        q: 'TA在达成主题任务中面对的问题挑战、关注重点、所处环境、人员物品；',
        followups: ['用户的行为和目标，障碍，喜悦；', '任何令人惊奇的新发现；', '当时的情形，当时TA的感受；'],
        exampleQ: 'TA在达成主题任务中面对的问题挑战、关注重点、所处环境、人员物品（主题：社区老年助餐）',
        exampleA: '周三中午，助餐点门口排了七八个人，窗口写着「75岁以上优先」。她盯着价目表找有没有低盐套餐，手攥着布袋，先问工作人员「能不能只打半份」。障碍是怕排久了腿酸、怕被后面人催，也怕被问「怎么不让孩子订」。当时最留意的是座位有没有熟人和汤是不是热；新发现是角落有一张「可帮忙打饭」的小纸条，她没好意思用，但回去后记在了便签上。当时情形是嘈杂、有点局促，感受是「还行，再熟一点就好了」。'
      },
      { dim: '进入瞬间', title: '进入任务的第一分钟', q: '刚进入最典型的那个场景时，TA 的第一个念头和第一个动作是什么？', followups: ['当时的情形与感受；', '脑中冒出的第一个念头；', '下意识做的第一个动作；'] },
      { dim: '障碍时刻', title: '遇到障碍的那一刻', q: '具体卡在哪一步？TA 怎么解释这个障碍，身体和情绪有什么反应？', followups: ['卡住的具体步骤；', 'TA 给自己的解释；', '情绪与身体反应；'] },
      { dim: '关键取舍', title: '做出选择 / 取舍时', q: '面对哪两个选项，TA 实际选了哪个？那一刻什么在替 TA 做决定？', followups: ['面对的选项；', '实际选择；', '背后的决定因素；'] },
      { dim: '惊喜发现', title: '出现惊喜或新发现时', q: '哪一刻出乎意料？TA 怎么回应，之后行为有没有变化？', followups: ['令人惊奇的新发现；', '当下回应；', '之后的行为变化；'] },
      { dim: '事后回看', title: '任务结束后的回看', q: '当时的感受和事后复述有什么差别？最怕别人怎么误解自己？', followups: ['当时情形与感受；', '事后复述的变化；', '最容易被误解的点；'] }
    ]
  }
};

/** 标准设计思维 Persona 字段 */
const PERSONA_SECTIONS = [
  { key: 'name', label: '姓名', hint: '具体、有生活感的中文姓名' },
  { key: 'tagline', label: '一句话画像', hint: '用一句话概括这位用户的处境与心态' },
  { key: 'basic', label: '基本信息', hint: '年龄、职业/身份、城市、家庭与生活背景' },
  { key: 'scenario', label: '典型场景与一天', hint: '围绕主题的真实使用/发生场景，具体到时间、地点、动作' },
  { key: 'mind', label: '所思所想', hint: '内在动机、价值观、愿景 Vision、隐性需求' },
  { key: 'act', label: '所表所达', hint: '口头表达、实际行为、言行落差、回避动作' },
  { key: 'change', label: '期望改变 Change', hint: '想改变什么、触发点、显性目标' },
  { key: 'support', label: '所需支持 Support', hint: '真正有用的支持、可接受的方式、明确边界' },
  { key: 'pain', label: '痛点与挫折', hint: '核心卡点、挫败时刻、情绪反应' },
  { key: 'decision', label: '决策与信息渠道', hint: '怎么选、信谁、从哪里获取信息' },
  { key: 'quote', label: '金句 Quote', hint: '第一人称原话，15-25 字，能代表他的态度' },
  { key: 'opportunities', label: '设计机会点', hint: '基于以上证据给出 2-3 条 HMW / 产品启示' }
];

// ─────────────────────────────────────────────
// 三、通用解析兼容函数（严格 JSON 不可靠，必须多路径兜底）
// ─────────────────────────────────────────────
function stripCodeFence(text) {
  if (!text) return '';
  return String(text).replace(/^[\s\S]*?```(?:json|markdown|md)?\s*/i, '').replace(/\s*```[\s\S]*$/, '').trim();
}

/** 兼容解析 AI 的卡片回答列表：JSON 数组 / 围栏 / 编号分行 / 对象 answers */
function parseAIAnswerList(text, expected) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const clean = stripCodeFence(raw);
  try {
    const parsed = JSON.parse(clean);
    if (Array.isArray(parsed)) return parsed.map(x => typeof x === 'string' ? x : (x?.answer || x?.text || '')).filter(Boolean);
    if (Array.isArray(parsed.answers)) return parsed.answers.map(x => typeof x === 'string' ? x : (x?.answer || x?.text || '')).filter(Boolean);
  } catch (_) { /* 下一路径 */ }
  const arrMatch = clean.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      const arr = JSON.parse(arrMatch[0]);
      if (Array.isArray(arr)) return arr.map(x => typeof x === 'string' ? x : (x?.answer || x?.text || '')).filter(Boolean);
    } catch (_) { /* 下一路径 */ }
  }
  const lines = clean.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const numbered = lines.map(l => l.replace(/^(?:\d+[.、)）]|[-*•]|①|②|③|④|⑤|⑥|⑦)\s*/, ''))
    .filter(l => l && !/^["'\[\]{},]+$/.test(l));
  if (numbered.length >= 2) return numbered.map(l => l.replace(/^(?:回答|答|answer)\s*[:：]\s*/i, '')).slice(0, expected || numbered.length);
  return [clean];
}

/** 兼容解析 AI 汇总 Persona：JSON 对象 / 围栏 / Markdown 分节 */
function parseAIPersona(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const clean = stripCodeFence(raw);
  try { const obj = JSON.parse(clean); if (obj && typeof obj === 'object') return obj; } catch (_) {}
  const objMatch = clean.match(/\{[\s\S]*\}/);
  if (objMatch) { try { const obj = JSON.parse(objMatch[0]); if (obj && typeof obj === 'object') return obj; } catch (_) {} }
  const sections = {};
  let current = '';
  clean.split(/\r?\n/).forEach(line => {
    const h = line.match(/^#{1,4}\s*(.+)$/);
    if (h) { current = h[1].trim(); sections[current] = []; }
    else if (current && line.trim()) sections[current].push(line.trim());
  });
  const find = keys => {
    for (const k of Object.keys(sections)) if (keys.some(x => k.includes(x))) return sections[k].join('\n');
    return '';
  };
  const persona = {
    name: find(['姓名', '名称', '基本身份']),
    tagline: find(['一句话', '标签', '画像定位']),
    basic: find(['基本信息', '身份', '年龄', '职业']),
    scenario: find(['典型场景', '一天', '使用场景']),
    mind: find(['所思所想', '愿景', 'Vision', '动机']),
    act: find(['所表所达', '实际行为', '口头表达']),
    change: find(['期望改变', '改变', 'Change', '目标']),
    support: find(['所需支持', '支持', 'Support']),
    pain: find(['痛点', '挫折', '卡点']),
    decision: find(['决策', '信息渠道', '影响因素']),
    quote: find(['金句', 'Quote', '原话']),
    opportunities: find(['机会点', '设计启示', 'HMW'])
  };
  return Object.values(persona).some(Boolean) ? persona : null;
}

/**
 * 兼容解析《虚拟人设计规范 v1》输出
 * 路径 1：Markdown 模板（### 1. 场景与挑战 + - 字段：值）
 * 路径 2：JSON 对象（含 modules / 模块编号键 / 扁平字段）
 */
function parseVirtualHuman(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const clean = stripCodeFence(raw);
  const vh = { name: '', confidence: '', modules: {}, fourCards: [], evidence: {}, raw: clean };

  // 名称与置信度
  const nameM = clean.match(/\*{0,2}虚拟人\s*ID\s*[/／]\s*名称\s*[:：]?\*{0,2}\s*([^\n*]+)/i);
  if (nameM) vh.name = nameM[1].trim();
  const confM = clean.match(/\*{0,2}证据置信度\s*[:：]?\*{0,2}\s*(高|中|低)/);
  if (confM) vh.confidence = confM[1];

  // JSON 路径
  let jsonObj = null;
  try { jsonObj = JSON.parse(clean); } catch (_) {
    const m = clean.match(/\{[\s\S]*\}/);
    if (m) { try { jsonObj = JSON.parse(m[0]); } catch (_) {} }
  }
  if (jsonObj && !jsonObj.raw) {
    vh.name = vh.name || jsonObj.name || jsonObj['虚拟人ID/名称'] || '';
    vh.confidence = vh.confidence || jsonObj.confidence || jsonObj['证据置信度'] || '';
    const src = jsonObj.modules || jsonObj;
    VH_MODULES.forEach(mod => {
      const block = src[mod.id] || src[mod.title] || {};
      vh.modules[mod.id] = {};
      mod.fields.forEach(f => { vh.modules[mod.id][f] = block[f] || ''; });
    });
    if (Array.isArray(src.fourCards)) vh.fourCards = src.fourCards.map(String);
    if (src.evidence) vh.evidence = src.evidence;
    return vh;
  }

  // Markdown 分节路径
  const sections = {};
  let currentTitle = '';
  clean.split(/\r?\n/).forEach(line => {
    const h = line.match(/^#{2,4}\s*(\d+)\s*[.、]\s*(.+)$/);
    if (h) { currentTitle = h[1]; sections[currentTitle] = []; return; }
    if (currentTitle && line.trim()) sections[currentTitle].push(line.trim());
  });
  VH_MODULES.forEach(mod => {
    const lines = sections[mod.id] || [];
    const obj = {};
    if (mod.id === '7') {
      // 四卡问答预演：保留全部第一人称句子
      vh.fourCards = lines.map(l => l.replace(/^[-*•]\s*/, '').trim()).filter(l => l && !/^用第一人称/.test(l));
      return;
    }
    mod.fields.forEach(field => {
      const line = lines.find(l => l.startsWith('- ' + field + '：') || l.startsWith('- ' + field + ':') || l.startsWith(field + '：'));
      if (line) obj[field] = line.replace(/^(?:[-*•]\s*)?[^：:]+[：:]\s*/, '').trim();
      else obj[field] = '';
    });
    vh.modules[mod.id] = obj;
  });
  return vh;
}

/** 生成标准 Persona 的 Markdown 文本 */
function personaToMarkdown(p) {
  if (!p) return '';
  const lines = [`# 用户画像 · ${p.name || '未命名用户'}`, ''];
  PERSONA_SECTIONS.forEach(s => {
    const val = p[s.key];
    if (!val) return;
    lines.push(`## ${s.label}`);
    lines.push(Array.isArray(val) ? val.join('\n- ') : String(val));
    lines.push('');
  });
  lines.push('---');
  lines.push(`_生成来源：${p._source === 'ai' ? 'AI 汇总探索卡片' : '本地汇总（未配置 AI，可编辑深化）'}_`);
  return lines.join('\n');
}

/** 虚拟人规范 v1 → Markdown（严格 8 模块，可导出交付） */
function virtualHumanToMarkdown(vh) {
  if (!vh) return '';
  const lines = [`**虚拟人ID/名称：** ${vh.name || ''}`, `**证据置信度：** ${vh.confidence || '待验证'}`, ''];
  VH_MODULES.forEach(mod => {
    lines.push(`### ${mod.id}. ${mod.title}`);
    if (mod.id === '7') (vh.fourCards || []).forEach(l => lines.push('- ' + l));
    else mod.fields.forEach(f => lines.push(`- ${f}：${vh.modules?.[mod.id]?.[f] || ''}`));
    lines.push('');
  });
  return lines.join('\n');
}

// ─────────────────────────────────────────────
// 四、JTBD 产出与 5 问验收
// ─────────────────────────────────────────────
/** 从虚拟人 8 模块提炼 JTBD（功能性 / 社会情感 / 个人情感三类任务） */
function buildJTBD(vh) {
  const m = vh?.modules || {};
  const g = (id, f) => m?.[id]?.[f] || '';
  const who = vh?.portrait?.name || (vh?.name || '').replace(/（.*?）/g, '').trim() || '这位用户';
  const meaning = (g('5','这件事对个人意味着') || g('2','完成标准') || '达成想要的结果')
    .replace(/^(还能不能|能不能|是否)/, '能').replace(/[。；]+$/, '');
  const statement = [
    `作为${who}，当${[g('1','时间'), g('1','地点')].filter(Boolean).join('、') || '遇到该场景'}，${g('1','触发事件') || '触发任务'}时，`,
    `我想${g('2','当时最想达成') || '完成当下这件事'}，`,
    `以便${meaning}。`
  ].join('');
  return {
    statement,
    situation: [g('1','时间'), g('1','地点'), g('1','触发事件'), g('1','最近一次具体事件')].filter(Boolean),
    functional: {
      goal: g('2','当时最想达成'), actionChain: g('2','行动链'), stuck: g('2','最卡的一步'),
      done: g('2','完成标准'), hardRequirements: g('3','硬性要求'), nonNegotiable: g('3','不能妥协项'),
      failureCost: g('3','失败代价'), workaround: g('3','当前替代方案'), workaroundGap: g('3','替代方案哪里不够好')
    },
    social: {
      audience: g('4','关键观众'), wantToBeSeenAs: g('4','希望被看成'), dontWantToBeSeenAs: g('4','不想被看成'),
      displayBehavior: g('4','展示/汇报/隐藏行为'), fearEvaluation: g('4','最担心谁的评价')
    },
    emotional: {
      meaning: g('5','这件事对个人意味着'), value: g('5','追求的情感价值'),
      lossOfControl: g('5','失控或被束缚的瞬间'), identity: g('5','想维持的身份'),
      unacceptable: g('5','做不好最不能接受')
    },
    constraints: {
      main: g('6','主要约束'), whyCurrent: g('6','为什么选现在方案'),
      gaveUp: g('6','放弃了什么'), switchCondition: g('6','什么条件会换方案')
    }
  };
}

/** 规范三·验收标准：5 问逐条核对 */
function checkFiveQuestions(vh) {
  const m = vh?.modules || {};
  const has = (id, field) => Boolean((m?.[id]?.[field] || '').trim());
  return [
    { q: '1. 能讲出最近一次具体事件吗？', pass: has('1', '最近一次具体事件') },
    { q: '2. 能说出行动链和最卡的一步吗？', pass: has('2', '行动链') && has('2', '最卡的一步') },
    { q: '3. 能说出硬性标准、失败代价和替代方案吗？', pass: has('3', '硬性要求') && has('3', '失败代价') && has('3', '当前替代方案') },
    { q: '4. 能说出关键观众、希望人设和不想被看成什么吗？', pass: has('4', '关键观众') && has('4', '希望被看成') && has('4', '不想被看成') },
    { q: '5. 能说出个人情感冲突、身份和不能接受什么吗？', pass: has('5', '失控或被束缚的瞬间') && has('5', '想维持的身份') && has('5', '做不好最不能接受') }
  ];
}

/**
 * 质量门禁：拒绝「万能人设」与空话，只放行具体到可追问的虚拟人
 * 规范 v1 明令禁止万能人设、多场景混写、空话与把推断当事实。
 */
const VH_BANNED_PHRASES = [
  '待命名虚拟人', '本地模板', '具体日期待验证', '具体阈值需按真实场景校准',
  '待真实用户确认', '直接看到这次处理结果的人', '不给自己和别人添额外麻烦',
  '沿用熟悉的老办法', '可控、像自己、不给人添麻烦', '「我能自己 handle」'
];
function checkVHQuality(vh) {
  const reasons = [];
  const m = vh?.modules || {};
  const g = (id, f) => String(m?.[id]?.[f] || '');
  const five = checkFiveQuestions(vh);
  five.filter(c => !c.pass).forEach(c => reasons.push('5 问未过：' + c.q));
  const name = String(vh?.name || '');
  if (!name || /待命名|未命名|本地模板|虚拟人\s*\d*$/.test(name)) reasons.push('缺少具体姓名与身份（不能是「待命名虚拟人」）');
  if (VH_BANNED_PHRASES.some(p => JSON.stringify(vh).includes(p))) reasons.push('命中空话 / 万能人设措辞');
  const event = g('1', '最近一次具体事件');
  const hasTimeOrNumber = /(?:\d|[一二两三四五六七八九十半]\s*(?:点|分|元|分钟|小时|秒|岁|厘米|公里|人|天|周|个|遍|栏|次)|上周|上星期|昨天|前天|前两天|今天|今早|中午|下午|晚上|那天|当时|周[一二三四五六日天]|刚才|天前|个月后)/.test(event);
  const hasAction = /(?:(?:先|再|最后|然后|接着)[^，。；]{0,12}(?:问|排|打|拿|点开|打开|填|提交|找|发|说|拍|等|走|进|坐|翻|看|记|确认|选|换|退|收|递|敲|写|停|订|取|带)|排队|打饭|打开|点开|提交|填写|询问|确认|翻找|记下|端起|坐下|打电话|发消息|取餐|试了|问了|等了)/.test(event);
  if (event.length < 10) reasons.push('「最近一次具体事件」过短，缺少可核对细节');
  else if (!hasTimeOrNumber && !hasAction) reasons.push('「最近一次具体事件」缺少可核对的时间、数字或具体动作');
  if (!g('3', '失败代价') || !g('3', '当前替代方案')) reasons.push('缺少失败代价或当前替代方案');
  if (g('4', '关键观众').length < 6) reasons.push('「关键观众」过于笼统');
  if ((vh?.fourCards || []).length < 10) reasons.push('四卡问答预演不足 10 句第一人称回答');
  const textLen = Object.values(vh?.portrait || {}).join('').length
    + VH_MODULES.filter(m => m.id !== '7').reduce((n, m) => n + m.fields.reduce((k, f) => k + g(m.id, f).length, 0), 0)
    + (vh?.fourCards || []).join('').length
    + buildJTBD(vh).statement.length;
  if (textLen > 1000) reasons.push(`文字量超标（当前 ${textLen} 字，需 ≤1000 字；每字段 1 句、≤20 字）`);
  return { pass: reasons.length === 0, reasons };
}

/** 虚拟人回答学员探索卡片：优先使用规范 v1 已定义的场景、行动链、替代方案、观众与身份 */
function buildLocalAnswer(card, vh, input) {
  const m = vh?.modules || {};
  const g = (id, f) => m?.[id]?.[f] || '';
  const topic = input?.topic || g('1','主题') || '这个主题';
  const event = g('1','最近一次具体事件') || `最近一次在${g('1','地点') || '那个场景'}里`;
  const goal = g('2','当时最想达成') || '把事情稳妥办完';
  const chain = g('2','行动链') || '先确认 → 再推进 → 最后折中';
  const stuck = g('2','最卡的一步') || '要开口确认或换做法的那一步';
  const done = g('2','完成标准') || '办妥且不留尾巴';
  const cost = g('3','失败代价') || '返工并留下不好的印象';
  const alt = g('3','当前替代方案') || '沿用熟悉的老办法';
  const altGap = g('3','替代方案哪里不够好') || '费时、依赖他人、仍没解决问题';
  const audience = g('4','关键观众') || '会看到结果的人';
  const seenAs = g('4','希望被看成') || '能把事办稳的人';
  const notSeenAs = g('4','不想被看成') || '需要被照顾的人';
  const fear = g('4','最担心谁的评价') || audience;
  const meaning = g('5','这件事对个人意味着') || '能不能按自己的节奏把事拿住';
  const value = g('5','追求的情感价值') || '可控、像自己';
  const loss = g('5','失控或被束缚的瞬间') || '被迫接受没商量余地的安排';
  const identity = g('5','想维持的身份') || '我能自己 handle';
  const unacceptable = g('5','做不好最不能接受') || '被当成需要被安排的对象';
  const constraint = g('6','主要约束') || '时间、权限与他人配合';
  const switchCond = g('6','什么条件会换方案') || '讲清楚、允许先试、不显得被动';
  const probe = [card?.dim, card?.title, card?.q].filter(Boolean).join(' ');

  if (/V ·|最好|成功|理想状态|愿景/.test(probe)) {
    return `最舒坦的一次是${event}。当时我想${goal}，最后${done}。Show me：我${chain}。Why：${meaning}，能保住「${identity}」比省事更要紧。`;
  }
  if (/C ·|最想改变|最卡住|改变/.test(probe)) {
    return `最想改的是${stuck}。Show me：当时我${chain}，最后还是先按${alt}顶过去。Why：${altGap}；一想到${cost}，就不敢贸然换。`;
  }
  if (/S ·|最有用|帮助/.test(probe)) {
    return `有用的是${switchCond}，而不是替我拍板。Show me：把步骤讲清楚、让我自己走一遍就行。Why：${loss}的时候我最怕没得选。`;
  }
  if (/S ·|不想被|边界/.test(probe)) {
    return `别让我在${audience}面前显得${notSeenAs}，也别替我决定。Show me：${g('4','展示/汇报/隐藏行为') || '我会先按自己的方式处理'}。Why：${unacceptable}。`;
  }
  if (/TA是谁|喜恶|个性|人口学/.test(probe)) {
    const p = vh?.portrait || {};
    return [p.name, p.age, p.occupation, p.city].filter(Boolean).join('，')
      + `。${p.oneLine || meaning} 说话方式：${p.voice || '直接、具体'}，常挂在嘴边的是「${p.quote || '我自己拿主意'}」。`
      + `在「${topic}」上想${goal}，看重${value}，不想被看成${notSeenAs}。`;
  }
  if (/口头|怎么说|用词/.test(probe)) {
    return `我说话${vh?.portrait?.voice || '直接、客气'}，常说的是「${vh?.portrait?.quote || '我自己能行'}」。${g('4','展示/汇报/隐藏行为') || done}之前不会主动提${stuck}，心里盘算的是${cost}。`;
  }
  if (/实际做|过去一周|真实动作/.test(probe)) {
    return `真做了的是：${chain}。${alt}我还在用，因为${constraint}；虽然${altGap}，但至少不显得被动。`;
  }
  if (/在意什么|忽略|关注点|反复确认/.test(probe)) {
    return `我反复确认的是${done}、会不会踩到${constraint}，还有${fear}会怎么看；直接跳过的是那些看起来要我开口求助的选项。`;
  }
  if (/和谁一起|什么场合|社交/.test(probe)) {
    return `${audience}在场时表现会明显不同：${g('4','展示/汇报/隐藏行为') || '尽量把犹豫藏起来'}。最担心${fear}；想被看成${seenAs}，绝不想被看成${notSeenAs}。`;
  }
  if (/物品|痕迹|环境线索/.test(probe)) {
    return `${g('4','展示/汇报/隐藏行为') || g('2','结果') || event}——这些是我留下的痕迹。${g('1','地点') || topic}里真正暴露优先级的，是${done}。`;
  }
  if (/任务场景|问题挑战|所处环境|人员物品/.test(probe)) {
    return `${g('1','时间') || '最近一次'}在${g('1','地点') || topic}，因为「${g('1','挑战/问题') || topic}」，我${chain}。卡在${stuck}；最在意的是${done}，当时感受是${loss}。`;
  }
  if (/第一分钟|进入瞬间|第一个念头/.test(probe)) {
    return `刚到${g('1','地点') || topic}时第一个念头是「${goal}」，下意识先${chain.split('→')[0] || '确认眼前的要求'}；最怕的是${loss}。`;
  }
  if (/障碍|卡在哪一步/.test(probe)) {
    return `卡在${stuck}。我给自己的解释是「再确认一下」，其实怕的是${cost}，当时${g('4','展示/汇报/隐藏行为') || '话变少、先按原办法走'}。`;
  }
  if (/取舍|选择|两个选项/.test(probe)) {
    return `我选了${alt}，没选需要开口求助的那条。当时替我决定的是「${unacceptable}」和${constraint}。`;
  }
  if (/惊喜|新发现|出乎意料/.test(probe)) {
    return `意外发现${switchCond}。当下我没立刻用，但记下来了；${altGap}，所以只要不惊动${audience}，我会换。`;
  }
  if (/事后回看|结束后的回看|误解/.test(probe)) {
    return `当时${g('2','结果') || event}；事后说起来只讲${done}。最怕被${audience}误解成${notSeenAs}，其实我只是想维持「${identity}」。`;
  }
  return `按${g('1','最近一次具体事件') || topic}来看，我${chain}，卡在${stuck}；${meaning}，最不能接受${unacceptable}。`;
}

/** 本地汇总标准设计思维 Persona（基于虚拟人 + 探索卡片回答） */
function buildLocalPersona(vh, input, allAnswers) {
  const m = vh?.modules || {};
  const g = (id, f) => m?.[id]?.[f] || '';
  const pick = (cat, re) => {
    const arr = allAnswers?.[cat] || [];
    return [...new Set(arr.filter(a => a && a.answer && (!re || re.test([a.card?.dim, a.card?.title, a.card?.q].filter(Boolean).join(' '))))
      .map(a => a.answer.trim()))];
  };
  const join = (arr, max = 2) => arr.slice(0, max).join('\n').trim();
  const p = vh?.portrait || {};
  const name = p.name || (vh?.name || '').replace(/（本地模板）|待命名虚拟人/g, '').trim() || '未命名虚拟人';
  return {
    name,
    tagline: `${g('1','主题') || input?.topic || '主题'} · ${p.oneLine || g('5','想维持的身份') || ''}`,
    basic: [p.age, p.occupation, p.city, g('1','时间'), g('1','地点')].filter(Boolean).join(' · '),
    scenario: join(pick('experience', /任务场景|进入瞬间/), 1) || g('1','最近一次具体事件'),
    mind: [g('5','这件事对个人意味着'), g('5','追求的情感价值'), join(pick('interview', /V ·/), 1)].filter(Boolean).join('\n'),
    act: join([...pick('observe', /口头|实际/), ...pick('experience', /进入|障碍/)], 2) || g('2','行动链'),
    change: [g('2','当时最想达成'), join(pick('interview', /C ·/), 1)].filter(Boolean).join('\n'),
    support: [join(pick('interview', /S ·/), 1), g('6','什么条件会换方案')].filter(Boolean).join('\n'),
    pain: [g('2','最卡的一步'), g('3','失败代价')].filter(Boolean).join('\n'),
    decision: [g('3','当前替代方案'), g('3','替代方案哪里不够好')].filter(Boolean).join('\n'),
    quote: p.quote || vh?.fourCards?.[1] || g('5','做不好最不能接受') || '',
    opportunities: [
      `降低「${g('2','最卡的一步') || input?.challenge || '核心卡点'}」的第一步门槛`,
      `改用更省力的做法，同时保住「${g('5','想维持的身份') || '身份感'}」`
    ].join('\n'),
    _source: 'local'
  };
}

// ─────────────────────────────────────────────
// 五、Step 4：JTBD 探索卡片（按规范 v1 的四卡访谈法 + 约束权衡）
// ─────────────────────────────────────────────
const JTBD_EXPLORE_CARDS = {
  task: {
    name: '1 用户任务和行动',
    subtitle: '还原当时最想达成什么、先再最后的行动链、最卡的一步与完成标准',
    cards: [
      { dim: '当时最想达成', title: '当时最想达成', q: '在最近那次具体事件里，你当时最想达成什么？', exampleA: '我就想吃口热饭，别排太久，也别让人觉得我需要照顾。' },
      { dim: '行动链', title: '行动链', q: '你先做了什么、再做了什么、最后做了什么？', exampleA: '我先看窗口有没有低盐套餐，再问能不能只打半份，最后端去角落坐下。' },
      { dim: '最卡的一步', title: '最卡的一步', q: '哪一步最卡？那一刻你在犹豫什么？', exampleA: '最卡是开口问「能不能只打半份」，怕后面人催，也怕显得挑剔。' },
      { dim: '完成标准', title: '完成标准', q: '怎样才算办妥了？你心里那条线是什么？', exampleA: '饭是热的、量刚好、不用欠谁人情，就算办妥了。' },
      { dim: '结果', title: '结果', q: '最后实际结果怎样？和预期差在哪？', exampleA: '打到了半份，座位靠门有点吵，但总比回家凑合强。' }
    ]
  },
  functional: {
    name: '2 功能性任务和价值',
    subtitle: '硬性要求、不能妥协项、失败代价、当前替代方案与它不够好的地方',
    cards: [
      { dim: '硬性要求', title: '硬性要求', q: '时间、成本、准确、交付、沟通上，哪些是硬杠杠？', exampleA: '半小时内吃上、不超 15 块、清淡少盐，这三条不能破。' },
      { dim: '不能妥协项', title: '不能妥协项', q: '哪一条你绝不让步？', exampleA: '不能让别人替我决定吃什么，也不想占便宜。' },
      { dim: '失败代价', title: '失败代价', q: '真没办成，具体会损失什么、谁会受影响？', exampleA: '回家又煮一碗面，女儿知道了会念叨「妈你怎么又凑合」。' },
      { dim: '当前替代方案', title: '当前替代方案', q: '现在不用这个方案时，你实际拿什么顶着？', exampleA: '自己开火煮面，或者等周末女儿带菜过来。' },
      { dim: '替代方案哪里不够好', title: '替代方案哪里不够好', q: '这个老办法最让你不满意的点是什么？', exampleA: '一个人懒得开火，剩菜不好处理，吃来吃去就那两样。' }
    ]
  },
  social: {
    name: '3 社会情感任务和人设',
    subtitle: '关键观众、希望被看成 / 不想被看成、展示隐藏行为与最怕的评价',
    cards: [
      { dim: '关键观众', title: '关键观众', q: '这件事里，谁会看到结果、谁的评价最要紧？', exampleA: '窗口工作人员、同楼的老姐妹，还有在深圳的女儿。' },
      { dim: '希望被看成', title: '希望被看成', q: '你希望他们觉得你是个怎样的人？', exampleA: '能自己把日子安排明白、不用人操心的老人。' },
      { dim: '不想被看成', title: '不想被看成', q: '你最不想被贴哪个标签？', exampleA: '不想被当成「需要照顾、没儿女管」的人。' },
      { dim: '展示/汇报/隐藏行为', title: '展示/汇报/隐藏行为', q: '对外你怎么说、哪些犹豫会藏起来？', exampleA: '跟女儿只说「楼下吃得挺好」，不问规则时的局促不说。' },
      { dim: '最担心谁的评价', title: '最担心谁的评价', q: '最怕谁说哪一句话？', exampleA: '最怕女儿说「妈你别省了，我给你订外卖」，听着像我不行。' }
    ]
  },
  emotional: {
    name: '4 个人情感任务和身份',
    subtitle: '这件事对个人意味着什么、追求的情感价值、失控瞬间与身份底线',
    cards: [
      { dim: '这件事对个人意味着', title: '这件事对个人意味着', q: '这件事办得好不好，对你个人意味着什么？', exampleA: '意味着我还能自己拿主意，日子没被年纪推着走。' },
      { dim: '追求的情感价值', title: '追求的情感价值', q: '你图的是自由、可控、安全、成就，还是更像自己？', exampleA: '图的是可控和体面，不用谁特别照顾我。' },
      { dim: '失控或被束缚的瞬间', title: '失控或被束缚的瞬间', q: '哪一刻你觉得被安排、被限制、身不由己？', exampleA: '窗口贴出「75 岁以上优先」那会儿，我一下被归到那一类了。' },
      { dim: '想维持的身份', title: '想维持的身份', q: '你最想守住的是哪个身份？', exampleA: '「我自己能行」这个身份，比省事更要紧。' },
      { dim: '做不好最不能接受', title: '做不好最不能接受', q: '如果搞砸了，最不能接受的是什么？', exampleA: '最不能接受被人当成需要被安排的对象。' }
    ]
  },
  constraints: {
    name: '5 约束与权衡',
    subtitle: '主要约束、为什么选现在方案、放弃了什么、什么条件会换',
    cards: [
      { dim: '主要约束', title: '主要约束', q: '时间、预算、权限、规则、他人配合上，卡你的是什么？', exampleA: '腿脚走不快、午饭点集中，中午 11 点半后就排队。' },
      { dim: '为什么选现在方案', title: '为什么选现在方案', q: '为什么一直用现在这个办法，而不是换一个？', exampleA: '自己煮最熟、不用开口求人，短期最稳。' },
      { dim: '放弃了什么', title: '放弃了什么', q: '为了守住这条线，你主动放弃了什么？', exampleA: '放弃了更省事的配送，也不让女儿替我订。' },
      { dim: '什么条件会换方案', title: '什么条件会换方案', q: '要满足什么条件，你才愿意换一种做法？', exampleA: '能先试一次、不登记「特殊照顾」、随时能退，我就试。' }
    ]
  }
};

/** 按字段生成第一人称 JTBD 探索回答，全部取自虚拟人已设定内容 */
function buildLocalJTBDAnswer(card, vh, input, ctx) {
  const j = buildJTBD(vh);
  // 使用者在 Step 4 填写的场景/行动覆盖虚拟人初始设定，真正做到「基于输入结合虚拟人」
  if (ctx && isJTBDContextComplete(ctx)) {
    const c = ctx;
    const ctxMap = {
      '当时最想达成': `我想${c.goal}`,
      '行动链': c.chain,
      '最卡的一步': `最卡在${c.stuck}`,
      '完成标准': `算办妥的标准是${c.done}`,
      '结果': c.result ? `结果是${c.result}` : ''
    };
    const ck = String(card?.dim || card?.title || '').trim();
    if (ctxMap[ck]) return ctxMap[ck];
  }
  const f = j.functional, s = j.social, e = j.emotional, c = j.constraints;
  const fc = vh?.fourCards || [];
  const map = {
    '情境': fc[0] || j.situation.join('，'),
    '当时最想达成': fc[1] || `我想${f.goal}`,
    '行动链': fc[2] || f.actionChain,
    '最卡的一步': fc[3] || `我最卡在${f.stuck}`,
    '完成标准': `我算办妥的标准是${f.done}`,
    '结果': `最后的结果是${j.situation[3] || f.actionChain}`,
    '硬性要求': `我的硬性要求是${f.hardRequirements}`,
    '不能妥协项': `${f.nonNegotiable}，这条我不让`,
    '失败代价': `真没办好，${f.failureCost}`,
    '当前替代方案': `我现在用${f.workaround}顶着`,
    '替代方案哪里不够好': `可它${f.workaroundGap}`,
    '关键观众': `会看到的是${s.audience}`,
    '希望被看成': fc[6] || `我希望被看成${s.wantToBeSeenAs}`,
    '不想被看成': fc[7] || `我不想被看成${s.dontWantToBeSeenAs}`,
    '展示/汇报/隐藏行为': `对外我${s.displayBehavior}`,
    '最担心谁的评价': `我最担心${s.fearEvaluation}`,
    '这件事对个人意味着': fc[8] || e.meaning,
    '追求的情感价值': `我图的是${e.value}`,
    '失控或被束缚的瞬间': `${e.lossOfControl}那一下最失控`,
    '想维持的身份': `我想守住「${e.identity}」`,
    '做不好最不能接受': fc[9] || e.unacceptable,
    '主要约束': `卡我的是${c.main}`,
    '为什么选现在方案': `选现在这个是因为${c.whyCurrent}`,
    '放弃了什么': `我放弃了${c.gaveUp}`,
    '什么条件会换方案': `要是${c.switchCondition}，我就换`
  };
  const key = String(card?.dim || card?.title || '').trim();
  const hit = Object.keys(map).find(k => key === k || key.includes(k) || k.includes(key));
  return hit ? map[hit] : j.statement;
}

/** 汇总 Step 4 探索证据为 JTBD；未答字段回落到虚拟人设定 */
function buildLocalJTBD(vh, input, jtbdAnswers) {
  const base = buildJTBD(vh);
  const pick = (dim) => {
    for (const arr of Object.values(jtbdAnswers || {})) {
      for (const a of arr || []) {
        if (a?.answer?.trim() && String(a.card?.dim || '').trim() === dim) {
          return a.answer.trim().split(/[。\n]/)[0].slice(0, 80);
        }
      }
    }
    return '';
  };
  const set = (obj, key, dim) => { const v = pick(dim); if (v) obj[key] = v; };
  const out = JSON.parse(JSON.stringify(base));
  const who = vh?.portrait?.name || (vh?.name || '').replace(/（.*?）/g, '').trim() || '这位用户';
  const goal = pick('当时最想达成') || base.functional.goal || '完成这件事';
  const meaning = (pick('这件事对个人意味着') || base.emotional.meaning || '达成想要的结果')
    .replace(/^(还能不能|能不能|是否)/, '能').replace(/[。；]+$/, '');
  out.statement = `作为${who}，当${base.situation.slice(0, 2).join('、') || '遇到该场景'}，${base.situation[2] || '触发任务'}时，我想${goal}，以便${meaning}。`;
  set(out.functional, 'goal', '当时最想达成');
  set(out.functional, 'actionChain', '行动链');
  set(out.functional, 'stuck', '最卡的一步');
  set(out.functional, 'done', '完成标准');
  set(out.functional, 'hardRequirements', '硬性要求');
  set(out.functional, 'nonNegotiable', '不能妥协项');
  set(out.functional, 'failureCost', '失败代价');
  set(out.functional, 'workaround', '当前替代方案');
  set(out.functional, 'workaroundGap', '替代方案哪里不够好');
  set(out.social, 'audience', '关键观众');
  set(out.social, 'wantToBeSeenAs', '希望被看成');
  set(out.social, 'dontWantToBeSeenAs', '不想被看成');
  set(out.social, 'displayBehavior', '展示/汇报/隐藏行为');
  set(out.social, 'fearEvaluation', '最担心谁的评价');
  set(out.emotional, 'meaning', '这件事对个人意味着');
  set(out.emotional, 'value', '追求的情感价值');
  set(out.emotional, 'lossOfControl', '失控或被束缚的瞬间');
  set(out.emotional, 'identity', '想维持的身份');
  set(out.emotional, 'unacceptable', '做不好最不能接受');
  set(out.constraints, 'main', '主要约束');
  set(out.constraints, 'whyCurrent', '为什么选现在方案');
  set(out.constraints, 'gaveUp', '放弃了什么');
  set(out.constraints, 'switchCondition', '什么条件会换方案');
  return out;
}

/** 兼容解析 AI 汇总的 JTBD：JSON / 围栏 / Markdown 分节 */
function parseAIJTBD(text) {
  const clean = stripCodeFence(String(text || ''));
  if (!clean) return null;
  try {
    const o = JSON.parse(clean);
    if (o && (o.statement || o.functional || o['Job Statement'])) return normalizeJTBDObject(o);
  } catch (_) {}
  const sec = (title) => {
    const re = new RegExp(`(?:^|\\n)#{0,3}\\s*(?:${title})[^\\n]*\\n([\\s\\S]*?)(?=\\n#{1,3}\\s|$)`, 'i');
    const m = clean.match(re);
    return m ? m[1].trim() : '';
  };
  const jobLine = sec('Job Statement|Job Story|待完成任务');
  const kv = (block) => {
    const obj = {};
    block.split('\n').forEach(l => {
      const m = l.match(/^\s*[-*·]?\s*([^：:]{1,20})[：:]\s*(.+)$/);
      if (m) obj[m[1].trim()] = m[2].trim();
    });
    return obj;
  };
  const obj = {
    statement: jobLine.split('\n').find(l => l.trim()) || '',
    situation: sec('情境|Situation').split('\n').map(l => l.replace(/^\s*[-*·]\s*/, '').trim()).filter(Boolean),
    functional: kv(sec('功能性任务|Functional')),
    social: kv(sec('社会情感任务|Social')),
    emotional: kv(sec('个人情感任务|Emotional')),
    constraints: kv(sec('约束与权衡|Constraints'))
  };
  return obj.statement || Object.keys(obj.functional).length ? normalizeJTBDObject(obj) : null;
}
function normalizeJTBDObject(o) {
  return {
    statement: o.statement || o['Job Statement'] || '',
    situation: Array.isArray(o.situation) ? o.situation : [],
    functional: o.functional || {},
    social: o.social || {},
    emotional: o.emotional || {},
    constraints: o.constraints || {}
  };
}
function jtbdToMarkdown(j) {
  if (!j) return '';
  const lines = [`# JTBD · ${j.statement || '待完成任务'}`, '', '## Job Statement', j.statement || '', ''];
  if ((j.situation || []).length) { lines.push('## 情境'); j.situation.forEach(s => lines.push('- ' + s)); lines.push(''); }
  const groups = [['功能性任务 · Functional', j.functional], ['社会情感任务 · Social', j.social], ['个人情感任务 · Emotional', j.emotional], ['约束与权衡', j.constraints]];
  groups.forEach(([title, obj]) => {
    const entries = Object.entries(obj || {}).filter(([, v]) => v && typeof v === 'string');
    if (!entries.length) return;
    lines.push('## ' + title);
    entries.forEach(([k, v]) => lines.push(`- ${k}：${v}`));
    lines.push('');
  });
  return lines.join('\n').trim();
}

// ─────────────────────────────────────────────
// 六、Step 4 前置：JTBD 情境与行动输入（先填，再问 JTBD 卡）
// ─────────────────────────────────────────────
const JTBD_CONTEXT_FIELDS = [
  {
    group: '1. 场景与挑战', key: 'situation',
    fields: [
      { key: 'time', label: '时间', ph: '例如：上周三中午 11:40' },
      { key: 'place', label: '地点', ph: '例如：小区北门助餐点' },
      { key: 'topic', label: '主题', ph: '例如：社区老年助餐服务' },
      { key: 'trigger', label: '触发事件', ph: '例如：老陈说一个人做饭不如去打一份' },
      { key: 'challenge', label: '挑战 / 问题', ph: '例如：怕排队被催、怕被问孩子不管你' },
      { key: 'event', label: '最近一次具体事件', ph: '例如：站了5分钟只打半份青菜米饭，没打汤' }
    ]
  },
  {
    group: '2. 用户任务和行动', key: 'action',
    fields: [
      { key: 'goal', label: '当时最想达成', ph: '例如：不求人、吃顿热乎量刚好的饭' },
      { key: 'chain', label: '行动链（先……再……最后……）', ph: '例如：先看价目 → 再问半份 → 最后上楼热' },
      { key: 'stuck', label: '最卡的一步', ph: '例如：开口说「只要半份」' },
      { key: 'done', label: '完成标准', ph: '例如：热乎、不剩、没被特殊关照' },
      { key: 'result', label: '结果', ph: '例如：没打汤，便签记下周二人少' }
    ]
  }
];
const JTBD_CONTEXT_REQUIRED = ['time', 'place', 'trigger', 'challenge', 'event', 'goal', 'chain', 'stuck', 'done'];

/** 用 Step 1 虚拟人的 1、2 模块预填 JTBD 情境，使用者可改 */
function buildJTBDContextFromVH(vh, vhInput) {
  const m = vh?.modules || {};
  const g = (id, f) => m?.[id]?.[f] || '';
  return {
    time: g('1', '时间'), place: g('1', '地点'), topic: g('1', '主题') || vhInput?.topic || '',
    trigger: g('1', '触发事件'), challenge: g('1', '挑战/问题'), event: g('1', '最近一次具体事件'),
    goal: g('2', '当时最想达成'), chain: g('2', '行动链'), stuck: g('2', '最卡的一步'),
    done: g('2', '完成标准'), result: g('2', '结果')
  };
}
function isJTBDContextComplete(ctx) {
  return JTBD_CONTEXT_REQUIRED.every(k => String(ctx?.[k] || '').trim().length > 0);
}
function jtbdContextToText(ctx) {
  if (!ctx) return '';
  return JTBD_CONTEXT_FIELDS.map(g =>
    `【${g.group}】\n` + g.fields.map(f => `- ${f.label}：${ctx[f.key] || '（未填）'}`).join('\n')
  ).join('\n');
}

/** 真实感 Persona 卡片数据：Bio + 4 条关键事实 + 目标/挫败/行为/决策，短句可直出 PPT */
function clip(s, n = 46) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n).replace(/[，、；：,;:]+$/, '') + '…' : t;
}
function bullets(text, max = 3, n = 44) {
  return String(text || '').split(/[\n；;。]+/).map(s => clip(s, n)).filter(Boolean).slice(0, max);
}
function buildPersonaCard(persona, vh, photo) {
  const p = persona || {}, v = vh?.portrait || {};
  const g = (id, f) => vh?.modules?.[id]?.[f] || '';
  const name = p.name || v.name || (vh?.name || '未命名用户').replace(/（.*?）/g, '').trim();
  const age = v.age || (String(vh?.name || '').match(/\d{1,3}岁/)?.[0] || '');
  const role = v.occupation || clip(p.basic, 24);
  const city = v.city || '';
  const facts = [
    age && `年龄：${age}`,
    city && `城市：${city}`,
    role && `身份：${clip(role, 26)}`,
    g('4', '关键观众') && `关键关系：${clip(g('4', '关键观众'), 24)}`,
    g('6', '主要约束') && `约束：${clip(g('6', '主要约束'), 24)}`
  ].filter(Boolean).slice(0, 4);
  const bio = clip(p.basic || [age, role, city].filter(Boolean).join(' · '), 60);
  return {
    name, age, role, city,
    roleLine: [age, role, city].filter(Boolean).join(' · '),
    quote: clip(p.quote || v.quote || '', 34),
    tagline: clip(p.tagline || v.oneLine || '', 46),
    bio,
    facts,
    goals: bullets([p.change, p.mind].filter(Boolean).join('；'), 3),
    frustrations: bullets([p.pain, g('3', '失败代价')].filter(Boolean).join('；'), 3),
    behaviors: bullets([p.act, p.scenario].filter(Boolean).join('；'), 3),
    decision: bullets(p.decision, 2),
    opportunities: bullets(p.opportunities, 2),
    evidence: vh?.modules?.['8'] ? `事实：${clip(g('8', '事实'), 30)}｜推断：${clip(g('8', '推断'), 30)}｜置信度：${vh.confidence || '待验证'}` : '基于三类探索卡片汇总',
    photo: photo || vh?.photo || v.photo || ''
  };
}

/** JTBD 卡片数据：按四类任务整理为可上屏、可入 PPT 的短句 */
function buildJTBDCardData(j, vh, topic) {
  const p = vh?.portrait || {};
  const entries = obj => Object.entries(obj || {}).filter(([, v]) => v && typeof v === 'string')
    .map(([k, v]) => `${k}：${clip(v, 34)}`);
  return {
    name: p.name || (vh?.name || '虚拟用户').replace(/（.*?）/g, '').trim(),
    roleLine: [p.age, p.occupation, p.city].filter(Boolean).join(' · '),
    quote: clip(p.quote || '', 34),
    bio: clip(p.oneLine || '', 60),
    topic: topic || '',
    statement: clip(j?.statement || '', 96),
    situation: (j?.situation || []).map(s => clip(s, 36)).slice(0, 4),
    functional: entries(j?.functional).slice(0, 7),
    social: entries(j?.social).slice(0, 5),
    emotional: entries(j?.emotional).slice(0, 5),
    constraints: entries(j?.constraints).slice(0, 4),
    photo: vh?.photo || p.photo || ''
  };
}

/** 把全部设计资产压成一段 AI 上下文，供「随时问 TA」使用 */
function buildChatContext(state) {
  const vh = state?.virtualHuman;
  if (!vh) return '';
  const lines = [
    `【创新挑战主题】${state?.vhInput?.topic || ''}`,
    `【场景】${state?.vhInput?.scene || ''}`,
    `【挑战/问题】${state?.vhInput?.challenge || ''}`,
    `【虚拟人设计规范全文】\n${virtualHumanToMarkdown(vh)}`
  ];
  const ev = collectAnswersText(state?.answers);
  if (ev) lines.push(`【三类探索卡片的回答】\n${clip(ev, 2600)}`);
  if (state?.finalPersona) lines.push(`【已产出的 Persona】\n${clip(personaToMarkdown(state.finalPersona), 1400)}`);
  if (state?.jtbdContext && isJTBDContextComplete(state.jtbdContext)) lines.push(`【JTBD 情境与行动】\n${clip(jtbdContextToText(state.jtbdContext), 800)}`);
  const jev = collectAnswersText(state?.jtbdAnswers);
  if (jev) lines.push(`【JTBD 探索卡片的回答】\n${clip(jev, 2000)}`);
  if (state?.finalJTBD) lines.push(`【已产出的 JTBD】\n${clip(jtbdToMarkdown(state.finalJTBD), 1400)}`);
  return lines.join('\n\n');
}
function collectAnswersText(answers) {
  return Object.entries(answers || {}).map(([cat, arr]) =>
    `【${cat}】\n` + (arr || []).filter(a => a?.answer?.trim())
      .map(a => `Q：${a.card?.title || a.card?.q || ''}\nA：${a.answer.trim()}`).join('\n')
  ).filter(s => s.includes('A：')).join('\n');
}
const CHAT_SYSTEM_PROMPT = '你是「用户研究虚拟人」本人，不是助手、不是导师、不跳出角色。严格以第一人称、按已设定的姓名/身份/口吻回答提问，120 字以内，具体、口语化、不写抽象标签、不新增设定。回答要综合下方给定的创新主题、场景、虚拟人设计、三类探索回答、已产出的 Persona 与 JTBD；若上下文没有依据，直接说「我没遇到过/我不确定」，不要编造。';

/** 无 Key 时的本地上下文回应：关键字检索上述资产，绝不假装 AI */
function buildLocalChatAnswer(question, state) {
  const q = String(question || '').trim();
  const vh = state?.virtualHuman;
  if (!vh) return '尚未设计虚拟人，无法代 TA 回答。';
  const p = vh?.portrait || {}, g = (id, f) => vh?.modules?.[id]?.[f] || '';
  const pool = [
    ['主题|场景|挑战|发生|最近', g('1', '最近一次具体事件') || g('1', '触发事件')],
    ['目标|想|达成|成功', g('2', '当时最想达成') || g('2', '完成标准')],
    ['卡|难|障碍|问题|痛点', g('2', '最卡的一步') || g('3', '失败代价')],
    ['怎么做|行动|步骤|先|流程', g('2', '行动链')],
    ['替代|现在|办法|凑合', g('3', '当前替代方案') + '，但' + g('3', '替代方案哪里不够好')],
    ['谁|评价|别人|人设|看成', g('4', '关键观众') + '；我希望被看成' + g('4', '希望被看成') + '，不想被看成' + g('4', '不想被看成')],
    ['感受|身份|意味着|尊严|价值', g('5', '这件事对个人意味着') + '，我图的是' + g('5', '追求的情感价值')],
    ['约束|预算|时间|换方案|条件', g('6', '主要约束') + '；' + g('6', '什么条件会换方案')],
    ['金句|一句话|你是谁|介绍', `${p.name || ''}，${p.oneLine || ''}。「${p.quote || ''}」`],
    ['jtbd|工作|任务|job', state?.finalJTBD?.statement || ''],
    ['persona|画像', state?.finalPersona?.tagline || p.oneLine || '']
  ];
  for (const [re, ans] of pool) {
    if (new RegExp(re, 'i').test(q) && ans && !ans.includes('undefined')) return clip(ans, 130);
  }
  // 在探索回答中找关键词命中
  const all = [...Object.values(state?.answers || {}), ...Object.values(state?.jtbdAnswers || {})].flat();
  const hit = (all || []).find(a => {
    const t = String(a?.answer || '');
    return t.length > 8 && q.split(/[？?，,、\s]+/).some(tok => tok.length >= 2 && t.includes(tok));
  });
  if (hit) return clip(hit.answer, 130);
  return `我是${p.name || (vh.name || '').replace(/（.*?）/g, '')}。关于这个，我只能说：${p.oneLine || g('2', '当时最想达成')}。别的我没遇到过，别替我编。`;
}

/** 可存储、可迁移的项目包 */
function exportProjectBundle(state) {
  return {
    format: 'virtual-persona-studio', version: 1, exportedAt: new Date().toISOString(),
    topic: state?.vhInput?.topic || '', scene: state?.vhInput?.scene || '', challenge: state?.vhInput?.challenge || '',
    vhInput: state?.vhInput || {}, virtualHuman: state?.virtualHuman || null, vhSource: state?.vhSource || '',
    photo: state?.photo || '', answers: state?.answers || {}, finalPersona: state?.finalPersona || null,
    jtbdContext: state?.jtbdContext || {}, jtbdContextConfirmed: Boolean(state?.jtbdContextConfirmed),
    jtbdAnswers: state?.jtbdAnswers || {},
    finalJTBD: state?.finalJTBD || null, chat: state?.chat || [],
    cards: state?.cards || null, jtbdCards: state?.jtbdCards || null
  };
}
function validateProjectBundle(o) {
  return Boolean(o && o.format === 'virtual-persona-studio' && o.virtualHuman && o.virtualHuman.modules);
}

// ── AI 模型二选一：端点与模型名固定绑定，用户只需选模型 + 填 Key ──
const AI_PROVIDERS = {
  deepseek: { label: 'DeepSeek', endpoint: 'https://api.deepseek.com/v1/chat/completions', model: 'deepseek-chat' },
  openai:   { label: 'OpenAI',   endpoint: 'https://api.openai.com/v1/chat/completions',   model: 'gpt-4o-mini' }
};

/** 兼容旧配置（provider='compatible' / 空 endpoint），统一归一到两个固定模型 */
function normalizeAIConfig(c) {
  const src = c || {};
  let provider = src.provider;
  if (provider === 'compatible' || !AI_PROVIDERS[provider]) {
    provider = /deepseek/i.test((src.endpoint || '') + (src.model || '')) ? 'deepseek' : 'openai';
  }
  const p = AI_PROVIDERS[provider];
  return { enabled: Boolean(src.enabled), provider, apiKey: src.apiKey || '', model: p.model, endpoint: p.endpoint };
}

// 浏览器与 Node 双环境导出
if (typeof window !== 'undefined') Object.assign(window, {
  VH_SPEC_TEXT, VH_MODULES, EXPLORE_CARDS, PERSONA_SECTIONS,
  stripCodeFence, parseAIAnswerList, parseAIPersona, parseVirtualHuman,
  personaToMarkdown, virtualHumanToMarkdown, buildJTBD, checkFiveQuestions,
  checkVHQuality, VH_BANNED_PHRASES, buildLocalAnswer, buildLocalPersona,
  JTBD_EXPLORE_CARDS, buildLocalJTBDAnswer, buildLocalJTBD, parseAIJTBD, jtbdToMarkdown,
  AI_PROVIDERS, normalizeAIConfig,
  JTBD_CONTEXT_FIELDS, JTBD_CONTEXT_REQUIRED, buildJTBDContextFromVH, isJTBDContextComplete,
  jtbdContextToText, buildPersonaCard, buildJTBDCardData, CHAT_SYSTEM_PROMPT,
  buildChatContext, buildLocalChatAnswer, exportProjectBundle, validateProjectBundle
});
if (typeof module !== 'undefined' && module.exports) module.exports = {
  VH_SPEC_TEXT, VH_MODULES, EXPLORE_CARDS, PERSONA_SECTIONS,
  stripCodeFence, parseAIAnswerList, parseAIPersona, parseVirtualHuman,
  personaToMarkdown, virtualHumanToMarkdown, buildJTBD, checkFiveQuestions,
  checkVHQuality, VH_BANNED_PHRASES, buildLocalAnswer, buildLocalPersona,
  JTBD_EXPLORE_CARDS, buildLocalJTBDAnswer, buildLocalJTBD, parseAIJTBD, jtbdToMarkdown,
  AI_PROVIDERS, normalizeAIConfig,
  JTBD_CONTEXT_FIELDS, JTBD_CONTEXT_REQUIRED, buildJTBDContextFromVH, isJTBDContextComplete,
  jtbdContextToText, buildPersonaCard, buildJTBDCardData, CHAT_SYSTEM_PROMPT,
  buildChatContext, buildLocalChatAnswer, exportProjectBundle, validateProjectBundle
};
