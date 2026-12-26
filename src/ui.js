/* 界面。全部放在一个块里，不往全局丢变量。 */
{
  'use strict';
  const $ = s => document.querySelector(s), root = document.documentElement, body = document.body, esc = Core.esc;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), on = (el, ev, f, o) => el.addEventListener(ev, f, o);
  const mem = {}, ls = {                     // localStorage 不可用时退回内存
    get(k, d) { try { const v = localStorage.getItem('txtr.' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
    set(k, v) { mem[k] = v; try { localStorage.setItem('txtr.' + k, JSON.stringify(v)); } catch { /* 只留在内存 */ } },
  };

  /* ---------- 设置 ---------- */
  const DEF = { paper: '', ink: '', cf: 'Songti SC', ef: 'Palatino', cs: 20, es: 20, lh: 1.9, ps: .6, tw: 760, ind: true, jus: true, side: innerWidth >= 1000 };
  const S = { ...DEF, ...ls.get('set', {}) };
  for (const k of ['cs', 'es', 'lh', 'ps', 'tw']) if (!Number.isFinite(S[k])) S[k] = DEF[k];
  const PAPERS = [['素白', '#ffffff', '#1f2022'], ['宣纸', '#f5f2ea', '#26241f'], ['牛皮', '#e9dfc7', '#33291c'], ['豆绿', '#c7edcc', '#1d2f22'], ['天青', '#d9e6e8', '#1c2a2f'],
    ['藕粉', '#f4e4e1', '#35262a'], ['月灰', '#dcdcd9', '#232422'], ['墨灰', '#27292b', '#c3bfb6'], ['夜蓝', '#141d28', '#adb8c4'], ['纯黑', '#000000', '#a3a29d']];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mix = (a, b, t) => { const y = rgb(b); return '#' + rgb(a).map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const isDark = c => ratio(c, '#ffffff') > ratio(c, '#000000');
  const autoInk = c => { const to = isDark(c) ? '#ffffff' : '#000000'; for (let t = .6; t < 1; t += .02) { const x = mix(c, to, t); if (ratio(c, x) >= 9) return x; } return to; };
  const night = matchMedia('(prefers-color-scheme:dark)');
  const paperNow = () => S.paper || ((root.dataset.theme ? root.dataset.theme === 'dark' : night.matches) ? '#27292b' : '#f5f2ea');
  const inkNow = () => { const p = paperNow(); return S.ink || (PAPERS.find(x => x[1] === p) || [])[2] || autoInk(p); };
  const css = o => { for (const k in o) root.style.setProperty(k, o[k]); };
  const fam = n => n === 'system-ui' ? n : `"${n}"`;

  function paint() {                         // 颜色
    const p = paperNow(), dark = isDark(p), ac = dark ? '#8fc3dd' : '#1c5675';
    css({ '--paper': p, '--ink': inkNow(), '--accent': ratio(ac, p) >= 3 ? ac : inkNow() });
    root.style.colorScheme = dark ? 'dark' : 'light';
    for (const r of $('#pp').querySelectorAll('input')) r.checked = r.value === p;
    $('#paperC').value = p; $('#inkC').value = inkNow(); $('#inkX').hidden = !S.ink;
  }
  const lineH = () => Math.round(Math.max(S.cs, S.es) * S.lh), lineE = () => Math.round(S.es * S.lh), parGap = () => Math.round(Math.max(S.cs, S.es) * S.ps);
  function type() {                          // 字体和版面
    css({ '--cf': `${fam(S.cf)},"PingFang SC","Songti SC","Microsoft YaHei",sans-serif`, '--ef': `${S.ef ? fam(S.ef) + ',' : ''}${fam(S.cf)},"PingFang SC",sans-serif`,
      '--cs': S.cs + 'px', '--es': S.es + 'px', '--L': lineH() + 'px', '--Le': lineE() + 'px', '--ps': parGap() + 'px', '--tw': S.tw + 'px', '--ind': S.ind ? '2em' : '0', '--jus': S.jus ? 'justify' : 'start' });
  }
  const save = () => ls.set('set', S);

  /* ---------- 书的存放：IndexedDB，不可用时只在内存 ---------- */
  const Store = (() => {
    let db = null; const M = new Map();
    const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const tx = f => new Promise((ok, no) => { const t = db.transaction(['meta', 'data'], 'readwrite'); t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); try { f(t.objectStore('meta'), t.objectStore('data')); } catch (e) { t.abort(); no(e); } });   // 内容没存进去，资料也不能留，否则书架上会有打不开的书
    return {
      async open() {
        try {
          const r = indexedDB.open('txtr', 1); r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('data'); };
          const got = wait(r).then(x => { db = x; });
          await Promise.race([got, new Promise(ok => setTimeout(ok, 4000))]);
          if (!db) got.then(async () => { for (const r of [...M.values()]) await this.put(r.meta, r.data); if (!book) home(); }, () => {});   // 连得慢：先用着，连上了再补存、补书架
        } catch { db = null; }
      },
      async all() { const a = db ? await wait(db.transaction('meta').objectStore('meta').getAll()) : [], ids = new Set(a.map(x => x.id)); return [...a, ...[...M.values()].map(x => x.meta).filter(x => !ids.has(x.id))]; },
      async get(id) { const x = M.get(id); if (x && x.data || !db) return x; const t = db.transaction(['meta', 'data']), [meta, data] = await Promise.all([wait(t.objectStore('meta').get(id)), wait(t.objectStore('data').get(id))]); return (x || meta) && { meta: x ? x.meta : meta, data }; },
      async put(meta, data = (M.get(meta.id) || {}).data) {   // 返回 false 表示只存进了内存
        if (db) try { await tx((m, d) => { m.put(meta); if (data) d.put(data, meta.id); }); M.delete(meta.id); return true; } catch { /* 多半是空间不够 */ }
        M.set(meta.id, { meta, data }); return false;
      },
      async del(id) { M.delete(id); if (db) await tx((m, d) => { m.delete(id); d.delete(id); }); },
    };
  })();

  /* ---------- 小件 ---------- */
  let toastT = 0;
  function toast(msg, act, fn) {
    const t = $('#toast'); t.textContent = msg; clearTimeout(toastT);
    if (act) { const b = document.createElement('button'); b.type = 'button'; b.textContent = act; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
    t.hidden = false; toastT = setTimeout(() => t.hidden = true, act ? 8000 : 3600);
  }
  const frame = () => new Promise(r => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 150); });   // 先让提示画出来；后台标签页没有动画帧，靠计时兜底
  const say = t => { $('#busy').textContent = t; $('#busy').hidden = false; return frame(); };
  const short = n => (/《(.+?)》/.exec(n) || [])[1] || n;
  const ago = t => {
    const d = new Date(t), m = (Date.now() - t) / 6e4, day = x => new Date(x).setHours(0, 0, 0, 0), hm = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
    return m < 1 ? '刚刚' : m < 60 ? Math.floor(m) + ' 分钟前' : day(t) === day(Date.now()) ? '今天 ' + hm : day(t) === day(Date.now() - 864e5) ? '昨天 ' + hm : `${d.getFullYear() === new Date().getFullYear() ? '' : d.getFullYear() + ' 年 '}${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  };

  /* ---------- 书架 ---------- */
  const COVERS = ['#1f3c50', '#2a3560', '#4a372b', '#5a2a31', '#34424a', '#51492b'];
  const tone = m => m.id === 'guide' ? COVERS[0] : COVERS[parseInt(Core.hash(new TextEncoder().encode(m.title)), 36) % COVERS.length];
  const seal = x => !x ? '未读' : x >= 99.5 ? '读完' : x < 10 ? '开卷' : '一二三四五六七八九'[Math.floor(x / 10) - 1] + '成';
  let shelf = [], shown = null;
  function cover(m) {
    shown = m; const t = m ? short(m.title) : '虚位以待', c = $('#cover');
    c.style.setProperty('--cv', m ? tone(m) : COVERS[0]);
    $('#cvT').textContent = t; $('#cvT').style.setProperty('--n', Math.max(4, [...t].reduce((n, x) => n + (x.charCodeAt(0) > 0x2e7f ? 1.1 : .56), 0)));
    $('#cvS').textContent = m ? seal(m.pct) : '空';
    $('#cvG').textContent = !m ? '打开一本书' : m.pct ? '接着读' : '开始读'; $('#cvC').textContent = m ? m.ch || m.name : 'TXT 文件，编码自动识别';
  }
  async function home() {
    stash(); ls.set('last', null); book = D = null; pin = null; rest = 0; panel(false);
    const pos = ls.get('pos', {});
    shelf = (await Store.all()).map(m => ({ ...m, ...pos[m.id] })).sort((a, b) => (b.t || 0) - (a.t || 0));
    $('#shelf').innerHTML = shelf.map((m, i) => `<li><button type="button" class="row" data-i="${i}"><b>${esc(m.title)}</b><i>${m.pct ? m.pct.toFixed(m.pct < 99.95 ? 1 : 0) + '%' : '未读'}</i><span>${esc(m.ch || '')}</span><span>${m.t ? ago(m.t) : ''}</span></button><button type="button" class="del" data-del="${i}" aria-label="从书架移除 ${esc(m.title)}">移除</button></li>`).join('');
    $('#none').hidden = shelf.length > 0; cover(shelf[0]);
    body.classList.remove('side', 'set', 'idle'); $('#reader').hidden = true; $('#home').hidden = false; document.title = 'iTXT'; scrollTo(0, 0);
  }
  const rowOf = e => e.target.closest('[data-i]');
  for (const ev of ['mouseover', 'focusin']) on($('#shelf'), ev, e => { const r = rowOf(e); if (r && shown !== shelf[r.dataset.i]) cover(shelf[r.dataset.i]); });
  on($('#shelf'), 'click', async e => {
    const r = rowOf(e), x = e.target.closest('[data-del]');
    if (r) return open(shelf[r.dataset.i].id);
    if (!x) return;
    const m = shelf[x.dataset.del], rec = await Store.get(m.id), pos = ls.get('pos', {}), old = pos[m.id];
    await Store.del(m.id); delete pos[m.id]; ls.set('pos', pos); await home();
    toast(`已从书架移除《${short(m.title)}》，原文件不受影响`, '撤销', async () => { await Store.put(rec.meta, rec.data); if (old) ls.set('pos', { ...ls.get('pos', {}), [m.id]: old }); if (!book) home(); });
  });
  on($('#cover'), 'click', () => shown ? open(shown.id) : $('#file').click());

  /* ---------- 打开文件 ---------- */
  const BIG = 2e8, EXT = /\.(txt|text|md|log)$/i, CMP = 5e7;   // 超过 CMP 的不比对新旧版本，太费内存
  // 新文件是不是书架上某本书的新版本：文件名从“1-300章”变成“1-320章”，或者开头的“最新章节”变了。先比开头几十行，像的再比全书
  async function older(name, b, top) {
    const pos = ls.get('pos', {}), like = []; let told = false; if (b.length > CMP) return;
    for (const m of await Store.all()) {
      if (m.id === GM.id || m.size > CMP || (m.name !== name && Math.min(m.size, b.length) < 2e4)) continue;   // 很短的文件，内容像的太多，只认同名的
      if (!m.top) {                          // 以前放进来的书，还没有开头的指纹
        if (!told) { told = true; await say('正在和书架上的书比对'); }
        const r = await Store.get(m.id); if (!r || !r.data) continue; m.top = Core.top(new Uint8Array(r.data)); await Store.put(m);
      }
      if (m.top.filter(x => top.includes(x)).length > Math.min(m.top.length, top.length) / 3) like.push(m);
    }
    for (const m of like.sort((x, y) => ((pos[y.id] || {}).t || 0) - ((pos[x.id] || {}).t || 0))) { const r = await Store.get(m.id), f = r && r.data && follow(r, b); if (f) return { ...r, ...f }; }
  }
  function follow({ meta, data }, b) {       // 旧书里的位置怎么换算到新文件；不是同一本书时没有返回值
    const o = new Uint8Array(data), was = Core.decode(o, meta.enc || Core.detect(o)), auto = Core.detect(b);
    for (const e of new Set([meta.enc || auto, auto])) { const t = Core.decode(b, e), map = Core.heir(was, t); if (map) return { map, total: t.length, enc: meta.enc === e ? e : '' }; }
  }
  async function add(files) {
    const list = [...files], ids = [], bad = [], swap = []; let temp = false;
    await boot;                              // 数据库还没连上就收下文件，会只存进内存
    if (list.some(f => f.size > 2e6 && f.size <= BIG)) await say(list.length > 1 ? `正在把 ${list.length} 本书放进书架` : `正在打开《${short(list[0].name.replace(EXT, ''))}》`);
    for (const f of list) {
      if (f.size > BIG) { bad.push(`“${f.name}”有 ${Math.round(f.size / 1e6)} MB，太大了，最多能打开 ${BIG / 1e6} MB 的文件`); continue; }
      let b; try { b = new Uint8Array(await f.arrayBuffer()); } catch { bad.push(`“${f.name}”读不出来，可能是文件夹`); continue; }
      const kind = Core.notText(b);
      if (!b.length || kind) { bad.push(b.length ? `“${f.name}”是${kind}，不是纯文本` : `“${f.name}”是空文件`); continue; }
      const id = f.name + '|' + Core.hash(b.subarray(0, 4096)), top = Core.top(b); let old = await Store.get(id);
      if (!old) old = await older(f.name, b, top); else if (old.data && old.data.byteLength !== b.length && Math.max(old.data.byteLength, b.length) <= CMP) old = { ...old, ...follow(old, b) };   // 同名的更新了，前面的内容可能也改过
      stash(); const was = old ? old.meta.id : id, at = ls.get('pos', {})[was], p = { ...at };   // 正读着的就是旧版本时，先记下眼前的位置
      if (old && old.map && p.at) { p.at = old.map(p.at); p.pct = Math.min(99.9, p.at / old.total * 100); if (p.back) p.back = p.back.map(old.map); }
      const kept = await Store.put({ ...(old && old.meta), ...(was !== id && { enc: old.enc }), id, name: f.name, title: f.name.replace(EXT, ''), size: b.length, top }, b); if (!kept) temp = true;
      ls.set('pos', { ...ls.get('pos', {}), [id]: { ...p, t: Date.now() } }); ids.push(id); if (book && book.id === was) book = D = null;   // 眼前的已经是旧内容，别再拿它的位置来记
      if (was !== id && kept) {              // 书架上只留新的
        if (ids.includes(was)) ids.splice(ids.indexOf(was), 1);
        await Store.del(was); const pos = ls.get('pos', {}); delete pos[was]; ls.set('pos', pos); swap.push({ old, at, id });
      }
    }
    if (ids.length === 1) await open(ids[0]); else if (ids.length || ($('#home').hidden && $('#reader').hidden)) await home();
    $('#busy').hidden = true;
    const many = ids.length > 1;
    if (bad.length) toast(bad.join('；')); else if (temp) toast('这本书没能存下来，现在可以读，关掉后不会留在书架上');
    else if (swap.length) toast(many ? `${ids.length} 本书放进了书架，其中 ${swap.length} 本是旧书的新版本，进度接着算` : `认出这就是书架上的《${short(swap[0].old.meta.title)}》，进度接着算`, many ? '分开放' : '不是同一本', async () => {
      for (const { old, at, id } of swap) {
        await Store.put(old.meta, old.data); ls.set('pos', { ...ls.get('pos', {}), [old.meta.id]: at, [id]: { t: Date.now() } });
        if (book && book.id === id) { trail = []; spot = -1; goTo(0); drawTrail(); stash(); }
      }
      if (!book) await home(); toast('已经分开，原来那本还在书架上');
    });
    else if (many) toast(`${ids.length} 本书放进了书架`);
  }
  on($('#file'), 'change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) add(f); });
  let drags = 0; const isFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  on(window, 'dragenter', e => { if (isFile(e)) { e.preventDefault(); drags++; $('#drop').hidden = false; } });
  on(window, 'dragover', e => { if (isFile(e)) e.preventDefault(); });
  on(window, 'dragleave', e => { if (isFile(e) && --drags <= 0) { drags = 0; $('#drop').hidden = true; } });
  on(window, 'drop', e => { if (!isFile(e)) return; e.preventDefault(); drags = 0; $('#drop').hidden = true; add(e.dataTransfer.files); });

  let book = null, D = null, text = '', enc = '';
  async function open(id, quiet) {
    const rec = await Store.get(id), data = id === 'guide' ? new TextEncoder().encode(GUIDE) : rec && rec.data;
    if (!rec || !data) { if (!quiet) toast('找不到这本书的内容了，请重新打开原文件'); return false; }
    stash();
    if (data.byteLength > 2e6) await say(`正在打开《${short(rec.meta.title)}》`);
    book = rec.meta; bytes = new Uint8Array(data);
    const at = ls.get('pos', {})[id] || {};
    $('#home').hidden = true; $('#reader').hidden = false; $('#bk').textContent = short(book.title);
    clearFind(); trail = at.back || [];
    try { decode(); parse(at.at || 0); } catch { book = D = null; $('#busy').hidden = true; await home(); toast(`《${short(rec.meta.title)}》打不开，可能是文件太大`); return false; }
    ls.set('last', id);                      // 打开成功了才记，免得每次启动都卡在同一本上
    side(S.side && innerWidth >= 1000, 'T', true); $('#busy').hidden = true; wake();
    return true;
  }
  let bytes = null;
  function decode() { enc = book.enc || Core.detect(bytes); text = Core.decode(bytes, enc); }
  function parse(at) {
    D = Core.parse(text, { mode: book.mode, rule: book.rule });
    if (D.how === 'auto' && book.rule) D = { ...D, miss: true };
    art.classList.toggle('raw', D.mode === 'raw'); art.lang = /^(utf|gb|big5)/.test(enc) ? 'zh-CN' : enc === 'shift_jis' ? 'ja' : 'ko';
    cut(); drawToc(); drawEnc(); ck = -1; pin = null; spot = -1; still = at; colW = $('#gauge').clientWidth; reset(); goAt(at);
  }
  const setBook = async o => { Object.assign(book, o); await Store.put({ ...book }); };

  /* ---------- 版面：只把视口附近的文字放进页面 ---------- */
  const PAD = 56, MAXPX = 1.5e7, art = $('#text'), topS = $('#top'), botS = $('#bot'), live = new Map();
  let B = [], H = [], PS = [0], K = 1, a = 0, b = 0, colW = 0, pin = null, pinY = 0, now = { p: 0, f: 0 }, ck = -1;
  const find = (arr, v, get = x => x) => { let lo = 0, hi = arr.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; get(arr[m]) <= v ? lo = m : hi = m - 1; } return lo; };   // 最后一个 ≤ v 的下标
  function cut() { B = []; for (let p = 0, s = 0, c = 0, n = D.paras.length; p < n; p++) { c += D.paras[p].length + 20; if (c > 2200 || p === n - 1) { B.push([s, p + 1]); s = p + 1; c = 0; } } }
  function sums() { PS = [0]; for (let i = 0; i < H.length; i++) PS.push(PS[i] + H[i]); K = Math.min(1, MAXPX / PS[H.length]); }   // 浏览器单个页面约 3300 万像素封顶，超长的书把看不见的部分按比例压缩
  function estimate() {
    const raw = D.mode === 'raw', L = lineH(), Le = lineE(), gap = raw ? 0 : parGap(), ind = raw || !S.ind ? 0 : 2, cs = S.cs, es = S.es * .5, W = colW;
    H = B.map(([s, e]) => {
      let h = 0;
      for (let p = s; p < e; p++) {
        const c = D.cjk[p], l = D.lat[p], k = D.head[p];
        if (k) h += Math.ceil((c * cs + l * es) * 1.34 / W) * cs * 1.9 + (k === 9 ? L * .2 : L * 2.15);
        else if (c * 4 < l) h += Math.ceil((ind * S.es + (c + l) * es) / W) * Le + gap;
        else h += Math.max(1, Math.ceil((ind * cs + c * cs + l * es) * 1.01 / W)) * L + gap;
        if (D.gap[p]) h += L;
      }
      return h;
    });
    sums();
  }
  function section(i) {
    const el = document.createElement('section'), [s, e] = B[i]; let h = '';
    for (let p = s; p < e; p++) {
      const t = D.paras[p], k = D.head[p], lat = Core.latin(t), c = [k && 'l' + k, lat && 'en', D.gap[p] && 'gap', D.cont[p] && 'cont'].filter(Boolean).join(' '), g = k ? 'h2' : 'p';
      h += `<${g}${c && ` class="${c}"`}${lat ? ' lang="en"' : ''}>${lat ? esc(t) : Core.rich(t)}</${g}>`;
    }
    el.innerHTML = h; return el;
  }
  const elOf = p => { const i = find(B, p, x => x[0]), s = live.get(i); return s && s.children[p - B[i][0]]; };
  function around(i, off = 0) {              // 视口顶端在第 i 块里、离块顶 off 像素时，上下各渲染到哪一块。大字、矮窗口时一块比几屏还高，不算 off 屏幕下方会空着
    const vh = innerHeight; let x = i, y = i + 1, u = off, d = H[i] - off - vh;
    while (x > 0 && u < 2.5 * vh) u += H[--x]; while (y < B.length && d < 3 * vh) d += H[y++]; return [x, y];
  }
  function win(x, y, hold) {                 // 渲染 [x, y) 这些块；hold 时保证眼前的文字不动
    const q = hold && topPara(), el = q && elOf(q.p), was = el && el.getBoundingClientRect().top;
    for (const [i, s] of live) if (i < x || i >= y) { s.remove(); live.delete(i); }
    for (let i = x, at = topS; i < y; i++) { let s = live.get(i); if (!s) { s = section(i); live.set(i, s); at.after(s); } at = s; }
    a = x; b = y;
    for (let i = x; i < y; i++) H[i] = live.get(i).getBoundingClientRect().height;
    sums(); topS.style.height = K * PS[a] + 'px'; botS.style.height = K * (PS[B.length] - PS[b]) + 'px';
    if (el && el.isConnected) { const d = el.getBoundingClientRect().top - was; if (Math.abs(d) >= .5) scrollBy(0, d); }
    paintHits();
  }
  const reset = () => { live.forEach(s => s.remove()); live.clear(); a = b = 0; estimate(); };
  function ensure(calm) {                    // 返回 true 表示一下子到了很远的地方
    const vh = innerHeight, y = scrollY - art.offsetTop, t = K * PS[a], m = PS[b] - PS[a], n = B.length;
    if ((y + vh < t && a > 0) || (y > t + m && b < n)) {   // 拖动滚动条，落到了还没渲染的地方
      const px = y < t ? y / K : PS[n] - (t + m + K * (PS[n] - PS[b]) - y) / K; const end = scrollY + vh >= root.scrollHeight - 2;
      const i = clamp(find(PS, Math.max(0, px)), 0, n - 1); win(...around(i, clamp(px - PS[i], 0, H[i])));
      if (end) scrollTo(0, root.scrollHeight); else if (K < 1) scrollTo(0, art.offsetTop + K * PS[a] + px - PS[a]);
      return true;
    }
    const need = (calm ? 2 : .75) * vh;
    if ((y - t < need && a > 0) || (t + m - y - vh < need && b < n)) { let i = a; while (i < b - 1 && t + PS[i + 1] - PS[a] <= y) i++; const [x, z] = around(i, Math.max(0, y - t - PS[i] + PS[a])); if (x !== a || z !== b) win(x, z, true); }
  }
  function topPara() {                       // 视口最上面正在读的那一段
    for (let i = a; i < b; i++) {
      const s = live.get(i); if (s.getBoundingClientRect().bottom <= PAD + 1) continue;
      const c = s.children; let lo = 0, hi = c.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; c[m].getBoundingClientRect().bottom > PAD + 1 ? hi = m : lo = m + 1; }
      const r = c[lo].getBoundingClientRect(); return { p: B[i][0] + lo, f: r.height ? clamp((PAD - r.top) / r.height, 0, 1) : 0 };
    }
    return { p: D.paras.length - 1, f: 1 };
  }
  function goTo(p, f = 0, pad = PAD) {
    const i = find(B, p, x => x[0]), y = () => { const r = elOf(p).getBoundingClientRect(); return r.top + f * r.height - pad; };
    rest = 0; win(...around(i)); const w = around(i, Math.max(0, y() - live.get(i).getBoundingClientRect().top)); if (w[0] !== a || w[1] !== b) win(...w);   // 渲染出来才知道这一段在块里多深
    scrollTo(0, Math.round(scrollY + y())); where();
  }
  const goAt = at => { const p = find(D.off, at); goTo(p, clamp((at - D.off[p]) / (D.paras[p].length || 1), 0, 1)); };
  const atNow = () => D.off[now.p] + Math.round(now.f * D.paras[now.p].length);
  function relayout() {                      // 改了字号、行距、宽度：重排，但眼前读到的位置不变。要用滚动时记下的 now，此刻再量，文字已经按新尺寸移位了
    if (!D) return; const q = pin || now; colW = $('#gauge').clientWidth; reset(); goTo(q.p, q.f); pin = q; pinY = scrollY;
    if (!$('#set').hidden) drawSet();
  }
  function where() {
    now = topPara(); const k = find(D.toc, now.p, x => x.p);
    if (k !== ck) { ck = k; $('#now').textContent = D.toc[k].t; document.title = `${D.toc[k].t} · ${short(book.title)}`; markToc(); drawTrail(); }
    $('#pct').textContent = pct().toFixed(1) + '%';
  }
  function pct() { const z = b === B.length && live.get(b - 1); return z && z.getBoundingClientRect().bottom <= innerHeight ? 100 : Math.min(99.9, atNow() / D.total * 100); }
  function stash() { if (!book || !D) return; still = atNow(); ls.set('pos', { ...ls.get('pos', {}), [book.id]: { at: still, pct: pct(), ch: D.toc[ck] ? D.toc[ck].t : '', t: Date.now(), ...(trail.length && { back: trail }) } }); }

  /* ---------- 跳走以后能回来 ---------- */
  // trail 是跳走时正读到的位置，可以一层层退回去。spot 是上次跳到的地方：还在它附近又跳，算同一趟，出发点 base 不变，所以一处处看搜索结果也回得来
  let trail = [], spot = -1, base = 0, still = 0;   // still：最近一次停下来时的位置
  const yAt = at => { const i = find(B, find(D.off, at), x => x[0]), s = D.off[B[i][0]], e = B[i][1] < D.off.length ? D.off[B[i][1]] : D.total; return PS[i] + H[i] * clamp((at - s) / Math.max(1, e - s), 0, 1); };
  const far = (x, y, n) => Math.abs(yAt(x) - yAt(y)) > n * innerHeight;   // 隔了 n 屏以上
  function leapt(from, n = 1) {              // 刚从 from 跳到了眼前这里
    const begun = x => yAt(x) > innerHeight; // 还在书的第一屏，不算开始读
    if (spot < 0 || far(from, spot, n) || !begun(base)) base = from; spot = atNow();
    if (begun(base) && far(base, spot, 1.5) && !(trail.length && !far(base, trail.at(-1), 1))) trail = [...trail, base].slice(-20);   // 没跳多远，不用记
    drawTrail(); wake();
  }
  function drawTrail() {
    $('#ret').hidden = !trail.length; if (!trail.length) return;
    const at = trail.at(-1), k = find(D.toc, find(D.off, at), x => x.p), c = Math.min(99.9, at / D.total * 100).toFixed(1) + '%', t = D.toc[k].t;
    $('#ret b').textContent = D.how === 'auto' || k === ck ? c : t; $('#ret button').title = `回到跳走前读到的那一行（R）：${t}，${c}`;
  }
  function goBack() { if (!trail.length) return; pin = null; goAt(trail.at(-1)); trail = trail.slice(0, -1); spot = -1; drawTrail(); stash(); }
  const track = calm => { const x = ensure(calm); where(); if (x) leapt(still); };   // 拖滚动条、按 End 键也会一下子跳很远
  let raf = 0, calmT = 0;
  on(window, 'scroll', () => { raf = raf || requestAnimationFrame(() => {
    raf = 0; if (!D) return; if (pin && Math.abs(scrollY - pinY) > 2) pin = null;
    track(false); clearTimeout(calmT); calmT = setTimeout(() => { if (!D) return; track(true); const n = trail.length; while (trail.length && !far(trail.at(-1), atNow(), 1)) trail = trail.slice(0, -1); if (trail.length < n) drawTrail(); stash(); }, 180);   // 自己滚回去了，就不用再提示
  }); }, { passive: true });
  new ResizeObserver(() => { if (D && Math.abs($('#gauge').clientWidth - colW) >= 1) relayout(); }).observe($('#gauge'));
  if (document.fonts) on(document.fonts, 'loadingdone', relayout);   // Mac 应用里，自己装的字体是现交过来的，读完再按它重排
  const leave = () => { if (D) { land(); track(false); } stash(); };   // 刚滚完就关掉时，滚动事件还没轮到处理，先补量一次再存
  on(window, 'pagehide', leave); on(document, 'visibilitychange', () => { if (document.hidden) leave(); });
  history.scrollRestoration = 'manual';

  /* ---------- 翻屏：没显示完整的那一行，要接着出现在下一屏最上面。浏览器自带的靠不住，WebKit 不给顶栏让位，会漏掉一行 ---------- */
  let fly = 0, rest = 0, late = 0;           // 翻屏动画，还差多少像素没走完
  function rows(el) {                        // 一段里每一行文字的上下边，不含行距
    const r = document.createRange(), out = [], L = parseFloat(getComputedStyle(el).lineHeight); r.selectNodeContents(el);
    for (const { top, bottom, width } of r.getClientRects()) {
      const l = out[out.length - 1], m = (top + bottom) / 2; if (!width) continue;
      if (l && Math.abs(m - l.m) < L / 2) { l.top = Math.min(l.top, top); l.bottom = Math.max(l.bottom, bottom); }   // 同一行里的中文和英文
      else out.push({ top, bottom, m });
    }
    return out;
  }
  function land() { cancelAnimationFrame(fly); clearTimeout(late); if (rest) scrollBy(0, rest); rest = 0; }
  function page(dir) {
    land(); ensure(true);                    // 连着按时，上一屏先到位，再算下一屏
    const vh = innerHeight, bar = $('.bar').offsetHeight, els = [...art.querySelectorAll('section>*')], cut = dir > 0 ? x => x.bottom > vh : x => x.top < bar, by = 2 * lineH(); let r;   // 贴着边的算没显示完整：宁可重复一行，不漏
    if (dir > 0) els.push($('#tail')); else els.reverse();
    for (const e of els) { const q = e.getBoundingClientRect(); if (dir > 0 ? q.bottom < vh - by : q.top > bar + by) continue; const l = rows(e); if (r = (dir > 0 ? l : l.reverse()).find(cut)) break; }   // 行距窄时，字会超出段落的框一点，所以边上多看几段
    let d = r ? Math.round(dir > 0 ? r.top - PAD : r.bottom - vh + 10) : dir > 0 ? 0 : -scrollY;
    if (r && d * dir < 1) d = dir * Math.round((vh - PAD) * .8);                  // 一行比一屏还高，按八成屏翻
    if (!d) return; if (matchMedia('(prefers-reduced-motion:reduce)').matches) { scrollBy(0, d); return; }
    const t0 = performance.now(), step = t => { const left = Math.round(d * (1 - clamp((t - t0) / 180, 0, 1)) ** 3); if (!rest) return; scrollBy(0, rest - left); rest = left; if (rest) fly = requestAnimationFrame(step); };
    rest = d; fly = requestAnimationFrame(step); late = setTimeout(land, 400);    // 窗口被挡住时没有动画帧，到点直接到位
  }

  /* ---------- 目录 ---------- */
  const tocL = $('#toc');
  function drawToc() {
    tocL.classList.toggle('vol', D.toc.some(x => x.lv));
    tocL.innerHTML = D.toc.map((x, i) => `<li class="d${x.lv}"><button type="button" data-k="${i}" tabindex="-1">${esc(x.t || '（空白）')}</button></li>`).join('');
    $('#tocN').textContent = D.how === 'auto' ? '没找到章节标题，按每四千字分段' : `共 ${D.toc.length} 条`;
    $('#filter').value = ''; $('#ruleI').value = book.rule || ''; $('#ruleE').textContent = D.miss ? '这条规则一行也没匹配到，先按字数分段。' : '';
  }
  function markToc(force) {
    const old = tocL.querySelector('[aria-current]'), li = tocL.children[ck]; if (old) { old.removeAttribute('aria-current'); old.tabIndex = -1; }
    if (!li) return; const x = li.firstChild; x.setAttribute('aria-current', 'true'); x.tabIndex = 0;
    if (!force && (tocL.matches(':hover') || tocL.contains(document.activeElement))) return;   // 正在翻目录时不抢滚动
    const y = li.offsetTop - tocL.offsetTop; if (force || y < tocL.scrollTop + 40 || y > tocL.scrollTop + tocL.clientHeight - 80) tocL.scrollTop = y - tocL.clientHeight * .38;
  }
  function jump(k, n) { const from = atNow(); pin = null; goTo(D.toc[k].p); leapt(from, n); stash(); }
  function hop(d) {
    const T = D.toc, p = T[ck].p; let k = ck; do k += d; while (T[k] && T[k].p === p);
    T[k] ? jump(k, .5) : toast(d > 0 ? '已经是最后一章了' : '已经是第一章了');
  }
  const back = () => art.focus({ preventScroll: true });   // 焦点还给正文，空格和方向键才会翻页
  on(tocL, 'click', e => { const x = e.target.closest('[data-k]'); if (!x) return; jump(+x.dataset.k); if (innerWidth < 1000) side(false); back(); });
  const rove = (list, e) => { if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); const all = [...list.querySelectorAll('li:not([hidden])>button')], i = all.indexOf(document.activeElement); (all[i + (e.key === 'ArrowDown' ? 1 : -1)] || all[i] || all[0])?.focus(); };
  on(tocL, 'keydown', e => rove(tocL, e));
  on($('#filter'), 'input', e => {
    const q = e.target.value.trim().toLowerCase(), n = /^\d+$/.test(q) ? +q : NaN;
    D.toc.forEach((x, i) => tocL.children[i].hidden = !!q && !(x.t.toLowerCase().includes(q) || x.n === n)); if (!q) markToc(true);
  });
  on($('#filter'), 'keydown', e => { if (e.isComposing) return; if (e.key === 'Enter') tocL.querySelector('li:not([hidden])>button')?.click(); if (e.key === 'ArrowDown') { e.preventDefault(); tocL.querySelector('li:not([hidden])>button')?.focus(); } });
  on($('#ruleF'), 'submit', async e => {
    e.preventDefault(); const v = $('#ruleI').value.trim();
    try { new RegExp(v); } catch { $('#ruleE').textContent = '这条正则表达式写得不完整，检查一下括号。'; return; }
    await setBook({ rule: v }); parse(atNow());
  });

  function side(show, tab, quiet) {
    const el = $('#side'); el.hidden = !show; body.classList.toggle('side', show); $('[data-do=toc]').setAttribute('aria-expanded', show);
    if (tab) for (const t of 'TF') { $('#tab' + t).setAttribute('aria-selected', t === tab); $('#pane' + t).hidden = t !== tab; }
    if (!quiet && innerWidth >= 1000) { S.side = show; save(); }
    if (show && innerWidth < 1000) panel(false);
    if (show && tab !== 'F') markToc(true);
    if (!show || tab === 'T') paintHits();
  }
  const sideTab = () => $('#side').hidden ? '' : $('#paneF').hidden ? 'T' : 'F';

  /* ---------- 全文搜索 ---------- */
  const none = (q = '') => ({ q, hits: [], n: 0, i: -1, from: 0 }), PAGE = 300;
  let Q = none(), findT = 0;
  const clearFind = () => { $('#q').value = ''; Q = none(); $('#hits').innerHTML = $('#qN').textContent = ''; };
  function search() {
    const q = $('#q').value.trim(); Q = none(q);
    if (q) {
      const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      D.paras.forEach((s, p) => { re.lastIndex = 0; for (let m; (m = re.exec(s));) { Q.n++; if (Q.hits.length < 3e5) Q.hits.push([p, m.index, m[0].length]); } });
      const at = Q.hits.findIndex(h => h[0] >= now.p); Q.i = at < 0 ? -1 : at - 1;   // 回车从眼前的位置往后找
    }
    drawHits(Q.i + 1); $('#qN').textContent = !q ? '' : Q.n ? `共 ${Q.n} 处` : '没有找到';
    paintHits();
  }
  function drawHits(k) {                     // 结果很多时，只列第 k 处附近的一页
    const all = Q.hits.length; Q.from = all > PAGE ? clamp(k - 20, 0, all - PAGE) : 0; const to = Math.min(all, Q.from + PAGE);
    const more = (k, t) => `<li><button type="button" class="link" data-more="${k}">${t}</button></li>`;
    $('#hits').innerHTML = (Q.from ? more(Q.from - PAGE + 20, `前面还有 ${Q.from} 处`) : '') + Q.hits.slice(Q.from, to).map(([p, i, n], j) => { const s = D.paras[p], x = Math.max(0, i - 14); return `<li><button type="button" data-h="${Q.from + j}"><small>${esc(D.toc[find(D.toc, p, y => y.p)].t)}</small>${x ? '…' : ''}${esc(s.slice(x, i))}<mark>${esc(s.slice(i, i + n))}</mark>${esc(s.slice(i + n, i + n + 30))}${i + n + 30 < s.length ? '…' : ''}</button></li>`; }).join('') + (to < all ? more(to + 20, `后面还有 ${all - to} 处`) : '');
    seeHit(k);
  }
  function seeHit(k) { const x = $(`#hits [data-h="${k}"]`), l = $('#hits'); if (!x) return; const t = x.offsetTop - l.offsetTop; if (t < l.scrollTop || t + x.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = t - l.clientHeight * .3; }
  function rangeOf([p, i, n]) {
    const el = elOf(p); if (!el) return; const w = document.createTreeWalker(el, 4), r = document.createRange(); let c = 0, s = false;
    for (let x; (x = w.nextNode()); c += x.length) { if (!s && i < c + x.length) { r.setStart(x, i - c); s = true; } if (s && i + n <= c + x.length) { r.setEnd(x, i + n - c); return r; } }
  }
  function paintHits() {
    if (!self.Highlight || !CSS.highlights) return; CSS.highlights.clear(); if (sideTab() !== 'F' || !Q.hits.length || !b) return;
    const from = B[a][0], to = B[b - 1][1], all = new Highlight(), one = new Highlight(); let k = find(Q.hits, from - 1, h => h[0]); one.priority = 1;
    for (; k < Q.hits.length && Q.hits[k][0] < to; k++) { const r = rangeOf(Q.hits[k]); if (r) (k === Q.i ? one : all).add(r); }
    CSS.highlights.set('hit', all); CSS.highlights.set('now', one);
  }
  function toHit(k) {
    if (!Q.hits.length) return; Q.i = (k + Q.hits.length) % Q.hits.length; const h = Q.hits[Q.i], y = innerHeight * .36, from = atNow(); pin = null;
    goTo(h[0], h[1] / D.paras[h[0]].length, y); const r = rangeOf(h); if (r) scrollBy(0, Math.round(r.getBoundingClientRect().top - y)); where(); leapt(from); paintHits(); stash();
    if (!$(`#hits [data-h="${Q.i}"]`)) drawHits(Q.i); $('#hits [aria-current]')?.removeAttribute('aria-current');
    $(`#hits [data-h="${Q.i}"]`)?.setAttribute('aria-current', 'true'); seeHit(Q.i); $('#qN').textContent = `第 ${Q.i + 1} 处，共 ${Q.n} 处`;
  }
  on($('#q'), 'input', () => { clearTimeout(findT); findT = setTimeout(search, 220); });
  on($('#q'), 'keydown', e => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); clearTimeout(findT); if (Q.q !== $('#q').value.trim()) search(); toHit(Q.i + (e.shiftKey ? -1 : 1)); });
  on($('#hits'), 'click', e => { const m = e.target.closest('[data-more]'); if (m) { drawHits(+m.dataset.more); return; } const x = e.target.closest('[data-h]'); if (x) { toHit(+x.dataset.h); if (innerWidth < 1000) side(false); } });
  on($('#hits'), 'keydown', e => rove($('#hits'), e));
  function openFind() { const s = String(getSelection()).trim(); side(true, 'F', true); if (s && s.length <= 40 && !s.includes('\n')) { $('#q').value = s; search(); } $('#q').focus(); $('#q').select(); }

  const endFind = () => side(S.side && innerWidth >= 1000, 'T', true);   // 关掉搜索，目录原来开着就回到目录

  /* ---------- 设置面板 ---------- */
  // “CSS 字体名|这台 Mac 上显示的名字”。列表里没装的会自动隐藏
  const FONTS = {
    cf: [['黑体', 'PingFang SC|苹方-简,Hiragino Sans GB|冬青黑体简体中文,Heiti SC|黑体-简,STHeiti|华文黑体,Lantinghei SC|兰亭黑-简,Hei|Hei,Source Han Sans SC|思源黑体,Noto Sans CJK SC|Noto Sans CJK 简体,Noto Sans SC|Noto Sans 简体,HarmonyOS Sans SC|鸿蒙黑体,MiSans|MiSans,Alibaba PuHuiTi 3.0|阿里巴巴普惠体,Microsoft YaHei|微软雅黑,SimHei|中易黑体,Arial Unicode MS|Arial Unicode MS'],
      ['宋体', 'Songti SC|宋体-简,STSong|华文宋体,SimSong|简宋,Source Han Serif SC|思源宋体,Noto Serif CJK SC|Noto Serif CJK 简体,Noto Serif SC|Noto Serif 简体,SimSun|中易宋体,NSimSun|新宋体'],
      ['楷体', 'Kaiti SC|楷体-简,STKaiti|华文楷体,Kai|Kai,LXGW WenKai|霞鹜文楷,LXGW WenKai GB|霞鹜文楷 GB,KaiTi|中易楷体,KaiTi_GB2312|楷体_GB2312'],
      ['仿宋', 'STFangsong|华文仿宋,FangSong_GB2312|仿宋_GB2312,FangSong|中易仿宋'],
      ['圆体、手写和书法', 'Yuanti SC|圆体-简,Xingkai SC|行楷-简,Weibei SC|魏碑-简,Libian SC|隶变-简,Baoli SC|报隶-简,HanziPen SC|翩翩体-简,Hannotate SC|手札体-简,Yuppy SC|雅痞-简,LingWai SC|凌慧体-简,Wawati SC|娃娃体-简'],
      ['繁体字体，缺的简体字用苹方补', 'PingFang TC|苹方-繁,PingFang HK|苹方-港,Songti TC|宋体-繁,LiSong Pro|儷宋 Pro,Apple LiSung|蘋果儷細宋,Kaiti TC|楷体-繁,BiauKaiTC|標楷體-繁,BiauKaiHK|標楷體-港澳,DFKai-SB|標楷體,Heiti TC|黑体-繁,LiHei Pro|儷黑 Pro,Apple LiGothic|蘋果儷中黑,Hiragino Sans TC|冬青黑体繁体中文,Hiragino Sans CNS|冬青黑体繁体中文 CNS,Lantinghei TC|兰亭黑-繁,Yuanti TC|圆体-繁,Xingkai TC|行楷-繁,Weibei TC|魏碑-繁,Libian TC|隶变-繁,Baoli TC|报隶-繁,HanziPen TC|翩翩体-繁,Hannotate TC|手札体-繁,Yuppy TC|雅痞-繁,LingWai TC|凌慧体-繁,Wawati TC|娃娃体-繁,Microsoft JhengHei|微軟正黑體,PMingLiU|新細明體'],
      ['日文字体，缺的简体字用苹方补', 'Hiragino Mincho ProN|ヒラギノ明朝,Hiragino Sans|ヒラギノ角ゴ,Hiragino Maru Gothic ProN|ヒラギノ丸ゴ,YuMincho|游明朝,YuGothic|游ゴシック,Klee|クレー,Toppan Bunkyu Mincho|凸版文久明朝,Toppan Bunkyu Gothic|凸版文久ゴシック']],
    ef: [['', '|和中文用同一种字体'],
      ['衬线', 'Georgia,Palatino,Times New Roman,Times,Baskerville,Charter,Iowan Old Style,Athelas,Hoefler Text,Cochin,Big Caslon,Adobe Caslon Pro,Didot,Bodoni 72,Bodoni 72 Oldstyle,STIX Two Text,PT Serif,PT Serif Caption,Superclarendon,Rockwell,American Typewriter'],
      ['无衬线', 'system-ui|SF Pro（系统字体）,Helvetica Neue,Helvetica,Avenir,Avenir Next,Avenir Next Condensed,Seravek,Gill Sans,Optima,Futura,Lato,PT Sans,PT Sans Caption,PT Sans Narrow,Lucida Grande,Verdana,Tahoma,Trebuchet MS,Geneva,Galvji,Skia,Arial,Arial Narrow,Arial Black,Arial Rounded MT Bold,Microsoft Sans Serif,DIN Alternate,DIN Condensed,Impact,Inter,Roboto,Open Sans,Source Sans 3'],
      ['等宽', 'Menlo,Monaco,SF Mono,Courier New,Courier,Andale Mono,PT Mono,JetBrains Mono,Fira Code,Source Code Pro,Consolas'],
      ['手写和装饰', 'Bradley Hand,Noteworthy,Marker Felt,Chalkboard,Chalkboard SE,Chalkduster,Comic Sans MS,Snell Roundhand,Savoye LET,Apple Chancery,Brush Script MT,SignPainter,Zapfino,Papyrus,Luminari,Trattatello,Herculanum,Copperplate,Phosphate,Party LET,Academy Engraved LET,Bodoni 72 Smallcaps']],
  };
  for (const k in FONTS) FONTS[k] = FONTS[k].map(([g, l]) => [g, l.split(',').map(x => { const [f, n] = x.split('|'); return [f, n || f]; })]);
  const MAC = window.macFonts;               // Mac 应用给的字体信息：own 是自己装的，fake 是没装却会被顶替的；浏览器里没有
  if (MAC) for (const k in FONTS) {          // 自己装的、上面表里又没有的，单列一组
    const have = new Set(FONTS[k].flatMap(([, l]) => l.map(x => x[0]))), more = MAC.own.filter(x => x.zh === (k === 'cf') && !have.has(x.f)).map(x => [x.f, x.n]);
    if (more.length) FONTS[k].splice(k === 'ef' ? 1 : 0, 0, ['自己装的字体', more]);
  }
  const hasFont = (() => {                   // 换上这个字体后宽度有变化，说明本机装了
    const low = l => new Set(l.map(x => x.toLowerCase())), fake = low(MAC ? MAC.fake : []), own = low(MAC ? MAC.own.flatMap(x => [x.f, x.n]) : []);
    const c = document.createElement('canvas').getContext('2d'), w = f => (c.font = '72px ' + f, c.measureText('mmmmmlli10OQg@&').width), base = ['monospace', 'serif', 'sans-serif'], memo = new Map(); let ref;
    return n => { if (!n || n === 'system-ui' || own.has(n.toLowerCase())) return true; if (fake.has(n.toLowerCase())) return false; if (!memo.has(n)) { ref = ref || base.map(w); memo.set(n, base.some((x, i) => w(`"${n}",${x}`) !== ref[i])); } return memo.get(n); };
  })();
  const fontName = k => { for (const [, l] of FONTS[k]) for (const [f, n] of l) if (f === S[k]) return n; return S[k]; };
  const ffBtn = k => $(`[data-font=${k}]`);
  function drawFont(k) { const x = ffBtn(k); x.textContent = fontName(k); x.style.fontFamily = `${S[k] ? fam(S[k]) + ',' : ''}var(--cf)`; x.setAttribute('aria-label', `${k === 'cf' ? '中文' : '英文'}字体：${fontName(k)}`); }
  function fontList(k, show) {
    const box = $(`#${k}L`), o = show ?? box.hidden; ffBtn(k).setAttribute('aria-expanded', o); box.hidden = !o; if (!o) return;
    const known = FONTS[k].some(([, l]) => l.some(([f]) => f === S[k])), groups = known ? FONTS[k] : [['自己添加的', [[S[k], S[k]]]], ...FONTS[k]];
    box.innerHTML = `<div class="fl" role="radiogroup" aria-label="${k === 'cf' ? '中文' : '英文'}字体">` + groups.map(([g, l]) => { const h = l.filter(([f]) => hasFont(f)); return h.length ? (g && `<h4>${g}</h4>`) + h.map(([f, n]) => `<label style="font-family:${f ? esc(fam(f)) + ',' : ''}var(--cf)"><input type="radio" name="${k}" value="${esc(f)}"${f === S[k] ? ' checked' : ''}><span>${esc(n)}</span>${k === 'cf' ? '<em>永和九年</em>' : ''}</label>`).join('') : ''; }).join('')
      + `</div><form class="oth"><input type="text" id="${k}O" aria-label="其他字体的名字" placeholder="其他字体，输入名字" autocomplete="off" spellcheck="false"><button class="link">使用</button><p role="status"></p></form>`;
    const c = box.querySelector(':checked'), l = box.firstChild; if (c) l.scrollTop = c.parentNode.offsetTop - 120;
  }
  for (const k of ['cf', 'ef']) {
    on(ffBtn(k), 'click', () => fontList(k)); const box = $(`#${k}L`);
    on(box, 'change', e => { if (e.target.type === 'radio') { S[k] = e.target.value; fonts(); } });
    on(box, 'submit', e => { e.preventDefault(); const n = $(`#${k}O`).value.trim().replace(/["\\;{}<>]/g, ''); if (!n) return; if (!hasFont(n)) { box.querySelector('p').textContent = `这台电脑上没找到叫“${n}”的字体。名字要和“字体册”里显示的一致。`; return; } S[k] = n; fonts(); fontList(k, true); });
    on(box, 'keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); fontList(k, false); ffBtn(k).focus(); } });
  }
  function fonts() { drawFont('cf'); drawFont('ef'); type(); relayout(); save(); }

  const UNITS = { cs: v => v + ' px', es: v => v + ' px', lh: v => (+v).toFixed(2).replace(/0$/, '') + ' 倍', ps: v => +v ? (+v).toFixed(1) + ' 字高' : '无', tw: v => `${v} px，每行约 ${Math.floor(Math.min(v, colW || v) / S.cs)} 字` };
  function drawSet() {
    for (const k in UNITS) { const r = $('#' + k); r.value = S[k]; r.style.setProperty('--v', (S[k] - r.min) / (r.max - r.min) * 100 + '%'); r.previousElementSibling.textContent = UNITS[k](S[k]); r.setAttribute('aria-valuetext', UNITS[k](S[k])); }
    for (const k of ['ind', 'jus']) $('#' + k).checked = S[k];
  }
  let sizeR = 0;
  const sized = () => { type(); sizeR = sizeR || requestAnimationFrame(() => { sizeR = 0; relayout(); }); save(); };
  for (const k in UNITS) { on($('#' + k), 'input', e => { S[k] = +e.target.value; sized(); }); on($('#' + k), 'pointerup', e => setTimeout(() => e.target.blur())); }
  for (const k of ['ind', 'jus']) on($('#' + k), 'change', e => { S[k] = e.target.checked; sized(); });
  function zoom(d) { const c = clamp(S.cs + d, 12, 60), e = clamp(S.es + d, 10, 60); if (c === S.cs || e === S.es) return; S.cs = c; S.es = e; sized(); }

  $('#pp').innerHTML = PAPERS.map(([n, p, i]) => `<label><input type="radio" name="paper" value="${p}"><i style="--b:${p};--f:${i}">永</i><em>${n}</em></label>`).join('');
  on($('#pp'), 'change', e => { S.paper = e.target.value; S.ink = ''; paint(); save(); });
  on($('#paperC'), 'input', e => { S.paper = e.target.value; S.ink = ''; paint(); save(); });
  on($('#inkC'), 'input', e => { S.ink = e.target.value; paint(); save(); });
  on(night, 'change', paint); new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  const ENC = [['utf-8', 'UTF-8'], ['gb18030', 'GBK / GB18030'], ['big5', 'Big5（繁体）'], ['utf-16le', 'UTF-16 LE'], ['utf-16be', 'UTF-16 BE'], ['shift_jis', 'Shift_JIS（日文）'], ['euc-kr', 'EUC-KR（韩文）']];
  function drawEnc() { const n = (ENC.find(x => x[0] === enc) || [])[1]; $('#enc').innerHTML = `<option value="">自动识别${book.enc ? '' : `：${n}`}</option>` + ENC.map(([v, t]) => `<option value="${v}">${t}</option>`).join(''); $('#enc').value = book.enc || ''; $('#mode').value = D.mode; }
  on($('#enc'), 'change', async e => { const r = atNow() / D.total; await setBook({ enc: e.target.value }); decode(); trail = trail.map(x => Math.round(x / D.total * text.length)); parse(Math.round(r * text.length)); });
  on($('#mode'), 'change', async e => { const at = atNow(); await setBook({ mode: e.target.value }); parse(at); });

  function panel(show) {
    const el = $('#set'); show = show ?? el.hidden; el.hidden = !show; body.classList.toggle('set', show); $('.bar [data-do=set]').setAttribute('aria-expanded', show);
    if (show) { drawSet(); drawFont('cf'); drawFont('ef'); if (innerWidth < 1000) side(false, null, true); } else { fontList('cf', false); fontList('ef', false); }
  }

  /* ---------- 动作和快捷键 ---------- */
  const DO = {
    home, pick: () => $('#file').click(), prev: () => hop(-1), next: () => hop(1), ret: goBack, retX: () => { trail = []; drawTrail(); stash(); }, less: () => zoom(-1), more: () => zoom(1), set: () => panel(), find: () => sideTab() === 'F' ? endFind() : openFind(),
    toc: () => sideTab() === 'F' ? side(true, 'T') : side($('#side').hidden, 'T'), tabT: () => side(true, 'T', true), tabF: () => { side(true, 'F', true); $('#q').focus(); },
    rule: b => { const f = $('#ruleF'); f.hidden = !f.hidden; b.setAttribute('aria-expanded', !f.hidden); if (!f.hidden) $('#ruleI').focus(); }, ruleX: async () => { await setBook({ rule: '' }); parse(atNow()); },
    inkX: () => { S.ink = ''; paint(); save(); }, reset: () => { Object.assign(S, DEF, { side: S.side }); paint(); type(); relayout(); drawSet(); drawFont('cf'); drawFont('ef'); fontList('cf', false); fontList('ef', false); save(); toast('已恢复默认设置'); },
    async help() { const g = await Store.get('guide'); if (!g) await Store.put(GM, new ArrayBuffer(1)); open('guide'); },
  };
  on(document, 'click', e => { const x = e.target.closest('[data-do]'); if (!x) return; DO[x.dataset.do](x); if (book && x.closest('.bar') && x.dataset.do !== 'find') back(); });
  on(document, 'keydown', e => {
    if (e.isComposing) return; const cmd = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(), field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
    if (cmd && !e.altKey && k === 'o') { e.preventDefault(); $('#file').click(); return; }
    if (!book) return; wake();
    if (cmd && !e.altKey && !e.shiftKey && k === 'f') { e.preventDefault(); openFind(); return; }
    if (k === 'escape') { if (sideTab() === 'F') endFind(); else if (!$('#set').hidden) panel(false); else if (innerWidth < 1000) side(false); back(); return; }
    if (cmd || e.altKey || field) return;
    if (k === ' ' || k === 'pagedown' || k === 'pageup') {
      if (e.target.closest('button,aside')) return;                               // 焦点在按钮上，空格是按下它；在侧栏里，翻的是侧栏
      e.preventDefault(); if (!(e.repeat && rest)) page(k === 'pageup' || (k === ' ' && e.shiftKey) ? -1 : 1); return;
    }
    const f = { arrowleft: DO.prev, arrowright: DO.next, t: DO.toc, s: DO.set, r: goBack, '+': DO.more, '=': DO.more, '-': DO.less, '_': DO.less }[k]; if (f) { e.preventDefault(); f(); }
  });
  let idleT = 0;                             // 鼠标不动时工具栏淡出
  const wake = () => { body.classList.remove('idle'); clearTimeout(idleT); if (book && matchMedia('(hover:hover)').matches) idleT = setTimeout(() => { if (book && $('#set').hidden) body.classList.add('idle'); }, 2600); };
  on(window, 'mousemove', wake, { passive: true });
  on($('main'), 'click', () => { if (innerWidth < 1000) { side(false); panel(false); } });

  /* ---------- 启动 ---------- */
  const GM = { id: 'guide', name: '使用说明.txt', title: '使用说明' };
  if (!CSS.supports('scrollbar-color', 'auto')) {   // WebKit 的常驻滚动条有一条白底，换成纸张颜色；自动隐藏的那种不用动
    const x = document.createElement('div'); x.style.cssText = 'position:fixed;width:50px;height:50px;overflow:scroll;visibility:hidden'; body.append(x);
    root.classList.toggle('sb', x.offsetWidth > x.clientWidth); x.remove();
  }
  const boot = (async () => {
    paint(); type(); const slow = setTimeout(() => { $('#busy').textContent = '正在取书架'; $('#busy').hidden = false; }, 600);
    await Store.open(); clearTimeout(slow); $('#busy').hidden = true;
    if (!ls.get('seeded')) { await Store.put(GM, new ArrayBuffer(1)); ls.set('seeded', 1); }
    if (window.openTxtSoon) return;          // Mac 应用带着文件启动：直接等那个文件，不先闪一下上次那本
    const last = ls.get('last'); if (!(last && await open(last, true))) await home();
  })();
  window.openTxt = add;                      // 给 Mac 应用用：交进 File 数组，打开后返回
}
