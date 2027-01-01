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
  // 部分节点由 JS 动态渲染（规范折叠区、情境表单、照片画廊、状态提示）
  const dynamicIds = new Set(['vh-detail', 'photo-gallery', 'ctx-status', 'ctx-']);
  const ids = [...new Set([...js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]))];
  ids.forEach(id => assert.ok(dynamicIds.has(id) || html.includes(`id="${id}"`), 'HTML 缺少 id=' + id));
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

// 11. 五步流程：Step 1 只生成虚拟人，JTBD 在 Step 4 探索、Step 5 汇总
test('顶部为 5 步流程，按钮「生成虚拟人」，Step 1 不提前产出 JTBD', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const labels = [...html.matchAll(/<div class="step[^"]*" data-step="\d"[^>]*><span class="num">\d<\/span><span>([^<]+)<\/span>/g)].map(m => m[1]);
  assert.deepStrictEqual(labels, ['AI 设计虚拟人', '学员对虚拟人探索', '汇总产出 Persona', '对虚拟人 JTBD 探索', '汇总产出 JTBD']);
  for (let i = 1; i <= 5; i++) assert.ok(html.includes(`id="step-${i}"`), '缺少 step-' + i);
  assert.ok(html.includes('onclick="generateVirtualHuman()">生成虚拟人</button>'));
  assert.ok(!html.includes('生成虚拟人 + JTBD'));
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const step1 = js.slice(js.indexOf('function renderVH()'), js.indexOf('function clearVirtualHuman()'));
  assert.ok(!step1.includes('buildJTBD') && !step1.includes('导出 JTBD'), 'Step 1 不应提前渲染 JTBD');
  const go = js.slice(js.indexOf('function goStep('), js.indexOf('function switchCat('));
  assert.ok(go.includes('n === 3') && go.includes('n === 5') && go.includes("cardMode = (n === 4 || n === 5) ? 'jtbd' : 'explore'"));
});

// 12. JTBD 探索卡片：5 类、首卡示例、回答取自具体虚拟人字段
test('JTBD 探索卡片覆盖 5 类且本地回答绑定具体虚拟人', () => {
  assert.deepStrictEqual(Object.keys(S.JTBD_EXPLORE_CARDS), ['task', 'functional', 'social', 'emotional', 'constraints']);
  Object.values(S.JTBD_EXPLORE_CARDS).forEach(cat => {
    assert.ok(cat.cards.length >= 4 && cat.cards.length <= 7, cat.name + ' 卡片数不合规');
    assert.ok(cat.cards[0].exampleA, cat.name + ' 首卡缺示例');
  });
  const vh = VP_SAMPLES[0];
  S.JTBD_EXPLORE_CARDS.task.cards.forEach(c => {
    const a = S.buildLocalJTBDAnswer(c, vh, { topic: vh.topic });
    assert.ok(a.length > 6 && !a.includes('undefined') && !a.includes('待命名'), '回答不合格：' + a);
  });
  assert.ok(S.buildLocalJTBDAnswer(S.JTBD_EXPLORE_CARDS.functional.cards[2], vh, {}).includes('邻居多问一句'));
});

// 13. Step 5 汇总 JTBD：基于探索证据，Job Statement 绑定具体人名，Markdown 可导出
test('buildLocalJTBD / parseAIJTBD / jtbdToMarkdown 产出具体 JTBD', () => {
  const vh = VP_SAMPLES[0];
  const answers = {};
  Object.entries(S.JTBD_EXPLORE_CARDS).forEach(([cat, cfg]) => {
    answers[cat] = cfg.cards.map(c => ({ card: c, answer: S.buildLocalJTBDAnswer(c, vh, { topic: vh.topic }) }));
  });
  const j = S.buildLocalJTBD(vh, { topic: vh.topic }, answers);
  assert.ok(j.statement.startsWith('作为周慧兰'), 'Job Statement 未绑定具体人名');
  assert.ok(j.functional.failureCost && j.social.audience && j.emotional.identity && j.constraints.switchCondition);
  const md = S.jtbdToMarkdown(j);
  assert.ok(md.includes('## Job Statement') && md.includes('## 功能性任务') && md.includes('## 约束与权衡'));
  const parsed = S.parseAIJTBD('```json\n' + JSON.stringify(j) + '\n```');
  assert.strictEqual(parsed.statement, j.statement);
  const mdOut = S.parseAIJTBD('## Job Statement\n作为周慧兰，当周三中午时，我想吃口热饭。\n\n## 功能性任务\n- 失败代价：回家凑合');
  assert.ok(mdOut.statement.includes('周慧兰') && mdOut.functional['失败代价'] === '回家凑合');
});

