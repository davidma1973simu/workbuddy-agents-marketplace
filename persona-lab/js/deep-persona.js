/**
 * Persona Lab · 单人深访与标准画像
 *
 * 流程：选定具体虚拟用户 → 三类探索卡片（访谈 VCS / 观察 / 体验）→ AI 汇总标准设计思维 Persona
 * 设计原则：
 *  1. 卡片题目可编辑、可增删（用户可替换成自己的 5-7 张问题卡），持久化到 localStorage
 *  2. 有 AI Key 走大模型；无 Key 或失败走本地模拟引擎，并明确标注「本地模拟 · 可编辑」，不伪造智能感
 *  3. 所有 AI 文本解析均带兼容路径（代码围栏 / JSON / 编号分行 / Markdown 分节）
 */

// ─────────────────────────────────────────────
// 一、默认探索卡片（每类 6 张，第 1 张附完整示例）
// 用户可直接编辑题目、增删卡片，改成自己的问题卡
// ─────────────────────────────────────────────
const DEFAULT_CARDS = {
  interview: {
    name: '1 询问 / 访谈',
    subtitle: '询问卡片 · 探索「所思所想」+ VCS（Vision 愿景 / Change 改变 / Support 支持）· 每张含 Show me? / Why? 追问',
    cards: [
      {
        dim: 'V · 愿景',
        title: '最好的感受和成功',
        q: '分享下你在…………方面的最好的感受和体验…？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？'],
        exampleQ: '分享下你在…………方面的最好的感受和体验…？（主题：社区老年助餐）',
        exampleA: '最舒坦的是上个月那次，楼下助餐点刚开，我头一回不用自己开火，坐下就有口热汤，还碰见两个老同事。我当时先问了怎么刷卡、会不会麻烦人，之后每天都顺路去，还带上了对门独居的老李。因为一个人做饭总凑合，有人一起吃、有人记着我，心里是踏实的，不是被施舍的那种踏实。'
      },
      {
        dim: 'C · 改变',
        title: '最想改变的一刻',
        q: '关于…………，你最想改变的一次经历是什么？当时发生了什么？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？']
      },
      {
        dim: 'C · 改变',
        title: '最卡住的时刻',
        q: '在…………上，哪一次让你觉得最难推进、最想放弃？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？']
      },
      {
        dim: 'S · 支持',
        title: '最有用的帮助',
        q: '谁或什么曾让你觉得「有人懂我、帮到点上了」？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？']
      },
      {
        dim: 'S · 边界',
        title: '最不想被怎样对待',
        q: '关于…………，别人哪种做法会让你想退后一步？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？']
      },
      {
        dim: 'V · 愿景',
        title: '期待中的理想状态',
        q: '如果…………的问题解决了，你会怎么形容那种状态？',
        followups: ['Show me? 展示下你是如何应对的？', 'Why? 你为什么有如此感受？']
      }
    ]
  },
  observe: {
    name: '2 观察',
    subtitle: '观察卡片 · 探索「所表所达」：人口学信息、喜恶、个性价值观与真实行为',
    cards: [
      {
        dim: 'TA 是谁',
        title: 'TA是谁？喜恶和个性',
        q: 'TA是谁？喜恶和个性',
        followups: ['用户的人口学信息；', '用户在主题上的喜好和厌恶；', '用户表达的个性，特点和价值观；'],
        exampleQ: 'TA是谁？喜恶和个性（主题：社区老年助餐）',
        exampleA: '周慧兰，68岁，退休语文教师，独居在深圳老小区，女儿在外地。喜欢热乎、干净、不用排长队，讨厌被当成「需要照顾的人」，也不爱占便宜；说话慢、客气，别人一客气她就赶紧回一句「不用不用」，但会认真把饭盒叠好带走。_values：自立、不给人添麻烦，愿意帮别人但不想被安排。'
      },
      {
        dim: '口头表达',
        title: 'TA 说起这件事时怎么说',
        q: 'TA 说起这件事时，最常说的话、语气和反复出现的词是什么？',
        followups: ['口头用词与语气；', '表达时的神态、停顿与肢体；', '说完后是否又补充或改口；']
      },
      {
        dim: '实际动作',
        title: 'TA 实际做了什么',
        q: '过去一周，TA 为这件事实际做了哪些动作、花了多少时间？',
        followups: ['真实动作与时间；', '与口头说法是否一致；', '回避、拖延或反复确认的痕迹；']
      },
      {
        dim: '关注点',
        title: 'TA 在意什么、忽略什么',
        q: 'TA 反复回头确认的是什么，又直接跳过了什么？',
        followups: ['反复确认的信息；', '直接跳过的环节；', '愿意额外花时间的事；']
      },
      {
        dim: '社交场合',
        title: 'TA 和谁一起、在什么场合',
        q: '谁在场、什么场合下，TA 的表现会明显不同？',
        followups: ['谁在场时更放松 / 更紧绷；', '谁会影响 TA 的判断；', '不同场合的行为差异；']
      },
      {
        dim: '环境痕迹',
        title: 'TA 留下的物品与痕迹',
        q: '手机、桌面、便签、日程里，哪些线索暴露了真实优先级？',
        followups: ['物品与记录线索；', '与口述不一致的地方；', '被反复使用或一直没动的东西；']
      }
    ]
  },
  experience: {
    name: '3 体验',
    subtitle: '体验卡片 · 探索「所思所想 × 所表所达」：任务挑战、关注重点、环境人员与当刻感受',
    cards: [
      {
        dim: '任务场景',
        title: 'TA在达成主题任务中面对的问题挑战、关注重点、所处环境、人员物品',
        q: 'TA在达成主题任务中面对的问题挑战、关注重点、所处环境、人员物品；',
        followups: ['用户的行为和目标，障碍，喜悦；', '任何令人惊奇的新发现；', '当时的情形，当时TA的感受；'],
        exampleQ: 'TA在达成主题任务中面对的问题挑战、关注重点、所处环境、人员物品（主题：社区老年助餐）',
        exampleA: '周三中午，助餐点门口排了七八个人，窗口写着「75岁以上优先」。她盯着价目表找有没有低盐套餐，手攥着布袋，先问工作人员「能不能只打半份」。障碍是怕排久了腿酸、怕被后面人催，也怕被问「怎么不让孩子订」。当时最留意的是座位有没有熟人和汤是不是热；新发现是角落有一张「可帮忙打饭」的小纸条，她没好意思用，但回去后记在了便签上。当时情形是嘈杂、有点局促，感受是「还行，再熟一点就好了」。'
      },
      {
        dim: '进入瞬间',
        title: '进入任务的第一分钟',
        q: '刚进入最典型的那个场景时，TA 的第一个念头和第一个动作是什么？',
        followups: ['当时的情形与感受；', '脑中冒出的第一个念头；', '下意识做的第一个动作；']
      },
      {
        dim: '障碍时刻',
        title: '遇到障碍的那一刻',
        q: '具体卡在哪一步？TA 怎么解释这个障碍，身体和情绪有什么反应？',
        followups: ['卡住的具体步骤；', 'TA 给自己的解释；', '情绪与身体反应；']
      },
      {
        dim: '关键取舍',
        title: '做出选择 / 取舍时',
        q: '面对哪两个选项，TA 实际选了哪个？那一刻什么在替 TA 做决定？',
        followups: ['面对的选项；', '实际选择；', '背后的决定因素；']
      },
      {
        dim: '惊喜发现',
        title: '出现惊喜或新发现时',
        q: '哪一刻出乎意料？TA 怎么回应，之后行为有没有变化？',
        followups: ['令人惊奇的新发现；', '当下回应；', '之后的行为变化；']
      },
      {
        dim: '事后回看',
        title: '任务结束后的回看',
        q: '当时的感受和事后复述有什么差别？最怕别人怎么误解自己？',
        followups: ['当时情形与感受；', '事后复述的变化；', '最容易被误解的点；']
      }
    ]
  }
};

