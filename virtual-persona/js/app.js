/**
 * 虚拟人设计舱 · 交互层（与 Persona Lab 完全独立）
 *
 * 存储键全部独立：vp_ai_config_v1 / vp_state_v1 / vp_cards_v1
 * 角色分工：
 *   AI  → 按《虚拟人设计规范 v1》设计虚拟人 + 产出 JTBD；汇总探索结果产出标准 Persona
 *   学员 → 只用三类探索卡片（询问 VCS / 观察 / 体验）提问、记录，不填人物设定
 */

const VP_STATE_KEY  = 'vp_state_v1';
const VP_CARDS_KEY  = 'vp_cards_v1';
const VP_AI_KEY     = 'vp_ai_config_v1';

let state = { vhInput: { topic: '', scene: '', challenge: '', material: '' }, virtualHuman: null, vhSource: '', answers: {}, finalPersona: null, finalSource: '' };
let cards = loadCards();
let currentCat = 'interview';

// ── 存储 ──
function loadCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(VP_CARDS_KEY) || 'null');
    if (saved && saved.interview && saved.observe && saved.experience) return saved;
  } catch (_) {}
  return JSON.parse(JSON.stringify(EXPLORE_CARDS));
}
function saveCards() { localStorage.setItem(VP_CARDS_KEY, JSON.stringify(cards)); }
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