// 14. 质量门禁放行正常 AI 事件（有具体时间/动作但无数字），回归截图误拒
test('checkVHQuality 放行带具体时间或动作但无数字的 AI 事件', () => {
  const vh = JSON.parse(JSON.stringify(VP_SAMPLES[0]));
  vh.modules['1']['最近一次具体事件'] = '上周三中午到助餐点，她先问工作人员能不能只打半份饭';
  assert.deepStrictEqual(S.checkVHQuality(vh), { pass: true, reasons: [] });
});

// 15. Step 1 规范 8 模块默认折叠，除非用户主动展开
test('规范 8 模块默认折叠，仅在用户点击后展开', () => {
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  const rv = js.slice(js.indexOf('function renderVH()'), js.indexOf('function clearVirtualHuman()'));
  assert.ok(rv.includes('id="vh-detail" hidden'), '规范详情未默认隐藏');
  assert.ok(rv.includes('onclick="toggleVHDetail()"'), '缺少手动展开入口');
  assert.ok(rv.includes('展开规范 8 模块'), '缺少展开文案');
});

// 16. Persona 卡片：照片 + Bio + 关键事实 + 目标/挫败/行为/决策 + 单页 PPT
test('Persona 卡片含剪影头像、Bio、关键事实与有效信息，且导出单页 PPTX（非 Markdown）', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('onclick="downloadPersonaPPT()"'), '缺少下载单页 PPT 按钮');
  assert.ok(!html.includes('onclick="downloadPersona()"'), '不应再以 Markdown 作为主导出');
  const vh = VP_SAMPLES[0];
  const p = S.buildLocalPersona(vh, { topic: vh.topic }, {
    interview: S.EXPLORE_CARDS.interview.cards.map(c => ({ card: c, answer: '访谈回答' })),
    observe: S.EXPLORE_CARDS.observe.cards.map(c => ({ card: c, answer: '观察回答' })),
    experience: S.EXPLORE_CARDS.experience.cards.map(c => ({ card: c, answer: '体验回答' }))
  });
  const card = S.buildPersonaCard(p, vh);
  assert.ok(card.name.includes('周慧兰') && card.photo.includes('senior_woman.jpg'), '缺少姓名或剪影头像');
  assert.ok(card.bio && card.facts.length >= 3 && card.goals.length && card.frustrations.length && card.behaviors.length);
  const P = require('./pptx.js');
  const photo = fs.readFileSync(path.join(__dirname, '..', card.photo));
  const bytes = P.buildPersonaPPTX(card, photo);
  assert.ok(bytes.length > 20000, 'PPTX 过小，照片可能未嵌入');
  // 校验 ZIP 头与 PPTX 内容
  assert.strictEqual(Buffer.from(bytes.slice(0, 4)).toString('hex'), '504b0304');
  assert.ok(Buffer.from(bytes).includes(Buffer.from('ppt/media/photo1.jpg')));
  assert.ok(Buffer.from(bytes).includes(Buffer.from('ppt/slides/slide1.xml')));
});

// 17. JTBD 情境前置：两组输入 + 完整性门禁 + 输入优先于虚拟人设定
test('JTBD 探索前须填场景挑战与用户任务和行动，AI/本地回答基于输入结合虚拟人', () => {
  assert.deepStrictEqual(S.JTBD_CONTEXT_FIELDS.map(g => g.group), ['1. 场景与挑战', '2. 用户任务和行动']);
  const ctx = S.buildJTBDContextFromVH(VP_SAMPLES[0], {});
  assert.strictEqual(S.isJTBDContextComplete(ctx), true);
  assert.strictEqual(S.isJTBDContextComplete({ ...ctx, event: '' }), false);
  const custom = { ...ctx, stuck: '不敢在家长群里发消息', goal: '让老师别误会我' };
  const ans = S.buildLocalJTBDAnswer(S.JTBD_EXPLORE_CARDS.task.cards[2], VP_SAMPLES[0], {}, custom);
  assert.ok(ans.includes('不敢在家长群里发消息'), '回答未采用使用者输入的情境');
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes('function assertJTBDReady()') && js.includes('jtbdContextToText(state.jtbdContext)'), '探索 AI 提示词未结合 JTBD 情境');
  assert.ok(js.includes('state.jtbdContextConfirmed = true'), '预填后仍需用户显式确认才能解锁');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('id="jtbd-explore-body" hidden'), '探索区未做前置锁定');
});

