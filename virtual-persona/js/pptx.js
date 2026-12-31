/**
 * 纯前端单页 PPTX 生成器（零 CDN、零依赖）
 *
 * 使用最小 OOXML + ZIP STORE 打包，可在 PowerPoint / Keynote / WPS 直接打开。
 * 对外提供 buildPersonaPPTX / buildJTBDPPTX，返回 Uint8Array。
 */
(function (root) {
  'use strict';

  const EMU = 914400; // 1 inch = 914400 EMU
  const W_IN = 13.333, H_IN = 7.5; // 16:9
  const FONT = 'Microsoft YaHei';
  const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;

  // ── ZIP STORE（不压缩，结构最简单、兼容性最好）──
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[i] = c >>> 0;
    }
    return t;
  })();
  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function toBytes(data) {
    if (data instanceof Uint8Array) return data;
    if (typeof data === 'string') return enc.encode(data);
    throw new Error('PPTX: 不支持的数据类型');
  }
  function zipStore(entries) {
    const parts = [], central = [];
    let offset = 0;
    for (const e of entries) {
      const name = enc.encode(e.name), data = toBytes(e.data), crc = crc32(data);
      const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034B50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true); lv.setUint16(10, 0, true); lv.setUint16(12, 0x0021, true);
      lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
      lh.set(name, 30);
      parts.push(lh, data);

      const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014B50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint16(12, 0, true); cv.setUint16(14, 0x0021, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
      ch.set(name, 46);
      central.push(ch);
      offset += lh.length + data.length;
    }
    const cdSize = central.reduce((n, b) => n + b.length, 0);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054B50, true); ev.setUint16(4, 0, true); ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true); ev.setUint16(20, 0, true);
    const all = [...parts, ...central, eocd];
    const out = new Uint8Array(all.reduce((n, b) => n + b.length, 0));
    let p = 0;
    for (const b of all) { out.set(b, p); p += b.length; }
    return out;
  }

  const xesc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  const emu = inch => Math.round(inch * EMU);
  const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';

  /** 画布构建器：维护 shape id 与 XML 片段 */
  function canvas() {
    let sid = 2;
    const shapes = [];
    const nextId = () => sid++;
    const head = id => `<p:cNvPr id="${id}" name="Shape ${id}"/>`;

    function rect(x, y, w, h, fill, lineColor) {
      const id = nextId();
      const ln = lineColor ? `<a:ln w="9525"><a:solidFill><a:srgbClr val="${lineColor}"/></a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>';
      shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Box ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>` +
        `<p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm>` +
        `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>${ln}</p:spPr></p:sp>`);
    }

    /** lines: [{text, size(pt), bold, color, gap(pt)}] */
    function text(x, y, w, h, lines, opt = {}) {
      const id = nextId();
      const align = opt.align || 'l';
      const body = lines.map(l => {
        const sz = Math.round((l.size || opt.size || 11) * 100);
        const b = l.bold || opt.bold ? ' b="1"' : '';
        const col = l.color || opt.color || '1F2937';
        const gap = l.gap != null ? Math.round(l.gap * 100) : null;
        const pPr = `<a:pPr algn="${align}">${gap != null ? `<a:spcAft><a:spcPts val="${gap}"/></a:spcAft>` : ''}</a:pPr>`;
        return `<a:p>${pPr}<a:r><a:rPr lang="zh-CN" sz="${sz}"${b} dirty="0"><a:solidFill><a:srgbClr val="${col}"/></a:solidFill><a:latin typeface="${FONT}"/><a:ea typeface="${FONT}"/></a:rPr><a:t>${xesc(l.text)}</a:t></a:r></a:p>`;
      }).join('');
      const ins = opt.inset != null ? emu(opt.inset) : emu(0.04);
      shapes.push(`<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Text ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>` +
        `<p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr>` +
        `<p:txBody><a:bodyPr wrap="square" lIns="${ins}" tIns="${ins}" rIns="${ins}" bIns="${ins}" anchor="${opt.anchor || 't'}"/><a:lstStyle/>${body}</p:txBody></p:sp>`);
    }

    /** 图片按 4:5 源比例居中裁切填满目标框 */
    function picture(x, y, w, h, relId, srcRatio = 0.8) {
      const id = nextId();
      const target = w / h;
      let t = 0, b = 0, l = 0, r = 0;
      if (target > srcRatio) {
        const cut = Math.round((1 - srcRatio / target) * 50000);
        t = cut; b = cut;
      } else {
        const cut = Math.round((1 - target / srcRatio) * 50000);
        l = cut; r = cut;
      }
      shapes.push(`<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="Photo ${id}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
        `<p:blipFill><a:blip r:embed="${relId}"/><a:srcRect l="${l}" t="${t}" r="${r}" b="${b}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
        `<p:spPr><a:xfrm><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:ln><a:noFill/></a:ln></p:spPr></p:pic>`);
    }

    return { rect, text, picture, xml: () => shapes.join('') };
  }

  const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="jpg" ContentType="image/jpeg"/>
