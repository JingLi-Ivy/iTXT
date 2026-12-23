#!/bin/zsh
# 编译 iTXT.app 并装进“应用程序”。改了 iTXT.html 或 main.swift 之后运行一次。
# 用法：zsh mac-app/build.sh [装到哪个文件夹，默认 /Applications]
# 书架和阅读进度不在应用包里，重装不会丢。
set -euo pipefail
here=${0:A:h} name=iTXT id=local.txtreader dest=${1:-/Applications}/iTXT.app
if [[ -e $dest ]]; then
  old=$(defaults read "$dest/Contents/Info" CFBundleIdentifier 2>/dev/null || true)
  [[ $old == $id ]] || { echo "$dest 是另一个同名应用，没有覆盖"; exit 1; }
fi
closed() { ! pgrep -qf "^$dest/Contents/MacOS/" || { echo "$name 正开着，退出后再运行一次"; exit 1; } }
closed
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
app=$tmp/$name.app; mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
swiftc -O -o "$app/Contents/MacOS/$name" "$here/main.swift"
cp "$here/Info.plist" "$app/Contents/"
cp "$here/AppIcon.icns" "$app/Contents/Resources/"
cp "$here/../$name.html" "$app/Contents/Resources/index.html"
codesign --force --sign - "$app"
closed                                           # 编译要十几秒，这期间可能又打开了
rm -rf "$dest"; ditto "$app" "$dest"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$dest"
echo "已安装 $dest"
