/**
 * 内置人形剪影 + 卡通线描头像库（自绘，本地化，无外网/CDN 依赖）
 * 用于 Persona 卡片与单页 PPT；用户也可上传自己的图片或点选替换。
 */
const PORTRAITS = [
  { id: 'senior_woman', file: 'assets/portraits/sil-senior_woman.jpg', label: '年长女性', age: '60+', gender: 'f' },
  { id: 'senior_man',   file: 'assets/portraits/sil-senior_man.jpg',   label: '年长男性', age: '60+', gender: 'm' },
  { id: 'mid_woman',    file: 'assets/portraits/sil-mid_woman.jpg',    label: '中年女性', age: '45-59', gender: 'f' },
  { id: 'mid_woman2',   file: 'assets/portraits/sil-mid_woman2.jpg',   label: '中年女性', age: '40-55', gender: 'f' },
  { id: 'mid_man',      file: 'assets/portraits/sil-mid_man.jpg',      label: '中年男性', age: '40-55', gender: 'm' },
  { id: 'biz_woman',    file: 'assets/portraits/sil-biz_woman.jpg',    label: '职业女性', age: '30-45', gender: 'f' },
  { id: 'young_woman',  file: 'assets/portraits/sil-young_woman.jpg',  label: '年轻女性', age: '20-35', gender: 'f' },
  { id: 'young_man',    file: 'assets/portraits/sil-young_man.jpg',    label: '年轻男性', age: '20-40', gender: 'm' }
];

/** 按年龄从虚拟人中解析数字；无年龄时返回 32 */
function ageOf(vh) {
  const s = String(vh?.portrait?.age || vh?.name || '');
  const m = s.match(/(\d{1,3})\s*岁/);
  return m ? Number(m[1]) : 32;
}

/** 根据虚拟人姓名/年龄稳定挑选一张肖像；用户可随时替换 */
function pickPortrait(vh) {
  if (!vh) return PORTRAITS[0].file;
  const explicit = vh.photo || vh.portrait?.photo;
  if (explicit) return explicit;
  const age = ageOf(vh);
  const band = age >= 60 ? '60+' : age >= 40 ? '40-59' : '20-39';
  const pool = PORTRAITS.filter(p => {
    if (band === '60+') return p.age === '60+';
    if (band === '40-59') return p.age.startsWith('40') || p.age.startsWith('45');
    return p.age.startsWith('20') || p.age.startsWith('30');
  });
  const key = String(vh.portrait?.name || vh.name || '');
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return (pool.length ? pool : PORTRAITS)[hash % (pool.length || PORTRAITS.length)].file;
}

if (typeof window !== 'undefined') Object.assign(window, { PORTRAITS, pickPortrait, ageOf });
if (typeof module !== 'undefined' && module.exports) module.exports = { PORTRAITS, pickPortrait, ageOf };