<Default Extension="jpeg" ContentType="image/jpeg"/>
<Default Extension="png" ContentType="image/png"/>
<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
<Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

  const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const PRESENTATION = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>
<p:sldSz cx="${emu(W_IN)}" cy="${emu(H_IN)}" type="screen16x9"/><p:notesSz cx="${emu(7.5)}" cy="${emu(10)}"/></p:presentation>`;

  const PRES_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>
</Relationships>`;

  const EMPTY_TREE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

  const SLIDE_MASTER = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld>
<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`;

  const MASTER_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

  const SLIDE_LAYOUT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

  const LAYOUT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

  const THEME = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="VP Theme"><a:themeElements>
<a:clrScheme name="VP"><a:dk1><a:srgbClr val="0F172A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="334155"/></a:dk2><a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
<a:accent1><a:srgbClr val="4F46E5"/></a:accent1><a:accent2><a:srgbClr val="10B981"/></a:accent2><a:accent3><a:srgbClr val="F59E0B"/></a:accent3><a:accent4><a:srgbClr val="EC4899"/></a:accent4><a:accent5><a:srgbClr val="0EA5E9"/></a:accent5><a:accent6><a:srgbClr val="8B5CF6"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>
<a:fontScheme name="VP"><a:majorFont><a:latin typeface="${FONT}"/><a:ea typeface="${FONT}"/></a:majorFont><a:minorFont><a:latin typeface="${FONT}"/><a:ea typeface="${FONT}"/></a:minorFont></a:fontScheme>
<a:fmtScheme name="VP"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst>
<a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>
<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
</a:themeElements></a:theme>`;

  const CORE = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>Virtual Persona Card</dc:title><dc:creator>Virtual Persona Studio</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">2026-12-31T00:00:00Z</dcterms:created></cp:coreProperties>`;
  const APP = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Virtual Persona Studio</Application><Slides>1</Slides></Properties>`;

  /** 组装一页 PPTX；photoBytes 为 JPEG 二进制（可选） */
  function pack(shapesXml, photoBytes) {
    const entries = [
      { name: '[Content_Types].xml', data: CONTENT_TYPES },
      { name: '_rels/.rels', data: ROOT_RELS },
      { name: 'docProps/core.xml', data: CORE },
      { name: 'docProps/app.xml', data: APP },
      { name: 'ppt/presentation.xml', data: PRESENTATION },
      { name: 'ppt/_rels/presentation.xml.rels', data: PRES_RELS },
      { name: 'ppt/slideMasters/slideMaster1.xml', data: SLIDE_MASTER },
      { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: MASTER_RELS },
      { name: 'ppt/slideLayouts/slideLayout1.xml', data: SLIDE_LAYOUT },
      { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: LAYOUT_RELS },
      { name: 'ppt/theme/theme1.xml', data: THEME },
      { name: 'ppt/slides/slide1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS}><p:cSld><p:spTree>${EMPTY_TREE}${shapesXml}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>` },
      { name: 'ppt/slides/_rels/slide1.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>${photoBytes ? '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/photo1.jpg"/>' : ''}</Relationships>` }
    ];
    if (photoBytes) entries.push({ name: 'ppt/media/photo1.jpg', data: photoBytes });
    return zipStore(entries);
  }

  /** 顶部统一页眉：主题 + 标题 + 角标 */
  function header(c, title, eyebrow) {
    c.rect(0, 0, W_IN, 0.88, '141B2D');
    c.rect(0, 0, 0.14, 0.88, '6366F1');
    c.text(0.42, 0.12, 9.5, 0.32, [{ text: eyebrow || 'VIRTUAL PERSONA STUDIO', size: 9, bold: true, color: 'A5B4FC' }], { inset: 0 });
    c.text(0.42, 0.36, 11.5, 0.44, [{ text: title, size: 19, bold: true, color: 'FFFFFF' }], { inset: 0 });
  }

  /** 左侧照片 + 姓名 + Bio；返回右侧内容区起点 */
  function leftColumn(c, d, photoRel) {
    c.rect(0.45, 1.12, 3.25, 5.85, 'FFFFFF', 'E2E8F0');
    if (photoRel) c.picture(0.45, 1.12, 3.25, 3.55, photoRel);
    else c.rect(0.45, 1.12, 3.25, 3.55, 'E2E8F0');
    let y = 4.82;
    c.text(0.65, y, 2.85, 0.44, [{ text: d.name || '未命名用户', size: 17, bold: true, color: '0F172A' }], { inset: 0 });
    y += 0.46;
    c.text(0.65, y, 2.85, 0.36, [{ text: d.roleLine || '', size: 10, color: '64748B' }], { inset: 0 });
    y += 0.4;
    if (d.quote) {
      c.rect(0.65, y, 2.85, 0.78, 'EEF2FF');
      c.text(0.75, y + 0.08, 2.65, 0.62, [{ text: `“${d.quote}”`, size: 10, bold: true, color: '3730A3' }], { inset: 0 });
      y += 0.9;
    }
    if (d.bio) c.text(0.65, y, 2.85, 1.2, [{ text: d.bio, size: 9, color: '475569' }], { inset: 0 });
    return 3.95;
  }

  function sectionBox(c, x, y, w, h, title, lines, accent) {
    c.rect(x, y, w, h, 'FFFFFF', 'E2E8F0');
    c.rect(x, y, 0.06, h, accent || '6366F1');
    c.text(x + 0.18, y + 0.1, w - 0.32, 0.3, [{ text: title, size: 11, bold: true, color: '312E81' }], { inset: 0 });
    c.text(x + 0.18, y + 0.42, w - 0.32, h - 0.5, (lines || []).map(t => ({ text: '· ' + t, size: 9.5, color: '334155', gap: 4 })), { inset: 0 });
  }

  /** Persona 单页卡片 PPT */
  function buildPersonaPPTX(d, photoBytes) {
    const c = canvas();
    header(c, `Persona · ${d.name || '虚拟用户'}`, (d.topic ? '创新主题：' + d.topic + '  ·  ' : '') + 'DESIGN THINKING PERSONA');
    const x0 = leftColumn(c, d, photoBytes ? 'rId2' : null);
    const colW = (W_IN - x0 - 0.45 - 0.18) / 2;
    const x1 = x0 + 0.0, x2 = x1 + colW + 0.18;
    sectionBox(c, x1, 1.12, colW, 1.72, 'Bio · 背景', [d.bio || ''], '6366F1');
    sectionBox(c, x2, 1.12, colW, 1.72, '关键事实', d.facts || [], '0EA5E9');
    sectionBox(c, x1, 2.98, colW, 1.72, 'Goals · 目标与动机', d.goals || [], '10B981');
    sectionBox(c, x2, 2.98, colW, 1.72, 'Frustrations · 痛点与挫败', d.frustrations || [], 'F43F5E');
    sectionBox(c, x1, 4.84, colW, 2.13, 'Behaviors · 行为与习惯', d.behaviors || [], 'F59E0B');
    sectionBox(c, x2, 4.84, colW, 2.13, 'How They Decide · 决策与机会', [...(d.decision || []), ...(d.opportunities || []).map(s => '机会：' + s)], '8B5CF6');
    c.text(0.45, 7.14, 12.4, 0.24, [{ text: `证据来源：${d.evidence || '基于虚拟人设定与三类探索卡片'}`, size: 8, color: '94A3B8' }], { inset: 0 });
    return pack(c.xml(), photoBytes);
  }

  /** JTBD 单页卡片 PPT */
  function buildJTBDPPTX(d, photoBytes) {
    const c = canvas();
    header(c, `JTBD · ${d.name || '虚拟用户'}`, (d.topic ? '创新主题：' + d.topic + '  ·  ' : '') + 'JOBS TO BE DONE');
    const x0 = leftColumn(c, d, photoBytes ? 'rId2' : null);
    const colW = (W_IN - x0 - 0.45 - 0.18) / 2;
    const x1 = x0, x2 = x1 + colW + 0.18;
    c.rect(x1, 1.12, W_IN - x0 - 0.45, 0.92, 'EEF2FF', 'C7D2FE');
    c.rect(x1, 1.12, 0.06, 0.92, '4F46E5');
    c.text(x1 + 0.18, 1.18, W_IN - x0 - 0.75, 0.26, [{ text: 'JOB STATEMENT', size: 9.5, bold: true, color: '4338CA' }], { inset: 0 });
    c.text(x1 + 0.18, 1.46, W_IN - x0 - 0.75, 0.54, [{ text: d.statement || '', size: 11.5, bold: true, color: '1E1B4B' }], { inset: 0 });
    sectionBox(c, x1, 2.18, colW, 2.22, '1 功能性任务 · Functional', d.functional || [], '10B981');
    sectionBox(c, x2, 2.18, colW, 2.22, '2 社会情感任务 · Social', d.social || [], 'F97316');
    sectionBox(c, x1, 4.54, colW, 2.42, '3 个人情感任务 · Emotional', d.emotional || [], 'EC4899');
    sectionBox(c, x2, 4.54, colW, 2.42, '4 约束与权衡 · Constraints', d.constraints || [], '6366F1');
    c.text(0.45, 7.14, 12.4, 0.24, [{ text: `情境：${(d.situation || []).join(' / ')}`, size: 8, color: '94A3B8' }], { inset: 0 });
    return pack(c.xml(), photoBytes);
  }

  const api = { buildPersonaPPTX, buildJTBDPPTX, zipStore, crc32 };
  if (typeof window !== 'undefined') Object.assign(window, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