const DEEP_STATE_KEY = 'persona_lab_deep_state_v1';
const DEEP_CARDS_KEY = 'persona_lab_deep_cards_v1';

// ─────────────────────────────────────────────
// 二、纯工具函数（可在 Node 中独立测试）
// ─────────────────────────────────────────────

/** 去掉 markdown 代码围栏，兼容 ```json ... ``` 包裹 */
function stripCodeFence(text) {
  if (!text) return '';
  return String(text).replace(/^[\s\S]*?```(?:json)?\s*/i, '').replace(/\s*```[\s\S]*$/, '').trim();
}

/**
 * 兼容解析 AI 返回的卡片回答列表
 * 支持：JSON 数组 / {answers:[]} / 代码围栏 / 编号分行 / 空行分段
 * @param {string} text AI 原始文本
 * @param {number} expected 期望条数
 * @returns {string[]}
 */
function parseAIAnswerList(text, expected) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const clean = stripCodeFence(raw);

  // 路径 1：JSON 数组或含 answers 字段的对象
  try {
    const parsed = JSON.parse(clean);
    if (Array.isArray(parsed)) return parsed.map(x => typeof x === 'string' ? x : (x?.answer || x?.text || '')).filter(Boolean);
    if (Array.isArray(parsed.answers)) return parsed.answers.map(x => typeof x === 'string' ? x : (x?.answer || x?.text || '')).filter(Boolean);
  } catch (_) { /* 继续兼容路径 */ }

  // 路径 2：从文本中截取第一个 [...] 再试 JSON
  const arrMatch = clean.match(/\[[\s\S]*\]/);
  if (arrMatch) {
    try {
      const arr = JSON.parse(arrMatch[0]);
      if (Array.isArray(arr)) return arr.map(x => typeof x === 'string' ? x : (x?.answer || x?.text || '')).filter(Boolean);
    } catch (_) { /* 继续 */ }
  }

  // 路径 3：编号分行（1. xxx / ① xxx / - xxx）
  const lines = clean.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const numbered = lines.map(l => l.replace(/^(?:\d+[.、)）]|[-*•]|①|②|③|④|⑤|⑥|⑦)\s*/, ''))
    .filter(l => l && !/^["'\[\]{},]+$/.test(l));
  if (numbered.length >= 2) {
    // 去掉可能的 "1. 回答：" 前缀
    return numbered.map(l => l.replace(/^(?:回答|答|answer)\s*[:：]\s*/i, '')).slice(0, expected || numbered.length);
  }

  // 路径 4：整段作为单条回答
  return [clean];
}

/**
 * 兼容解析 AI 汇总的标准 Persona
 * 支持：JSON 对象 / 代码围栏 / Markdown ## 分节文本
 * @returns {object|null}
 */
function parseAIPersona(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const clean = stripCodeFence(raw);

  // 路径 1：直接 JSON 对象
  try {
    const obj = JSON.parse(clean);
    if (obj && typeof obj === 'object') return obj;
  } catch (_) { /* 继续 */ }

  // 路径 2：截取第一个 {...}
  const objMatch = clean.match(/\{[\s\S]*\}/);
  if (objMatch) {
    try {
      const obj = JSON.parse(objMatch[0]);
      if (obj && typeof obj === 'object') return obj;
    } catch (_) { /* 继续 */ }
  }

  // 路径 3：Markdown 分节 → 按标题映射到标准字段
  const sections = {};
  let current = '';
  clean.split(/\r?\n/).forEach(line => {
    const h = line.match(/^#{1,4}\s*(.+)$/);
    if (h) { current = h[1].trim(); sections[current] = []; }
    else if (current && line.trim()) sections[current].push(line.trim());
  });
  const find = (keys) => {
    for (const k of Object.keys(sections)) {
      if (keys.some(x => k.includes(x))) return sections[k].join('\n');
    }
    return '';
  };
  const persona = {
    name: find(['姓名', '名称', '基本身份']) || '',
    tagline: find(['一句话', '标签', '画像定位']) || '',
    basic: find(['基本信息', '身份', '年龄', '职业']) || '',
    scenario: find(['典型场景', '一天', '使用场景']) || '',
    mind: find(['所思所想', '愿景', 'Vision', '动机']) || '',
    act: find(['所表所达', '实际行为', '口头表达']) || '',
    change: find(['期望改变', '改变', 'Change', '目标']) || '',
    support: find(['所需支持', '支持', 'Support']) || '',
    pain: find(['痛点', '挫折', '卡点']) || '',
    decision: find(['决策', '信息渠道', '影响因素']) || '',
    quote: find(['金句', 'Quote', '原话']) || '',
    opportunities: find(['机会点', '设计启示', 'HMW']) || ''
  };
  return Object.values(persona).some(Boolean) ? persona : null;
}

/** 基础描述对象 → 可读的短句，供本地模拟引擎复用 */
function userBrief(u) {
  if (!u) return '';
  return [u.occupation, u.age, u.city].filter(Boolean).join(' · ');
}

/**
 * 本地模拟引擎：基于用户基础描述 + 卡片维度生成第一人称回答
 * 明确是模拟，不是 AI；用户可任意编辑
 */
function buildLocalAnswer(card, user, topic) {
  const u = user || {};
  const t = topic || '这个主题';
  const name = u.name || '我';
  const occ = u.occupation || '普通人';
  const goal = u.explicitGoal || '把眼前的事处理妥当';
  const need = u.hiddenNeed || '不想给别人添麻烦，也不想被当成需要被照顾的人';
  const pain = u.corePain || '总觉得卡在半路，往前走一步心里没底';
  const life = u.lifestyle || '日子过得规律，但有些事一直没真正顺下来';
  const pers = u.personality || '谨慎、要强';
  const q = String(card?.q || '');
  const title = String(card?.title || '');
  const dim = String(card?.dim || '');
  const probe = `${dim} ${title} ${q}`;

  // 按卡片维度/标题选择回答骨架（不编造具体数字，只重组用户已给的事实；覆盖 Show me? / Why?）
  if (/最好|成功|V ·|愿景/.test(probe)) {
    return `最舒服的一次是${t}里终于不用反复琢磨、也不用求人：${goal}。Show me：我先把步骤问清楚、自己试了一遍，后来就按自己的节奏固定下来。Why：${need}，能自己拿主意的时候，心里才真的踏实。`;
  }
  if (/理想状态|期待中/.test(probe)) {
    return `如果${t}不再别扭，我想过的就是${goal}，不用每天为它分神。Show me：我会把它排进原来的日常里，不额外折腾。Why：${need}，我不想要被安排好的「照顾」，想要的是如常。`;
  }
  if (/最想改变|C ·|改变/.test(probe)) {
    return `最想改的是「一到要开口就先犹豫」。Show me：那次我先自己扛着，事后才想找人问。Why：${pain}，加上我这个人${pers}，怕一开口就被当成需要帮忙的人。`;
  }
  if (/最卡住|卡住|难推进/.test(probe)) {
    return `卡在要迈出第一步的那一下：${pain}。Show me：我先放着没动，隔两天又回头看了一眼。Why：${pers}，宁可慢一点，也不想仓促做错。`;
  }
  if (/最有用|帮助|S · 支持/.test(probe)) {
    return `有用的是把话讲明白、又不替我决定的人。Show me：有人陪我走了一回，之后就让我自己来。Why：${need}，被尊重比被照顾更要紧。`;
  }
  if (/不想被|边界|S · 边界/.test(probe)) {
    return `别一上来就教我该怎么做，也别把我当成「需要被解决的人」。Show me：遇到这种好意我会先道谢，然后按自己的方式做。Why：${need}，被推着走会让我本能退后。`;
  }
  if (/TA是谁|喜恶|个性|人口学/.test(probe)) {
    return `我是${name || '一位普通用户'}，${occ}${u.age ? '，' + u.age : ''}。${life}。喜欢省心、热乎、不折腾，厌恶被当成负担；${pers}。${need}。`;
  }
  if (/口头|挂在嘴边|怎么说|用词/.test(probe)) {
    return `我嘴上多半说「还行吧、凑合一下」，说完会停半秒。${pain}，但不想让人看出我其实在意。`;
  }
  if (/实际做|过去一周|真实动作/.test(probe)) {
    return `真做了的其实不多：${life}。要迈出那一步时，我多半先观察、先问问，再看要不要动。`;
  }
  if (/在意什么|忽略|关注点|反复确认/.test(probe)) {
    return `我会反复确认「会不会麻烦人、能不能自己来」，常常直接跳过那些看起来像优待的选项。${goal}才是我真正在意的。`;
  }
  if (/和谁一起|什么场合|社交/.test(probe)) {
    return `有不熟的人在场时我会更客气、更少提需求；跟熟人或同处境的人在一起才放松。谁替我做主，我就会下意识收回来。`;
  }
  if (/物品|痕迹|环境线索|桌面|手机/.test(probe)) {
    return `手机里存着几个没点开的链接、备忘录里记了两条没落实的事。没人看见，但那是我真实在意的痕迹。`;
  }
  if (/任务场景|问题挑战|所处环境|人员物品/.test(probe)) {
    return `面对${t}时，挑战是${pain}；我最留意的是有没有熟悉的人、步骤清不清楚、东西顺不顺手。当时情形有点局促，感受是「还行，再熟一点就好了」。`;
  }
  if (/第一分钟|进入瞬间|第一个念头/.test(probe)) {
    return `刚进去时第一个念头是「别出错、别麻烦人」，下意识先找熟悉的做法或问一句规则。${goal}，身体会先紧一下。`;
  }
  if (/障碍|卡在哪一步/.test(probe)) {
    return `卡在要开口确认的那一步：${pain}。我给自己的解释是「再等等看」，其实心里有点泄气，话会变少。`;
  }
  if (/取舍|选择|两个选项/.test(probe)) {
    return `我会选更稳妥、不用一下子改太多的那个。${goal}是要的，但不想为它把现在这点秩序打乱。`;
  }
  if (/惊喜|新发现|出乎意料/.test(probe)) {
    return `意外发现原来可以自己先试一步，不用等人安排。我当下没立刻用，但回去记下来了，下回可能会试。`;
  }
  if (/事后回看|结束后的回看|误解/.test(probe)) {
    return `当时觉得有点局促，事后说起来会轻描淡写一句「还行」。最怕被误解成「我不在乎」或「我懒」，其实${need}。`;
  }
  // 兜底
  return `以我一个${occ}的处境来看，${life}。${pain}。所以面对${t}，我更在意的是${need}。`;
}

/** 标准设计思维 Persona 的字段定义（用于 AI prompt 与本地汇总） */
const PERSONA_SECTIONS = [
  { key: 'name',          label: '姓名',           hint: '具体、有生活感的中文姓名' },
  { key: 'tagline',       label: '一句话画像',     hint: '用一句话概括这位用户的处境与心态' },
  { key: 'basic',         label: '基本信息',       hint: '年龄、职业/身份、城市、家庭与生活背景' },
  { key: 'scenario',      label: '典型场景与一天', hint: '围绕主题的真实使用/发生场景，具体到时间、地点、动作' },
  { key: 'mind',          label: '所思所想',       hint: '内在动机、价值观、愿景 Vision、隐性需求' },
  { key: 'act',           label: '所表所达',       hint: '口头表达、实际行为、言行落差、回避动作' },
  { key: 'change',        label: '期望改变 Change',hint: '想改变什么、触发点、显性目标' },
  { key: 'support',       label: '所需支持 Support',hint: '真正有用的支持、可接受的方式、明确边界' },
  { key: 'pain',          label: '痛点与挫折',     hint: '核心卡点、挫败时刻、情绪反应' },
  { key: 'decision',      label: '决策与信息渠道', hint: '怎么选、信谁、从哪里获取信息' },
  { key: 'quote',         label: '金句 Quote',     hint: '第一人称原话，15-25 字，能代表他的态度' },
  { key: 'opportunities', label: '设计机会点',     hint: '基于以上证据给出 2-3 条 HMW / 产品启示' }
];

/** 本地汇总：从已回答卡片中提取证据，拼装标准 Persona（非 AI） */
function buildLocalSummary(user, topic, allAnswers) {
  const u = user || {};
  const pick = (cat, re) => {
    const arr = allAnswers?.[cat] || [];
    return arr.filter(a => a && a.answer && (!re || re.test([a.card?.dim, a.card?.title, a.card?.q].filter(Boolean).join(' '))))
      .map(a => a.answer.trim());
  };
  const join = (arr) => arr.join('\n').trim();
  const iv = pick('interview'), ob = pick('observe'), ex = pick('experience');

  return {
    name: u.name || '未命名用户',
    tagline: `${userBrief(u) || '一位具体用户'} · 围绕「${topic || '项目主题'}」的真实处境`,
    basic: [userBrief(u), u.lifestyle].filter(Boolean).join('\n'),
    scenario: join(ex.slice(0, 1)) || join(ex) || u.lifestyle || '',
    mind: [u.hiddenNeed, join(pick('interview', /V ·|愿景|理想|最好/))].filter(Boolean).join('\n'),
    act: join([...pick('observe', /口头|实际|关注/), ...pick('experience', /进入|障碍/)].filter(Boolean)) || u.lifestyle || '',
    change: [u.explicitGoal, join(pick('interview', /C ·|改变|卡住/))].filter(Boolean).join('\n'),
    support: join(pick('interview', /S ·|帮助|不想被/)) || '希望得到具体、不越界、允许自己拿主意的帮助。',
    pain: [u.corePain, join(pick('experience', /障碍|取舍/))].filter(Boolean).join('\n'),
    decision: join(pick('experience', /取舍|回看/)) || `倾向${u.personality || '谨慎'}地做判断，更信任具体可验证的信息。`,
    quote: u.quote || '别替我决定，帮我把这一步走稳就行。',
    opportunities: [
      `降低「${u.corePain || topic || '核心卡点'}」的第一步门槛，先让用户可以自己试一次`,
      '提供清楚、不催促的说明与退出空间，减少被安排感',
      '把支持做成可选择的模块，让用户保留掌控权'
    ].join('\n'),
    _source: 'local'
  };
}

/** 将标准 Persona 对象渲染为 Markdown */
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

// ─────────────────────────────────────────────
// 三、状态管理
// ─────────────────────────────────────────────
let state = { topic: '', user: null, source: '', answers: {}, finalPersona: null, finalSource: '' };
let cards = loadCards();
let currentCat = 'interview';
let currentStep = 1;

function loadCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(DEEP_CARDS_KEY) || 'null');
    if (saved && saved.interview && saved.observe && saved.experience) return saved;
  } catch (_) { /* 用默认卡片 */ }
  return JSON.parse(JSON.stringify(DEFAULT_CARDS));
}
function saveCards() { localStorage.setItem(DEEP_CARDS_KEY, JSON.stringify(cards)); }
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(DEEP_STATE_KEY) || 'null');
    if (s && typeof s === 'object') {
      state = { topic: '', user: null, source: '', answers: {}, finalPersona: null, finalSource: '', ...s };
    }
  } catch (_) { /* 忽略损坏状态 */ }
}
function saveState() {
  try { localStorage.setItem(DEEP_STATE_KEY, JSON.stringify(state)); } catch (_) { /* 配额满时忽略 */ }
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function toast(msg, type = '') {
  const wrap = document.getElementById('toast-wrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ─────────────────────────────────────────────
// 四、AI 调用（复用 storage.js 的 getAIConfig）
// ─────────────────────────────────────────────
async function callAI(systemPrompt, userPrompt, maxTokens = 2200) {
  const cfg = getAIConfig();
  if (!cfg.enabled || !cfg.apiKey) throw new Error('未配置 AI Key');
  const endpoint = cfg.endpoint || 'https://api.openai.com/v1/chat/completions';
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model || 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
      temperature: 0.7,
      max_tokens: maxTokens
    })
  });
  if (!resp.ok) throw new Error(`API ${resp.status}`);
  const data = await resp.json();
  const text = data?.choices?.[0]?.message?.content || '';
  if (!text) throw new Error('AI 返回为空');
  return text;
}

