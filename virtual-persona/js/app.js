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
const VP_PROJECTS_KEY    = 'vp_projects_v1';   // 多项目归档库：每个主题/虚拟人一条记录
const VP_VH_LIBRARY_KEY  = 'vp_virtual_humans_v1'; // 已生成虚拟人独立资产库，永不因换项目丢失
const VP_DELETED_VH_KEY  = 'vp_deleted_vh_v1';     // 已删除虚拟人墓碑，防止打开旧项目时复活
const VP_ACTIVE_KEY      = 'vp_active_project_v1';

let state = {
  id: '', name: '', archived: false, finished: false, finishedAt: '', vhId: '', createdAt: '', updatedAt: '', archivedAt: '',
  vhInput: { topic: '', scene: '', challenge: '', material: '' },
  virtualHuman: null, vhSource: '', photo: '', answers: {}, finalPersona: null, finalSource: '',
  jtbdContext: {}, jtbdContextConfirmed: false, jtbdAnswers: {}, finalJTBD: null, finalJTBDSource: '',
  chat: [], cards: null, jtbdCards: null
};
let cards = loadCards();
let currentCat = 'interview';
let jtbdCards = loadJTBDCards();
let currentJtbdCat = 'task';
let cardMode = 'explore'; // explore = Step 2 三类卡片；jtbd = Step 4 JTBD 探索卡片
let chatProjectId = '';   // 「问 TA」始终绑定到具体项目，不做全局单人对话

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
  if (!Array.isArray(state.chat)) state.chat = [];
  if (!state.jtbdContext || typeof state.jtbdContext !== 'object') state.jtbdContext = {};
  if (typeof state.jtbdContextConfirmed !== 'boolean') state.jtbdContextConfirmed = false;
  if (state.cards && state.cards.interview) cards = state.cards;
  if (state.jtbdCards && state.jtbdCards.task) jtbdCards = state.jtbdCards;
}
function saveState() {
  state.cards = cards; state.jtbdCards = jtbdCards;
  state.updatedAt = new Date().toISOString();
  try { localStorage.setItem(VP_STATE_KEY, JSON.stringify(state)); } catch (_) {}
  if (state.id) {
    upsertProject(projectFromState(state));
    try { localStorage.setItem(VP_ACTIVE_KEY, state.id); } catch (_) {}
  }
  renderProjectBar();
}

