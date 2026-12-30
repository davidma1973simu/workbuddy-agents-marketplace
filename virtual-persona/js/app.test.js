/**
 * 虚拟人设计舱 · 针对性测试（node js/app.test.js）
 * 覆盖规范 v1、内置具体样例、质量门禁、JTBD、三类探索卡片与 AI 非严格 JSON 兼容路径
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const S = require('./spec.js');
const { VP_SAMPLES } = require('./samples.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }
console.log('虚拟人设计舱 · 规范与纯函数测试');

// 1. 规范 v1 完整性
test('规范 v1 包含 8 模块、全部核心字段与 5 问验收，且明确要求具体姓名身份细节', () => {
  assert.strictEqual(S.VH_MODULES.length, 8);
  assert.ok(S.VH_SPEC_TEXT.includes('虚拟人设计规范 v1'));
  assert.ok(S.VH_SPEC_TEXT.includes('四张访谈卡') && S.VH_SPEC_TEXT.includes('事实 / 推断 / 待验证'));
  assert.ok(S.VH_SPEC_TEXT.includes('五问都能具体回答，才算合格虚拟人'));
  assert.ok(S.VH_SPEC_TEXT.includes('具体姓名（年龄 · 职业/身份 · 城市）'));
  S.VH_MODULES.forEach(m => {
    if (m.id !== '7') m.fields.forEach(f => assert.ok(S.VH_SPEC_TEXT.includes(f), '规范缺少字段 ' + f));
  });
});

// 2. 内置具体样例虚拟人：完整、具体、通过质量门禁
test('3 位内置样例虚拟人均为具体的人，8 模块完整，文字量 ≤1000 字且通过门禁', () => {
  assert.strictEqual(VP_SAMPLES.length, 3);
  VP_SAMPLES.forEach(vh => {
    const c = s => String(s || '').replace(/\s/g, '').length;
    const len = Object.values(vh.portrait).reduce((a, b) => a + c(b), 0)
      + S.VH_MODULES.filter(m => m.id !== '7').reduce((n, m) => n + m.fields.reduce((k, f) => k + c(vh.modules[m.id][f]), 0), 0)
      + vh.fourCards.reduce((a, b) => a + c(b), 0) + c(S.buildJTBD(vh).statement);
    assert.ok(len <= 1000, vh.id + ' 文字量超标：' + len);
    assert.ok(vh.portrait?.name && vh.portrait?.age && vh.portrait?.occupation && vh.portrait?.city, '缺少人物速写');
    assert.ok(vh.portrait?.oneLine && vh.portrait?.quote, '缺少一句话速写/原话');
    assert.strictEqual(vh.fourCards.length, 10);
    S.VH_MODULES.forEach(m => {
      if (m.id === '7') return;
      m.fields.forEach(f => assert.ok(vh.modules[m.id][f], '缺少字段 ' + m.id + '.' + f));
    });
    assert.ok(S.checkFiveQuestions(vh).every(c => c.pass));
    assert.deepStrictEqual(S.checkVHQuality(vh), { pass: true, reasons: [] });
    assert.ok(/上周|周[一二三四五六日天]|\d|[一二两三四五六七八九十半]/.test(vh.modules['1']['最近一次具体事件']), '事件缺具体细节');
  });
});

// 3. 质量门禁拒绝万能人设与空话
test('checkVHQuality 拒绝万能人设、待命名、占位空话与缺具体事件的输出', () => {
  const generic = {
    name: '待命名虚拟人（本地模板）',
    confidence: '低',
    fourCards: ['一句话'],
    modules: {
      '1': { '最近一次具体事件': '最近在现实场景中遇到了问题', '时间': '最近', '地点': '现场' },
      '3': { '硬性要求': '具体阈值需按真实场景校准', '失败代价': '返工', '当前替代方案': '沿用熟悉的老办法' },
      '4': { '关键观众': '直接看到这次处理结果的人', '希望被看成': '靠谱', '不想被看成': '不靠谱' },
      '5': { '失控或被束缚的瞬间': '被迫接受安排', '想维持的身份': '「我能自己 handle」的身份', '做不好最不能接受': '被安排' }
    }
  };
  const q = S.checkVHQuality(generic);
  assert.strictEqual(q.pass, false);
  assert.ok(q.reasons.some(r => r.includes('万能人设') || r.includes('空话')));
  assert.ok(q.reasons.some(r => r.includes('具体姓名')));
  assert.ok(q.reasons.some(r => r.includes('具体事件')));
  assert.ok(!('buildLocalVirtualHuman' in S), '已删除万能人设本地模板');
});

// 4. 规范 Markdown 模板解析（真实 AI 输出形态）
test('parseVirtualHuman 解析 Markdown 模板与 JSON 两种形态', () => {
  const md = `**虚拟人ID/名称：** 周慧兰（68岁 · 退休小学语文教师 · 深圳福田）
**证据置信度：** 中
### 1. 场景与挑战
- 时间：周三中午
- 地点：楼下助餐点
- 主题：社区老年助餐
- 触发事件：窗口排队
- 挑战/问题：怕被当成需要照顾的人
- 最近一次具体事件：上周三排了八个人，她先问能不能只打半份
### 2. 用户任务和行动
- 当时最想达成：吃口热饭且不麻烦人
- 行动链：先问规则 → 再排队 → 最后打半份
- 最卡的一步：开口问能不能只打半份
- 完成标准：热乎、不欠人情
- 结果：办完了但有点局促
### 3. 功能性任务和价值
- 硬性要求：半小时内、热乎、不排长队
- 不能妥协项：不占便宜
- 失败代价：被后面人催、回家凑合
- 当前替代方案：自己做饭
- 替代方案哪里不够好：一个人懒得开火
### 4. 社会情感任务和人设
- 关键观众：窗口工作人员和邻居
- 希望被看成：能自己过得挺好的人
- 不想被看成：需要照顾的老人
- 展示/汇报/隐藏行为：只说挺好，藏起犹豫
- 最担心谁的评价：女儿觉得她不会照顾自己
### 5. 个人情感任务和身份
- 这件事对个人意味着：还能不能自己拿主意
- 追求的情感价值：可控、像自己
- 失控或被束缚的瞬间：被写「75岁以上优先」时
- 想维持的身份：我自己能行
- 做不好最不能接受：被当成需要被安排的人
### 6. 约束与权衡
- 主要约束：腿脚、排队、预算
- 为什么选现在方案：熟悉稳妥
- 放弃了什么：更省事的配送
- 什么条件会换方案：能先试一次不显被动
### 7. 四卡问答预演
用第一人称简短回答：
- 我最近一次遇到排队是上周三。
- 我当时最想达成吃口热饭。
### 8. 证据标注
- 事实：上周三排队
- 推断：她怕被催
- 待验证：女儿的态度
- 反例/冲突：无`;
  const vh = S.parseVirtualHuman(md);
  assert.strictEqual(vh.name, '周慧兰（68岁 · 退休小学语文教师 · 深圳福田）');
  assert.strictEqual(vh.confidence, '中');
  assert.strictEqual(vh.modules['1']['最近一次具体事件'], '上周三排了八个人，她先问能不能只打半份');
  assert.strictEqual(vh.modules['3']['失败代价'], '被后面人催、回家凑合');
  assert.strictEqual(vh.fourCards.length, 2);
  assert.ok(S.checkFiveQuestions(vh).every(c => c.pass));
  // JSON 路径
  const json = JSON.stringify({ name: '测试用户', confidence: '高', modules: { '1': { '最近一次具体事件': '昨天' } } });
  assert.strictEqual(S.parseVirtualHuman(json).name, '测试用户');
});

// 5. 5 问验收能识别不合格虚拟人
test('checkFiveQuestions 对空虚拟人不放行', () => {
  const checks = S.checkFiveQuestions({ modules: {} });
  assert.strictEqual(checks.length, 5);
  assert.ok(checks.every(c => !c.pass));
});

// 6. JTBD 三类任务与具体 Job Statement
test('buildJTBD 产出绑定到具体人物的 Job Statement 与三类任务', () => {
  const vh = VP_SAMPLES[0];
  const j = S.buildJTBD(vh);
  assert.ok(j.statement.startsWith('作为周慧兰'), 'Job Statement 未绑定具体人物');
  assert.ok(j.statement.includes('上周三11:40'));
  assert.ok(j.functional.failureCost && j.functional.workaround && j.functional.hardRequirements);
  assert.ok(j.social.audience && j.social.wantToBeSeenAs && j.social.dontWantToBeSeenAs);
  assert.ok(j.emotional.identity && j.emotional.unacceptable && j.emotional.lossOfControl);
  assert.ok(j.constraints.switchCondition);
});

// 7. AI 解析兼容路径
test('AI 回答与 Persona 解析兼容 JSON / 围栏 / 编号分行 / Markdown 分节', () => {
  const arr = ['回答一', '回答二'];
  assert.deepStrictEqual(S.parseAIAnswerList(JSON.stringify(arr), 2), arr);
  assert.deepStrictEqual(S.parseAIAnswerList('```json\n' + JSON.stringify(arr) + '\n```', 2), arr);
  assert.deepStrictEqual(S.parseAIAnswerList('1. 回答一\n2. 回答二', 2), arr);
  assert.strictEqual(S.parseAIPersona('```json\n{"name":"周慧兰"}\n```').name, '周慧兰');
  assert.strictEqual(S.parseAIPersona('## 姓名\n周慧兰\n\n## 金句 Quote\n我自己能行').name, '周慧兰');
});

// 8. 探索卡片与本地 Persona 汇总
test('三类探索卡片各 6 张含示例；样例虚拟人的回答与 Markdown 导出可用', () => {
  assert.deepStrictEqual(Object.keys(S.EXPLORE_CARDS), ['interview', 'observe', 'experience']);
  Object.values(S.EXPLORE_CARDS).forEach(cat => {
    assert.strictEqual(cat.cards.length, 6);
    assert.ok(cat.cards[0].exampleA);
  });
  const vh = VP_SAMPLES[0];
  const a = S.buildLocalAnswer(S.EXPLORE_CARDS.interview.cards[0], vh, { topic: vh.topic });
  assert.ok(a.includes('Show me') && !a.includes('undefined'));
  const answers = {
    interview: S.EXPLORE_CARDS.interview.cards.map((c, i) => ({ card: c, answer: '访谈' + i })),
    observe: S.EXPLORE_CARDS.observe.cards.map((c, i) => ({ card: c, answer: '观察' + i })),
    experience: S.EXPLORE_CARDS.experience.cards.map((c, i) => ({ card: c, answer: '体验' + i }))
  };
  const p = S.buildLocalPersona(vh, { topic: vh.topic }, answers);
  S.PERSONA_SECTIONS.forEach(s => assert.ok(p[s.key], 'Persona 缺少 ' + s.key));
  assert.ok(S.personaToMarkdown(p).includes('## 所思所想'));
  assert.ok(S.virtualHumanToMarkdown(vh).includes('### 8. 证据标注'));
});

// 9. HTML ↔ JS DOM 契约 + 与 Persona Lab 独立性
test('index.html 覆盖 app.js 引用的全部 id，且不依赖 Persona Lab 文件', () => {
  const dir = __dirname;
  const html = fs.readFileSync(path.join(dir, '..', 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');
  const ids = [...new Set([...js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]))];
  ids.forEach(id => assert.ok(html.includes(`id="${id}"`), 'HTML 缺少 id=' + id));
  assert.ok(!html.includes('persona-lab') && !js.includes('persona-lab'), '不应引用 Persona Lab 文件/页面');
});

// 10. AI 设置：只有两个模型 + Key，端点/模型名固定绑定，点完成即测试后保存
test('AI 设置仅含模型与 Key，DeepSeek/OpenAI 端点固定绑定，旧配置自动归一', () => {
  assert.deepStrictEqual(Object.keys(S.AI_PROVIDERS), ['deepseek', 'openai']);
  assert.strictEqual(S.AI_PROVIDERS.deepseek.endpoint, 'https://api.deepseek.com/v1/chat/completions');
  assert.strictEqual(S.AI_PROVIDERS.deepseek.model, 'deepseek-chat');
  assert.strictEqual(S.AI_PROVIDERS.openai.endpoint, 'https://api.openai.com/v1/chat/completions');
  assert.strictEqual(S.AI_PROVIDERS.openai.model, 'gpt-4o-mini');
  const legacy = S.normalizeAIConfig({ enabled: true, provider: 'compatible', apiKey: 'sk-x', model: 'gpt-4o-mini', endpoint: '' });
  assert.strictEqual(legacy.provider, 'openai');
  assert.strictEqual(legacy.endpoint, S.AI_PROVIDERS.openai.endpoint);
  const ds = S.normalizeAIConfig({ enabled: true, provider: 'deepseek', apiKey: 'sk-y' });
  assert.strictEqual(ds.model, 'deepseek-chat');
  assert.strictEqual(ds.endpoint, S.AI_PROVIDERS.deepseek.endpoint);

  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const modal = html.slice(html.indexOf('id="ai-modal"'), html.indexOf('id="toast-wrap"'));
  assert.ok(modal.includes('id="ai-provider"') && modal.includes('id="ai-apikey"') && modal.includes('id="ai-submit"'));
  assert.ok(!modal.includes('ai-model') && !modal.includes('ai-endpoint') && !modal.includes('importPersonaLabAI'));
  assert.ok(/onclick="saveAIConfigUI\(\)">完成<\/button>/.test(modal));

  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes('await testAIConnection(provider, apiKey)'), '点完成必须先真连测试');
  assert.ok(js.indexOf('testAIConnection(provider, apiKey)') < js.indexOf('localStorage.setItem(VP_AI_KEY'), '测试通过才写入配置');
});

console.log(`全部 ${passed} 项断言通过`);