// 18. JTBD 卡片可导出单页 PPT
test('JTBD 卡片输出与单页 PPTX 导出', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('onclick="downloadJTBDPPT()"'), '缺少 JTBD PPT 下载按钮');
  const vh = VP_SAMPLES[0];
  const j = S.buildJTBD(vh);
  const d = S.buildJTBDCardData(j, vh, vh.topic);
  assert.ok(d.statement.includes('周慧兰') && d.functional.length && d.social.length && d.emotional.length && d.constraints.length);
  const P = require('./pptx.js');
  assert.ok(P.buildJTBDPPTX(d).length > 5000);
});

// 19. 最终交付：创新挑战主题 + 虚拟人可存储迁移、随时上下文对话
test('项目包可导出/导入，问 TA 综合主题、设定、探索、Persona 与 JTBD', () => {
  const vh = VP_SAMPLES[0];
  const state = {
    vhInput: { topic: vh.topic, scene: vh.scene, challenge: vh.challenge },
    virtualHuman: vh, photo: vh.photo,
    answers: { interview: [{ card: { title: '访谈' }, answer: '我怕排队被催' }] },
    finalPersona: { name: '周慧兰', tagline: '自立', quote: '我自己能行' },
    jtbdContext: S.buildJTBDContextFromVH(vh, {}),
    jtbdAnswers: { task: [{ card: { title: '最卡的一步' }, answer: '开口说只要半份' }] },
    finalJTBD: S.buildJTBD(vh), chat: []
  };
  const bundle = S.exportProjectBundle(state);
  assert.ok(S.validateProjectBundle(bundle));
  assert.strictEqual(bundle.topic, vh.topic);
  assert.strictEqual(bundle.finalJTBD.statement, state.finalJTBD.statement);
  const ctx = S.buildChatContext(state);
  ['创新挑战主题', '虚拟人设计规范全文', '三类探索卡片', '已产出的 Persona', 'JTBD 情境与行动', '已产出的 JTBD']
    .forEach(k => assert.ok(ctx.includes(k), '对话上下文缺少 ' + k));
  assert.ok(S.buildLocalChatAnswer('我最卡的是什么？', state).includes('开口'));
  assert.ok(S.CHAT_SYSTEM_PROMPT.includes('第一人称') && S.CHAT_SYSTEM_PROMPT.includes('不新增设定'));
});

// 20. 本地肖像资产齐全（无外网 CDN 依赖）
test('内置人形剪影/卡通线描头像均本地存在，且与内置样例一一绑定，无真人照片', () => {
  const P = require('./portraits.js');
  assert.ok(P.PORTRAITS.length >= 8);
  P.PORTRAITS.forEach(p => {
    assert.ok(fs.existsSync(path.join(__dirname, '..', p.file)), '缺少头像 ' + p.file);
    assert.ok(!/真人|BudgetPixel/.test(p.label), '不应标注真人照片来源');
  });
  VP_SAMPLES.forEach(v => assert.ok(fs.existsSync(path.join(__dirname, '..', v.photo)), v.id + ' 缺少头像'));
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(!js.includes('BudgetPixel') && !html.includes('BudgetPixel'), '不应残留真人照片署名');
});

// 21. 顶栏仅保留「已生成虚拟人」唯一归档标识，标题一键回主页，三视图
test('顶栏无全局问 TA / 设计规范 / 归档页；只保留「已生成虚拟人」；三视图齐备', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const nav = html.slice(html.indexOf('<nav>'), html.indexOf('</nav>'));
  assert.ok(!nav.includes('openChat()'), '顶部不应存在全局「问 TA」');
  assert.ok(!nav.includes('openSpec()'), '顶部不应显示「设计规范 v1」按钮');
  assert.ok(!nav.includes('goArchive()') && !nav.includes('归档页'), '顶部不应出现「归档页」');
  assert.ok(nav.includes('onclick="goHome()"') && nav.includes('title="一键回到主页"'), '标题未绑定回主页');
  assert.ok(nav.includes('onclick="goVirtualHumans()"'), '缺少「已生成虚拟人」入口');
  ['view-home', 'view-vh', 'view-studio'].forEach(id => assert.ok(html.includes(`id="${id}"`), '缺少视图 ' + id));
  assert.ok(!html.includes('id="view-archive"'), '不应再单独存在归档页视图');
  assert.ok(!html.includes('归档页'), '界面不应再出现「归档页」字样');
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes('function activateView(name)') && js.includes('function goHome()'), '缺少视图切换逻辑');
});

