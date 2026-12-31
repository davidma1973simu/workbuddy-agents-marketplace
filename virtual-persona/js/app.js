/**
 * 虚拟人设计舱 · 交互层（与 Persona Lab 完全独立）
 *
 * 存储键全部独立：vp_ai_config_v1 / vp_state_v1 / vp_cards_v1
 * 角色分工：
 *   AI  → 按《虚拟人设计规范 v1》设计虚拟人 + 产出 JTBD；汇总探索结果产出标准 Persona
 *   学员 → 只用三类探索卡片（询问 VCS / 观察 / 体验）提问、记录，不填人物设定
 */

const VP_STATE_KEY       = 'vp_state_v1';
const VP_CARDS_KEY       = 'vp_cards_v1';
const VP_JTBD_CARDS_KEY  = 'vp_jtbd_cards_v1';
const VP_AI_KEY          = 'vp_ai_config_v1';

let state = {
  vhInput: { topic: '', scene: '', challenge: '', material: '' },
  virtualHuman: null, vhSource: '', answers: {}, finalPersona: null, finalSource: '',
  jtbdAnswers: {}, finalJTBD: null, finalJTBDSource: ''
};
let cards = loadCards();
let currentCat = 'interview';
let jtbdCards = loadJTBDCards();
let currentJtbdCat = 'task';
let cardMode = 'explore'; // explore = Step 2 三类卡片；jtbd = Step 4 JTBD 探索卡片

// ── 存储 ──
function loadCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(VP_CARDS_KEY) || 'null');
    if (saved && saved.interview && saved.observe && saved.experience) return saved;
  } catch (_) {}
  return JSON.parse(JSON.stringify(EXPLORE_CARDS));
}
function saveCards() { localStorage.setItem(VP_CARDS_KEY, JSON.stringify(cards)); }
function loadJTBDCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(VP_JTBD_CARDS_KEY) || 'null');
    if (saved && saved.task && saved.functional && saved.social && saved.emotional && saved.constraints) return saved;
  } catch (_) {}
  return JSON.parse(JSON.stringify(JTBD_EXPLORE_CARDS));
}
function saveJTBDCards() { localStorage.setItem(VP_JTBD_CARDS_KEY, JSON.stringify(jtbdCards)); }

/** 统一取当前卡片模式的配置，避免 Step 2 与 Step 4 重复两套交互代码 */
function cardStore() {
  return cardMode === 'jtbd'
    ? { cards: jtbdCards, answers: state.jtbdAnswers, cat: currentJtbdCat,
        tabs: 'jtbd-cat-tabs', desc: 'jtbd-cat-desc', list: 'jtbd-cards-list',
        fill: 'jtbd-progress-fill', ptext: 'jtbd-progress-text', who: 'jtbd-explore-who', topic: 'jtbd-explore-topic',
        persist: saveJTBDCards, isJTBD: true }
    : { cards: cards, answers: state.answers, cat: currentCat,
        tabs: 'cat-tabs', desc: 'cat-desc', list: 'cards-list',
        fill: 'progress-fill', ptext: 'progress-text', who: 'explore-who', topic: 'explore-topic',
        persist: saveCards, isJTBD: false };
}
function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(VP_STATE_KEY) || 'null');
    if (s && typeof s === 'object') state = { ...state, ...s, vhInput: { topic: '', scene: '', challenge: '', material: '', ...(s.vhInput || {}) } };
  } catch (_) {}
}
function saveState() { try { localStorage.setItem(VP_STATE_KEY, JSON.stringify(state)); } catch (_) {} }
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
function toast(msg, type = '') {
  const wrap = document.getElementById('toast-wrap');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

// ── 独立 AI 配置：仅「模型 + API Key」，端点与模型名由模型自动决定 ──
function getVPAIConfig() {
  try {
    return normalizeAIConfig(JSON.parse(localStorage.getItem(VP_AI_KEY) || '{}'));
  } catch (_) { return normalizeAIConfig({}); }
}

/** 统一把 HTTP / 网络错误转成可行动提示 */
function describeAIError(e, provider) {
  const msg = String(e?.message || e || '未知错误');
  if (/Failed to fetch|NetworkError|aborted/i.test(msg)) {
    return `${AI_PROVIDERS[provider].label} 无法连接：检查网络，或确认当前环境可访问 ${AI_PROVIDERS[provider].label} API`;
  }
  if (/401/.test(msg)) return 'API 401：Key 无效或已过期，请核对后重试';
  if (/403/.test(msg)) return 'API 403：Key 无权限，请核对套餐/权限';
  if (/402/.test(msg)) return 'API 402：账户余额不足，请充值后重试';
  if (/429/.test(msg)) return 'API 429：请求过于频繁或额度耗尽，请稍后重试';
  return msg;
}

/** 最小成本真实连通性测试：max_tokens=8，通过才保存配置 */
async function testAIConnection(provider, apiKey) {
  const p = AI_PROVIDERS[provider];
  if (!p) throw new Error('未知模型');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(p.endpoint, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ model: p.model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 8 })
    });
    if (!r.ok) {
      let detail = '';
      try { detail = (await r.json())?.error?.message || ''; } catch (_) {}
      throw new Error(`API ${r.status}${detail ? '：' + detail : ''}`);
    }
    const d = await r.json();
    if (!d?.choices?.[0]?.message?.content) throw new Error('API 返回为空，请检查模型权限');
  } finally { clearTimeout(timer); }
}

