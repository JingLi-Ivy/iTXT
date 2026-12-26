/* 纯逻辑：编码识别、分段、目录识别。不碰页面，可以单独拿出来测试。 */
const Core = (() => {
  'use strict';
  const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff01-\uffee\uac00-\ud7af\u{20000}-\u{323af}]/u;

  /* ---------- 编码 ---------- */
  const COMMON = new Set('的一是不了在人有我他这个们中来上大为和国地到以说时要就出会可也你对生能而子那得于着下自之年过发后作里用道行所然家种事成方多经么去法学如都同现当没动面起看定天分还进好小部其些主样理心她本前开但因只从想实這為個們來國說時會對過發後裡種經麼學現當沒動還進樣開從實她頭見長老手無');
  const score = s => {                       // 常用字占比，乱码会很低
    let hit = 0, all = 0, bad = 0;
    for (const c of s) {
      const x = c.codePointAt(0);
      if (x === 0xfffd || (x >= 0xe000 && x <= 0xf8ff) || (x < 32 && x !== 9 && x !== 10 && x !== 13)) bad++;
      else if (x >= 0x3400 && x <= 0x9fff) { all++; if (COMMON.has(c)) hit++; }
      else if (x > 0xffff) all++;
    }
    return (hit - bad * 3) / (all + bad + 1);
  };
  const dec = (b, enc, fatal) => new TextDecoder(enc, { fatal: !!fatal }).decode(b);

  function detect(b) {
    if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return 'utf-8';
    if (b[0] === 0xff && b[1] === 0xfe) return 'utf-16le';
    if (b[0] === 0xfe && b[1] === 0xff) return 'utf-16be';
    const n = Math.min(b.length, 8192); let zero = 0, le = 0, be = 0;
    const blank = x => x === 10 || x === 13 || x === 32;
    for (let i = 0; i < n; i++) if (!b[i]) zero++;
    if (zero > n * .005) {                   // 没有 BOM 的 UTF-16：看换行和空格的字节序（“一”是 4E00，不能只数零在奇偶哪边）
      for (let i = 0; i + 1 < n; i += 2) { if (!b[i + 1] && blank(b[i])) le++; if (!b[i] && blank(b[i + 1])) be++; }
      const s = b.subarray(0, n & ~1);
      return le > be || (le === be && score(dec(s, 'utf-16le')) >= score(dec(s, 'utf-16be'))) ? 'utf-16le' : 'utf-16be';
    }
    try { dec(b, 'utf-8', true); return 'utf-8'; } catch { /* 不是严格的 UTF-8 */ }
    let i = 0; while (i < b.length && b[i] < 128) i++;
    const from = i ? b.lastIndexOf(10, i) + 1 : 0, s = b.subarray(from, from + 65536);
    const u = dec(s, 'utf-8'), lost = (u.match(/\ufffd/g) || []).length;
    if (lost < (u.match(/[^\0-\x7f]/g) || []).length * .02) return 'utf-8';   // 只坏了零星几个字节
    return score(dec(s, 'big5')) > score(dec(s, 'gb18030')) ? 'big5' : 'gb18030';
  }
  const decode = (b, enc) => dec(b, enc).replace(/\r\n?|[\u2028\u2029\u0085\f\v]/g, '\n').replace(/\0/g, '');

  function notText(b) {                      // 常见的“改了后缀”或拖错的文件
    const h = String.fromCharCode(...b.subarray(0, 8));
    if (h.startsWith('PK\x03\x04')) return ' EPUB / Word / 压缩包';
    if (h.startsWith('%PDF')) return ' PDF';
    if (h.startsWith('\xd0\xcf\x11\xe0')) return '旧版 Word / Excel 文件';
    if (h.startsWith('{\\rtf')) return ' RTF';
    if (/^(\x89PNG|\xff\xd8\xff|GIF8|Rar!|7z\xbc|\x1f\x8b)/.test(h)) return '图片或压缩包';
    return '';
  }

  /* ---------- 数字 ---------- */
  const DIG = {}; '零〇一二三四五六七八九'.split('').forEach((c, i) => DIG[c] = i < 2 ? 0 : i - 1);
  Object.assign(DIG, { 两: 2, 兩: 2, 壹: 1, 贰: 2, 貳: 2, 叁: 3, 參: 3, 肆: 4, 伍: 5, 陆: 6, 陸: 6, 柒: 7, 捌: 8, 玖: 9 });
  const UNIT = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 };
  function toNum(s) {
    s = s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/廿/g, '二十').replace(/卅/g, '三十');
    if (/^\d+$/.test(s)) return +s;
    if (!/[十拾百佰千仟万萬]/.test(s)) return +[...s].map(c => DIG[c] ?? c).join('');
    let sum = 0, sec = 0, d = 0;
    for (const c of s) {
      if (c in UNIT) { sec += (d || 1) * UNIT[c]; d = 0; }
      else if (c === '万' || c === '萬') { sum += (sec + d || 1) * 10000; sec = d = 0; }
      else d = DIG[c] ?? +c;
    }
    return sum + sec + d;
  }

  /* ---------- 目录识别 ---------- */
  const N = '0-9０-９〇零一二两兩三四五六七八九十百千万萬廿卅壹贰貳叁參肆伍陆陸柒捌玖拾佰仟';
  const RE_CN = new RegExp(`^(?:正文\\s*)?[【〔\\[《「(（]?\\s*第\\s*([${N}]{1,10})\\s*([章回节節卷部篇集幕折话話季编編册冊])[】〕\\]》」)）]?(\\s*)(.*)$`);
  const RE_VOL = new RegExp(`^卷\\s*(?:之|第)?\\s*([${N}]{1,6}|[上中下])(?:$|[\\s:：、.．·\\-—]+(.*)$)`);
  const RE_IN = new RegExp(`(第\\s*([${N}]{1,10})\\s*[章回节節话話].*)$`);
  const RE_SEP = /^[:：、.．,，·•\-—–―_~～|(（\[【「『《<“"]/;
  // “第一回合”“第三节课”“第二部分”这类不是标题
  const NOT = { 回: '合头頭来來去家到见見应應', 节: '课課目车車约約奏省日假', 節: '課目車約奏省日假', 卷: '子入起轴帘', 章: '程鱼魚节', 话: '题題音说說语語', 話: '題音說語' };
  const RE_SP = new RegExp('^[【\\[（(]?(序|序章|序言|序幕|序曲|序篇|自序|代序|总序|總序|原序|译序|前言|前记|前記|引子|引言|引文|楔子|开篇|開篇|开场白|导言|導言|导读|導讀|绪论|緒論|绪言|緒言|凡例|题记|題記|尾声|尾聲|终章|終章|终曲|終曲|终幕|大结局|大結局|结局|結局|结语|結語|结束语|后记|後記|后序|後序|跋|附录|附錄|番外篇|番外|外传|外傳|外篇|完本感言|完结感言|新书感言|上架感言|内容简介|內容簡介|内容提要|作者简介|作者簡介|作品相关|作品相關|作品简介|简介|簡介|致谢|致謝|目录|目錄)[】\\]）)]?(?:$|\\s*[:：·、\\-—–]\\s*|\\s+|(?=[一二三四五六七八九十0-9０-９（(【]))(.*)$');
  const SP1 = new Set('序自代总總原译前引楔开開导導绪緒凡题題尾终終大结結后後跋附番外完新上内內作简簡致目【[（('), CN1 = new Set('第正卷【〔[《「(（');
  const WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last';
  const RE_EN = new RegExp(`^(chapter|part|book|volume|vol\\.?|section|act|scene|canto|letter|episode|stave|appendix)\\s+(\\d{1,4}|[ivxlcdm]{1,9}|[a-z]|(?:the\\s+)?(?:${WORDS})(?:[-\\s](?:${WORDS}))?)(?![\\w’'])[.:]?(\\s*)(.*)$`, 'i');
  const RE_ENS = /^(prologue|epilogue|preface|foreword|introduction|afterword|acknowledge?ments?|(table of )?contents|abstract|conclusions?|references|interlude|postscript|dedication|bibliography|glossary)\s*[.:]?$/i;
  const EN_LV = { volume: 0, vol: 0, book: 0, part: 0, section: 2, scene: 2 };
  const EN_NUM = Object.fromEntries('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ').map((w, i) => [w, i + 1]));
  const roman = s => { const v = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 }; let r = 0; s = s.toLowerCase(); for (let i = 0; i < s.length; i++) r += v[s[i]] < (v[s[i + 1]] || 0) ? -v[s[i]] : v[s[i]]; return r; };

  function headCN(t) {
    let m = RE_CN.exec(t);
    if (m) {
      const [, num, u, sp, rest] = m, vol = '卷部篇集季编編册冊'.includes(u);
      if (rest) {
        if (sp || RE_SEP.test(rest)) { if (rest.length > 45 || /[，,；;]$/.test(rest) || (rest.length > 20 && /。$/.test(rest))) return; }
        else if (!'章回节節卷话話'.includes(u) || (NOT[u] || '').includes(rest[0]) || /[，。；,;]/.test(rest) || rest.length > 30) return;
      }
      const q = vol && RE_IN.exec(rest);     // “第一卷 风起 第三章 夜行”写在一行
      if (q) return [{ t: t.slice(0, t.length - q[1].length).replace(/[\s:：,，、·\-—]+$/, ''), lv: 0, n: toNum(num), vol: 1 }, { t: q[1], lv: 1, n: toNum(q[2]), num: 1 }];
      return [{ t, lv: vol ? 0 : u === '节' || u === '節' ? 2 : 1, n: toNum(num), bare: !rest, num: 1 }];
    }
    m = RE_VOL.exec(t);
    if (m && (m[2] || '').length <= 40 && !/[，。；]$/.test(m[2] || '')) {
      const q = RE_IN.exec(m[2] || '');
      if (q) return [{ t: t.slice(0, t.length - q[1].length).trim(), lv: 0, n: toNum(m[1]), vol: 1 }, { t: q[1], lv: 1, n: toNum(q[2]), num: 1 }];
      return [{ t, lv: 0, n: toNum(m[1]), bare: !m[2], num: 1 }];
    }
  }
  function headSP(t) {
    const m = RE_SP.exec(t);
    if (m && m[2].length <= 30 && !/[，。；,;]$/.test(m[2])) return [{ t, lv: 1, sp: 1 }];
  }
  function headEN(t) {
    if (RE_ENS.test(t)) return [{ t, lv: 1, sp: 1 }];
    const m = RE_EN.exec(t); if (!m) return;
    const rest = m[4];
    if (rest && ((m[3] && /^[a-z]/.test(rest)) || (!m[3] && /^\w/.test(rest)) || /[,;]$/.test(rest) || (/\.$/.test(rest) && rest.split(' ').length > 9))) return;
    const k = m[1].toLowerCase().replace('.', ''), v = m[2].toLowerCase();
    return [{ t, lv: EN_LV[k] ?? 1, n: /^\d/.test(v) ? +v : EN_NUM[v] ?? (/^[ivxlcdm]+$/.test(v) ? roman(v) : undefined), bare: !rest, num: 1 }];
  }

  const key = t => t.replace(/[\s.…·．_-]{2,}\d{1,4}$/, '').replace(/[\s\p{P}]/gu, '').toLowerCase();
  function dropContentsPage(h) {             // 正文前自带的“目录页”会让每章出现两次，去掉前面那份
    const lastK = new Map(), lastN = new Map(), out = [];
    h.forEach((x, i) => { lastK.set(key(x.t), i); if (x.num) lastN.set(x.lv + '/' + x.n, i); });
    const empty = i => i + 1 < h.length && h[i + 1].j <= h[i].j + 1;
    for (let i = 0; i < h.length;) {
      let e = i; while (empty(e)) e++;
      if (e - i >= 3) {
        const later = x => lastK.get(key(x.t)) > e || (x.num && lastN.get(x.lv + '/' + x.n) > e), run = h.slice(i, e + 1);
        if (run.filter(later).length >= run.length * .6) { out.push(...run.filter(x => !later(x) && (x.sp || x === h[e]))); i = e + 1; continue; }
      }
      const prev = out[out.length - 1];
      if (!(prev && prev.j + 1 === h[i].j && key(prev.t) === key(h[i].t))) out.push(h[i]);   // 标题紧挨着重复一遍
      i++;
    }
    return out;
  }
  function chain(trim, nb, re, parse) {      // 只认从 1 开始、一个接一个的编号
    let last = null; const out = [];
    nb.forEach((i, j) => {
      const t = trim[i]; if (t.length > 50) return;
      const m = re.exec(t); if (!m || /[。；，,;]$/.test(m[2])) return;
      const v = parse(m[1]), d = v.length, same = (k) => v.slice(0, k).every((x, y) => x === last[y]);
      const ok = !last ? d === 1 && v[0] <= 1 : d === last.length + 1 ? same(d - 1) && v[d - 1] === 1 : d <= last.length && same(d - 1) && v[d - 1] === last[d - 1] + 1;
      if (ok) { last = v; out.push({ i, j, t, lv: d - 1, n: v[d - 1], bare: !m[2], num: 1 }); }
    });
    return out;
  }
  const RE_NUM = /^(\d{1,4}(?:\.\d{1,3}){0,3})(?:[.．、:：)）]\s*|\s+|$)(.*)$/, RE_HAN = /^[(（]?([一二三四五六七八九十百]{1,6})[)）]?(?:[、.．:：]\s*|\s+|$)(.*)$/;

  function findHeads(trim, nb, at, wrap, rule) {
    let h = [], how = 'head';
    if (rule) {
      const re = new RegExp(rule);
      nb.forEach((i, j) => { if (trim[i].length <= 120 && re.test(trim[i])) h.push({ i, j, t: trim[i], lv: 1 }); });
      how = 'rule';
    } else {
      let vol = '';
      nb.forEach((i, j) => {
        const t = trim[i]; if (t.length > 80) return;
        const c = t[0], lat = c >= 'A' && c <= 'Z';
        const alone = !wrap || !i || !trim[i - 1] || (h.length && h[h.length - 1].i === i - 1);   // 硬换行的英文，标题前应有空行
        const r = lat ? alone && headEN(t) : (t.length <= 60 && ((CN1.has(c) && headCN(t)) || (SP1.has(c) && headSP(t))));
        if (r) for (const x of r) { if (x.vol) { if (x.t === vol) continue; vol = x.t; } h.push({ i, j, ...x }); }
      });
      h = dropContentsPage(h);
      if (h.filter(x => x.num).length < 2) { // 没有“第X章”，再试 Markdown 和连续编号
        const md = []; nb.forEach((i, j) => { const m = /^(#{1,6})\s+(\S.*)$/.exec(trim[i]); if (m && trim[i].length <= 100) md.push({ i, j, t: m[2], lv: m[1].length - 1, num: 1 }); });
        const roomy = c => c.length >= 3 && (at[c[c.length - 1].i] - at[c[0].i]) / (c.length - 1) >= 120 ? c : [];
        const best = [md.length > 1 ? md : [], roomy(chain(trim, nb, RE_NUM, s => s.split('.').map(Number))), roomy(chain(trim, nb, RE_HAN, s => [toNum(s)]))].sort((x, y) => y.length - x.length)[0];
        if (best.length) {
          const seen = new Set(best.map(x => x.i));
          h = [...best, ...h.filter(x => !seen.has(x.i)).map(x => ({ ...x, lv: 0 }))].sort((x, y) => x.i - y.i);
        }
        if (h.length < 2) h = [];
      } else if (!h.some(x => x.num && x.lv === 1)) h.forEach(x => { if (x.sp) x.lv = Math.min(...h.filter(y => y.num).map(y => y.lv)); });
    }
    const at_ = new Set(h.map(x => x.i));
    for (const x of h) if (x.bare && !rule) {  // “第一章”单独一行，标题写在下一行
      const j = nb[x.j + 1], s = j !== undefined && trim[j];
      if (s && j - x.i <= 3 && !at_.has(j) && s.length <= (CJK.test(s) ? 24 : 60) && !/[，。！？；：、,.!?;:…”"’'」』)）]$/.test(s) && !/^[“"「『‘]/.test(s) && (!wrap || !trim[j + 1])) { x.sub = j; x.t += ' ' + s; }
    }
    const lv = [...new Set(h.map(x => x.lv))].sort((x, y) => x - y);
    h.forEach(x => { x.lv = Math.min(2, lv.indexOf(x.lv)); x.t = x.t.replace(/\s+/g, ' '); });
    return { h, how: h.length ? how : 'auto' };
  }

  /* ---------- 文本 → 段落 ---------- */
  const width = s => { let w = 0; for (let i = 0; i < s.length; i++) w += s.charCodeAt(i) > 0x2e7f ? 2 : 1; return w; };
  const lead = s => { let w = 0; for (const c of s) { if (c === ' ') w++; else if (c === '\t') w += 4; else if (c === '\u3000') w += 2; else break; } return w; };
  const END = /[。！？…」』”"'’.!?:：)）]$/;

  function survey(raw, trim, nb) {           // 抽样看这是什么样的文本
    const step = Math.max(1, Math.floor(nb.length / 5000)), ws = [], ind = [];
    let cjk = 0, sp = 0, dg = 0, all = 0, tab = 0, k = 0;
    for (let q = 0; q < nb.length; q += step) {
      const t = trim[nb[q]], m = Math.min(t.length, 400); k++; ws.push(width(t)); ind.push(lead(raw[nb[q]]));
      if (/\t|\S {3,}\S/.test(t)) tab++;
      for (let i = 0; i < m; i++) { const c = t.charCodeAt(i); all++; if (c > 0x2e7f) cjk++; else if (c === 32) sp++; else if (c > 47 && c < 58) dg++; }
    }
    const zh = cjk > all * .3, prose = zh || (sp > all * .1 && dg < all * .15);
    const plain = k > 3 && (tab > k * .3 || !prose);   // 表格、日志、序列：默认保留原样
    let wrap = 0;
    if (prose && !plain && ws.length >= 20) {
      const s = Float64Array.from(ws).sort(), at = x => s[Math.floor((s.length - 1) * x)], W = at(.95);
      if (W >= 44 && W <= 120 && at(.995) <= W * 1.2) {
        const full = []; for (let q = 0, i = 0; q < nb.length; q += step, i++) if (ws[i] >= W * .8) full.push(trim[nb[q]]);
        if (full.length >= ws.length * .42 && full.filter(t => /[。！？.!?；;”"」]$/.test(t)).length < full.length * .5) wrap = W;
      }
    }
    return { plain, wrap, base: ind.sort((x, y) => x - y)[ind.length >> 1] || 0 };
  }
  const glue = (x, y) => {                   // 接回被硬换行切断的句子
    const l = x[x.length - 1], r = y[0];
    return /[!-\u024f’”…]/.test(l) && /[!-\u024f‘“]/.test(r) && l !== '-' ? x + ' ' + y : x + y;
  };

  function parse(text, { mode, rule } = {}) {
    const raw = text.split('\n'), n = raw.length, trim = new Array(n), at = new Uint32Array(n), nb = [];
    for (let i = 0, o = 0; i < n; i++) { at[i] = o; o += raw[i].length + 1; if ((trim[i] = raw[i].trim())) nb.push(i); }
    const S = survey(raw, trim, nb);
    mode = mode || (S.plain ? 'raw' : 'tidy');
    const wrap = mode === 'tidy' ? S.wrap : 0, { h, how } = findHeads(trim, nb, at, S.wrap, rule);
    const mark = new Map(); h.forEach(x => { mark.set(x.i, x.lv + 1); if (x.sub !== undefined) mark.set(x.sub, 9); });

    const paras = [], off = [], head = [], gap = [], cont = [], first = new Map();
    const add = (s, o, hd, g, c) => { paras.push(s); off.push(o); head.push(hd); gap.push(g); cont.push(c); };
    const push = (s, o, hd = 0, g = 0) => {  // 超长的一整行切开，否则一个段落就能卡住页面
      for (let c = 0; ;) {
        let e = s.length;
        if (e - c > 5000) { const re = /[。！？.!?…][”’"』」)]?\s*/g; re.lastIndex = c + 3000; const m = re.exec(s); e = m && m.index < c + 4500 ? m.index + m[0].length : c + 3000; if (/[\ud800-\udbff]/.test(s[e - 1])) e++; }
        add(s.slice(c, e), o + c, hd, c ? 0 : g, c ? 1 : 0);
        if ((c = e) >= s.length) break;
      }
    };
    if (mode === 'raw') for (let i = 0; i < n; i++) { if (mark.has(i)) first.set(i, paras.length); push(raw[i], at[i], mark.get(i) || 0); }
    else {
      let buf = null, bo = 0, bg = 0, blank = 0, prev = '';
      const flush = () => { if (buf !== null) { push(buf, bo, 0, bg); buf = null; } };
      for (let i = 0; i < n; i++) {
        const t = trim[i]; if (!t) { blank = 1; flush(); continue; }
        const o = at[i] + raw[i].indexOf(t), hd = mark.get(i);
        if (hd) { flush(); first.set(i, paras.length); push(t, o, hd); }
        else if (!wrap) push(t, o, 0, blank);
        else {
          if (buf !== null && (lead(raw[i]) > S.base + 1 || (width(prev) < wrap * .72 && END.test(prev)))) flush();
          if (buf === null) { buf = t; bo = o; bg = blank; } else buf = glue(buf, t);
        }
        blank = 0; prev = t;
      }
      flush();
      // 段段之间都有空行时空行没有含义；只有少数地方有，才是场景分隔，留出来
      let g = 0; gap.forEach(x => g += x); if (g > paras.length * .4) gap.fill(0);
    }
    if (!paras.length) add('', 0, 0, 0, 0);

    const m = paras.length, cjk = new Uint32Array(m), lat = new Uint32Array(m);
    for (let p = 0; p < m; p++) { const s = paras[p]; let c = 0; for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) > 0x2013) c++; cjk[p] = c; lat[p] = s.length - c; }

    let toc = h.map(x => ({ t: x.t, lv: x.lv, n: x.n, p: first.get(x.i) }));
    if (toc.length) { if (nb[0] < h[0].i) toc.unshift({ t: '开头', lv: 0, p: 0 }); }
    else for (let p = 0, c = 0; p < m; p++) {
      if (!p || c >= 4000) { let q = p; while (q < m - 1 && !paras[q].trim()) q++; const s = paras[q].trim().replace(/\s+/g, ' '); toc.push({ t: s.slice(0, 22) + (s.length > 22 ? '…' : ''), lv: 0, n: toc.length + 1, p }); c = 0; }
      c += paras[p].length + 1;
    }
    return { mode, wrap, how, paras, off: Uint32Array.from(off), head, gap, cont, cjk, lat, toc, total: Math.max(1, text.length) };
  }

  /* ---------- 段落 → HTML：西文单独包一层，才能用自己的字体和字号 ---------- */
  const L = '!-~\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u024f\\u0370-\\u03ff\\u0400-\\u04ff\\u1e00-\\u1eff';
  const RUN = new RegExp(`[${L}]+(?:[ \\u00a0’\\u2010-\\u2013]+[${L}]+)*`, 'g'), HAS = new RegExp(`[${L}]`);
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const latin = s => HAS.test(s) && !CJK.test(s);
  function rich(s) {
    let out = '', k = 0;
    for (const m of s.matchAll(RUN)) { out += esc(s.slice(k, m.index)) + '<span>' + esc(m[0]) + '</span>'; k = m.index + m[0].length; }
    return out + esc(s.slice(k));
  }
  const hash = b => { let h = 0x811c9dc5; for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 0x01000193); return (h >>> 0).toString(36); };

  /* ---------- 认出同一本书的新版本 ---------- */
  function top(b) {                          // 开头几十行的指纹，用来快速比对。太短的行不算
    const h = b.subarray(0, 65536), u = new TextEncoder();
    return [...new Set(decode(h, detect(h)).split('\n').map(x => x.trim()).filter(x => x.length > 11).slice(0, 30).map(x => hash(u.encode(x))))];
  }
  // b 是不是 a 的新版本：从 a 里均匀取 24 小段，几乎都要能在 b 里差不多的地方找到，结尾附近的也要有一半。
  // 是的话返回一个函数，把 a 里的位置换算成 b 里同一句话的位置
  function heir(a, b) {
    const W = 32, end = Math.max(0, a.trimEnd().length - W), R = Math.round(5000 + a.length * .02), hit = []; let shift = 0, n = 0, tail = 0;
    const look = (x, d) => {                 // a 里从 x 开始的一小段，在 b 里离预计位置最近的一处；没有是 -1
      const s = a.slice(x, x + W), e = Math.max(0, x + d); if (new Set(s).size < 10) return NaN;   // 一串横线或空格到处都有，不能用来定位
      if (b.startsWith(s, e)) return e;
      const lo = Math.max(0, e - R), z = b.slice(lo, e + R + W); let y = -1;
      for (let i = z.indexOf(s); i >= 0; i = z.indexOf(s, i + 1)) { if (y >= 0 && Math.abs(lo + i - e) >= Math.abs(y - e)) break; y = lo + i; }
      return y;
    };
    for (let i = 0; i < 24; i++) {
      let x = Math.round(end * i / 23), y = look(x, shift); for (let k = 0; k < 20 && isNaN(y) && x + W <= end; k++) y = look(x += W, shift);
      if (isNaN(y)) continue; n++; if (y >= 0) { hit.push([x, y]); shift = y - x; }
    }
    for (let k = 0; k < 8; k++) if (look(Math.round(end - k * Math.min(200, end / 32)), shift) >= 0) tail++;
    if (!n || hit.length < n * .8 || tail < 4) return null;
    return at => {
      const fit = v => Math.min(b.length, Math.max(0, v)); let d = hit[0][1] - hit[0][0]; for (const [x, y] of hit) if (x <= at) d = y - x;
      for (const k of [0, 40, -40, 100, -100, 250, -250, 600, -600, 1500, -1500]) { const x = Math.min(end, Math.max(0, at + k)), y = look(x, d); if (y >= 0) return fit(y + at - x); }   // 刚好这一句改过，就用旁边的
      return fit(at + d);
    };
  }

  return { detect, decode, notText, parse, toNum, rich, esc, latin, hash, score, top, heir };
})();
