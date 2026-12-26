#!/bin/zsh
# 测 Mac 应用：同一份 main.swift 换一个测试入口，编成测试版。标识和数据跟正式版分开，窗口放在屏幕外，也不会跑到前台抢走键盘，跑完自动清掉。
# 用法：zsh test/app/run.sh
set -euo pipefail
here=${0:A:h}; root=${here:h:h}; data=$root/test/data; tmp=$(mktemp -d); id=local.txtreader.test; bad=0
reg=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
clean() {
  for x in N P; do
    $reg -u "$tmp/iTXT-$x.app" 2>/dev/null || true; defaults delete $id$x 2>/dev/null || true
    rm -rf ~/Library/{WebKit,Caches,HTTPStorages}/$id$x ~/Library/Saved\ Application\ State/$id$x.savedState ~/Library/Preferences/$id$x.plist
  done
  rm -rf "$tmp"
}
trap clean EXIT
[[ -e $data/huge.txt ]] || python3 -I "$root/test/make-data.py"

sed '/^\/\/ 启动$/,$d' "$root/mac-app/main.swift" > "$tmp/App.swift"; cp "$here/main.swift" "$tmp/"
swiftc -O -o "$tmp/iTXT" "$tmp/App.swift" "$tmp/main.swift"
for x in N P; do                                 # 两份各有各的数据，可以同时跑
  c=$tmp/iTXT-$x.app/Contents; mkdir -p "$c/MacOS" "$c/Resources"
  cp "$tmp/iTXT" "$c/MacOS/"; cp "$root/mac-app/Info.plist" "$c/"; cp "$root/mac-app/AppIcon.icns" "$c/Resources/"; cp "$root/iTXT.html" "$c/Resources/index.html"
  plutil -remove CFBundleDocumentTypes "$c/Info.plist"; plutil -replace CFBundleIdentifier -string $id$x "$c/Info.plist"; plutil -insert LSBackgroundOnly -bool true "$c/Info.plist"
  codesign --force --sign - "$tmp/iTXT-$x.app" 2>/dev/null
done

go() {                                           # 哪一份  怎么结束  页面里跑的代码  [要打开的文件…]；输出代码的返回值
  local x=$1 end=$2 js=$3 out=$tmp/$1.txt more=(); shift 3; [[ $x == N ]] && more=(-native 1 -lib "$root/test/lib.mjs")
  rm -f "$out"; open -g -n -W -a "$tmp/iTXT-$x.app" "$@" --args -js "$js" -out "$out" -end $end $more; cat "$out"
}
check() { if [[ $2 == true ]]; then echo "✓ $1  $3"; else echo "✗ $1  $3"; bad=$((bad + 1)); fi }
same() {                                         # 同一段文字，离窗口顶端相差不到 4 像素
  local y1=${${2##*,}%]} y2=${${3##*,}%]}; check "$1" $([[ -n $2 && ${2%,*} == ${3%,*} ]] && (( y1 - y2 < 4 && y2 - y1 < 4 )) && echo true || echo false) "$2 → $3"
}
has() { check "$1" $([[ $2 == *$3* ]] && echo true || echo false) "$2"; }

go N quit 'await zz(300); return "读书时的窗口、快捷键、菜单和滚轮"' "$data/big_gb18030.txt" > "$tmp/N.log" &

where='await zz(300); return JSON.stringify(top())'
a=$(go P quit 'await zz(200); document.querySelectorAll("#toc button")[900].click(); await zz(300); scrollBy(0, 730); await zz(500); return JSON.stringify(top())' "$data/big_gb18030.txt")
same "退出再开，停在原来那一行" "$a" "$(go P quit $where)"
a=$(go P quit 'await zz(200); scrollBy(0, 1111); return JSON.stringify(top())'); same "刚滚完就退出，也停在那一行" "$a" "$(go P quit $where)"
a=$(go P close 'await zz(200); scrollBy(0, 1111); return JSON.stringify(top())'); same "刚滚完就关窗口，也停在那一行" "$a" "$(go P quit $where)"; keep=$a
odd=$tmp/'《三体》 第1部 #1 100% & "引号" 😀.txt'; cp "$data/enc_gbk.txt" "$odd"
a=$(go P quit 'await zz(300); return $("#bk").textContent + "｜" + __seen.map(x => x[1]).join(" ")' "$odd")
has "文件名里有特殊符号也能打开" "$a" "三体｜"; check "不会先闪一下上次那本" $([[ $a != *big_gb18030* ]] && echo true || echo false) "$a"
printf 'PK\003\004abcdefgh' > "$tmp/假的.txt"; has "改了后缀的压缩包会说明" "$(go P quit 'await zz(300); return $("#toast").textContent' "$tmp/假的.txt")" "压缩包"
mkfile -n 210m "$tmp/大.txt"; has "超过 200 MB 会说明，提示开着也能退出" "$(go P quit 'await zz(300); return "弹窗前"' "$tmp/大.txt")" "太大了"
( sleep 3; open -g -a "$tmp/iTXT-P.app" "$data/enc_big5.txt" ) &
has "开着的时候再打开一本，会换过去" "$(go P quit 'const a = $("#bk").textContent; for (let i = 0; i < 300 && $("#bk").textContent === a; i++) await zz(40); await zz(300); return a + " → " + $("#bk").textContent' "$data/enc_gbk.txt")" "enc_gbk → enc_big5"
new="$tmp/风雪长街 更新到1410章.txt"; python3 -I -c 'import sys; s = open(sys.argv[1], encoding="gb18030", newline="").read(); open(sys.argv[2], "w", encoding="utf-8", newline="").write(s.replace("作者：测试数据", "作者：测试数据\r\n最新章节：第1410章", 1) + "".join(f"第{n}章 新写的\r\n　　后来写的第{n}章，风雪还没有停。\r\n" for n in range(1405, 1411)))' "$data/big_gb18030.txt" "$new"
same "打开更新后的文件（换了名字和编码），接着原来那一行" "$keep" "$(go P quit $where "$new")"

wait; cat "$tmp/N.log"; n=$(grep -c '^✗' "$tmp/N.log" || true); grep -q '^✓' "$tmp/N.log" || n=1
echo; (( bad + n )) && { echo "有 $((bad + n)) 项没通过"; exit 1; } || echo "全部通过"