function callAI(systemPrompt, userPrompt, maxTokens = 2600) {
  const cfg = getVPAIConfig();
  if (!cfg.enabled || !cfg.apiKey) throw new Error('未配置 AI Key');
  return fetch(cfg.endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model,
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
      temperature: 0.7, max_tokens: maxTokens
    })
  }).then(r => {
    if (!r.ok) {
      return r.text().then(t => {
        let detail = ''; try { detail = JSON.parse(t)?.error?.message || ''; } catch (_) {}
        throw new Error(`API ${r.status}${detail ? '：' + detail : ''}`);
      });
    }
    return r.json();
  }).then(d => { const t = d?.choices?.[0]?.message?.content || ''; if (!t) throw new Error('AI 返回为空'); return t; });
}

function openAIConfig() {
  const c = getVPAIConfig();
  document.getElementById('ai-provider').value = c.provider;
  document.getElementById('ai-apikey').value = c.apiKey;
  document.getElementById('ai-test-status').textContent = '';
  document.getElementById('ai-submit').disabled = false;
  document.getElementById('ai-submit').textContent = '完成';
  document.getElementById('ai-modal').style.display = 'flex';
}
function closeAIConfig() { document.getElementById('ai-modal').style.display = 'none'; }

/** 点「完成」= 先真连一次 API，成功才保存并关闭；失败给出具体原因，不保存 */
async function saveAIConfigUI() {
  const provider = document.getElementById('ai-provider').value;
  const apiKey = document.getElementById('ai-apikey').value.trim();
  const status = document.getElementById('ai-test-status');
  const btn = document.getElementById('ai-submit');
  if (!apiKey) { status.textContent = '请填写 API Key'; status.className = 'ai-test-status err'; return; }
  btn.disabled = true; btn.textContent = '测试中…';
  status.textContent = `正在测试 ${AI_PROVIDERS[provider].label} 连接…`;
  status.className = 'ai-test-status';
  try {
    await testAIConnection(provider, apiKey);
    localStorage.setItem(VP_AI_KEY, JSON.stringify(normalizeAIConfig({ enabled: true, provider, apiKey })));
    closeAIConfig();
    toast(`${AI_PROVIDERS[provider].label} 连接成功，已配置`);
  } catch (e) {
    status.textContent = '测试失败：' + describeAIError(e, provider);
    status.className = 'ai-test-status err';
  } finally {
    btn.disabled = false; btn.textContent = '完成';
  }
}
function openSpec() {
  document.getElementById('spec-text').textContent = VH_SPEC_TEXT;
  document.getElementById('spec-modal').style.display = 'flex';
}
function closeSpec() { document.getElementById('spec-modal').style.display = 'none'; }

// ── Step 1：AI 设计虚拟人 + JTBD ──
function saveVHInput() {
  state.vhInput = {
    topic: document.getElementById('vh-topic').value.trim(),
    scene: document.getElementById('vh-scene').value.trim(),
    challenge: document.getElementById('vh-challenge').value.trim(),
    material: document.getElementById('vh-material').value.trim()
  };
  saveState();
}

