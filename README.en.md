# iTXT

[中文](README.md) | English

A TXT reader for Mac that's ready as soon as you open it. It detects the text encoding and the chapters for you, lets you adjust the fonts, text size, line spacing and background, and reopens each book at the line where you left off.

The interface is in Chinese only. [What the labels mean](#what-the-labels-mean) translates the parts you'll need.

![Reading a book, with the contents on the left and the settings on the right](docs/reading.png)

## What it does

- **Fonts**: Chinese and Latin text each have their own font and size. You can use any font installed on your Mac; if one isn't listed, type its name.
- **Layout**: Adjust the line spacing, paragraph spacing, text width and first-line indent. There are ten ready-made backgrounds, or you can pick your own color.
- **Contents**: Headings such as 第一章, 第 12 回, 卷三 and Chapter 5 are recognized automatically. Click one to jump to it. If a book uses unusual headings, you can write your own rule. After a jump, one click takes you back to the line you were reading.
- **Encodings**: UTF-8, GBK, Big5 and UTF-16 are detected automatically. If the guess is wrong, you can switch by hand.
- **Search**: Search the whole book and step through the matches.
- **Shelf**: Books you've opened stay on the shelf, along with your place in each one. When a serial gets new chapters, just open the new file: you carry on from the same line, even if the file name has changed.
- **Large files**: A novel of 5.08 million characters opens in under a second on a 2020 Intel Core i5 laptop. Each file can be up to 200 MB.

Your files are processed and stored only on your own computer. Nothing is uploaded, and the original files are never modified.

![The shelf](docs/shelf.png)

## How to use it

### In a browser

Download [iTXT.html](iTXT.html) (open the link, then click the download button at the top right) and open it in your browser. There is nothing to install, and it works offline. Chrome is recommended because it has been tested the most.

### As a Mac app

With the app installed, you can open a TXT file by double-clicking it in Finder. First run `xcode-select --install` in Terminal to install Apple's command line tools, then run:

```sh
git clone https://github.com/JingLi-Ivy/iTXT.git
zsh iTXT/mac-app/build.sh
```

To open every TXT file with iTXT by default, select a TXT file in Finder, press ⌘I, choose iTXT under "Open with", then click "Change All…".

The app has been tested on macOS 14. The app and the browser version each keep their own shelf.

## Keyboard shortcuts

| Key | What it does |
|---|---|
| ← → | Previous or next chapter |
| Space | Next screen. A line cut off at the bottom is shown in full at the top of the next screen. Hold Shift to go back |
| + − | Larger or smaller text |
| T | Show or hide the contents |
| S | Open or close the settings |
| R | After a jump, go back to the line you were reading |
| ⌘F | Search the book |
| ⌘O | Open a file |
| ⌥Space | Hide iTXT or bring it back, from any app. Mac app only, and iTXT has to be running |

If ⌥Space clashes with another app, you can turn it off in the iTXT menu in the menu bar (用 ⌥空格 隐藏或呼出).

## What the labels mean

| Label | Meaning |
|---|---|
| **Home page** | |
| 打开 TXT 文件 | Open TXT files. You can also drag them into the window |
| 书架 | Shelf |
| 开始读, 接着读 | Start reading, continue reading |
| 移除 | Remove from the shelf. The original file is not deleted |
| 使用说明 | Built-in guide, in Chinese |
| **While reading** | |
| 目录 | Contents |
| 回到… | Back to the line you were reading before a jump. × dismisses it |
| 不是同一本 | Not the same book: keep both on the shelf |
| 筛选章节 | Filter chapters |
| 识别规则 | Chapter rule: a regular expression that picks out the heading lines |
| 搜索 | Search |
| 设置 | Settings |
| **Settings** | |
| 背景 | Background |
| 中文 | Font and size for Chinese |
| 英文和数字 | Font and size for Latin letters and digits |
| 字号 | Text size |
| 行距, 段距 | Line spacing, paragraph spacing |
| 正文宽度 | Text width |
| 首行缩进, 两端对齐 | First-line indent, justified text |
| 编码 | Encoding |
| 整理段落, 保留原样 | Tidy up the paragraphs, keep the text as it is |
| 恢复默认设置 | Reset to defaults |

## Working on the code

`src/` holds the source of the page, `mac-app/` the Mac app and `test/` the tests. There are no third-party dependencies.

```sh
node build.mjs          # rebuild iTXT.html after changing src/
zsh mac-app/build.sh    # reinstall the app; your shelf is kept
node test/run.mjs       # test the page; needs Node 22, Chrome and python3
zsh test/app/run.sh     # test the app
```

## License

[MIT](LICENSE). You are free to use, modify and distribute it, as long as you keep the copyright notice.