// 22. 主页：坍缩的新启动项目 + 唯一「已生成虚拟人」入口
test('主页「新启动项目」默认坍缩；仅保留一个「已生成虚拟人」入口', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('id="new-proj-body" hidden'), '新启动项目未默认折叠');
  ['toggleNewProject()', 'startNewProject()', 'new-proj-topic', 'home-vh-num', 'vh-entry']
    .forEach(k => assert.ok(html.includes(k), '主页缺少 ' + k));
  assert.ok(!html.includes('archive-entry') && !html.includes('home-archive-num'), '主页不应还有归档页卡片');
  assert.ok(!html.includes('id="home-projects-list"'), '项目列表应统一放在「已生成虚拟人」，避免主页重复');
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes('function renderHome()') && js.includes('function renderVirtualHumans()'), '缺少主页/统一视图渲染');
});

// 23. 多项目归档库：生成虚拟人后自动归档，问 TA 绑定具体项目
test('多项目独立存储并自动归档，问 TA 基于具体项目上下文而非全局单例', () => {
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes("VP_PROJECTS_KEY    = 'vp_projects_v1'"), '缺少独立项目库');
  assert.ok(js.includes('function createBlankProject(') && js.includes('function archiveCurrentProject('), '缺少新项目与归档函数');
  assert.ok(js.includes('archiveCurrentProject(true)'), '生成虚拟人后未自动归档');
  assert.ok(js.includes('function openProject(id)') && js.includes('function deleteProject(id'), '缺少项目打开与删除');
  assert.ok(js.includes('function chatTarget()') && js.includes('openChat(projectId = state.id)'), '问 TA 未绑定具体项目');
});

// 24. 「已生成虚拟人」同一视图内包含全部已启动项目与产出、完整度与结束归档
test('「已生成虚拟人」视图包含全部已启动项目与产出，并有完整度与结束归档功能', () => {
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes('function projectComplete(p)'), '缺少项目完整度计算');
  assert.ok(js.includes('function finishAndArchive()') && js.includes('function finishProjectById(id'), '缺少结束归档功能');
  assert.ok(js.includes('loadProjects().sort(') && !js.includes('loadProjects().filter(p => p.archived)'), '不应过滤掉草稿/进行中项目');
  assert.ok(js.includes('完整度 ${c.done}/${c.total}') && js.includes('Persona ${p.finalPersona') && js.includes('JTBD ${p.finalJTBD'), '未展示完整度与产出');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('onclick="finishAndArchive()"'), '设计舱缺少结束归档按钮');
  assert.ok(html.includes('id="archive-filters"') && html.includes('id="archive-list"'), '缺少项目状态筛选与列表');
  assert.ok(html.indexOf('id="vh-lib-list"') < html.indexOf('id="archive-list"'), '虚拟人资产应与项目产出在同一视图中');
});

// 25. 已生成虚拟人独立资产库：不丢失、可复用、可删除、带 ≤30 字 Brief
test('已生成虚拟人独立留存，支持复用到新项目、导出规范与删除', () => {
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  assert.ok(js.includes("VP_VH_LIBRARY_KEY  = 'vp_virtual_humans_v1'"), '缺少虚拟人独立资产库');
  assert.ok(js.includes('function registerVirtualHuman(') && js.includes('function renderVirtualHumans()'), '缺少虚拟人登记与展示');
  assert.ok(js.includes('function reuseVirtualHuman(') && js.includes('function exportVHById('), '缺少虚拟人复用与导出');
  assert.ok(js.includes('function deleteVirtualHuman(') && js.includes("VP_DELETED_VH_KEY"), '缺少虚拟人删除与防复活墓碑');
  assert.ok(js.includes('function buildVHBrief(v)') && js.includes('class="vh-brief"'), '缺少虚拟人 Brief 展示');
  assert.ok(js.includes('raw.length > 30 ? raw.slice(0, 29)'), 'Brief 未限制在 30 字内');
  assert.ok(js.includes('projectId: old?.projectId || projectId') && js.includes('topic: old?.topic || topic'), '复用时未保留原始来源项目');
  assert.ok(js.includes('projects.forEach(p => {\n    if (p.virtualHuman) registerVirtualHuman'), '历史项目虚拟人未迁移到资产库');
});

console.log(`全部 ${passed} 项断言通过`);