function openAIConfig() {
  const cfg = getAIConfig();
  document.getElementById('ai-provider').value = cfg.provider || 'openai';
  document.getElementById('ai-apikey').value = cfg.apiKey || '';
  document.getElementById('ai-model').value = cfg.model || 'gpt-4o-mini';
  document.getElementById('ai-endpoint').value = cfg.endpoint || '';
  document.getElementById('ai-endpoint-row').style.display = cfg.provider === 'compatible' ? 'block' : 'none';
  document.getElementById('ai-modal').style.display = 'flex';
}
function closeAIConfig() { document.getElementById('ai-modal').style.display = 'none'; }
function saveAIConfigUI() {
  const cfg = {
    enabled: true,
    provider: document.getElementById('ai-provider').value,
    apiKey: document.getElementById('ai-apikey').value.trim(),
    model: document.getElementById('ai-model').value.trim() || 'gpt-4o-mini',
    endpoint: document.getElementById('ai-endpoint').value.trim()
  };
  if (!cfg.apiKey) { toast('请填写 API Key', 'error'); return; }
  saveAIConfig(cfg);
  closeAIConfig();
  toast('AI 配置已保存');
}

// ─────────────────────────────────────────────
// 五、Step 1 · 选用户 / 手动描述
// ─────────────────────────────────────────────
/** 从角色库（角色组 + 草稿 + 市场预置）收集所有可选角色 */
function collectLibraryPersonas() {
  const list = [];
  const push = (p, groupName) => {
    if (!p || !p.m1?.name) return;
    list.push({
      id: p.id || `${groupName}-${list.length}`,
      groupName,
      name: p.m1.name,
      age: p.m1.age || '',
      occupation: p.m1.occupation || '',
      city: p.m1.city || '',
      lifestyle: p.m2?.lifestyle || '',
      explicitGoal: p.m3?.explicitGoal || p.m2?.explicitGoal || '',
      hiddenNeed: p.m3?.hiddenNeed || p.m2?.hiddenNeed || '',
      corePain: p.m3?.corePain || p.m2?.corePain || '',
      emotionState: p.m3?.emotionState || '',
      personality: p.m4?.personality || '',
      quote: p.m4?.quote || ''
    });
  };
  try {
    (getAllGroups() || []).forEach(g => (g.personas || []).forEach(p => push(p, g.name || '角色组')));
    const d = loadDraft();
    if (d?.personas) d.personas.forEach(p => push(p, '最近生成'));
  } catch (_) { /* 无角色库时仅手动填写 */ }
  return list;
}

