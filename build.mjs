// 把 src/ 里的几份源码拼成一个能单独打开的网页。用法：node build.mjs [输出到哪里，默认 iTXT.html]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url)), src = f => readFileSync(at('src/' + f), 'utf8').trim(), out = process.argv[2] || at('iTXT.html');
const icon = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect x='4' y='1' width='24' height='30' rx='1.5' fill='#1f3c50'/><rect x='7' y='4' width='7' height='18' fill='#f4f0e5'/><path d='M9 7h3M9 10h3M9 13h3' stroke='#1c1a17' stroke-width='1.4'/><rect x='8.8' y='16.5' width='3.4' height='3.4' fill='#b1362b'/><path d='M23.5 1v30M23.5 5H28M23.5 12.4H28M23.5 19.6H28M23.5 27H28' stroke='#ece5d3' stroke-width='1.1' fill='none'/></svg>`;
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>iTXT</title>
<meta name="description" content="打开即用的 TXT 阅读器：自动识别编码和目录，字体、字号、行距、背景都能调，记住读到哪一行。文件只在本机处理。">
<meta name="claude:search" content="iTXT, a TXT e-book reader in Chinese. Open or drop plain-text files; it detects the encoding, builds a clickable chapter list, remembers a shelf of books and the reading position, and searches the full text. Separate Chinese and English fonts and sizes, line spacing, column width and background colour. The shelf looks like an indigo thread-bound Chinese book. Also called: txt reader, novel reader, ebook reader, TXT 阅读器, 小说阅读器, 电子书.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">
<style>
${src('style.css')}
</style>
</head>
<body>
${src('body.html')}

<script id="core">
${src('core.js')}
</script>
<script>
${src('guide.js')}

${src('ui.js')}
</script>
</body>
</html>
`;
writeFileSync(out, html); console.log(`${out}  ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