// ── 独立 AI 配置 ──
function getVPAIConfig() {
  try {
    const c = JSON.parse(localStorage.getItem(VP_AI_KEY) || '{}');
    return { enabled: c.enabled || false, provider: c.provider || 'openai', apiKey: c.apiKey || '', model: c.model || 'gpt-4o-mini', endpoint: c.endpoint || '' };
  } catch (_) { return { enabled: false, provider: 'openai', apiKey: '', model: 'gpt-4o-mini', endpoint: '' }; }
}
function callAI(systemPrompt, userPrompt, maxTokens = 2600) {
  const cfg = getVPAIConfig();
  if (!cfg.enabled || !cfg.apiKey) throw new Error('未配置 AI Key');
  return fetch(cfg.endpoint || 'https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cfg.apiKey}` },
    body: JSON.stringify({
      model: cfg.model || 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
      temperature: 0.7, max_tokens: maxTokens
    })
  }).then(r => { if (!r.ok) throw new Error(`API ${r.status}`); return r.json(); })
    .then(d => { const t = d?.choices?.[0]?.message?.content || ''; if (!t) throw new Error('AI 返回为空'); return t; });
}
function openAIConfig() {
  const c = getVPAIConfig();
  document.getElementById('ai-provider').value = c.provider;
  document.getElementById('ai-apikey').value = c.apiKey;
  document.getElementById('ai-model').value = c.model;
  document.getElementById('ai-endpoint').value = c.endpoint;
  document.getElementById('ai-endpoint-row').style.display = c.provider === 'compatible' ? 'block' : 'none';
  document.getElementById('ai-modal').style.display = 'flex';
}
function closeAIConfig() { document.getElementById('ai-modal').style.display = 'none'; }
function saveAIConfigUI() {
  const c = {
    enabled: true,
    provider: document.getElementById('ai-provider').value,
    apiKey: document.getElementById('ai-apikey').value.trim(),
    model: document.getElementById('ai-model').value.trim() || 'gpt-4o-mini',
    endpoint: document.getElementById('ai-endpoint').value.trim()
  };
  if (!c.apiKey) { toast('请填写 API Key', 'error'); return; }
  localStorage.setItem(VP_AI_KEY, JSON.stringify(c));
  closeAIConfig();
  toast('AI 配置已保存');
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
  out.innerHTML = '<div class="card muted">正在按《虚拟人设计规范 v1》设计一位具体的人，并产出TA的具体 JTBD…</div>';

  try {
    const text = await callAI(
      VH_SPEC_TEXT + '\n\n【输出要求】严格使用规范第二节的输出模板，不得增删核心字段；名称行必须写明「具体姓名（年龄 · 职业/身份 · 城市）」；每个字段 1–3 句具体口语化描述并带可核对细节；只聚焦一个具体场景、一个具体挑战、最近一次具体事件；标注证据类型与置信度；不要输出模板外的解释文字。',
      `[创新主题方向]：${inp.topic}\n[场景]：${inp.scene}\n[挑战/问题]：${inp.challenge}\n[画像素材]：${inp.material || '无，请标注事实为无、推断与待验证，并降低置信度；但仍必须设计出一个具体姓名/年龄/身份/城市、有具体时间与动作的人，不得写成万能人设'}\n\n请输出完整的虚拟人规范模板。`,
      3600
    );
    const vh = parseVirtualHuman(text);
    const quality = checkVHQuality(vh);
    if (!quality.pass) {
      renderVHFailure(quality.reasons, 'AI 输出未通过质量门禁，已拒绝采用（不降级成万能人设）');
      return;
    }
    vh.source = 'ai';
    state.virtualHuman = vh;
    state.vhSource = 'ai';
    state.answers = {};       // 换了虚拟人，旧探索回答作废
    state.finalPersona = null;
    saveState();
    renderVH();
    toast('具体虚拟人 + JTBD 已生成，5 问与质量门禁通过');
  } catch (e) {
    renderVHFailure([`AI 调用失败：${e.message}`], '生成失败，已拒绝用空泛模板顶替');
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
        <button class="btn btn-sm btn-primary" onclick="openAIConfig()">配置 / 导入 AI Key</button>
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
    <div class="card-title">或载入内置的具体虚拟人（教学样例）</div>
    <div class="card-sub">每位都有具体姓名、年龄、身份、最近一次事件与对应的具体 JTBD；标注为教学样例，非真实用户</div>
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
  state.finalPersona = null;
  ['vh-topic', 'vh-scene', 'vh-challenge', 'vh-material'].forEach((elId, i) => {
    const el = document.getElementById(elId);
    if (el) el.value = [s.topic, s.scene, s.challenge, ''][i];
  });
  saveState();
  renderVH();
  toast('已载入具体样例虚拟人，学员可直接用三类卡片探索');
}

/** 从本人浏览器里的 Persona Lab 配置一键复制 Key（仅复制一次到本应用独立存储） */
function importPersonaLabAI() {
  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem('persona_lab_ai_config_v1') || 'null'); } catch (_) {}
  if (!cfg || !cfg.apiKey) {
    toast('未检测到 Persona Lab 的 AI 配置，请手动填写 Key', 'error');
    return;
  }
  const c = {
    enabled: true,
    provider: cfg.provider || 'openai',
    apiKey: cfg.apiKey,
    model: cfg.model || 'gpt-4o-mini',
    endpoint: cfg.endpoint || ''
  };
  localStorage.setItem(VP_AI_KEY, JSON.stringify(c));
  document.getElementById('ai-provider').value = c.provider;
  document.getElementById('ai-apikey').value = c.apiKey;
  document.getElementById('ai-model').value = c.model;
  document.getElementById('ai-endpoint').value = c.endpoint;
  document.getElementById('ai-endpoint-row').style.display = c.provider === 'compatible' ? 'block' : 'none';
  toast('已导入 AI 配置，可生成自定义虚拟人');
}