function renderPicker() {
  const lib = collectLibraryPersonas();
  const el = document.getElementById('persona-picker');
  if (!lib.length) {
    el.innerHTML = '<div class="muted" style="grid-column:1/-1;padding:14px;background:var(--bg3);border-radius:8px">角色库暂无角色。在下方填写基础描述即可开始，或先去「虚拟人市场」生成一批角色。</div>';
    return;
  }
  el.innerHTML = lib.map((u, i) => `
    <div class="pick-item ${state.source === 'library:' + u.id ? 'selected' : ''}" onclick="selectLibraryUser(${i})">
      <div class="pick-name">${escapeHtml(u.name)}</div>
      <div class="pick-meta">${escapeHtml(userBrief(u))}</div>
      <div class="pick-meta" style="margin-top:4px">${escapeHtml((u.corePain || '').slice(0, 36))}</div>
    </div>`).join('');
  window._deepLibrary = lib;
}

function selectLibraryUser(idx) {
  const u = window._deepLibrary?.[idx];
  if (!u) return;
  state.user = { ...u };
  state.source = 'library:' + u.id;
  fillUserForm(u);
  renderPicker();
  renderSelectedSummary();
  saveState();
  toast(`已选定 ${u.name}`);
}
function onManualEdit() {
  const u = readUserForm();
  state.user = u;
  state.source = 'manual';
  renderPicker();
  renderSelectedSummary();
  saveState();
}
function readUserForm() {
  const g = id => (document.getElementById(id)?.value || '').trim();
  return {
    name: g('f-name'), age: g('f-age'), occupation: g('f-occupation'), city: g('f-city'),
    lifestyle: g('f-lifestyle'), explicitGoal: g('f-goal'), hiddenNeed: g('f-need'),
    corePain: g('f-pain'), personality: g('f-personality'), quote: g('f-quote')
  };
}
function fillUserForm(u) {
  const map = { 'f-name':'name','f-age':'age','f-occupation':'occupation','f-city':'city',
    'f-lifestyle':'lifestyle','f-goal':'explicitGoal','f-need':'hiddenNeed',
    'f-pain':'corePain','f-personality':'personality','f-quote':'quote' };
  Object.entries(map).forEach(([id, key]) => { const el = document.getElementById(id); if (el) el.value = u?.[key] || ''; });
}
function renderSelectedSummary() {
  const el = document.getElementById('selected-summary');
  const u = state.user;
  if (!u || !u.name) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  el.innerHTML = `<strong>${escapeHtml(u.name)}</strong> · ${escapeHtml(userBrief(u) || '基础描述待补充')}` +
    (u.corePain ? `<br>核心痛点：${escapeHtml(u.corePain)}` : '');
}