async function generateVirtualHuman() {
  saveVHInput();
  const inp = state.vhInput;
  if (!inp.topic || !inp.scene || !inp.challenge) {
    toast('请至少填写：创新主题方向、场景、挑战/问题', 'error');
    return;
  }
  const cfg = getVPAIConfig();
  if (!cfg.enabled || !cfg.apiKey) {
    renderVHFailure(['未配置 AI Key：本应用不会凭空编造「万能人设」。请点右上角「AI 设置」配置 Key，或先载入下方内置的具体样例虚拟人。']);
    toast('未配置 AI Key，不会生成空泛模板', 'error');
    return;
  }
  const out = document.getElementById('vh-output');
  out.innerHTML = '<div class="card muted">正在按《虚拟人设计规范 v1》设计一位具体的人…</div>';

  const basePrompt = VH_SPEC_TEXT + '\n\n【输出要求】严格使用规范第二节的输出模板，不得增删核心字段；名称行写明「具体姓名（年龄 · 职业/身份 · 城市）」；除「最近一次具体事件」外每个字段只写 1 句、≤20 字；「最近一次具体事件」写 1 句 20–35 字，必须带可核对的时间、数字或具体动作（例：上周三11:40排了8个人，先问能不能只打半份）；全文 ≤900 字；只聚焦一个具体场景、一个具体挑战、最近一次具体事件；标注证据类型与置信度；不要输出模板外的解释文字。';
  const userPrompt = `[创新主题方向]：${inp.topic}\n[场景]：${inp.scene}\n[挑战/问题]：${inp.challenge}\n[画像素材]：${inp.material || '无，请标注事实为无、推断与待验证，并降低置信度；但仍必须设计出一个具体姓名/年龄/身份/城市、有具体时间与动作的人，不得写成万能人设'}\n\n请输出完整的虚拟人规范模板。`;

  try {
    let vh = null, quality = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const correction = attempt
        ? '\n\n【上一轮需修正】「最近一次具体事件」必须写出可核对的具体时间、数字或动作，例如「上周三11:40在助餐点排了8个人，先问能不能只打半份」，不要写成抽象概括。其余字段保持不变。'
        : '';
      const text = await callAI(basePrompt + correction, userPrompt, 3600);
      vh = parseVirtualHuman(text);
      quality = checkVHQuality(vh);
      if (quality.pass) break;
      // 只差细节时自动纠正重试一次；命中空话/5 问未过则直接拒绝，不浪费调用
      const onlyDetailGap = quality.reasons.every(r => r.includes('最近一次具体事件') || r.includes('文字量超标'));
      if (!onlyDetailGap) break;
    }
    if (!quality.pass) {
      renderVHFailure(quality.reasons, 'AI 输出未通过质量门禁，已拒绝采用（不降级成万能人设）');
      return;
    }
    vh.source = 'ai';
    state.virtualHuman = vh;
    state.vhSource = 'ai';
    state.answers = {};       // 换了虚拟人，旧探索回答作废
    state.jtbdAnswers = {};
    state.finalPersona = null;
    state.finalJTBD = null;
    saveState();
    renderVH();
    toast('具体虚拟人已生成，5 问与质量门禁通过');
  } catch (e) {
    renderVHFailure([`AI 调用失败：${describeAIError(e, cfg.provider)}`], '生成失败，已拒绝用空泛模板顶替');
  }
}

/** 质量不达标时明确报错，不静默降级成万能人设 */
function renderVHFailure(reasons, title = '无法生成合格虚拟人') {
  const out = document.getElementById('vh-output');
  document.getElementById('vh-next-wrap').hidden = true;
  out.innerHTML = `
    <div class="card">
      <div class="card-title">${escapeHtml(title)}</div>
      <div class="card-sub">规范 v1 禁止万能人设与空话；下面是未通过的具体原因</div>
      <div class="check-list" style="margin:12px 0">
        ${reasons.map(r => `<div class="check-item"><span>!</span><span>${escapeHtml(r)}</span></div>`).join('')}
      </div>
      <div class="actions" style="justify-content:flex-start">
        <button class="btn btn-sm btn-primary" onclick="openAIConfig()">配置 AI Key</button>
        <button class="btn btn-sm" onclick="generateVirtualHuman()">重试生成</button>
      </div>
    </div>
    ${renderSamplePicker()}`;
}

/** 内置具体样例虚拟人：无 Key 时可直接开练，也是 AI 生成的质量标杆 */
function renderSamplePicker() {
  const list = (typeof VP_SAMPLES !== 'undefined' ? VP_SAMPLES : []);
  if (!list.length) return '';
  return `<div class="card" style="margin-top:16px">
    <div class="card-title">或直接载入具体虚拟人</div>
    <div class="card-sub">教学样例 · 非真实用户</div>
    <div class="sample-list">
      ${list.map(s => `<button class="sample-btn" onclick="loadSample('${s.id}')">
        <b>${escapeHtml(s.label)}</b><span>${escapeHtml(s.portrait.oneLine)}</span>
      </button>`).join('')}
    </div>
  </div>`;
}

function loadSample(id) {
  const s = (typeof VP_SAMPLES !== 'undefined' ? VP_SAMPLES : []).find(x => x.id === id);
  if (!s) return;
  state.vhInput = { topic: s.topic, scene: s.scene, challenge: s.challenge, material: '' };
  state.virtualHuman = JSON.parse(JSON.stringify(s));
  state.vhSource = 'sample';
  state.answers = {};
  state.jtbdAnswers = {};
  state.finalPersona = null;
  state.finalJTBD = null;
  ['vh-topic', 'vh-scene', 'vh-challenge', 'vh-material'].forEach((elId, i) => {
    const el = document.getElementById(elId);
    if (el) el.value = [s.topic, s.scene, s.challenge, ''][i];
  });
  saveState();
  renderVH();
  toast('已载入具体样例虚拟人，学员可直接用三类卡片探索');
}