function renderVH() {
  const vh = state.virtualHuman;
  const out = document.getElementById('vh-output');
  if (!vh) { out.innerHTML = renderSamplePicker(); document.getElementById('vh-next-wrap').hidden = true; return; }
  const conf = vh.confidence || '待验证';
  const badgeClass = conf === '高' ? 'high' : conf === '中' ? 'mid' : 'low';
  const checks = checkFiveQuestions(vh);
  const jtbd = buildJTBD(vh);
  const p = vh.portrait || {};

  const fieldHtml = (id, f) => `<div class="vh-field"><b>${escapeHtml(f)}</b><span>${escapeHtml(vh.modules?.[id]?.[f] || '（待补充）')}</span></div>`;

  out.innerHTML = `
    <div class="card">
      <div class="vh-head">
        <div class="vh-name">${escapeHtml(p.name || vh.name || '未命名虚拟人')}</div>
        <span class="badge ${badgeClass}">证据置信度：${escapeHtml(conf)}</span>
        <span class="badge">${vh.source === 'sample' ? '教学样例 · 非真实用户' : vh.source === 'ai' ? 'AI 生成 · 质量门禁通过' : '自定义'}</span>
      </div>
      <div class="portrait-line">${escapeHtml(p.oneLine || '')}</div>
      <div class="vh-grid" style="margin-top:12px">
        <div class="vh-field"><b>年龄</b><span>${escapeHtml(p.age || '—')}</span></div>
        <div class="vh-field"><b>身份 / 职业</b><span>${escapeHtml(p.occupation || '—')}</span></div>
        <div class="vh-field"><b>城市 / 住所</b><span>${escapeHtml(p.city || '—')}</span></div>
        <div class="vh-field"><b>说话口吻</b><span>${escapeHtml(p.voice || '—')}</span></div>
        <div class="vh-field"><b>典型原话</b><span>${escapeHtml(p.quote || '—')}</span></div>
      </div>
      <div class="actions" style="margin-top:12px">
        <button class="btn btn-sm" onclick="exportVH()">导出虚拟人 .md</button>
        <button class="btn btn-sm btn-primary" onclick="exportJTBD()">导出 JTBD .md</button>
        <button class="btn btn-sm" onclick="clearVirtualHuman()">换一位虚拟人</button>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-title">具体 JTBD · ${escapeHtml(p.name || vh.name || '')}</div>
      <div class="card-sub">围绕上面这一位具体的人、最近一次具体事件提炼，不是抽象用户群的任务清单</div>
      <div class="card" style="background:var(--bg3);padding:14px 16px;margin-bottom:14px">
        <b style="font-size:13px">Job Statement</b>
        <div style="font-size:13px;color:var(--text);margin-top:4px">${escapeHtml(jtbd.statement)}</div>
      </div>
      <div class="jtbd-grid">
        <div class="jtbd-card functional"><h4>功能性任务 · Functional</h4>
          ${[['当时最想达成', jtbd.functional.goal], ['行动链', jtbd.functional.actionChain], ['最卡的一步', jtbd.functional.stuck], ['完成标准', jtbd.functional.done], ['硬性要求', jtbd.functional.hardRequirements], ['不能妥协项', jtbd.functional.nonNegotiable], ['失败代价', jtbd.functional.failureCost], ['当前替代方案', jtbd.functional.workaround], ['替代方案不够好', jtbd.functional.workaroundGap]]
            .filter(([,v]) => v).map(([k,v]) => `<div class="jtbd-field"><b>${k}：</b>${escapeHtml(v)}</div>`).join('')}
        </div>
        <div class="jtbd-card social"><h4>社会情感任务 · Social</h4>
          ${[['关键观众', jtbd.social.audience], ['希望被看成', jtbd.social.wantToBeSeenAs], ['不想被看成', jtbd.social.dontWantToBeSeenAs], ['展示/隐藏行为', jtbd.social.displayBehavior], ['最担心谁的评价', jtbd.social.fearEvaluation]]
            .filter(([,v]) => v).map(([k,v]) => `<div class="jtbd-field"><b>${k}：</b>${escapeHtml(v)}</div>`).join('')}
        </div>
        <div class="jtbd-card emotional"><h4>个人情感任务 · Emotional</h4>
          ${[['这件事意味着', jtbd.emotional.meaning], ['追求的情感价值', jtbd.emotional.value], ['失控瞬间', jtbd.emotional.lossOfControl], ['想维持的身份', jtbd.emotional.identity], ['做不好最不能接受', jtbd.emotional.unacceptable]]
            .filter(([,v]) => v).map(([k,v]) => `<div class="jtbd-field"><b>${k}：</b>${escapeHtml(v)}</div>`).join('')}
        </div>
        <div class="jtbd-card"><h4>约束与权衡</h4>
          ${[['主要约束', jtbd.constraints.main], ['为什么选现在方案', jtbd.constraints.whyCurrent], ['放弃了什么', jtbd.constraints.gaveUp], ['什么条件会换方案', jtbd.constraints.switchCondition]]
            .filter(([,v]) => v).map(([k,v]) => `<div class="jtbd-field"><b>${k}：</b>${escapeHtml(v)}</div>`).join('')}
        </div>
      </div>
    </div>

    <div class="vh-grid" style="margin-top:16px">
      ${VH_MODULES.filter(m => m.id !== '7').map(mod => `
        <div class="vh-block"><h4>${mod.id}. ${escapeHtml(mod.title)}</h4>
          ${mod.fields.map(f => fieldHtml(mod.id, f)).join('')}
        </div>`).join('')}
      <div class="vh-block"><h4>7. 四卡问答预演（第一人称）</h4>
        ${(vh.fourCards || []).length ? vh.fourCards.map(l => `<div class="vh-field"><span>· ${escapeHtml(l)}</span></div>`).join('') : '<div class="muted">（待补充）</div>'}
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-title">规范验收 · 五问核对</div>
      <div class="card-sub">五问都能具体回答，才算合格虚拟人</div>
      <div class="check-list">
        ${checks.map(c => `<div class="check-item ${c.pass ? 'pass' : ''}"><span>${c.pass ? '✓' : '○'}</span><span>${escapeHtml(c.q)}</span></div>`).join('')}
      </div>
    </div>

    ${renderSamplePicker()}`;
  document.getElementById('vh-next-wrap').hidden = false;
}
function clearVirtualHuman() {
  state.virtualHuman = null;
  state.vhSource = '';
  state.answers = {};
  state.finalPersona = null;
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
function exportJTBD() {
  if (!state.virtualHuman) return;
  const j = buildJTBD(state.virtualHuman);
  const lines = [`# JTBD · ${state.virtualHuman.name || '虚拟人'}`, '', '## Job Statement', j.statement, ''];
  const block = (title, obj) => { lines.push('## ' + title); Object.entries(obj).forEach(([k,v]) => { if (v) lines.push(`- ${k}：${v}`); }); lines.push(''); };
  lines.push('## 情境'); j.situation.forEach(s => lines.push('- ' + s)); lines.push('');
  block('功能性任务', j.functional); block('社会情感任务', j.social); block('个人情感任务', j.emotional); block('约束与权衡', j.constraints);
  downloadText(`JTBD-${(state.virtualHuman.name || '未命名').replace(/[\\/:*?"<>|]/g, '')}.md`, lines.join('\n'));
}

// ── Step 2：学员三类卡片探索 ──
function goStep(n) {
  if (n >= 2 && !state.virtualHuman) { toast('请先让 AI 设计一位虚拟人', 'error'); goStep(1); return; }
  if (n === 3) renderFinalPersona();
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
function switchCat(cat) {
  currentCat = cat;
  document.querySelectorAll('.cat-tab').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
  renderCards();
}
function ensureAnswerSlot(cat, idx) {
  if (!state.answers[cat]) state.answers[cat] = [];
  if (!state.answers[cat][idx]) state.answers[cat][idx] = { card: cards[cat].cards[idx], answer: '', source: '' };
  state.answers[cat][idx].card = cards[cat].cards[idx];
  return state.answers[cat][idx];
}
function renderCards() {
  const cfg = cards[currentCat];
  document.getElementById('cat-desc').textContent = cfg.subtitle;
  document.getElementById('explore-who').textContent = state.virtualHuman?.name || '未设计虚拟人';
  document.getElementById('explore-topic').textContent = state.vhInput?.topic ? `· 主题：${state.vhInput.topic}` : '';
  document.getElementById('cards-list').innerHTML = cfg.cards.map((c, i) => {
    const slot = ensureAnswerSlot(currentCat, i);
    return `<div class="qcard" data-cat="${currentCat}">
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
      <textarea class="q-input" id="answer-${currentCat}-${i}" placeholder="让虚拟用户回答，或由学员手填 / 修改…" oninput="onAnswerInput(${i}, this.value)">${escapeHtml(slot.answer)}</textarea>
      <div class="q-tools">
        <span class="q-status" id="status-${currentCat}-${i}">${slot.source ? escapeHtml(slot.source) : '未回答'}</span>
        <div class="actions" style="margin:0">
          ${c.exampleA ? `<button class="btn btn-sm" onclick="fillExample(${i})">填入示例回答</button>` : ''}
          <button class="btn btn-sm" onclick="generateOneAnswer(${i})">让虚拟用户回答</button>
        </div>
      </div>
      ${c.exampleA ? `<div class="example-box"><b>示例 · ${escapeHtml(c.dim)}</b><div>Q：${escapeHtml(c.exampleQ || c.q)}</div><div class="ex-a">A：${escapeHtml(c.exampleA)}</div></div>` : ''}
    </div>`;
  }).join('') + '<button class="btn" style="width:100%" onclick="addCard()">+ 添加一张问题卡（每类建议 5–7 张）</button>';
  updateProgress();
  saveState();
}
function updateProgress() {
  let total = 0, done = 0;
  Object.keys(cards).forEach(cat => cards[cat].cards.forEach((_, i) => { total++; if ((state.answers[cat]?.[i]?.answer || '').trim()) done++; }));
  document.getElementById('progress-fill').style.width = `${total ? Math.round(done / total * 100) : 0}%`;
  document.getElementById('progress-text').textContent = `已完成 ${done} / ${total} 张卡片`;
}
function onAnswerInput(i, val) {
  const slot = ensureAnswerSlot(currentCat, i);
  slot.answer = val; slot.source = val ? '手填 · 已保存' : '';
  const st = document.getElementById(`status-${currentCat}-${i}`);
  if (st) st.textContent = slot.source || '未回答';
  updateProgress(); saveState();
}
function fillExample(i) {
  const c = cards[currentCat].cards[i], slot = ensureAnswerSlot(currentCat, i);
  slot.answer = c.exampleA; slot.source = '示例回答 · 可编辑';
  const el = document.getElementById(`answer-${currentCat}-${i}`);
  if (el) el.value = slot.answer;
  const st = document.getElementById(`status-${currentCat}-${i}`);
  if (st) st.textContent = slot.source;
  updateProgress(); saveState();
}
function editCardQuestion(i) {
  const c = cards[currentCat].cards[i];
  const next = prompt('修改这张卡片的问题：', c.q);
  if (next === null || !next.trim()) return;
  c.q = next.trim(); ensureAnswerSlot(currentCat, i).card = { ...c };
  saveCards(); saveState(); renderCards();
}
function addCard() {
  if (cards[currentCat].cards.length >= 10) { toast('单类最多 10 张卡片', 'error'); return; }
  const q = prompt('新问题卡片内容：');
  if (!q || !q.trim()) return;
  cards[currentCat].cards.push({ dim: '自定义', title: q.trim(), q: q.trim(), followups: [] });
  saveCards(); saveState(); renderCards();
}
function removeCard(i) {
  if (cards[currentCat].cards.length <= 1) { toast('至少保留 1 张卡片', 'error'); return; }
  if (!confirm('删除这张问题卡片？')) return;
  cards[currentCat].cards.splice(i, 1);
  state.answers[currentCat] = (state.answers[currentCat] || []).filter((_, idx) => idx !== i);
  for (let k = i; k < cards[currentCat].cards.length; k++) {
    const old = state.answers[currentCat][k + 1];
    if (old) state.answers[currentCat][k] = { ...old, card: cards[currentCat].cards[k] };
  }
  saveCards(); saveState(); renderCards();
}
function resetAnswers() {
  if (!confirm('清空全部探索回答？')) return;
  state.answers = {}; saveState(); renderCards(); toast('回答已清空');
}

/** 单卡回答：AI 扮演已设计好的虚拟人；失败回落本地引擎（严格依据虚拟人 8 模块） */
async function generateOneAnswer(i) {
  const c = cards[currentCat].cards[i], slot = ensureAnswerSlot(currentCat, i);
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '回答中…'; }
  try {
    const text = await callAI(
      '你是「用户研究虚拟人」，严格扮演下方给定的虚拟人回答学员的探索卡片。只用第一人称，依据已设定的场景、行动链、替代方案、关键观众、约束与情感冲突作答，不得新增设定、不得说教、不写解释，90字以内。',
      `虚拟人规范全文：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\nJTBD：\n${JSON.stringify(buildJTBD(state.virtualHuman))}\n\n探索类别：${cards[currentCat].name}\n卡片维度：${c.dim}\n卡片主题：${c.title || ''}\n主问题：${c.q}\n追问要点：${(c.followups || []).join(' / ')}\n\n请直接输出这位虚拟人的第一人称回答：`,
      360
    );
    slot.answer = stripCodeFence(text).replace(/^["']|["']$/g, '').trim();
    slot.source = 'AI 扮演虚拟人 · 可编辑';
  } catch (e) {
    slot.answer = buildLocalAnswer(c, state.virtualHuman, state.vhInput);
    slot.source = '本地虚拟人引擎 · 可编辑';
  }
  const el = document.getElementById(`answer-${currentCat}-${i}`);
  if (el) el.value = slot.answer;
  const st = document.getElementById(`status-${currentCat}-${i}`);
  if (st) st.textContent = slot.source;
  updateProgress(); saveState();
  if (btn) { btn.disabled = false; btn.textContent = '让虚拟用户回答'; }
}

/** 批量回答当前类别：一次 AI 调用出整类回答，失败回落本地 */
async function generateCategoryAnswers(cat) {
  const arr = cards[cat].cards;
  const questions = arr.map((c, i) => `${i + 1}. [${c.dim}] ${c.title ? c.title + '｜' : ''}${c.q}${c.followups?.length ? '（追问：' + c.followups.join('；') + '）' : ''}`).join('\n');
  try {
    const text = await callAI(
      '你是「用户研究虚拟人」，严格扮演给定虚拟人按顺序回答一组探索卡片。严格按编号输出与问题数量一致的第一人称回答，每条80字以内，依据已设定事实，不新增设定，输出 JSON 字符串数组。',
      `虚拟人规范全文：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\n探索类别：${cards[cat].name}（${cards[cat].subtitle}）\n问题卡片：\n${questions}\n\n请按顺序输出 ${arr.length} 条回答：`,
      1500
    );
    const answers = parseAIAnswerList(text, arr.length);
    if (answers.length < arr.length) throw new Error('回答条数不足');
    arr.forEach((c, i) => { const s = ensureAnswerSlot(cat, i); s.answer = answers[i]; s.source = 'AI 扮演虚拟人 · 可编辑'; });
    return 'ai';
  } catch (e) {
    arr.forEach((c, i) => { const s = ensureAnswerSlot(cat, i); s.answer = buildLocalAnswer(c, state.virtualHuman, state.vhInput); s.source = '本地虚拟人引擎 · 可编辑'; });
    return 'local';
  }
}
async function generateAllAnswers() {
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
  const modes = [];
  for (const cat of ['interview', 'observe', 'experience']) modes.push(await generateCategoryAnswers(cat));
  renderCards();
  if (btn) { btn.disabled = false; btn.textContent = '让虚拟用户回答全部卡片'; }
  toast(modes.includes('ai') ? '三类卡片回答已生成' : '已用本地虚拟人引擎生成回答，可逐条编辑');
}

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
        '你是资深设计思维用户研究者。根据虚拟人规范（含 JTBD）与三类探索卡片的回答，汇总产出一份标准设计思维 Persona。结论必须能追溯到证据，禁止编造证据中没有的具体数字或经历；输出严格 JSON 对象，不要解释文字。',
        `创新主题方向：${state.vhInput?.topic || ''}\n\n虚拟人规范与 JTBD：\n${virtualHumanToMarkdown(state.virtualHuman)}\n\n三类探索证据：\n${evidence}\n\n请输出 JSON 对象，包含：\n{\n${fields}\n}\nmind=所思所想+Vision，act=所表所达，change=Change，support=Support，opportunities=2-3条基于证据的设计机会点。`,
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

// ── 初始化 ──
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  ['vh-topic', 'vh-scene', 'vh-challenge', 'vh-material'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.value = state.vhInput[['topic', 'scene', 'challenge', 'material'][i]] || '';
  });
  renderVH();
  renderCards();
});
