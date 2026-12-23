// 编码识别、分段、目录识别：直接取成品网页里的那一段来测，不开浏览器
import { readFileSync } from 'node:fs';
import { PAGE, DATA } from './lib.mjs';
const src = readFileSync(PAGE, 'utf8').match(/<script id="core">\n([\s\S]*?)\n<\/script>/)[1], Core = new Function(src + ';return Core')();
let ok = 0, bad = 0; const eq = (name, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); x === y ? ok++ : (bad++, console.log('✗', name, '\n   得到', x, '\n   应为', y)); };
const f = n => new Uint8Array(readFileSync(DATA + n)), toc = (t, o) => Core.parse(t, o).toc.map(x => '·'.repeat(x.lv) + x.t);
// 编码
for (const [n, e] of [['enc_gbk', 'gb18030'], ['enc_trad_gbk', 'gb18030'], ['enc_short_gbk', 'gb18030'], ['enc_ascii_head_gbk', 'gb18030'], ['enc_big5', 'big5'], ['enc_utf8bom', 'utf-8'], ['enc_utf8_broken', 'utf-8'], ['enc_u16le_bom', 'utf-16le'], ['enc_u16be_bom', 'utf-16be'], ['enc_u16le', 'utf-16le'], ['enc_u16be', 'utf-16be']]) {
  const b = f(n + '.txt'); eq('编码 ' + n, Core.detect(b), e);
  if (/^enc_(gbk|u16|utf8bom)/.test(n)) eq('内容 ' + n, Core.decode(b, Core.detect(b)).slice(0, 6), '第一章 雪夜');
}
eq('纯 ASCII', Core.detect(new TextEncoder().encode('hello world')), 'utf-8');
eq('zip', Core.notText(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0, 0, 0])), ' EPUB / Word / 压缩包'); eq('txt', Core.notText(f('enc_gbk.txt')), '');
// 目录：常见写法
const B = '　　' + '他沿着长街慢慢往前走，雪落在肩上，很久都没有化。'.repeat(6) + '\n';
const mk = (...h) => h.map(x => x + '\n' + B + B).join('');
eq('基本', toc(mk('第一章 雪夜', '第二章 旧城')), ['第一章 雪夜', '第二章 旧城']);
eq('无空格/冒号/全角数字/括号/正文', toc(mk('第一章雪夜', '第二章：旧城', '第３章　故人', '第 4 章 归途', '【第五章】渡口', '正文 第六章 江声', '第1024章 远行')), ['第一章雪夜', '第二章：旧城', '第３章 故人', '第 4 章 归途', '【第五章】渡口', '正文 第六章 江声', '第1024章 远行']);
eq('卷章分行', toc(mk('第一卷 风起', '第一章 雪夜', '第二章 旧城', '第二卷 云涌', '第三章 故人')), ['第一卷 风起', '·第一章 雪夜', '·第二章 旧城', '第二卷 云涌', '·第三章 故人']);
eq('卷章同行', toc(mk('第一卷 风起 第一章 雪夜', '第一卷 风起 第二章 旧城', '第二卷 云涌 第一章 故人')), ['第一卷 风起', '·第一章 雪夜', '·第二章 旧城', '第二卷 云涌', '·第一章 故人']);
eq('卷一', toc(mk('卷一 少年游', '第一章 雪夜', '卷二：长安', '第二章 旧城')), ['卷一 少年游', '·第一章 雪夜', '卷二：长安', '·第二章 旧城']);
eq('楔子番外', toc(mk('楔子', '第一章 雪夜', '第二章 旧城', '番外一 灯', '番外：信', '后记')), ['楔子', '第一章 雪夜', '第二章 旧城', '番外一 灯', '番外：信', '后记']);
eq('回目', toc(mk('第一回　甄士隱夢幻識通靈　賈雨村風塵懷閨秀', '第二回　賈夫人仙逝揚州城　冷子興演說榮國府')), ['第一回 甄士隱夢幻識通靈 賈雨村風塵懷閨秀', '第二回 賈夫人仙逝揚州城 冷子興演說榮國府']);
eq('章节两级', toc(mk('第一章 总论', '第一节 缘起', '第二节 方法', '第二章 分论', '第一节 材料')), ['第一章 总论', '·第一节 缘起', '·第二节 方法', '第二章 分论', '·第一节 材料']);
eq('只有节', toc(mk('第一节 缘起', '第二节 方法')), ['第一节 缘起', '第二节 方法']);
eq('标题在下一行', toc('第一章\n雪夜\n' + B + B + '第二章\n旧城\n' + B), ['第一章 雪夜', '第二章 旧城']);
eq('无章名', toc(mk('第一章', '第二章')), ['第一章', '第二章']);
eq('开头', toc('《书名》\n作者：某某\n' + mk('第一章 雪夜', '第二章 旧城')), ['开头', '第一章 雪夜', '第二章 旧城']);
// 不该当成标题的句子
const trap = ['第二天早上，雪停了。', '第一次见面的时候', '第一回合就输了', '第三节课上到一半', '第二章里提到的那件事，他记得。', '第一部分是这样写的', '第三部电影', '第五集团军', '第一章程草案', '前言不搭后语', '结局是好的，他想。', '附录音一份', '序列号是多少？', '跋涉了三天', '目录里没有这一条。', '尾声渐起', '卷起袖子就干', '番外的事以后再说吧'].map(x => '　　' + x + '\n').join('');
eq('误判', toc('第一章 雪夜\n' + B + trap + B + '第二章 旧城\n' + trap + B), ['第一章 雪夜', '第二章 旧城']);
// 自带目录页、标题重复
const names = ['雪夜', '旧城', '故人', '归途', '渡口', '江声'].map((x, i) => `第${'一二三四五六'[i]}章 ${x}`);
eq('目录页', toc('书名\n目录\n' + names.join('\n') + '\n\n' + mk(...names)), ['开头', '目录', ...names]);
eq('目录页带页码', toc('目录\n' + names.map((x, i) => x + ' ........ ' + (i * 12 + 1)).join('\n') + '\n\n' + mk(...names)), ['目录', ...names]);
eq('标题重复一遍', toc(names.map(x => x + '\n\n' + x + '\n' + B).join('')), names);
// 弱编号
eq('1、', toc(mk('1、雪夜', '2、旧城', '3、故人')), ['1、雪夜', '2、旧城', '3、故人']);
eq('001', toc(mk('001 雪夜', '002 旧城', '003 故人')), ['001 雪夜', '002 旧城', '003 故人']);
eq('一、', toc(mk('一、雪夜', '二、旧城', '三、故人')), ['一、雪夜', '二、旧城', '三、故人']);
eq('多级编号', toc(mk('1 Introduction', '1.1 Background', '1.2 Aims', '2 Methods', '2.1 Data', '3 Results')), ['1 Introduction', '·1.1 Background', '·1.2 Aims', '2 Methods', '·2.1 Data', '3 Results']);
eq('正文里的清单不算', Core.parse(B.repeat(3) + '1. 盐\n2. 米\n3. 油\n4. 茶\n' + B.repeat(3)).how, 'auto');
eq('章内清单不影响', toc(mk('第一章 雪夜', '第二章 旧城').replace(B, B + '1. 盐\n2. 米\n3. 油\n')), ['第一章 雪夜', '第二章 旧城']);
eq('Markdown', toc(mk('# 总论', '## 缘起', '## 方法', '# 分论')), ['总论', '·缘起', '·方法', '分论']);
eq('自定义规则', toc(mk('◆雪夜', '◆旧城'), { rule: '^◆' }), ['◆雪夜', '◆旧城']);
eq('繁体', toc(mk('第一節 緣起', '第二節 方法', '後記')), ['第一節 緣起', '第二節 方法', '後記']);
// 英文硬换行
const EN = `CHAPTER I.
Down the Rabbit-Hole


Alice was beginning to get very tired of sitting by her sister on the
bank, and of having nothing to do: once or twice she had peeped into the
Book I had left there, but it had no pictures or conversations in it, and
Part of the reason was that chapter 3 of the book was missing entirely,
Chapter 3 of the book being the only one that she had wanted to read at
all.

So she was considering in her own mind, as well as she could, for the
hot day made her feel very sleepy and stupid, whether the pleasure of
making a daisy-chain would be worth the trouble of getting up and
picking the daisies, when suddenly a White Rabbit with pink eyes ran
close by her.

`, E2 = EN + EN.replace('CHAPTER I.\nDown the Rabbit-Hole', 'CHAPTER II.\nThe Pool of Tears') + EN.replace('CHAPTER I.\nDown the Rabbit-Hole', 'CHAPTER III.\nA Caucus-Race');
const e = Core.parse(E2);
eq('英文目录', e.toc.map(x => x.t), ['CHAPTER I. Down the Rabbit-Hole', 'CHAPTER II. The Pool of Tears', 'CHAPTER III. A Caucus-Race']);
eq('英文接行', [e.wrap > 0, e.paras.length, e.paras[2].startsWith('Alice was beginning'), e.paras[2].endsWith('to read at all.'), /sister on the bank/.test(e.paras[2]), /daisy-chain would/.test(e.paras[3])], [true, 12, true, true, true, true]);
eq('英文多种', toc(['Preface', 'Part One', 'Chapter 1: The Beginning', 'Chapter 2 — Later', 'PART II', 'Chapter Three', 'Epilogue'].map(x => x + '\n\n' + 'It was a long day and nobody said anything until the light went out over the harbour.\n'.repeat(3) + '\n').join('')), ['·Preface', 'Part One', '·Chapter 1: The Beginning', '·Chapter 2 — Later', 'PART II', '·Chapter Three', '·Epilogue']);
// 中文硬换行（每行 38 字）
const long = ('　　' + '他沿着长街慢慢往前走，雪落在肩上，很久都没有化，远处的钟声一下一下地传过来，像是在数他的脚步。'.repeat(3)), hw = s => s.match(/.{1,38}/gs).join('\n') + '\n';
const z = Core.parse(['第一章 雪夜\n', hw(long), hw(long), hw(long), '第二章 旧城\n', hw(long), hw(long), hw(long), hw(long), hw(long)].join(''));
eq('中文接行', [z.wrap > 0, z.paras.length, z.paras[1] === long.trim()], [true, 10, true]);
// 排版判断
eq('TSV 保留原样', Core.parse(Array.from({ length: 40 }, (_, i) => `gene${i}\t${i * 3.1}\t0.0${i}\tchr1`).join('\n')).mode, 'raw');
eq('CSV', Core.parse(Array.from({ length: 40 }, (_, i) => `gene_${i},${i * 3.1},0.0${i},chr1,${i * 1000},${i * 2000},forward,protein_coding`).join('\n')).mode, 'raw');
eq('FASTA', Core.parse('>chr1\n' + ('ACGTTGCA'.repeat(8) + '\n').repeat(50)).mode, 'raw');
eq('小说默认整理', Core.parse(mk('第一章 雪夜', '第二章 旧城')).mode, 'tidy');
const scene = Core.parse('第一章 雪夜\n' + B + B + B + '\n' + B + B + B + '第二章 旧城\n' + B + B); eq('场景空行保留', scene.gap.join(''), '0000100000');
// 定位与内容完整
for (const [n, t, o] of [['整理', mk('第一章 雪夜', '第二章 旧城') + trap], ['原样', '  a  b\n\n\tc\n第一章 x\n', { mode: 'raw' }]]) { const r = Core.parse(t, o); eq('偏移 ' + n, r.paras.every((s, p) => t.slice(r.off[p], r.off[p] + s.length) === s), true); }
const one = '没有换行的一整行，句子很多。'.repeat(3000), r1 = Core.parse(one); eq('超长单行', [r1.paras.join('') === one, Math.max(...r1.paras.map(s => s.length)) <= 5000, r1.toc.length > 5], [true, true, true]);
{ const em = 'x' + '😀'.repeat(6000), r = Core.parse(em, { mode: 'raw' }); eq('切长行不切坏表情', [r.paras.join('') === em, r.paras.every(s => !/^[\udc00-\udfff]/.test(s))], [true, true]); }
eq('空文件', [Core.parse('').paras.length, Core.parse('\n\n　\n').toc.length], [1, 1]);
const na = Core.parse(B.repeat(120)); eq('无标题自动分段', [na.how, na.toc.length > 3], ['auto', true]);
// 富文本
eq('西文包裹', Core.rich('他说“Hello, it’s me”，<b>&哈利·波特 3.14 元'), '他说“<span>Hello, it’s me</span>”，<span>&lt;b&gt;&amp;</span>哈利·波特 <span>3.14</span> 元');
eq('整段英文', [Core.latin('“Hello,” she said.'), Core.latin('你好 world'), Core.latin('……')], [true, false, false]);
console.log(`通过 ${ok}，失败 ${bad}`);
// 耗时
for (const n of ['big_gb18030.txt', 'big_utf8.txt']) { const b = f(n); let t = performance.now(); const enc = Core.detect(b), t1 = performance.now() - t; t = performance.now(); const s = Core.decode(b, enc), t2 = performance.now() - t; t = performance.now(); const r = Core.parse(s), t3 = performance.now() - t;
  console.log(`${n} ${(b.length / 1e6).toFixed(1)} MB → ${enc}；识别 ${t1.toFixed(0)} ms，解码 ${t2.toFixed(0)} ms，分段+目录 ${t3.toFixed(0)} ms；${r.paras.length} 段，目录 ${r.toc.length} 条（应为 ${1 + 9 + 1404}）`); }
process.exit(bad ? 1 : 0);