// ── 多项目管理与自动归档 ──
function uid() { return 'p_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
function loadProjects() {
  try {
    const list = JSON.parse(localStorage.getItem(VP_PROJECTS_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (_) { return []; }
}
function saveProjects(list) {
  try { localStorage.setItem(VP_PROJECTS_KEY, JSON.stringify(list)); } catch (_) {}
}

// ── 已生成虚拟人独立资产库（唯一归档入口） ──
function loadVHLibrary() {
  try {
    const list = JSON.parse(localStorage.getItem(VP_VH_LIBRARY_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (_) { return []; }
}
function saveVHLibrary(list) {
  try { localStorage.setItem(VP_VH_LIBRARY_KEY, JSON.stringify(list)); } catch (_) {}
  const nav = document.getElementById('nav-vh-count');
  if (nav) nav.textContent = String(list.length);
  const num = document.getElementById('home-vh-num');
  if (num) num.textContent = String(list.length);
  const total = document.getElementById('vh-lib-total');
  if (total) total.textContent = list.length + ' 位';
}
function loadDeletedVH() {
  try {
    const list = JSON.parse(localStorage.getItem(VP_DELETED_VH_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (_) { return []; }
}
/** 每个生成过的虚拟人登记一次，按 vhId 去重；复用时保留原始来源项目与主题 */
function registerVirtualHuman(vh, projectId, photo, topic, source, createdAt) {
  if (!vh) return '';
  const vhId = vh.vhId || ('vh_' + String(projectId || '').replace(/^p_/, '') + '_' + Math.random().toString(36).slice(2, 6));
  if (loadDeletedVH().includes(vhId)) return vhId; // 保留原 ID 持续识别墓碑，但不重新登记
  vh.vhId = vhId;
  const old = loadVHLibrary().find(x => x.vhId === vhId);
  const entry = {
    vhId, projectId: old?.projectId || projectId || '', topic: old?.topic || topic || '',
    name: old?.name || vh.portrait?.name || vh.name || '未命名虚拟人', portrait: vh.portrait || {},
    photo: photo || vh.photo || old?.photo || '', confidence: vh.confidence || '',
    modules: JSON.parse(JSON.stringify(vh.modules || {})),
    fourCards: Array.isArray(vh.fourCards) ? vh.fourCards.slice() : [],
    evidence: vh.evidence || null,
    source: old?.source || source || vh.source || 'ai',
    createdAt: old?.createdAt || createdAt || new Date().toISOString()
  };
  const list = loadVHLibrary().filter(x => x.vhId !== vhId);
  list.unshift(entry);
  saveVHLibrary(list);
  return vhId;
}
/** 根据主题与身份推断可复用项目类型，返回 ≤30 字 Brief */
function inferProjectCategory(text) {
  const rules = [
    [/养老|助餐|社区|邻里|老年/, '社区服务'],
    [/医院|医疗|健康|护理|康复|药品/, '健康医疗'],
    [/教育|学习|培训|课程|学员|教学/, '教育学习'],
    [/绩效|团队|管理|职场|汇报|招聘|员工/, '职场管理'],
    [/出行|电车|汽车|交通|通勤|打车/, '出行消费'],
    [/购物|零售|电商|消费|品牌|门店/, '消费零售'],
    [/自由职业|独立|设计|工作室|接单/, '自由职业']
  ];
  for (const [re, label] of rules) if (re.test(text)) return label;
  return '同类';
}
function buildVHBrief(v) {
  const topic = String(v.topic || '').trim() || '已有项目';
  const short = topic.length > 10 ? topic.slice(0, 10) + '…' : topic;
  const cat = inferProjectCategory(topic + ' ' + (v.portrait?.occupation || ''));
  const raw = `来自「${short}」，可用于${cat}${cat === '同类' ? '项目' : '类项目'}`;
  return raw.length > 30 ? raw.slice(0, 29) + '…' : raw;
}
/** 把当前工作状态摘成一条可归档、可迁移的项目记录 */
function projectFromState(s) {
  return {
    id: s.id, name: s.name || s.vhInput?.topic || '未命名项目',
    archived: Boolean(s.archived), finished: Boolean(s.finished), finishedAt: s.finishedAt || '', vhId: s.vhId || '',
    createdAt: s.createdAt || new Date().toISOString(),
    updatedAt: s.updatedAt || new Date().toISOString(), archivedAt: s.archivedAt || '',
    vhInput: JSON.parse(JSON.stringify(s.vhInput || {})),
    virtualHuman: s.virtualHuman ? JSON.parse(JSON.stringify(s.virtualHuman)) : null,
    vhSource: s.vhSource || '', photo: s.photo || '',
    answers: JSON.parse(JSON.stringify(s.answers || {})),
    finalPersona: s.finalPersona || null, finalSource: s.finalSource || '',
    jtbdContext: JSON.parse(JSON.stringify(s.jtbdContext || {})),
    jtbdContextConfirmed: Boolean(s.jtbdContextConfirmed),
    jtbdAnswers: JSON.parse(JSON.stringify(s.jtbdAnswers || {})),
    finalJTBD: s.finalJTBD || null, finalJTBDSource: s.finalJTBDSource || '',
    chat: JSON.parse(JSON.stringify(s.chat || [])),
    cards: s.cards || null, jtbdCards: s.jtbdCards || null
  };
}
function upsertProject(proj) {
  if (!proj || !proj.id) return;
  const list = loadProjects().filter(p => p.id !== proj.id);
  list.unshift(proj);
  saveProjects(list);
}
/** 新项目：独立 ID、独立状态，绝不覆盖已有归档项目 */
function createBlankProject(vhInput = {}) {
  const now = new Date().toISOString();
  state = {
    id: uid(), name: '', archived: false, createdAt: now, updatedAt: now, archivedAt: '',
    vhInput: { topic: '', scene: '', challenge: '', material: '', ...vhInput },
    virtualHuman: null, vhSource: '', photo: '', answers: {}, finalPersona: null, finalSource: '',
    jtbdContext: {}, jtbdContextConfirmed: false, jtbdAnswers: {}, finalJTBD: null, finalJTBDSource: '',
    chat: [], cards: JSON.parse(JSON.stringify(EXPLORE_CARDS)), jtbdCards: JSON.parse(JSON.stringify(JTBD_EXPLORE_CARDS))
  };
  cards = state.cards; jtbdCards = state.jtbdCards;
  currentCat = 'interview'; currentJtbdCat = 'task'; cardMode = 'explore';
  syncInputsFromState();
}
/** 生成虚拟人/载入样例/产出后自动进入「已生成虚拟人」，并登记到虚拟人资产库 */
function archiveCurrentProject(silent = false) {
  if (!state.id) state.id = uid();
  if (!state.name) state.name = state.vhInput?.topic || (state.virtualHuman?.portrait?.name || '未命名项目');
  state.archived = true;
  state.archivedAt = state.archivedAt || new Date().toISOString();
  if (state.virtualHuman) {
    state.vhId = registerVirtualHuman(state.virtualHuman, state.id, state.photo, state.vhInput?.topic, state.vhSource, state.createdAt);
    state.virtualHuman.vhId = state.vhId;
  }
  saveState();
  if (!silent) toast('项目已归档，可在「已生成虚拟人」随时复用');
}
/** 打开一条归档/进行中项目到五步设计舱 */
function applyProject(p) {
  if (!p) return;
  const vh = p.virtualHuman || null;
  const vhId = vh ? registerVirtualHuman(vh, p.id, p.photo || vh.photo, p.vhInput?.topic, p.vhSource, p.createdAt) : '';
  state = {
    ...state,
    id: p.id, name: p.name || p.vhInput?.topic || '未命名项目',
    archived: Boolean(p.archived), finished: Boolean(p.finished), finishedAt: p.finishedAt || '', vhId,
    createdAt: p.createdAt || '', updatedAt: p.updatedAt || '', archivedAt: p.archivedAt || '',
    vhInput: { topic: '', scene: '', challenge: '', material: '', ...(p.vhInput || {}) },
    virtualHuman: vh, vhSource: p.vhSource || '', photo: p.photo || '',
    answers: p.answers || {}, finalPersona: p.finalPersona || null, finalSource: p.finalSource || '',
    jtbdContext: p.jtbdContext || {}, jtbdContextConfirmed: Boolean(p.jtbdContextConfirmed),
    jtbdAnswers: p.jtbdAnswers || {}, finalJTBD: p.finalJTBD || null, finalJTBDSource: p.finalJTBDSource || '',
    chat: Array.isArray(p.chat) ? p.chat : []
  };
  cards = (p.cards && p.cards.interview) ? p.cards : loadCards();
  jtbdCards = (p.jtbdCards && p.jtbdCards.task) ? p.jtbdCards : loadJTBDCards();
  if (state.virtualHuman && !isJTBDContextComplete(state.jtbdContext)) {
    state.jtbdContext = buildJTBDContextFromVH(state.virtualHuman, state.vhInput);
  }
  syncInputsFromState();
}
function syncInputsFromState() {
  ['vh-topic', 'vh-scene', 'vh-challenge', 'vh-material'].forEach((id, i) => {
    const el = document.getElementById(id);
    if (el) el.value = state.vhInput[['topic', 'scene', 'challenge', 'material'][i]] || '';
  });
}
function answerCount(answers) {
  return Object.values(answers || {}).reduce((n, arr) => n + (arr || []).filter(a => a?.answer?.trim()).length, 0);
}
/** 项目完整度：对应五步流程，逐项可核对 */
function projectComplete(p) {
  const a = p.answers || {};
  const exploreOk = ['interview', 'observe', 'experience'].every(cat => (a[cat] || []).some(x => x?.answer?.trim()));
  const jtbdOk = Boolean(p.jtbdContextConfirmed) && answerCount(p.jtbdAnswers) > 0;
  const items = [
    { label: '虚拟人', ok: Boolean(p.virtualHuman) },
    { label: '三类探索', ok: exploreOk },
    { label: 'Persona', ok: Boolean(p.finalPersona) },
    { label: 'JTBD 情境与探索', ok: jtbdOk },
    { label: '最终 JTBD', ok: Boolean(p.finalJTBD) }
  ];
  return { done: items.filter(i => i.ok).length, total: items.length, items };
}
function projectStatus(p) {
  if (p.finished) return { label: '已结束归档', cls: 'high' };
  if (p.virtualHuman) return { label: '进行中', cls: '' };
  return { label: '草稿', cls: 'low' };
}
function renderProjectBar() {
  const nm = document.getElementById('project-bar-name');
  if (nm) nm.textContent = state.name || state.vhInput?.topic || '未命名项目';
  const st = document.getElementById('project-bar-status');
  if (st) { const s = projectStatus(projectFromState(state)); st.textContent = s.label; st.className = 'badge ' + s.cls; }
  const cp = document.getElementById('project-bar-complete');
  if (cp) { const c = projectComplete(projectFromState(state)); cp.textContent = `完整度 ${c.done}/${c.total}`; }
}
function activateView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
}
function goHome() {
  activateView('home'); renderHome(); renderProjectBar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function goVirtualHumans() {
  activateView('vh'); renderVirtualHumans(); renderProjectBar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
const goArchive = goVirtualHumans; // 兼容旧书签 #archive，界面唯一入口为「已生成虚拟人」
function goStudio() {
  activateView('studio'); renderProjectBar(); renderVH(); renderCards(); renderJTBDContext(); renderDeliverable();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
/** 每个项目的「完整度 + 结束归档」开关；结束归档后仍可重新打开继续 */
function finishAndArchive() {
  if (!state.id) { createBlankProject(state.vhInput); saveState(); }
  const c = projectComplete(projectFromState(state));
  if (!state.finished) {
    if (c.done < c.total && !confirm(`当前项目完整度 ${c.done}/${c.total}，还有未完成步骤。确定结束并归档？归档后仍可重新打开继续。`)) return;
    state.finished = true;
    state.finishedAt = new Date().toISOString();
  } else {
    state.finished = false;
    state.finishedAt = '';
  }
  state.archived = true;
  state.archivedAt = state.archivedAt || new Date().toISOString();
  saveState();
  renderVirtualHumans(); renderDeliverable();
  toast(state.finished ? '项目已完整结束归档，可在「已生成虚拟人」随时打开复用' : '已取消结束归档，可继续编辑');
}
function finishProjectById(id, ev) {
  if (ev) ev.stopPropagation();
  const p = loadProjects().find(x => x.id === id);
  if (!p) return;
  const c = projectComplete(p);
  if (!p.finished && c.done < c.total && !confirm(`该项目完整度 ${c.done}/${c.total}，确定结束并归档？归档后仍可重新打开继续。`)) return;
  p.finished = !p.finished;
  p.finishedAt = p.finished ? new Date().toISOString() : '';
  p.archived = true;
  p.archivedAt = p.archivedAt || new Date().toISOString();
  const list = loadProjects().map(x => x.id === id ? p : x);
  saveProjects(list);
  if (state.id === id) applyProject(p);
  renderProjectBar(); renderVirtualHumans(); renderDeliverable();
  toast(p.finished ? '项目已结束归档' : '已取消结束归档，可继续编辑');
}
function toggleNewProject() {
  const body = document.getElementById('new-proj-body');
  const arrow = document.getElementById('new-proj-arrow');
  if (!body) return;
  body.hidden = !body.hidden;
  if (arrow) arrow.textContent = body.hidden ? '展开 ▾' : '收起 ▴';
  if (!body.hidden) document.getElementById('new-proj-topic')?.focus();
}
function startNewProject() {
  const get = id => (document.getElementById(id)?.value || '').trim();
  const vhInput = { topic: get('new-proj-topic'), scene: get('new-proj-scene'), challenge: get('new-proj-challenge'), material: get('new-proj-material') };
  const name = get('new-proj-name') || vhInput.topic;
  if (!name && !vhInput.topic && !vhInput.scene && !vhInput.challenge) {
    toast('请先填写创新主题方向或项目名称', 'error');
    return;
  }
  createBlankProject(vhInput);
  state.name = name;
  saveState();
  ['new-proj-name', 'new-proj-topic', 'new-proj-scene', 'new-proj-challenge', 'new-proj-material'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  const body = document.getElementById('new-proj-body');
  if (body) body.hidden = true;
  const arrow = document.getElementById('new-proj-arrow');
  if (arrow) arrow.textContent = '展开 ▾';
  goStep(1);
  toast('新项目已启动，生成虚拟人后自动进入「已生成虚拟人」');
}
function openProject(id) {
  const p = loadProjects().find(x => x.id === id);
  if (!p) { toast('项目不存在或已被删除', 'error'); return; }
  applyProject(p);
  saveState();
  goStudio();
}
function deleteProject(id, ev) {
  if (ev) ev.stopPropagation();
  if (!confirm('确定删除这个项目及其归档记录？此操作不可撤销（已生成虚拟人仍保留在虚拟人资产库）。')) return;
  const list = loadProjects().filter(p => p.id !== id);
  saveProjects(list);
  if (state.id === id) {
    if (list.length) applyProject(list[0]); else createBlankProject();
    saveState();
  }
  renderHome(); renderVirtualHumans();
  toast('项目已删除，虚拟人资产仍可复用');
}
let archiveFilter = 'all';
function setArchiveFilter(f) {
  archiveFilter = f;
  document.querySelectorAll('#archive-filters .filter-tab').forEach(b => b.classList.toggle('active', b.dataset.filter === f));
  renderVirtualHumans();
}
function renderItemHTML(p) {
  const e = escapeHtml;
  const vh = p.virtualHuman, port = vh?.portrait || {};
  const photo = p.photo || vh?.photo || '';
  const s = projectStatus(p), c = projectComplete(p);
  const name = vh ? (port.name || vh.name || '未命名虚拟人') : (p.name || '未命名项目');
  const chips = [
    `<span class="chip ${vh ? 'on' : ''}">虚拟人 ${vh ? '✓' : '—'}</span>`,
    `<span class="chip ${answerCount(p.answers) ? 'on' : ''}">探索 ${answerCount(p.answers)}/18</span>`,
    `<span class="chip ${p.finalPersona ? 'on' : ''}">Persona ${p.finalPersona ? '✓' : '—'}</span>`,
    `<span class="chip ${p.finalJTBD ? 'on' : ''}">JTBD ${p.finalJTBD ? '✓' : '—'}</span>`,
    p.finished ? '<span class="chip arch">已结束归档</span>' : ''
  ].join('');
  const sub = [p.vhInput?.topic, port.age && `${port.age} · ${port.occupation} · ${port.city}`, p.vhInput?.scene]
    .filter(Boolean).join(' · ');
  return `<div class="proj-item">
    ${photo ? `<img src="${e(photo)}" alt="">` : '<div class="proj-avatar-ph">+</div>'}
    <div class="proj-main">
      <div class="proj-title">${e(name)} <span class="badge ${s.cls}">${e(s.label)}</span></div>
      <div class="proj-sub">${e(sub || '尚未填写主题')}</div>
      <div class="proj-chips">${chips}</div>
      <div class="muted" style="margin-top:6px">完整度 ${c.done}/${c.total} · ${c.items.map(i => e(i.label) + (i.ok ? '✓' : '—')).join(' / ')}</div>
      <div class="complete-bar"><div class="complete-fill" style="width:${Math.round(c.done / c.total * 100)}%"></div></div>
      ${p.finishedAt ? `<div class="muted" style="margin-top:6px">结束归档于 ${e(p.finishedAt.slice(0, 10))}</div>` : ''}
    </div>
    <div class="proj-actions">
      <button class="btn btn-sm btn-primary" onclick="openProject('${e(p.id)}')">${p.finished ? '打开复用' : '继续'}</button>
      <button class="btn btn-sm" onclick="finishProjectById('${e(p.id)}', event)">${p.finished ? '重新打开' : '结束归档'}</button>
      ${vh ? `<button class="btn btn-sm" onclick="openChat('${e(p.id)}')">问 TA</button>` : ''}
      <button class="btn btn-sm" onclick="exportProjectById('${e(p.id)}', event)">导出</button>
      <button class="btn btn-sm" onclick="deleteProject('${e(p.id)}', event)">删除</button>
    </div>
  </div>`;
}
function renderHome() {
  const list = loadProjects().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const vhCount = loadVHLibrary().length;
  const stats = document.getElementById('home-stats');
  if (stats) stats.innerHTML = [
    ['项目总数', list.length], ['已结束归档', list.filter(p => p.finished).length],
    ['已生成虚拟人', vhCount],
    ['已产出 Persona', list.filter(p => p.finalPersona).length],
    ['已产出 JTBD', list.filter(p => p.finalJTBD).length]
  ].map(([k, v]) => `<div class="stat-pill"><b>${v}</b>${k}</div>`).join('');
  const vnum = document.getElementById('home-vh-num');
  if (vnum) vnum.textContent = String(vhCount);
  const vnav = document.getElementById('nav-vh-count');
  if (vnav) vnav.textContent = String(vhCount);
  const vtotal = document.getElementById('vh-lib-total');
  if (vtotal) vtotal.textContent = vhCount + ' 位';
}
/** 唯一归档视图「已生成虚拟人」：虚拟人资产（含 Brief、删除）+ 全部已启动项目与产出 */
function renderVirtualHumans() {
  const q = (document.getElementById('vh-search')?.value || '').trim().toLowerCase();
  const e = escapeHtml;
  const vhList = loadVHLibrary().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const vhHit = q ? vhList.filter(v => [v.name, v.portrait?.occupation, v.portrait?.city, v.topic, buildVHBrief(v)]
    .some(x => String(x || '').toLowerCase().includes(q))) : vhList;
  const out = document.getElementById('vh-lib-list');
  if (out) out.innerHTML = vhHit.length ? vhHit.map(v => `<div class="vh-lib-item">
    <img src="${e(v.photo || '')}" alt="">
    <div class="proj-main">
      <div class="proj-title">${e(v.name)} <span class="badge">${e(v.source === 'sample' ? '教学样例' : v.source === 'reuse' ? '复用' : 'AI 生成')}</span></div>
      <div class="proj-sub">${e([v.portrait?.age, v.portrait?.occupation, v.portrait?.city].filter(Boolean).join(' · '))}</div>
      <div class="vh-brief">${e(buildVHBrief(v))}</div>
      <div class="proj-actions" style="margin-top:10px">
        <button class="btn btn-sm btn-primary" onclick="reuseVirtualHuman('${e(v.vhId)}')">复用到新项目</button>
        ${v.projectId ? `<button class="btn btn-sm" onclick="openProject('${e(v.projectId)}')">打开所在项目</button>
        <button class="btn btn-sm" onclick="openChat('${e(v.projectId)}')">问 TA</button>` : ''}
        <button class="btn btn-sm" onclick="exportVHById('${e(v.vhId)}')">导出规范</button>
        <button class="btn btn-sm btn-del" onclick="deleteVirtualHuman('${e(v.vhId)}', event)">删除</button>
      </div>
    </div>
  </div>`).join('') : '<div class="empty-state">还没有已生成的虚拟人。启动项目并生成虚拟人后会自动收录到这里。</div>';

  const projects = loadProjects().sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const filtered = projects.filter(p => archiveFilter === 'active' ? !p.finished : archiveFilter === 'finished' ? p.finished : true);
  const pHit = q ? filtered.filter(p => {
    const port = p.virtualHuman?.portrait || {};
    return [p.name, p.vhInput?.topic, p.vhInput?.scene, port.name, port.occupation, port.city]
      .some(x => String(x || '').toLowerCase().includes(q));
  }) : filtered;
  const pout = document.getElementById('archive-list');
  if (pout) pout.innerHTML = pHit.length
    ? pHit.map(renderItemHTML).join('')
    : `<div class="empty-state">${projects.length ? '没有匹配的项目' : '暂无已启动项目。回主页点「＋ 新启动项目」开始。'}</div>`;
  const nav = document.getElementById('nav-vh-count');
  if (nav) nav.textContent = String(vhList.length);
  const hnum = document.getElementById('home-vh-num');
  if (hnum) hnum.textContent = String(vhList.length);
  const vtotal = document.getElementById('vh-lib-total');
  if (vtotal) vtotal.textContent = vhList.length + ' 位';
}
/** 删除已生成虚拟人；记墓碑防止打开历史项目时复活，历史项目与产出保留 */
function deleteVirtualHuman(vhId, ev) {
  if (ev) ev.stopPropagation();
  const v = loadVHLibrary().find(x => x.vhId === vhId);
  if (!v) return;
  if (!confirm(`确定删除已生成虚拟人「${v.name}」？删除后不再出现在资产库，历史项目与产出仍保留。`)) return;
  const tombstones = loadDeletedVH();
  if (!tombstones.includes(vhId)) tombstones.push(vhId);
  try { localStorage.setItem(VP_DELETED_VH_KEY, JSON.stringify(tombstones)); } catch (_) {}
  saveVHLibrary(loadVHLibrary().filter(x => x.vhId !== vhId));
  renderVirtualHumans(); renderHome();
  toast('已生成虚拟人已删除');
}
function reuseVirtualHuman(vhId) {
  const v = loadVHLibrary().find(x => x.vhId === vhId);
  if (!v) { toast('虚拟人不存在', 'error'); return; }
  const vh = { name: v.name, portrait: v.portrait, photo: v.photo, confidence: v.confidence, modules: v.modules, fourCards: v.fourCards, evidence: v.evidence, vhId: v.vhId, source: 'reuse' };
  createBlankProject({ topic: v.topic || '', scene: '', challenge: '', material: '' });
  state.name = v.topic || (v.name + ' · 复用项目');
  state.virtualHuman = vh;
  state.photo = v.photo || pickPortrait(vh);
  state.vhSource = 'reuse';
  state.vhId = v.vhId;
  state.jtbdContext = buildJTBDContextFromVH(vh, state.vhInput);
  archiveCurrentProject(true);
  goStep(1);
  toast('已复用已生成虚拟人，无需重新创造');
}
function exportVHById(vhId) {
  const v = loadVHLibrary().find(x => x.vhId === vhId);
  if (!v) return;
  downloadText(`虚拟人-${(v.name || '未命名').replace(/[\\/:*?"<>|]/g, '')}.md`,
    virtualHumanToMarkdown({ name: v.name, portrait: v.portrait, confidence: v.confidence, modules: v.modules, fourCards: v.fourCards, evidence: v.evidence }));
}
function exportProjectById(id, ev) {
  if (ev) ev.stopPropagation();
  const p = loadProjects().find(x => x.id === id);
  if (!p) return;
  const bundle = exportProjectBundle(p);
  const name = (bundle.topic || p.name || '虚拟人项目').replace(/[\\/:*?"<>|]/g, '');
  downloadText(`虚拟人项目包-${name}.json`, JSON.stringify(bundle, null, 2));
  toast('项目包已导出（含主题、虚拟人、探索、Persona、JTBD）');
}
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
    vh.photo = pickPortrait(vh);
    if (!state.id) createBlankProject(inp);
    state.name = inp.topic || state.name;
    state.virtualHuman = vh;
    state.photo = vh.photo;
    state.vhSource = 'ai';
    state.answers = {};       // 换了虚拟人，旧探索回答作废
    state.jtbdContext = buildJTBDContextFromVH(vh, inp);
    state.jtbdContextConfirmed = false;
    state.jtbdAnswers = {};
    state.finalPersona = null;
    state.finalJTBD = null;
    state.chat = [];
    archiveCurrentProject(true);   // 生成即归档，供未来复用
    renderVH(); renderJTBDContext(); renderDeliverable();
    toast('具体虚拟人已生成并通过 5 问门禁，已自动归档');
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
  // 当前项目若还没有虚拟人，直接装入当前项目；已有虚拟人时才新建项目，避免「水杯」这类草稿被架空
  if (!state.id || state.virtualHuman) {
    createBlankProject({ topic: s.topic, scene: s.scene, challenge: s.challenge, material: '' });
    state.name = s.label || s.topic;
  } else {
    state.vhInput = { topic: s.topic, scene: s.scene, challenge: s.challenge, material: '' };
    state.name = state.name || s.label || s.topic;
    state.answers = {};
    state.jtbdAnswers = {};
    state.finalPersona = null;
    state.finalJTBD = null;
    state.jtbdContextConfirmed = false;
    state.chat = [];
    syncInputsFromState();
  }
  state.virtualHuman = JSON.parse(JSON.stringify(s));
  state.photo = s.photo || pickPortrait(s);
  state.vhSource = 'sample';
  state.jtbdContext = buildJTBDContextFromVH(state.virtualHuman, state.vhInput);
  archiveCurrentProject(true);   // 样例也登记到虚拟人资产库，不丢
  renderVH(); renderCards(); renderJTBDContext(); renderDeliverable();
  toast('已载入具体样例虚拟人并自动归档，学员可直接用三类卡片探索');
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
  const photo = state.photo || pickPortrait(vh);

  const row = (k, v) => `<div class="vh-cfield"><b>${e(k)}</b>${e(v || '—')}</div>`;
  const modHtml = VH_MODULES.filter(m => m.id !== '7').map(mod => `
    <div class="vh-cblock"><h4>${mod.id}. ${e(mod.title)}</h4>
      ${mod.fields.map(f => row(f, vh.modules?.[mod.id]?.[f])).join('')}
    </div>`).join('');

  out.innerHTML = `
    <div class="card vh-compact">
      <div class="vh-head">
        <img src="${e(photo)}" alt="" style="width:44px;height:54px;object-fit:cover;border-radius:6px">
        <div>
          <div class="vh-name">${e(p.name || vh.name || '未命名虚拟人')}</div>
          <div class="portrait-line" style="margin-top:0">${[p.age, p.occupation, p.city].filter(Boolean).map(e).join(' · ')}</div>
        </div>
        <span class="badge ${badgeClass}">置信度 ${e(conf)}</span>
        <span class="badge">${vh.source === 'sample' ? '教学样例' : vh.source === 'ai' ? 'AI · 门禁通过' : '自定义'}</span>
        <span class="badge ${checks.every(c => c.pass) ? 'high' : 'low'}" title="${e(checks.map(c => c.q).join(' / '))}">5 问 ${checks.filter(c => c.pass).length}/5</span>
      </div>
      <div class="muted" style="margin-top:6px">${e(p.oneLine || '')}　「${e(p.quote || '')}」</div>
      <div class="actions" style="margin-top:10px">
        <button class="btn btn-sm" onclick="toggleVHDetail()">展开规范 8 模块</button>
        <button class="btn btn-sm" onclick="exportVH()">导出虚拟人</button>
        <button class="btn btn-sm" onclick="clearVirtualHuman()">换一位</button>
      </div>
    </div>

    <div class="vh-detail" id="vh-detail" hidden>
      <div class="vh-cgrid">${modHtml}
        <div class="vh-cblock"><h4>7. 四卡问答预演</h4>
          ${(vh.fourCards || []).map(l => `<div class="vh-cline">· ${e(l)}</div>`).join('')}
        </div>
      </div>
      <div class="card" style="margin-top:12px">
        <div class="check-list">${checks.map(c => `<div class="check-item ${c.pass ? 'pass' : ''}"><span>${c.pass ? '✓' : '○'}</span><span>${e(c.q)}</span></div>`).join('')}</div>
      </div>
    </div>`;
  document.getElementById('vh-next-wrap').hidden = false;
}
function toggleVHDetail() {
  const el = document.getElementById('vh-detail');
  if (!el) return;
  el.hidden = !el.hidden;
  const btn = event?.currentTarget;
  if (btn) btn.textContent = el.hidden ? '展开规范 8 模块' : '收起规范 8 模块';
}
function clearVirtualHuman() {
  state.virtualHuman = null;
  state.vhSource = '';
  state.archived = false;
  state.archivedAt = '';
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
  activateView('studio');
  if (n >= 2 && !state.virtualHuman) { toast('请先让 AI 设计一位虚拟人', 'error'); goStep(1); return; }
  cardMode = (n === 4 || n === 5) ? 'jtbd' : 'explore';
  if (!state.id) { createBlankProject(state.vhInput); saveState(); }
  if (n === 3 && state.virtualHuman) archiveCurrentProject(true);  // 产出 Persona 后自动归档
  if (n === 5 && state.virtualHuman) archiveCurrentProject(true);  // 产出 JTBD 后自动归档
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
  if (n === 4 || n === 5) renderJTBDContext();
  if (n === 5) renderDeliverable();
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
    ? buildLocalJTBDAnswer(c, state.virtualHuman, state.vhInput, state.jtbdContext)
    : buildLocalAnswer(c, state.virtualHuman, state.vhInput);
}
/** JTBD 探索前必须先填写情境与行动 */
function assertJTBDReady() {
  if (cardMode !== 'jtbd') return true;
  if (state.jtbdContextConfirmed && isJTBDContextComplete(state.jtbdContext)) return true;
  toast('请先确认上方「场景与挑战」「用户任务和行动」再探索 JTBD', 'error');
  return false;
}

/** 单卡回答：AI 扮演已设计好的虚拟人；失败回落本地引擎（严格依据虚拟人 8 模块 + JTBD 情境） */
async function generateOneAnswer(i) {
  if (!assertJTBDReady()) return;
  const st = cardStore(), c = st.cards[st.cat].cards[i], slot = ensureAnswerSlot(st.cat, i);
  const btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '回答中…'; }
  try {
    const text = await callAI(
      '你是「用户研究虚拟人」，严格扮演下方给定的虚拟人回答学员的探索卡片。只用第一人称，依据已设定的场景、行动链、替代方案、关键观众、约束与情感冲突作答，不得新增设定、不得说教、不写解释，90字以内。',
      `虚拟人规范全文：\n${virtualHumanToMarkdown(state.virtualHuman)}\n${st.isJTBD ? '\n【本次 JTBD 情境与行动（使用者输入，优先于设定）】\n' + jtbdContextToText(state.jtbdContext) + '\n' : ''}\n探索类别：${st.cards[st.cat].name}\n卡片维度：${c.dim}\n卡片主题：${c.title || ''}\n主问题：${c.q}\n追问要点：${(c.followups || []).join(' / ')}\n\n请直接输出这位虚拟人的第一人称回答：`,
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
  if (!assertJTBDReady()) return 'blocked';
  const st = cardStore(), arr = st.cards[cat].cards;
  const questions = arr.map((c, i) => `${i + 1}. [${c.dim}] ${c.title ? c.title + '｜' : ''}${c.q}${c.followups?.length ? '（追问：' + c.followups.join('；') + '）' : ''}`).join('\n');
  try {
    const text = await callAI(
      '你是「用户研究虚拟人」，严格扮演给定虚拟人按顺序回答一组探索卡片。严格按编号输出与问题数量一致的第一人称回答，每条80字以内，依据已设定事实，不新增设定，输出 JSON 字符串数组。',
      `虚拟人规范全文：\n${virtualHumanToMarkdown(state.virtualHuman)}\n${st.isJTBD ? '\n【本次 JTBD 情境与行动（使用者输入，优先于设定）】\n' + jtbdContextToText(state.jtbdContext) + '\n' : ''}\n探索类别：${st.cards[cat].name}（${st.cards[cat].subtitle}）\n问题卡片：\n${questions}\n\n请按顺序输出 ${arr.length} 条回答：`,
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
  if (!assertJTBDReady()) return;
  const st = cardStore(), btn = event?.currentTarget;
  if (btn) { btn.disabled = true; btn.textContent = '生成中…'; }
  const modes = [];
  for (const cat of Object.keys(st.cards)) modes.push(await generateCategoryAnswers(cat));
  renderCards();
  if (btn) { btn.disabled = false; btn.textContent = '让虚拟用户回答全部卡片'; }
  toast(modes.includes('ai') ? `${st.isJTBD ? 'JTBD 探索' : '三类卡片'}回答已生成` : '已用本地虚拟人引擎生成回答，可逐条编辑');
}
// ── Step 4 前置：场景与挑战 + 用户任务和行动 ──
function renderJTBDContext() {
  const box = document.getElementById('jtbd-context-form');
  if (!box) return;
  if (!state.virtualHuman && !state.jtbdContext?.time) {
    state.jtbdContext = buildJTBDContextFromVH(null, state.vhInput);
  }
  const ctx = state.jtbdContext;
  box.innerHTML = JTBD_CONTEXT_FIELDS.map(g => `
    <div class="ctx-group"><h4>${escapeHtml(g.group)}${g.key === 'situation' ? '（必填）' : '（必填）'}</h4>
      <div class="ctx-grid">
        ${g.fields.map(f => `<div><label>${escapeHtml(f.label)}${JTBD_CONTEXT_REQUIRED.includes(f.key) ? ' *' : ''}</label>
          <textarea id="ctx-${f.key}" placeholder="${escapeHtml(f.ph)}" oninput="saveJTBDContextField('${f.key}', this.value)">${escapeHtml(ctx[f.key] || '')}</textarea></div>`).join('')}
      </div>
    </div>`).join('') +
    `<div class="ctx-lock" id="ctx-status">${state.jtbdContextConfirmed && isJTBDContextComplete(ctx) ? '情境已确认，可进入下方 JTBD 探索。' : isJTBDContextComplete(ctx) ? '已预填完整，请核对后点「保存情境」才能解锁 JTBD 探索。' : '请先填满带 * 的必填项，才能解锁 JTBD 探索卡片。'}</div>`;
  const body = document.getElementById('jtbd-explore-body');
  if (body) body.hidden = !(state.jtbdContextConfirmed && isJTBDContextComplete(ctx));
}
function saveJTBDContextField(key, val) {
  state.jtbdContext[key] = val.trim();
  state.jtbdContextConfirmed = false;   // 任何修改都要重新确认，防止用旧上下文答新题
  const ok = isJTBDContextComplete(state.jtbdContext);
  const st = document.getElementById('ctx-status');
  if (st) st.textContent = ok ? '已修改，请点「保存情境」重新解锁 JTBD 探索。' : '请先填满带 * 的必填项，才能解锁 JTBD 探索卡片。';
  saveState();
}
function confirmJTBDContext() {
  if (!isJTBDContextComplete(state.jtbdContext)) {
    toast('还有带 * 的必填项未填写', 'error');
    const missing = JTBD_CONTEXT_REQUIRED.filter(k => !String(state.jtbdContext[k] || '').trim());
    const first = document.getElementById('ctx-' + missing[0]);
    if (first) first.focus();
    return;
  }
  state.jtbdContextConfirmed = true;
  const body = document.getElementById('jtbd-explore-body');
  if (body) body.hidden = false;
  saveState(); renderJTBDContext(); renderCards();
  toast('情境已保存，AI 将据此结合虚拟人回答 JTBD 卡片');
}
function editJTBDContext() {
  state.jtbdContextConfirmed = false;
  const body = document.getElementById('jtbd-explore-body');
  if (body) body.hidden = true;
  saveState(); renderJTBDContext();
  window.scrollTo({ top: 0, behavior: 'smooth' });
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
  renderPersonaCard();
}
/** 标准设计思维 Persona 卡片：照片 + Bio + 关键事实 + 目标/挫败/行为/决策 */
function renderPersonaCard() {
  const out = document.getElementById('persona-output');
  if (!state.finalPersona) { out.innerHTML = '<div class="muted">还没有探索回答，请先在「学员对虚拟人探索」里让虚拟用户回答或手填内容。</div>'; return; }
  const d = buildPersonaCard(state.finalPersona, state.virtualHuman, state.photo);
  const e = escapeHtml;
  const sec = (title, lines, color) => `<div class="pcard-sec" style="border-left-color:${color}"><h4>${e(title)}</h4><ul>${(lines || []).filter(Boolean).map(l => `<li>${e(l)}</li>`).join('')}</ul></div>`;
  const photo = d.photo || pickPortrait(state.virtualHuman);
  out.innerHTML = `
    <div class="pcard">
      <div class="pcard-top">
        <div class="pcard-eyebrow">${e(state.vhInput?.topic ? '创新主题：' + state.vhInput.topic + ' · ' : '')}DESIGN THINKING PERSONA · ${state.finalSource === 'ai' ? 'AI 汇总' : '本地汇总'}</div>
        <div class="pcard-title">${e(d.name)} · ${e(d.tagline || d.roleLine)}</div>
      </div>
      <div class="pcard-body">
        <div class="pcard-left">
          <img class="pcard-photo" src="${e(photo)}" alt="${e(d.name)}">
          <div class="pcard-name">${e(d.name)}</div>
          <div class="pcard-role">${e(d.roleLine)}</div>
          ${d.quote ? `<div class="pcard-quote">“${e(d.quote)}”</div>` : ''}
          ${d.bio ? `<div class="pcard-bio"><b>Bio</b><br>${e(d.bio)}</div>` : ''}
          <div class="photo-tools">
            <button class="btn btn-sm" onclick="document.getElementById('photo-upload').click()">上传头像</button>
            <button class="btn btn-sm" onclick="toggleGallery()">换内置头像</button>
          </div>
          <div class="photo-gallery" id="photo-gallery" hidden>
            ${PORTRAITS.map(p => `<img src="${e(p.file)}" title="${e(p.label)}" class="${photo === p.file ? 'sel' : ''}" onclick="choosePortrait('${p.file}')">`).join('')}
          </div>
        </div>
        <div class="pcard-right">
          ${sec('Bio · 背景', [d.bio], '#6366f1')}
          ${sec('关键事实', d.facts, '#0ea5e9')}
          ${sec('Goals · 目标与动机', d.goals, '#10b981')}
          ${sec('Frustrations · 痛点与挫败', d.frustrations, '#f43f5e')}
          ${sec('Behaviors · 行为与习惯', d.behaviors, '#f59e0b')}
          ${sec('How They Decide · 决策与机会', [...(d.decision || []), ...(d.opportunities || []).map(x => '机会：' + x)], '#8b5cf6')}
          <div class="pcard-foot">${e(d.evidence)} · 头像：人形剪影 / 卡通线描｜${state.finalSource === 'local' ? '<button class="toggle-link" onclick="renderFinalPersona(true)">用 AI 重新汇总</button>' : '基于探索证据'}</div>
        </div>
      </div>
    </div>`;
}
function toggleGallery() {
  const g = document.getElementById('photo-gallery');
  if (g) g.hidden = !g.hidden;
}
function choosePortrait(file) {
  state.photo = file;
  if (state.virtualHuman) state.virtualHuman.photo = file;
  saveState(); renderPersonaCard(); renderVH();
  toast('已更换肖像');
}
function uploadPortrait(event) {
  const f = event?.target?.files?.[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    // 缩放到 400x500，避免 localStorage 超限
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = 400; cv.height = 500;
      const ctx = cv.getContext('2d');
      const r = Math.max(400 / img.width, 500 / img.height);
      const w = img.width * r, h = img.height * r;
      ctx.drawImage(img, (400 - w) / 2, (500 - h) / 2, w, h);
      state.photo = cv.toDataURL('image/jpeg', 0.82);
      if (state.virtualHuman) state.virtualHuman.photo = state.photo;
      saveState(); renderPersonaCard(); renderVH();
      toast('头像已保存（仅存本机浏览器）');
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(f);
  event.target.value = '';
}
/** 读取肖像 JPEG 字节供 PPT 嵌入 */
async function photoBytes(src) {
  if (!src) return null;
  try {
    if (src.startsWith('data:')) {
      const bin = atob(src.split(',')[1]);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    const r = await fetch(src);
    return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  } catch (_) { return null; }
}
function downloadBlob(filename, bytes, mime) {
  const blob = new Blob([bytes], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  URL.revokeObjectURL(a.href);
}
function copyPersona() {
  const d = buildPersonaCard(state.finalPersona, state.virtualHuman, state.photo);
  if (!state.finalPersona) { toast('请先生成画像', 'error'); return; }
  const txt = [`# Persona · ${d.name}`, d.tagline, '', `Bio：${d.bio}`, '关键事实：' + d.facts.join('；'),
    '目标：' + d.goals.join('；'), '痛点：' + d.frustrations.join('；'), '行为：' + d.behaviors.join('；'),
    '决策与机会：' + [...d.decision, ...d.opportunities].join('；'), `金句：“${d.quote}”`].join('\n');
  navigator.clipboard?.writeText(txt).then(() => toast('已复制卡片文字')).catch(() => toast('复制失败，请用下载', 'error'));
}
async function downloadPersonaPPT() {
  if (!state.finalPersona) { toast('请先生成 Persona 卡片', 'error'); return; }
  const d = buildPersonaCard(state.finalPersona, state.virtualHuman, state.photo);
  const bytes = buildPersonaPPTX(d, await photoBytes(d.photo));
  downloadBlob(`Persona-${d.name.replace(/[\\/:*?"<>|]/g, '')}.pptx`, bytes,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  toast('单页 Persona PPT 已下载');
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
  renderJTBDCard();
  renderDeliverable();
}
/** JTBD 卡片：Job Statement + 四类任务，一屏可读、可直出单页 PPT */
function renderJTBDCard() {
  const out = document.getElementById('jtbd-output');
  if (!state.finalJTBD) { out.innerHTML = '<div class="muted">还没有 JTBD 探索回答，请先在「对虚拟人 JTBD 探索」里完成情境输入并让虚拟用户回答。</div>'; return; }
  const d = buildJTBDCardData(state.finalJTBD, state.virtualHuman, state.vhInput?.topic);
  const e = escapeHtml;
  const photo = d.photo || pickPortrait(state.virtualHuman);
  const sec = (title, lines, color) => `<div class="jcard-sec" style="border-left-color:${color}"><h4>${e(title)}</h4><ul>${(lines || []).filter(Boolean).map(l => `<li>${e(l)}</li>`).join('')}</ul></div>`;
  out.innerHTML = `
    <div class="jcard">
      <div class="jcard-top">
        <div class="jcard-eyebrow">${e(state.vhInput?.topic ? '创新主题：' + state.vhInput.topic + ' · ' : '')}JOBS TO BE DONE · ${state.finalJTBDSource === 'ai' ? 'AI 汇总' : '本地汇总'}</div>
        <div class="jcard-title">JTBD · ${e(d.name)}　<span style="font-size:12px;color:#cbd5e1;font-weight:400">${e(d.roleLine)}</span></div>
      </div>
      <div class="jcard-statement"><b>JOB STATEMENT</b>${e(d.statement)}</div>
      <div class="jcard-grid">
        ${sec('1 功能性任务 · Functional', d.functional, '#10b981')}
        ${sec('2 社会情感任务 · Social', d.social, '#f97316')}
        ${sec('3 个人情感任务 · Emotional', d.emotional, '#ec4899')}
        ${sec('4 约束与权衡 · Constraints', d.constraints, '#6366f1')}
        <div class="pcard-foot" style="grid-column:1/-1">情境：${e((d.situation || []).join(' / '))}　｜　头像：人形剪影 / 卡通线描${state.finalJTBDSource === 'local' ? '　<button class="toggle-link" onclick="renderFinalJTBD(true)">用 AI 重新汇总</button>' : ''}
          <div style="float:right"><img src="${e(photo)}" alt="" style="width:34px;height:42px;object-fit:cover;border-radius:4px;vertical-align:middle"></div>
        </div>
      </div>
    </div>`;
}
function copyJTBDResult() {
  if (!state.finalJTBD) { toast('请先汇总产出 JTBD', 'error'); return; }
  const md = jtbdToMarkdown(state.finalJTBD);
  navigator.clipboard?.writeText(md).then(() => toast('已复制 JTBD 文字')).catch(() => toast('复制失败，请用下载', 'error'));
}
async function downloadJTBDPPT() {
  if (!state.finalJTBD) { toast('请先汇总产出 JTBD', 'error'); return; }
  const d = buildJTBDCardData(state.finalJTBD, state.virtualHuman, state.vhInput?.topic);
  const bytes = buildJTBDPPTX(d, await photoBytes(d.photo || pickPortrait(state.virtualHuman)));
  downloadBlob(`JTBD-${d.name.replace(/[\\/:*?"<>|]/g, '')}.pptx`, bytes,
    'application/vnd.openxmlformats-officedocument.presentationml.presentation');
  toast('单页 JTBD PPT 已下载');
}

// ── 最终交付：明示 2 个可存储、可迁移、可使用的资产 ──
function renderDeliverable() {
  const out = document.getElementById('deliverable-output');
  if (!out || !state.virtualHuman) return;
  const p = state.virtualHuman.portrait || {};
  const photo = state.photo || pickPortrait(state.virtualHuman);
  const e = escapeHtml;
  const topic = state.vhInput?.topic || '（未填写创新挑战主题）';
  const scene = state.vhInput?.scene || '';
  const challenge = state.vhInput?.challenge || '';
  out.innerHTML = `
    <div class="card deliverable">
      <h3>最终交付 · 两项可复用的核心资产</h3>
      <div class="muted">该项目已自动归档，可在顶栏「已生成虚拟人」随时打开复用；导出「项目包」即可迁移到另一台机器或分享给学员。「问 TA」会基于本项目的主题、虚拟人设定、探索回答、Persona 与 JTBD 综合回应。</div>
      <div class="d-grid">
        <div class="d-box">
          <b>1. 创新挑战主题</b>
          <div class="d-val">${e(topic)}</div>
          <div class="d-sub">${e([scene, challenge].filter(Boolean).join(' · '))}</div>
        </div>
        <div class="d-box">
          <b>2. 相关虚拟人</b>
          <div class="d-mini"><img src="${e(photo)}" alt=""><div>
            <div class="d-val">${e(p.name || state.virtualHuman.name)}</div>
            <div class="d-sub">${e([p.age, p.occupation, p.city].filter(Boolean).join(' · '))}</div>
          </div></div>
        </div>
      </div>
      <div class="actions" style="margin-top:0">
        <button class="btn btn-primary" onclick="openChat(state.id)">问 TA</button>
        <button class="btn" onclick="exportProject()">导出项目包 .json</button>
        <button class="btn" onclick="document.getElementById('import-file').click()">导入项目包</button>
        <button class="btn" onclick="finishAndArchive()">结束并归档</button>
      </div>
    </div>`;
}
function exportProject() {
  const bundle = exportProjectBundle(state);
  const name = (bundle.topic || bundle.virtualHuman?.portrait?.name || '虚拟人项目').replace(/[\\/:*?"<>|]/g, '');
  downloadText(`虚拟人项目包-${name}.json`, JSON.stringify(bundle, null, 2));
  toast('项目包已导出（含主题、虚拟人、探索、Persona、JTBD）');
}
async function importProject(event) {
  const f = event?.target?.files?.[0];
  if (!f) return;
  try {
    const o = JSON.parse(await f.text());
    if (!validateProjectBundle(o)) throw new Error('文件格式不符');
    createBlankProject(o.vhInput || {});
    state.name = o.topic || o.virtualHuman?.portrait?.name || '导入项目';
    state.virtualHuman = o.virtualHuman;
    state.vhSource = o.vhSource || 'import';
    state.photo = o.photo || o.virtualHuman.photo || '';
    state.answers = o.answers || {};
    state.finalPersona = o.finalPersona || null; state.finalSource = 'import';
    state.jtbdContext = o.jtbdContext || buildJTBDContextFromVH(o.virtualHuman, o.vhInput);
    state.jtbdContextConfirmed = Boolean(o.jtbdContextConfirmed);
    state.jtbdAnswers = o.jtbdAnswers || {};
    state.finalJTBD = o.finalJTBD || null; state.finalJTBDSource = 'import';
    state.chat = o.chat || [];
    if (o.cards?.interview) cards = o.cards;
    if (o.jtbdCards?.task) jtbdCards = o.jtbdCards;
    archiveCurrentProject(true);   // 导入即作为独立项目归档
    goStudio();
    if (state.finalPersona) renderPersonaCard();
    if (state.finalJTBD) renderJTBDCard();
    renderChat();
    toast('项目包已导入并归档，可继续使用与问 TA');
  } catch (e) {
    toast('导入失败：' + e.message, 'error');
  } finally { event.target.value = ''; }
}

// ── 项目级「问 TA」：只针对某个具体项目/虚拟人，不做全局单人对话 ──
function chatTarget() {
  if (chatProjectId && chatProjectId !== state.id) {
    return loadProjects().find(p => p.id === chatProjectId) || state;
  }
  return state;
}
function persistChatTarget(target) {
  if (target === state) { saveState(); return; }
  target.updatedAt = new Date().toISOString();
  const list = loadProjects().map(p => p.id === target.id ? { ...p, chat: target.chat } : p);
  saveProjects(list);
}
function openChat(projectId = state.id) {
  const target = (projectId && projectId !== state.id)
    ? loadProjects().find(p => p.id === projectId)
    : state;
  if (!target || !target.virtualHuman) { toast('请先设计或载入一位虚拟人', 'error'); return; }
  chatProjectId = target.id || '';
  renderChat();
  document.getElementById('chat-drawer').hidden = false;
  setTimeout(() => document.getElementById('chat-input')?.focus(), 50);
}
function closeChat() { document.getElementById('chat-drawer').hidden = true; chatProjectId = ''; }
function renderChat() {
  const t = chatTarget();
  const vh = t?.virtualHuman;
  if (!vh) return;
  const p = vh.portrait || {};
  const photo = t.photo || pickPortrait(vh);
  const av = document.getElementById('chat-avatar');
  if (av) av.src = photo;
  const nm = document.getElementById('chat-name');
  if (nm) nm.textContent = p.name || vh.name || '虚拟人对话';
  const sub = document.getElementById('chat-sub');
  if (sub) sub.textContent = t.vhInput?.topic ? `主题：${t.vhInput.topic}` : '基于当前项目上下文回应';
  const box = document.getElementById('chat-msgs');
  if (!box) return;
  const welcome = { role: 'ta', text: `我是${p.name || (vh.name || '').replace(/（.*?）/g, '')}。关于「${t.vhInput?.topic || '这个主题'}」，你想问我什么？`, source: '' };
  const msgs = [welcome, ...(t.chat || [])];
  box.innerHTML = msgs.map(m => `<div class="chat-msg ${m.role === 'me' ? 'me' : 'ta'}">${escapeHtml(m.text)}${m.source ? `<div class="chat-src">${escapeHtml(m.source)}</div>` : ''}</div>`).join('');
  box.scrollTop = box.scrollHeight;
}
function quickChat(q) { document.getElementById('chat-input').value = q; sendChat(); }
async function sendChat(event) {
  if (event) event.preventDefault();
  const input = document.getElementById('chat-input');
  const q = (input?.value || '').trim();
  const t = chatTarget();
  if (!q || !t?.virtualHuman) return;
  input.value = '';
  if (!Array.isArray(t.chat)) t.chat = [];
  t.chat.push({ role: 'me', text: q });
  persistChatTarget(t); renderChat();
  const cfg = getVPAIConfig();
  let answer = '', source = '';
  try {
    if (!cfg.enabled || !cfg.apiKey) throw new Error('未配置 AI Key');
    const ctx = buildChatContext(t);
    const history = (t.chat || []).slice(-9, -1).map(m => `${m.role === 'me' ? '学员' : '我'}：${m.text}`).join('\n');
    answer = stripCodeFence(await callAI(
      CHAT_SYSTEM_PROMPT,
      `${ctx}\n\n【最近对话】\n${history}\n\n【学员现在问我】${q}\n\n请以这位虚拟人的第一人称直接回答：`,
      420
    )).replace(/^["']|["']$/g, '').trim();
    source = 'AI · 综合上下文回应';
  } catch (e) {
    answer = buildLocalChatAnswer(q, t);
    source = cfg.enabled ? '本地上下文引擎（AI 调用失败：' + describeAIError(e, cfg.provider) + '）' : '本地上下文引擎 · 配置 AI Key 可由模型实时扮演';
  }
  t.chat.push({ role: 'ta', text: answer, source });
  persistChatTarget(t); renderChat();
}

// ── 初始化：迁移旧单项目状态到多项目归档库，默认进主页 ──
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  if (!state.jtbdAnswers || typeof state.jtbdAnswers !== 'object') state.jtbdAnswers = {};
  if (!isJTBDContextComplete(state.jtbdContext) && state.virtualHuman) {
    state.jtbdContext = buildJTBDContextFromVH(state.virtualHuman, state.vhInput);
  }
  let projects = loadProjects();
  if (!projects.length && (state.virtualHuman || state.vhInput?.topic)) {
    if (!state.id) state.id = uid();
    state.name = state.name || state.vhInput?.topic || state.virtualHuman?.portrait?.name || '未命名项目';
    state.archived = Boolean(state.virtualHuman);
    state.createdAt = state.createdAt || new Date().toISOString();
    state.updatedAt = state.createdAt;
    state.archivedAt = state.archived ? (state.archivedAt || new Date().toISOString()) : '';
    projects = [projectFromState(state)];
    saveProjects(projects);
  }
  // 把所有项目里已有的虚拟人补登进独立资产库，保证历史虚拟人不丢
  projects.forEach(p => {
    if (p.virtualHuman) registerVirtualHuman(p.virtualHuman, p.id, p.photo || p.virtualHuman.photo, p.vhInput?.topic, p.vhSource, p.createdAt);
  });
  if (!state.id && projects.length) applyProject(projects[0]);
  syncInputsFromState();
  renderProjectBar();
  const hash = (location.hash || '').replace('#', '');
  const view = hash === 'archive' ? 'vh' : ['home', 'vh', 'studio'].includes(hash) ? hash : 'home';
  activateView(view);
  if (view === 'home') renderHome();
  if (view === 'vh') renderVirtualHumans();
  if (view === 'studio') { renderVH(); renderCards(); renderJTBDContext(); renderDeliverable(); }
});
