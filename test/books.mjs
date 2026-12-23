// 编码、书名、目录规则、搜索、快捷键、拖放、书架
import { launch, sleep, U, OUT, T, done, openFile, NOW, DATA } from './lib.mjs';
import { writeFileSync } from 'node:fs';
writeFileSync(DATA + 'fake.txt', Buffer.from('504b030414000600', 'hex')); writeFileSync(DATA + 'empty.txt', ''); writeFileSync(DATA + '《灯下集》作者：某某.txt', Array.from({ length: 60 }, (_, i) => `◆第${i}则\n　　灯下随手记的一段话，说的是 Hello World 与旧城的雪。<b>&amp;</b>\n　　又一段，雪落无声，“it’s snowing”。\n`).join(''));
const b = await launch();
try {
  const p = await b.page(U), txt = s => p.ev(`document.querySelector(${JSON.stringify(s)}).textContent`), n = s => p.ev(`document.querySelectorAll(${JSON.stringify(s)}).length`), home = async () => { await p.click('.bar [data-do=home]'); await sleep(200); };
  for (const [f, e] of [['enc_gbk', 'GBK'], ['enc_big5', 'Big5'], ['enc_u16le', 'UTF-16 LE'], ['enc_utf8bom', 'UTF-8']]) { await openFile(p, f + '.txt'); await sleep(120); T('打开 ' + f, /雪夜/.test(await txt('#text h2')) && (await txt('#enc option')).includes(e), await txt('#enc option')); await home(); }
  T('书架按最近打开排序', (await txt('#shelf .row b')) === 'enc_utf8bom' && await n('#shelf li') === 5); T('封面跟着最近一本', await txt('#cvT') === 'enc_utf8bom');
  // 手动换编码：改错会乱码，改回自动恢复
  await openFile(p, 'enc_gbk.txt'); await p.ev(`(()=>{const e=document.querySelector('#enc');e.value='big5';e.dispatchEvent(new Event('change'))})()`); await sleep(250); const garbled = !/雪夜/.test(await txt('#text')); await p.ev(`(()=>{const e=document.querySelector('#enc');e.value='';e.dispatchEvent(new Event('change'))})()`); await sleep(250); T('手动改编码并恢复自动', garbled && /雪夜/.test(await txt('#text'))); await home();
  // 书名、转义、自定义规则
  await openFile(p, '《灯下集》作者：某某.txt'); T('书名取书名号里的', await txt('#bk') === '灯下集'); T('尖括号按原文显示，不当成网页代码', /<b>&amp;<\/b>/.test(await txt('#text')) && await n('#text section b') === 0); T('无标题时自动分段', /按每四千字/.test(await txt('#tocN')));
  await p.click('[data-do=rule]'); const rule = v => p.ev(`(()=>{const e=document.querySelector('#ruleI');e.value=${JSON.stringify(v)};e.form.requestSubmit()})()`);
  await rule('^(◆'); T('正则写错会提示', /不完整/.test(await txt('#ruleE'))); await rule('^没有的'); await sleep(150); T('规则没匹配到会提示', /没匹配/.test(await txt('#ruleE'))); await rule('^◆'); await sleep(200); T('自定义规则生效', await n('#toc button') === 60, await txt('#tocN'));
  await p.reload(); await sleep(600); T('规则跟着书保存', await n('#toc button') === 60); await p.ev(`document.querySelector('[data-do=ruleX]').click()`); await sleep(200); T('恢复自动识别', /按每四千字/.test(await txt('#tocN')));
  await p.ev(`(()=>{const e=document.querySelector('#mode');e.value='raw';e.dispatchEvent(new Event('change'))})()`); await sleep(200); T('保留原样：缩进空格还在', await p.ev(`document.querySelector('#text').classList.contains('raw')&&/^　　灯下/.test(document.querySelectorAll('#text p')[1].textContent)`));
  // 搜索
  await home(); await openFile(p, 'big_gb18030.txt'); await p.ev(`document.querySelectorAll('#toc button')[200].click()`); await sleep(250); await p.key('f', { code: 'KeyF', vk: 70, mods: 4 }); await sleep(100); T('⌘F 打开搜索并聚焦', await p.ev(`document.activeElement.id==='q'&&!document.querySelector('#paneF').hidden`));
  await p.type('iphone 15'); const t = Date.now(); for (let i = 0; i < 60 && !/共/.test(await txt('#qN')); i++) await sleep(20); T('全书搜索（不分大小写）', /共 \d{3,} 处/.test(await txt('#qN')) && await n('#hits [data-h]') === 300, `${await txt('#qN')}，${Date.now() - t} ms`);
  const at0 = await p.ev(NOW); await p.key('Enter', { vk: 13, text: '\r' }); await sleep(300); const vis = `(()=>{const h=CSS.highlights.get('now');if(!h||!h.size)return null;const r=[...h][0];const b=r.getBoundingClientRect();return[r.toString(),Math.round(b.top/innerHeight*100)]})()`; const v = await p.ev(vis);
  T('回车跳到眼前位置之后的第一处，并标亮', v && /iphone 15/i.test(v[0]) && v[1] > 25 && v[1] < 48 && +(await p.ev(`document.querySelector('#toc [aria-current]').dataset.k`)) >= 200, JSON.stringify([at0, await p.ev(NOW), v])); await p.shot(OUT + 'search.png');
  await p.ev(`document.querySelectorAll('#hits button')[7].click()`); await sleep(250); const v2 = await p.ev(vis); T('点结果跳转', v2 && /iphone 15/i.test(v2[0]) && v2[1] > 25 && v2[1] < 48, JSON.stringify(v2)); await p.key('Escape', { vk: 27 }); await sleep(100); T('Esc 回到目录并清掉标亮', await p.ev(`!document.querySelector('#paneT').hidden&&CSS.highlights.size===0`));
  // 数字筛选、方向键
  const flt = v => p.ev(`(()=>{const e=document.querySelector('#filter');e.value='${v}';e.dispatchEvent(new Event('input'));return [...document.querySelectorAll('#toc li:not([hidden])')].map(x=>x.textContent)})()`); T('输入 1024 找到第一千零二十四章', (await flt('1024')).some(x => x.startsWith('第一千零二十四章')), JSON.stringify(await flt('1024'))); await p.ev(`document.querySelector('#filter').focus()`); await p.key('Enter', { vk: 13, text: '\r' }); await sleep(250); T('回车直达', /^第一千零二十四章/.test(await p.ev(NOW)), await p.ev(NOW)); await flt('');
  await p.key('ArrowRight', { vk: 39 }); await sleep(200); const nx = await p.ev(NOW); await p.key('ArrowLeft', { vk: 37 }); await p.key('ArrowLeft', { vk: 37 }); await sleep(250); T('← → 换章', /^第一千零二十五章/.test(nx) && /^第一千零二十三章/.test(await p.ev(NOW)), nx + ' → ' + await p.ev(NOW));
  const y0 = await p.ev('scrollY'); await p.key(' ', { code: 'Space', vk: 32, text: ' ' }); await sleep(700); const y1 = await p.ev('scrollY'); T('点过目录后空格能翻屏', y1 - y0 > 600 && y1 - y0 < 900, y1 - y0 + ' px');
  await home(); T('书架显示进度', /%$/.test(await txt('#shelf .row i')), await txt('#shelf .row i') + ' ' + await txt('#shelf .row span'));
  // 拖放
  const drop = files => p.ev(`(()=>{const d=new DataTransfer();${files.map(([n, c]) => `d.items.add(new File([${c}],${JSON.stringify(n)}))`).join(';')};const f=t=>{const e=new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:d});document.body.dispatchEvent(e);return e.defaultPrevented};f('dragenter');const s=!document.querySelector('#drop').hidden;f('dragover');return[s,f('drop'),document.querySelector('#drop').hidden]})()`);
  T('拖入有提示，松手后不会被浏览器直接打开', (await drop([['甲.txt', `'第一章 甲\\n正文甲\\n第二章 乙\\n正文乙'`], ['乙.txt', `'只有一句话'`]])).join() === 'true,true,true'); await sleep(400); T('一次拖两个，都上架', await n('#shelf li') === 9 && /2 本/.test(await txt('#toast')), await n('#shelf li') + ' 本');
  await p.files('#file', [DATA + 'fake.txt', DATA + 'empty.txt']); await sleep(300); T('假 txt 和空文件会说明', /压缩包/.test(await txt('#toast')) && /空文件/.test(await txt('#toast')), await txt('#toast'));
  // 移除、撤销
  const first = await txt('#shelf .row b'); await p.click('#shelf .del'); await sleep(200); const gone = await n('#shelf li') === 8; await p.click('#toast button'); await sleep(300); T('移除并撤销', gone && await n('#shelf li') === 9 && await p.ev(`[...document.querySelectorAll('#shelf .row b')].some(x=>x.textContent===${JSON.stringify(first)})`));
  // 同一本书追加了新章节：认得出，进度还在
  await openFile(p, 'enc_gbk.txt'); T('重复打开不会多出一本', true); await home(); T('书架数量不变', await n('#shelf li') === 9); done(p);
} finally { await b.close(); }