// ─────────────────────────────────────────────
// 六、Step 2 · 三类探索卡片
// ─────────────────────────────────────────────
function ensureAnswerSlot(cat, idx) {
  if (!state.answers[cat]) state.answers[cat] = [];
  if (!state.answers[cat][idx]) state.answers[cat][idx] = { card: cards[cat].cards[idx], answer: '', source: '' };
  // 卡片题目改变时同步引用
  state.answers[cat][idx].card = cards[cat].cards[idx];
  return state.answers[cat][idx];
}

function switchCat(cat) {
  currentCat = cat;
  document.querySelectorAll('.cat-tab').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  renderCards();
}
function goStep(n) {
  if (n === 2 && (!state.user || !state.user.name)) {
    toast('请先选择一位虚拟用户，或填写基础描述', 'error');
    goStep(1);
    return;
  }
  if (n === 3) renderFinalPersona();
  currentStep = n;
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.getElementById('step-' + n).classList.add('active');
  document.querySelectorAll('.step').forEach(s => {
    const i = Number(s.dataset.step);
    s.classList.toggle('active', i === n);
    s.classList.toggle('done', i < n);
  });
  if (n === 2) renderCards();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderCards() {
  const cfg = cards[currentCat];
  document.getElementById('cat-desc').textContent = cfg.subtitle;
  document.getElementById('explore-who').textContent = state.user?.name || '未选定用户';
  document.getElementById('explore-topic').textContent = state.topic ? `· 主题：${state.topic}` : '· 未填写主题';

  const listEl = document.getElementById('cards-list');
  listEl.innerHTML = cfg.cards.map((c, i) => {
    const slot = ensureAnswerSlot(currentCat, i);
    const hasExample = Boolean(c.exampleQ && c.exampleA);
    return `
      <div class="qcard" data-cat="${currentCat}">
        <div class="qcard-head">
          <span class="qid">${String(i + 1).padStart(2, '0')}</span>
          <span class="qdim">${escapeHtml(c.dim || '探索')}</span>
          <span class="qhead-spacer"></span>
          <button class="q-edit" onclick="editCardQuestion(${i})">编辑题目</button>
          <button class="q-edit" onclick="removeCard(${i})">删除</button>
        </div>
        <div class="q-text" id="qtext-${i}">${escapeHtml(c.title || c.q)}</div>
        ${c.title && c.q !== c.title ? `<div style="font-size:13px;color:var(--text2);margin-bottom:8px">${escapeHtml(c.q)}</div>` : ''}
        ${(c.followups || []).length ? `<ul style="margin:0 0 10px 18px;font-size:12px;color:var(--text3)">${c.followups.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>` : ''}
        <textarea class="q-input" id="answer-${currentCat}-${i}" placeholder="让虚拟用户回答，或直接手填 / 修改…"
          oninput="onAnswerInput(${i}, this.value)">${escapeHtml(slot.answer)}</textarea>
        <div class="q-tools">
          <span class="q-status" id="status-${currentCat}-${i}">${slot.source ? escapeHtml(slot.source) : '未回答'}</span>
          <div class="actions" style="margin:0">
            ${hasExample ? `<button class="btn btn-sm" onclick="fillExample(${i})">填入示例回答</button>` : ''}
            <button class="btn btn-sm" onclick="generateOneAnswer(${i})">让虚拟用户回答</button>
          </div>
        </div>
        ${hasExample ? `<div class="example-box"><b>示例 · ${escapeHtml(c.dim)}</b><div class="ex-q">Q：${escapeHtml(c.exampleQ)}</div><div class="ex-a">A：${escapeHtml(c.exampleA)}</div></div>` : ''}
      </div>`;
  }).join('') + `
    <button class="btn" style="width:100%" onclick="addCard()">+ 添加一张问题卡（每类建议 5–7 张）</button>`;
  updateProgress();
  saveState();
}

function updateProgress() {
  let total = 0, done = 0;
  Object.keys(cards).forEach(cat => {
    cards[cat].cards.forEach((_, i) => { total++; if ((state.answers[cat]?.[i]?.answer || '').trim()) done++; });
  });
  document.getElementById('progress-fill').style.width = `${total ? Math.round(done / total * 100) : 0}%`;
  document.getElementById('progress-text').textContent = `已完成 ${done} / ${total} 张卡片 · 三类共 ${Object.values(cards).reduce((n, c) => n + c.cards.length, 0)} 张`;
}

function onAnswerInput(i, val) {
  const slot = ensureAnswerSlot(currentCat, i);
  slot.answer = val;
  slot.source = val ? '手填 · 已保存' : '';
  const st = document.getElementById(`status-${currentCat}-${i}`);
  if (st) st.textContent = slot.source || '未回答';
  updateProgress();
  saveState();
}
function fillExample(i) {
  const c = cards[currentCat].cards[i];
  const slot = ensureAnswerSlot(currentCat, i);
  slot.answer = c.exampleA;
  slot.source = '示例回答 · 可编辑';
  const el = document.getElementById(`answer-${currentCat}-${i}`);
  if (el) el.value = slot.answer;
  const st = document.getElementById(`status-${currentCat}-${i}`);
  if (st) st.textContent = slot.source;
  updateProgress();
  saveState();
}
function editCardQuestion(i) {
  const c = cards[currentCat].cards[i];
  const next = prompt('修改这张卡片的问题：', c.q);
  if (next === null || !next.trim()) return;
  c.q = next.trim();
  const slot = ensureAnswerSlot(currentCat, i);
  slot.card = { ...c };
  saveCards(); saveState(); renderCards();
}
function addCard() {
  const arr = cards[currentCat].cards;
  if (arr.length >= 10) { toast('单类最多 10 张卡片', 'error'); return; }
  const q = prompt('新问题卡片内容：');
  if (!q || !q.trim()) return;
  arr.push({ dim: '自定义', q: q.trim() });
  saveCards(); saveState(); renderCards();
}
function removeCard(i) {
  if (cards[currentCat].cards.length <= 1) { toast('至少保留 1 张卡片', 'error'); return; }
  if (!confirm('删除这张问题卡片？')) return;
  cards[currentCat].cards.splice(i, 1);
  state.answers[currentCat] = (state.answers[currentCat] || []).filter((_, idx) => idx !== i);
  // 后续卡片的答案索引前移一位
  for (let k = i; k < cards[currentCat].cards.length; k++) {
    const old = state.answers[currentCat][k + 1];
    if (old) state.answers[currentCat][k] = { ...old, card: cards[currentCat].cards[k] };
  }
  saveCards(); saveState(); renderCards();
}
function resetAnswers() {
  if (!confirm('清空全部 18 张（或当前设置数量）卡片的回答？')) return;
  state.answers = {};
  saveState();
  renderCards();
  toast('回答已清空');
}

/** 单张卡回答：优先 AI，失败回落本地模拟 */
async function generateOneAnswer(i) {
  const c = cards[currentCat].cards[i];
  const slot = ensureAnswerSlot(currentCat, i);
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '回答中…'; }
  try {
    const text = await callAI(
      '你是设计思维用户研究专家，正在扮演一位具体虚拟用户接受卡片访谈。严格用第一人称回答，贴合给定身份与处境，不写Explanation、不列点、不替用户拔高，60字以内，像真人说话。',
      `项目主题：${state.topic || '未指定'}\n虚拟用户基础描述：${JSON.stringify(state.user)}\n探索类别：${cards[currentCat].name}（${cards[currentCat].subtitle}）\n卡片维度：${c.dim}\n卡片主题：${c.title || ''}\n主问题：${c.q}\n追问要点：${(c.followups || []).join(' / ')}\n\n请直接输出这位虚拟用户的第一人称回答（涵盖主问题与追问，90字以内）：`,
      260
    );
    slot.answer = stripCodeFence(text).replace(/^["']|["']$/g, '').trim();
    slot.source = 'AI 生成 · 可编辑';
  } catch (e) {
    slot.answer = buildLocalAnswer(c, state.user, state.topic);
    slot.source = '本地模拟 · 可编辑（未配置或 AI 不可用）';
  }
  const el = document.getElementById(`answer-${currentCat}-${i}`);
  if (el) el.value = slot.answer;
  const st = document.getElementById(`status-${currentCat}-${i}`);
  if (st) st.textContent = slot.source;
  updateProgress(); saveState();
  if (btn) { btn.disabled = false; btn.textContent = '让虚拟用户回答'; }
}

/** 批量回答当前类别：一次 AI 调用生成整类回答，失败回落本地 */
async function generateCategoryAnswers(cat) {
  const arr = cards[cat].cards;
  const questions = arr.map((c, i) => `${i + 1}. [${c.dim}] ${c.title ? c.title + '｜' : ''}${c.q}${c.followups?.length ? '（追问：' + c.followups.join('；') + '）' : ''}`).join('\n');
  try {
    const text = await callAI(
      '你是设计思维用户研究专家，扮演一位具体虚拟用户回答一组探索卡片。严格按编号输出与问题数量一致的第一人称回答，每条60字以内，像真人说话，不写解释、不加标题。输出 JSON 字符串数组，例如 ["回答1","回答2"]。',
      `项目主题：${state.topic || '未指定'}\n虚拟用户基础描述：${JSON.stringify(state.user)}\n探索类别：${cards[cat].name}（${cards[cat].subtitle}）\n问题卡片：\n${questions}\n\n请按顺序输出 ${arr.length} 条回答：`,
      1400
    );
    const answers = parseAIAnswerList(text, arr.length);
    if (answers.length < arr.length) throw new Error('回答条数不足');
    arr.forEach((c, i) => {
      const slot = ensureAnswerSlot(cat, i);
      slot.answer = answers[i];
      slot.source = 'AI 生成 · 可编辑';
    });
    return 'ai';
  } catch (e) {
    arr.forEach((c, i) => {
      const slot = ensureAnswerSlot(cat, i);
      slot.answer = buildLocalAnswer(c, state.user, state.topic);
      slot.source = '本地模拟 · 可编辑（未配置或 AI 不可用）';
    });
    return 'local';
  }
}

async function generateAllAnswers() {
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
  const modes = [];
  for (const cat of ['interview', 'observe', 'experience']) {
    modes.push(await generateCategoryAnswers(cat));
  }
  renderCards();
  if (btn) { btn.disabled = false; btn.textContent = '让虚拟用户回答全部卡片'; }
  toast(modes.includes('ai') ? '三类卡片回答已生成（AI + 本地补充）' : '已用本地模拟引擎生成回答，可逐条编辑或配 AI 深化');
}

// ─────────────────────────────────────────────
// 七、Step 3 · AI 汇总标准设计思维 Persona
// ─────────────────────────────────────────────
/** 汇总所有已回答卡片，拼成证据文本 */
function collectEvidenceText() {
  return Object.keys(cards).map(cat => {
    const lines = (state.answers[cat] || [])
      .filter(a => a?.answer?.trim())
      .map((a, i) => `${i + 1}. [${a.card?.dim || '探索'}] ${a.card?.q}\n   回答：${a.answer.trim()}`);
    return `【${cards[cat].name} · ${cards[cat].subtitle}】\n${lines.join('\n') || '（暂无回答）'}`;
  }).join('\n\n');
}

async function renderFinalPersona(forceAI = false) {
  const out = document.getElementById('persona-output');
  const evidence = collectEvidenceText();
  if (!evidence.includes('回答：')) {
    out.innerHTML = '<div class="muted">还没有任何卡片回答。请先在「三类卡片探索」里让虚拟用户回答或手填内容。</div>';
    return;
  }
  out.innerHTML = '<div class="muted">正在汇总探索证据，生成标准用户画像…</div>';

  let persona = null;
  let source = 'local';
  try {
    if (!forceAI && state.finalPersona && state.finalSource) {
      persona = state.finalPersona;
      source = state.finalSource;
    } else {
      const fields = PERSONA_SECTIONS.map(s => `"${s.key}": "${s.label}—${s.hint}"`).join(',\n');
      const text = await callAI(
        '你是资深设计思维用户研究者。根据虚拟用户的基础描述、项目主题和三类探索卡片（访谈 VCS / 观察 / 体验）的回答，汇总产出一份标准设计思维 Persona。所有结论必须能追溯到卡片证据，禁止编造证据中没有的具体数字或经历。输出严格 JSON 对象，不要任何解释文字。',
        `项目主题：${state.topic || '未指定'}\n虚拟用户基础描述：${JSON.stringify(state.user)}\n\n探索证据：\n${evidence}\n\n请输出 JSON 对象，包含以下字段：\n{\n${fields}\n}\n其中 mind 对应「所思所想+Vision」，act 对应「所表所达」，change 对应「Change」，support 对应「Support」，opportunities 给出 2-3 条基于证据的设计机会点。`,
        2600
      );
      persona = parseAIPersona(text);
      if (!persona) throw new Error('无法解析画像结构');
      source = 'ai';
    }
  } catch (e) {
    persona = buildLocalSummary(state.user, state.topic, state.answers);
    source = 'local';
  }
  state.finalPersona = persona;
  state.finalSource = source;
  saveState();

  out.innerHTML = `
    <div class="persona-hero">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <div class="persona-name">${escapeHtml(persona.name || state.user?.name || '未命名用户')}</div>
        <span class="source-tag ${source === 'local' ? 'local' : ''}">${source === 'ai' ? 'AI 汇总 · 基于探索证据' : '本地汇总 · 未配置 AI，可编辑深化'}</span>
      </div>
      ${persona.tagline ? `<div class="persona-tag">${escapeHtml(persona.tagline)}</div>` : ''}
      ${source === 'local' ? '<div class="actions"><button class="btn btn-sm btn-primary" onclick="renderFinalPersona(true)">用 AI 重新汇总</button></div>' : ''}
    </div>
    ${PERSONA_SECTIONS.filter(s => s.key !== 'name' && s.key !== 'tagline').map(s => {
      const val = persona[s.key];
      if (!val) return '';
      const body = s.key === 'quote'
        ? `<div class="p-quote">“${escapeHtml(Array.isArray(val) ? val.join(' ') : val)}”</div>`
        : `<p>${escapeHtml(Array.isArray(val) ? val.join('\n') : val)}</p>`;
      return `<div class="p-section"><h3>${s.label}</h3>${body}</div>`;
    }).join('')}`;
}

function copyPersona() {
  const md = personaToMarkdown(state.finalPersona);
  if (!md) { toast('请先生成画像', 'error'); return; }
  navigator.clipboard?.writeText(md).then(() => toast('已复制 Markdown')).catch(() => toast('复制失败，请用下载', 'error'));
}
function downloadPersona() {
  const md = personaToMarkdown(state.finalPersona);
  if (!md) { toast('请先生成画像', 'error'); return; }
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Persona-${(state.finalPersona?.name || '未命名').replace(/[\\/:*?"<>|]/g, '')}.md`;
  a.click();
  URL.revokeObjectURL(a.href);
}
/** 同步到 Eureka：复用共享 key persona_lab_export_v1 */
function syncToEurekaDeep() {
  const p = state.finalPersona;
  if (!p) { toast('请先生成画像', 'error'); return; }
  const payload = {
    exportedAt: new Date().toISOString(),
    projectTheme: state.topic || '未命名',
    source: 'persona-lab/deep-persona.html',
    personas: [{
      id: 'deep-' + Date.now(),
      type: 'target_user',
      name: p.name || state.user?.name || '',
      age: state.user?.age || '',
      occupation: state.user?.occupation || '',
      city: state.user?.city || '',
      corePain: p.pain || state.user?.corePain || '',
      hiddenNeed: p.mind || state.user?.hiddenNeed || '',
      quote: p.quote || state.user?.quote || '',
      summary: [p.tagline, p.scenario, p.change, p.support].filter(Boolean).join('\n')
    }]
  };
  localStorage.setItem('persona_lab_export_v1', JSON.stringify(payload));
  toast('已同步到 Eureka，回到 Reveal T4 点「从 Persona Lab 导入」');
}

// ─────────────────────────────────────────────
// 八、初始化
// ─────────────────────────────────────────────
function initDeepPersona() {
  loadState();
  document.getElementById('input-topic').value = state.topic || '';
  fillUserForm(state.user);
  renderPicker();
  renderSelectedSummary();
  renderCards();
}

if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', initDeepPersona);
}

// 供 Node 测试引用纯函数（浏览器环境无 module）
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DEFAULT_CARDS, PERSONA_SECTIONS,
    stripCodeFence, parseAIAnswerList, parseAIPersona,
    userBrief, buildLocalAnswer, buildLocalSummary, personaToMarkdown
  };
}