/**
 * 精简渲染：人物档案 + 一句 JTBD + 规范 8 模块紧凑清单
 * 文字量相比旧版减少 ≥80%，核心字段一个不少，导出 Markdown 保留完整结构
 */
function renderVH() {
  const vh = state.virtualHuman;
  const out = document.getElementById('vh-output');
  if (!vh) { out.innerHTML = renderSamplePicker(); document.getElementById('vh-next-wrap').hidden = true; return; }
  const conf = vh.confidence || '待验证';
  const badgeClass = conf === '高' ? 'high' : conf === '中' ? 'mid' : 'low';
  const checks = checkFiveQuestions(vh);
  const p = vh.portrait || {};
  const e = s => escapeHtml(s);

  const row = (k, v) => `<div class="vh-cfield"><b>${e(k)}</b>${e(v || '—')}</div>`;
  const modHtml = VH_MODULES.filter(m => m.id !== '7').map(mod => `
    <div class="vh-cblock"><h4>${mod.id}. ${e(mod.title)}</h4>
      ${mod.fields.map(f => row(f, vh.modules?.[mod.id]?.[f])).join('')}
    </div>`).join('');

  out.innerHTML = `
    <div class="card vh-compact">
      <div class="vh-head">
        <div class="vh-name">${e(p.name || vh.name || '未命名虚拟人')}</div>
        <span class="badge ${badgeClass}">置信度 ${e(conf)}</span>
        <span class="badge">${vh.source === 'sample' ? '教学样例' : vh.source === 'ai' ? 'AI · 门禁通过' : '自定义'}</span>
        <span class="badge ${checks.every(c => c.pass) ? 'high' : 'low'}" title="${e(checks.map(c => c.q).join(' / '))}">5 问 ${checks.filter(c => c.pass).length}/5</span>
      </div>
      <div class="portrait-line">${[p.age, p.occupation, p.city].filter(Boolean).map(e).join(' · ')}</div>
      <div class="muted" style="margin-top:2px">${e(p.oneLine || '')}　「${e(p.quote || '')}」</div>
      <div class="actions" style="margin-top:10px">
        <button class="btn btn-sm" onclick="exportVH()">导出虚拟人</button>
        <button class="btn btn-sm" onclick="clearVirtualHuman()">换一位</button>
      </div>
    </div>

    <div class="vh-cgrid">${modHtml}
      <div class="vh-cblock"><h4>7. 四卡问答预演</h4>
        ${(vh.fourCards || []).map(l => `<div class="vh-cline">· ${e(l)}</div>`).join('')}
      </div>
    </div>

    ${renderSamplePicker()}`;
  document.getElementById('vh-next-wrap').hidden = false;
}
function clearVirtualHuman() {
  state.virtualHuman = null;
  state.vhSource = '';
  state.answers = {};
  state.jtbdAnswers = {};
  state.finalPersona = null;
  state.finalJTBD = null;
  saveState();
  renderVH();
  toast('已清除当前虚拟人，可载入样例或重新生成');
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
function exportVH() { if (!state.virtualHuman) return; downloadText(`虚拟人-${(state.virtualHuman.name || '未命名').replace(/[\\/:*?"<>|]/g, '')}.md`, virtualHumanToMarkdown(state.virtualHuman)); }

// ── Step 2 / Step 4：通用卡片探索（Step 2 三类卡片；Step 4 JTBD 探索卡片）──
function goStep(n) {
  if (n >= 2 && !state.virtualHuman) { toast('请先让 AI 设计一位虚拟人', 'error'); goStep(1); return; }
  cardMode = (n === 4 || n === 5) ? 'jtbd' : 'explore';
  if (n === 3) renderFinalPersona();
  if (n === 5) renderFinalJTBD();
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
  document.getElementById('step-' + n).classList.add('active');
  document.querySelectorAll('.step').forEach(s => {
    const i = Number(s.dataset.step);
    s.classList.toggle('active', i === n);
    s.classList.toggle('done', i < n);
  });
  if (n === 2 || n === 4) renderCards();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function switchCat(cat) {
  const st = cardStore();
  if (cardMode === 'jtbd') currentJtbdCat = cat; else currentCat = cat;
  renderCards();
}
function ensureAnswerSlot(cat, idx) {
  const st = cardStore();
  if (!st.answers[cat]) st.answers[cat] = [];
  if (!st.answers[cat][idx]) st.answers[cat][idx] = { card: st.cards[cat].cards[idx], answer: '', source: '' };
  st.answers[cat][idx].card = st.cards[cat].cards[idx];
  return st.answers[cat][idx];
}
function renderCatTabs(st) {
  document.getElementById(st.tabs).innerHTML = Object.entries(st.cards).map(([key, cfg]) =>
    `<button class="cat-tab ${key === st.cat ? 'active' : ''}" data-cat="${key}" onclick="switchCat('${key}')"><span class="dot"></span>${escapeHtml(cfg.name)}</button>`
  ).join('');
}
function renderCards() {
  const st = cardStore();
  const cfg = st.cards[st.cat];
  renderCatTabs(st);
  document.getElementById(st.desc).textContent = cfg.subtitle;
  document.getElementById(st.who).textContent = state.virtualHuman?.name || '未设计虚拟人';
  document.getElementById(st.topic).textContent = state.vhInput?.topic ? `· 主题：${state.vhInput.topic}` : '';
  document.getElementById(st.list).innerHTML = cfg.cards.map((c, i) => {
    const slot = ensureAnswerSlot(st.cat, i);
    return `<div class="qcard" data-cat="${st.cat}">
      <div class="qcard-head">
        <span class="qid">${String(i + 1).padStart(2, '0')}</span>
        <span class="qdim">${escapeHtml(c.dim || '探索')}</span>
        <span class="qhead-spacer"></span>
        <button class="q-edit" onclick="editCardQuestion(${i})">编辑题目</button>
        <button class="q-edit" onclick="removeCard(${i})">删除</button>
      </div>
      <div class="q-text" id="qtext-${i}">${escapeHtml(c.title || c.q)}</div>
      ${c.title && c.q !== c.title ? `<div style="font-size:13px;color:var(--text2);margin-bottom:6px">${escapeHtml(c.q)}</div>` : ''}
      ${(c.followups || []).length ? `<div style="font-size:11px;color:var(--text3);margin-bottom:8px">${c.followups.map(escapeHtml).join(' · ')}</div>` : ''}
      <textarea class="q-input" id="answer-${st.cat}-${i}" placeholder="虚拟用户回答 / 手填" oninput="onAnswerInput(${i}, this.value)">${escapeHtml(slot.answer)}</textarea>
      <div class="q-tools">
        <span class="q-status" id="status-${st.cat}-${i}">${slot.source ? escapeHtml(slot.source) : '未回答'}</span>
        <div class="actions" style="margin:0">
          ${c.exampleA ? `<button class="btn btn-sm" onclick="toggleExample(${i})">看示例</button><button class="btn btn-sm" onclick="fillExample(${i})">填入</button>` : ''}
          <button class="btn btn-sm btn-primary" onclick="generateOneAnswer(${i})">虚拟用户回答</button>
        </div>
      </div>
      ${c.exampleA ? `<div class="example-box" id="example-${st.cat}-${i}" hidden><div class="ex-a">${escapeHtml(c.exampleA)}</div></div>` : ''}
    </div>`;
  }).join('') + '<button class="btn" style="width:100%" onclick="addCard()">+ 添加一张问题卡（每类建议 5–7 张）</button>';
  updateProgress();
  saveState();
}
function updateProgress() {
  const st = cardStore();
  let total = 0, done = 0;
  Object.keys(st.cards).forEach(cat => st.cards[cat].cards.forEach((_, i) => { total++; if ((st.answers[cat]?.[i]?.answer || '').trim()) done++; }));
  document.getElementById(st.fill).style.width = `${total ? Math.round(done / total * 100) : 0}%`;
  document.getElementById(st.ptext).textContent = `已完成 ${done} / ${total} 张卡片`;
}
function onAnswerInput(i, val) {
  const st = cardStore(), slot = ensureAnswerSlot(st.cat, i);
  slot.answer = val; slot.source = val ? '手填 · 已保存' : '';
  const el = document.getElementById(`status-${st.cat}-${i}`);
  if (el) el.textContent = slot.source || '未回答';
  updateProgress(); saveState();
}
function toggleExample(i) {
  const st = cardStore(), el = document.getElementById(`example-${st.cat}-${i}`);
  if (el) el.hidden = !el.hidden;
}
function fillExample(i) {
  const st = cardStore(), c = st.cards[st.cat].cards[i], slot = ensureAnswerSlot(st.cat, i);
  slot.answer = c.exampleA; slot.source = '示例回答 · 可编辑';
  const el = document.getElementById(`answer-${st.cat}-${i}`);
  if (el) el.value = slot.answer;
  const status = document.getElementById(`status-${st.cat}-${i}`);
  if (status) status.textContent = slot.source;
  updateProgress(); saveState();
}
function editCardQuestion(i) {
  const st = cardStore(), c = st.cards[st.cat].cards[i];
  const next = prompt('修改这张卡片的问题：', c.q);
  if (next === null || !next.trim()) return;
  c.q = next.trim(); ensureAnswerSlot(st.cat, i).card = { ...c };
  st.persist(); saveState(); renderCards();
}
function addCard() {
  const st = cardStore();
  if (st.cards[st.cat].cards.length >= 10) { toast('单类最多 10 张卡片', 'error'); return; }
  const q = prompt('新问题卡片内容：');
  if (!q || !q.trim()) return;
  st.cards[st.cat].cards.push({ dim: '自定义', title: q.trim(), q: q.trim(), followups: [] });
  st.persist(); saveState(); renderCards();
}
function removeCard(i) {
  const st = cardStore();
  if (st.cards[st.cat].cards.length <= 1) { toast('至少保留 1 张卡片', 'error'); return; }
  if (!confirm('删除这张问题卡片？')) return;
  st.cards[st.cat].cards.splice(i, 1);
  st.answers[st.cat] = (st.answers[st.cat] || []).filter((_, idx) => idx !== i);
  for (let k = i; k < st.cards[st.cat].cards.length; k++) {
    const old = st.answers[st.cat][k + 1];
    if (old) st.answers[st.cat][k] = { ...old, card: st.cards[st.cat].cards[k] };
  }
  st.persist(); saveState(); renderCards();
}
function resetAnswers() {
  if (!confirm('清空全部探索回答？')) return;
  const st = cardStore();
  if (st.isJTBD) state.jtbdAnswers = {}; else state.answers = {};
  saveState(); renderCards(); toast('回答已清空');
}
function localCardAnswer(c) {
  return cardMode === 'jtbd'
    ? buildLocalJTBDAnswer(c, state.virtualHuman, state.vhInput)
    : buildLocalAnswer(c, state.virtualHuman, state.vhInput);
}

/** 单卡回答：AI 扮演已设计好的虚拟人；失败回落本地引擎（严格依据虚拟人 8 模块） */
async function generateOneAnswer(i) {
  const st = cardStore(), c = st.cards[st.cat].cards[i], slot = ensureAnswerSlot(st.cat, i);
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '回答中…'; }
  try {
    const text = await callAI(
      '你是「用户研究虚拟人」，严格扮演下方给定的虚拟人回答学员的探索卡片。只用第一人称，依据已设定的场景、行动链、替代方案、关键观众、约束与情感冲突作答，不得新增设定、不得说教、不写解释，90字以内。',
      `虚拟人规范全文：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\n探索类别：${st.cards[st.cat].name}\n卡片维度：${c.dim}\n卡片主题：${c.title || ''}\n主问题：${c.q}\n追问要点：${(c.followups || []).join(' / ')}\n\n请直接输出这位虚拟人的第一人称回答：`,
      360
    );
    slot.answer = stripCodeFence(text).replace(/^["']|["']$/g, '').trim();
    slot.source = 'AI 扮演虚拟人 · 可编辑';
  } catch (e) {
    slot.answer = localCardAnswer(c);
    slot.source = '本地虚拟人引擎 · 可编辑';
  }
  const el = document.getElementById(`answer-${st.cat}-${i}`);
  if (el) el.value = slot.answer;
  const status = document.getElementById(`status-${st.cat}-${i}`);
  if (status) status.textContent = slot.source;
  updateProgress(); saveState();
  if (btn) { btn.disabled = false; btn.textContent = '虚拟用户回答'; }
}

/** 批量回答当前类别：一次 AI 调用出整类回答，失败回落本地 */
async function generateCategoryAnswers(cat) {
  const st = cardStore(), arr = st.cards[cat].cards;
  const questions = arr.map((c, i) => `${i + 1}. [${c.dim}] ${c.title ? c.title + '｜' : ''}${c.q}${c.followups?.length ? '（追问：' + c.followups.join('；') + '）' : ''}`).join('\n');
  try {
    const text = await callAI(
      '你是「用户研究虚拟人」，严格扮演给定虚拟人按顺序回答一组探索卡片。严格按编号输出与问题数量一致的第一人称回答，每条80字以内，依据已设定事实，不新增设定，输出 JSON 字符串数组。',
      `虚拟人规范全文：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\n探索类别：${st.cards[cat].name}（${st.cards[cat].subtitle}）\n问题卡片：\n${questions}\n\n请按顺序输出 ${arr.length} 条回答：`,
      1500
    );
    const answers = parseAIAnswerList(text, arr.length);
    if (answers.length < arr.length) throw new Error('回答条数不足');
    arr.forEach((c, i) => { const s = ensureAnswerSlot(cat, i); s.answer = answers[i]; s.source = 'AI 扮演虚拟人 · 可编辑'; });
    return 'ai';
  } catch (e) {
    arr.forEach((c, i) => { const s = ensureAnswerSlot(cat, i); s.answer = localCardAnswer(c); s.source = '本地虚拟人引擎 · 可编辑'; });
    return 'local';
  }
}
async function generateAllAnswers() {
  const st = cardStore(), btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
  const modes = [];
  for (const cat of Object.keys(st.cards)) modes.push(await generateCategoryAnswers(cat));
  renderCards();
  if (btn) { btn.disabled = false; btn.textContent = '让虚拟用户回答全部卡片'; }
  toast(modes.includes('ai') ? `${st.isJTBD ? 'JTBD 探索' : '三类卡片'}回答已生成` : '已用本地虚拟人引擎生成回答，可逐条编辑');
}
function resetJTBDAnswers() { cardMode = 'jtbd'; resetAnswers(); }
function generateAllJTBDAnswers() { cardMode = 'jtbd'; generateAllAnswers(); }

// ── Step 3：AI 汇总标准设计思维 Persona ──
function collectEvidenceText() {
  return Object.keys(cards).map(cat => {
    const lines = (state.answers[cat] || []).filter(a => a?.answer?.trim())
      .map((a, i) => `${i + 1}. [${a.card?.dim || '探索'}] ${a.card?.title || ''} ${a.card?.q || ''}\n   回答：${a.answer.trim()}`);
    return `【${cards[cat].name} · ${cards[cat].subtitle}】\n${lines.join('\n') || '（暂无回答）'}`;
  }).join('\n\n');
}
async function renderFinalPersona(forceAI = false) {
  const out = document.getElementById('persona-output');
  const evidence = collectEvidenceText();
  if (!evidence.includes('回答：')) { out.innerHTML = '<div class="muted">还没有任何探索回答。请先在「三类卡片探索」里让虚拟用户回答或手填内容。</div>'; return; }
  out.innerHTML = '<div class="muted">正在汇总虚拟人设定与三类探索证据，生成标准设计思维 Persona…</div>';
  let persona = null, source = 'local';
  try {
    if (!forceAI && state.finalPersona && state.finalSource) { persona = state.finalPersona; source = state.finalSource; }
    else {
      const fields = PERSONA_SECTIONS.map(s => `"${s.key}": "${s.label}—${s.hint}"`).join(',\n');
      const text = await callAI(
        '你是资深设计思维用户研究者。根据虚拟人规范与三类探索卡片的回答，汇总产出一份标准设计思维 Persona。结论必须能追溯到证据，禁止编造证据中没有的具体数字或经历；输出严格 JSON 对象，不要解释文字。',
        `创新主题方向：${state.vhInput?.topic || ''}\n\n虚拟人规范：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\n三类探索证据：\n${evidence}\n\n请输出 JSON 对象，包含：\n{\n${fields}\n}\nmind=所思所想+Vision，act=所表所达，change=Change，support=Support，opportunities=2-3条基于证据的设计机会点。`,
        2600
      );
      persona = parseAIPersona(text);
      if (!persona) throw new Error('无法解析画像结构');
      source = 'ai';
    }
  } catch (e) {
    persona = buildLocalPersona(state.virtualHuman, state.vhInput, state.answers);
    source = 'local';
  }
  state.finalPersona = persona; state.finalSource = source; saveState();
  out.innerHTML = `
    <div class="persona-hero">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <div class="persona-name">${escapeHtml(persona.name || state.virtualHuman?.name || '未命名用户')}</div>
        <span class="badge ${source === 'ai' ? 'high' : 'mid'}">${source === 'ai' ? 'AI 汇总 · 基于探索证据' : '本地汇总 · 未配置 AI，可编辑深化'}</span>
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
  downloadText(`Persona-${(state.finalPersona?.name || '未命名').replace(/[\\/:*?"<>|]/g, '')}.md`, md);
}

// ── Step 5：汇总产出 JTBD（仅基于 Step 4 探索证据）──
function collectJTBDEvidenceText() {
  return Object.keys(jtbdCards).map(cat => {
    const lines = (state.jtbdAnswers[cat] || []).filter(a => a?.answer?.trim())
      .map((a, i) => `${i + 1}. [${a.card?.dim || '探索'}] ${a.card?.title || ''} ${a.card?.q || ''}\n   回答：${a.answer.trim()}`);
    return `【${jtbdCards[cat].name}】\n${lines.join('\n') || '（暂无回答）'}`;
  }).join('\n\n');
}
async function renderFinalJTBD(forceAI = false) {
  const out = document.getElementById('jtbd-output');
  const evidence = collectJTBDEvidenceText();
  if (!evidence.includes('回答：')) {
    out.innerHTML = '<div class="muted">还没有 JTBD 探索回答。请先在「对虚拟人 JTBD 探索」里让虚拟用户回答或手填内容。</div>';
    return;
  }
  out.innerHTML = '<div class="muted">正在汇总 JTBD 探索证据，生成该虚拟人的具体 JTBD…</div>';
  let jtbd = null, source = 'local';
  try {
    if (!forceAI && state.finalJTBD && state.finalJTBDSource) {
      jtbd = state.finalJTBD; source = state.finalJTBDSource;
    } else {
      const text = await callAI(
        '你是资深 JTBD 研究者。根据虚拟人规范与 JTBD 探索卡片回答，汇总产出该虚拟人的具体 JTBD。输出严格 JSON 对象，不要解释文字，不得编造证据之外的事实。键名固定：statement（一句 Job Statement：作为<具体姓名>，当<时间地点触发>时，我想<目标>，以便<意义>）、situation（字符串数组）、functional（当时最想达成/行动链/最卡的一步/完成标准/硬性要求/不能妥协项/失败代价/当前替代方案/替代方案哪里不够好）、social（关键观众/希望被看成/不想被看成/展示-汇报-隐藏行为/最担心谁的评价）、emotional（这件事对个人意味着/追求的情感价值/失控或被束缚的瞬间/想维持的身份/做不好最不能接受）、constraints（主要约束/为什么选现在方案/放弃了什么/什么条件会换方案）。',
        `创新主题方向：${state.vhInput?.topic || ''}\n\n虚拟人规范：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\nJTBD 探索证据：\n${evidence}\n\n请输出 JSON 对象。`,
        2600
      );
      jtbd = parseAIJTBD(text);
      if (!jtbd || !jtbd.statement) throw new Error('无法解析 JTBD 结构');
      source = 'ai';
    }
  } catch (e) {
    jtbd = buildLocalJTBD(state.virtualHuman, state.vhInput, state.jtbdAnswers);
    source = 'local';
  }
  state.finalJTBD = jtbd; state.finalJTBDSource = source; saveState();
  const e = escapeHtml;
  const group = (title, obj) => {
    const rows = Object.entries(obj || {}).filter(([, v]) => v && typeof v === 'string')
      .map(([k, v]) => `<div class="vh-cline"><b>${e(k)}：</b>${e(v)}</div>`).join('');
    return rows ? `<div class="vh-cblock"><h4>${e(title)}</h4>${rows}</div>` : '';
  };
  out.innerHTML = `
    <div class="persona-hero">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <div class="persona-name">JTBD · ${e(state.virtualHuman?.portrait?.name || state.virtualHuman?.name || '虚拟人')}</div>
        <span class="badge ${source === 'ai' ? 'high' : 'mid'}">${source === 'ai' ? 'AI 汇总 · 基于 JTBD 探索证据' : '本地汇总 · 可编辑深化'}</span>
      </div>
      <div class="jtbd-one" style="margin-top:12px"><b>Job Statement</b> ${e(jtbd.statement || '')}</div>
      ${source === 'local' ? '<div class="actions"><button class="btn btn-sm btn-primary" onclick="renderFinalJTBD(true)">用 AI 重新汇总</button></div>' : ''}
    </div>
    <div class="vh-cgrid">
      ${(jtbd.situation || []).length ? `<div class="vh-cblock"><h4>情境</h4>${jtbd.situation.map(s => `<div class="vh-cline">· ${e(s)}</div>`).join('')}</div>` : ''}
      ${group('功能性任务 · Functional', jtbd.functional)}
      ${group('社会情感任务 · Social', jtbd.social)}
      ${group('个人情感任务 · Emotional', jtbd.emotional)}
      ${group('约束与权衡', jtbd.constraints)}
    </div>`;
}
function copyJTBDResult() {
  const md = jtbdToMarkdown(state.finalJTBD);
  if (!md) { toast('请先汇总产出 JTBD', 'error'); return; }
  navigator.clipboard?.writeText(md).then(() => toast('已复制 Markdown')).catch(() => toast('复制失败，请用下载', 'error'));
}
function downloadJTBDResult() {
  const md = jtbdToMarkdown(state.finalJTBD);
  if (!md) { toast('请先汇总产出 JTBD', 'error'); return; }
  const who = (state.virtualHuman?.portrait?.name || state.virtualHuman?.name || '未命名').replace(/[\\/:*?"<>|]/g, '');
  downloadText(`JTBD-${who}.md`, md);
}

// ── 初始化 ──
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  if (!state.jtbdAnswers || typeof state.jtbdAnswers !== 'object') state.jtbdAnswers = {};
  ['vh-topic', 'vh-scene', 'vh-challenge', 'vh-material'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.value = state.vhInput[['topic', 'scene', 'challenge', 'material'][i]] || '';
  });
  renderVH();
  renderCards();
});
