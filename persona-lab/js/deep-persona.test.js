/**
 * 单人深访模块 · 轻量针对性测试（Node 直接运行：node js/deep-persona.test.js）
 * 只跑核心纯函数与 DOM 契约，不做全量回归
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const D = require('./deep-persona.js');

const dir = __dirname;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }

console.log('Persona Lab · 单人深访测试');

// 1. 卡片结构
test('三类探索卡片各 6 张，含标题与追问要点，每类都有 1 条示例问答', () => {
  assert.deepStrictEqual(Object.keys(D.DEFAULT_CARDS), ['interview', 'observe', 'experience']);
  Object.values(D.DEFAULT_CARDS).forEach(cat => {
    assert.strictEqual(cat.cards.length, 6);
    cat.cards.forEach(c => assert.ok(c.title && c.q && c.followups?.length, '卡片结构不完整：' + c.q));
    assert.ok(cat.cards[0].exampleQ && cat.cards[0].exampleA, cat.name + ' 缺少示例');
  });
  assert.ok(D.DEFAULT_CARDS.interview.cards[0].followups.some(f => f.includes('Show me?')));
  assert.ok(D.DEFAULT_CARDS.interview.cards[0].followups.some(f => f.includes('Why?')));
});

// 2. AI 回答解析兼容路径
test('parseAIAnswerList 支持 JSON 数组 / 代码围栏 / 编号分行 / 对象 answers', () => {
  const arr = ['回答一', '回答二', '回答三'];
  assert.deepStrictEqual(D.parseAIAnswerList(JSON.stringify(arr), 3), arr);
  assert.deepStrictEqual(D.parseAIAnswerList('```json\n' + JSON.stringify(arr) + '\n```', 3), arr);
  assert.deepStrictEqual(D.parseAIAnswerList('1. 回答一\n2. 回答二\n3. 回答三', 3), arr);
  assert.deepStrictEqual(D.parseAIAnswerList('```\n- 回答一\n- 回答二\n```', 3), ['回答一', '回答二']);
  assert.deepStrictEqual(D.parseAIAnswerList(JSON.stringify({ answers: arr }), 3), arr);
});

// 3. AI 画像解析兼容路径（严格 JSON 不可靠时的兜底）
test('parseAIPersona 支持 JSON 对象 / 代码围栏 / Markdown 分节', () => {
  const obj = { name: '周慧兰', quote: '别给我添麻烦' };
  assert.strictEqual(D.parseAIPersona(JSON.stringify(obj)).name, '周慧兰');
  assert.strictEqual(D.parseAIPersona('```json\n' + JSON.stringify(obj) + '\n```').name, '周慧兰');
  const md = '## 姓名\n周慧兰\n\n## 金句 Quote\n别给我添麻烦';
  const parsed = D.parseAIPersona(md);
  assert.strictEqual(parsed.name, '周慧兰');
  assert.ok(parsed.quote.includes('别给我添麻烦'));
});

// 4. 本地模拟引擎
test('buildLocalAnswer 生成贴合用户身份的第一人称回答', () => {
  const u = {
    name: '周慧兰', age: '68岁', occupation: '退休教师、独居老人', city: '深圳',
    lifestyle: '每天自己买菜做饭', explicitGoal: '吃得热乎又不用麻烦孩子',
    hiddenNeed: '不想成为负担', corePain: '一个人吃饭没意思', personality: '要强、克制'
  };
  const a = D.buildLocalAnswer(D.DEFAULT_CARDS.interview.cards[0], u, '社区老年助餐');
  assert.ok(a.includes('社区老年助餐') && a.includes('吃得热乎又不用麻烦孩子'));
  assert.ok(!a.includes('undefined'));
  const ex = D.buildLocalAnswer(D.DEFAULT_CARDS.experience.cards[0], u, '社区老年助餐');
  assert.ok(ex && !ex.includes('undefined'));
});

// 5. 本地汇总与 Markdown 输出
test('buildLocalSummary 覆盖标准设计思维字段，personaToMarkdown 输出分节', () => {
  const u = { name: '周慧兰', age: '68岁', occupation: '退休教师', city: '深圳', quote: '我自己能行' };
  const answers = {
    interview: D.DEFAULT_CARDS.interview.cards.map((c, i) => ({ card: c, answer: '访谈回答' + i })),
    observe: D.DEFAULT_CARDS.observe.cards.map((c, i) => ({ card: c, answer: '观察回答' + i })),
    experience: D.DEFAULT_CARDS.experience.cards.map((c, i) => ({ card: c, answer: '体验回答' + i }))
  };
  const p = D.buildLocalSummary(u, '社区助餐', answers);
  assert.strictEqual(p.name, '周慧兰');
  D.PERSONA_SECTIONS.forEach(s => assert.ok(p[s.key], '缺少字段 ' + s.key));
  const md = D.personaToMarkdown(p);
  assert.ok(md.includes('# 用户画像 · 周慧兰') && md.includes('## 所思所想') && md.includes('## 所表所达'));
});

// 6. HTML ↔ JS DOM 契约
test('deep-persona.html 包含 JS 引用的全部关键元素 id', () => {
  const html = fs.readFileSync(path.join(dir, '..', 'deep-persona.html'), 'utf8');
  const js = fs.readFileSync(path.join(dir, 'deep-persona.js'), 'utf8');
  const ids = [...new Set([...js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]))];
  ids.forEach(id => assert.ok(html.includes(`id="${id}"`), 'HTML 缺少 id=' + id));
});

console.log(`全部 ${passed} 项断言通过`);
