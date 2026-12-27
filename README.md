# 🏃‍♂️ How to Exit Vim: The Game（你能活着退出 Vim 吗？）

> 世界上有两种程序员：一种还在 Vim 里，另一种已经拔了电源。  
> *There are two types of developers: those still trapped in Vim, and those who pulled the plug.*

👉 **[🎮 点击立即在线试玩 / Play Now](https://buzhijingdi.github.io/how-to-exit-vim/)**

一款纯前端、零依赖、开箱即玩的程序员整活解谜小游戏！用 10 个层层升级的脑洞关卡，致敬全球程序员第一大永恒梗——**如何退出 Vim**。

## ✨ 游戏特色

- **10 个原创脑洞关卡**：从经典 `Esc` + `:q!` 新手村，到奶茶粘住冒号键、傲娇逃跑按钮、倒序命令插件、假死 `Ctrl+Z` + `kill -9`、三层套娃 Vimception、只读权限 `:w !sudo tee %`、流氓弹窗拖拽、AI 情感绑架（Prompt Injection / 提 Emacs 气死它），直到终极物理拔电源！
- **中英文一键切换**：内置 `中文 / EN` 双语，适合同时分享到 V2EX / 掘金 / Hacker News / Reddit。
- **零依赖 & 零构建**：纯原生 HTML + CSS + JavaScript + Web Audio API 复古合成音效，双击 `index.html` 就能玩，扔上 GitHub Pages 30 秒上线。
- **Wordle 风格战绩分享**：通关后自动生成《Vim 幸存者证书》、隐藏成就徽章与一键复制 Emoji 战绩报告。

## 🎮 关卡一览（含剧透预警）

| 关卡 | 名称 | 核心脑洞 |
| :---: | :--- | :--- |
| 01 | 新手村：经典的开始 | `INSERT` 模式陷阱 + `E37` 报错 |
| 02 | 坏掉的冒号键 | 冒号 `:` 粘死，用无冒号快捷键逃生 |
| 03 | 傲娇的挽留 | 会躲鼠标的退出按钮（体力条 / 键盘大法） |
| 04 | 倒序插件恶作剧 | 命令行输入倒序，考验逆向打字 |
| 05 | 假死与强杀 | 12GB 日志卡死 Vim，`Ctrl+Z` + Bash 强杀 |
| 06 | 盗梦空间：三层套娃 | 逐层脱壳或一发 `:qa!` 核平全部（隐藏成就） |
| 07 | 只读权限地狱 | 忘了 `sudo` 改系统文件（支持 `:w !sudo tee %` 隐藏成就） |
| 08 | 流氓弹窗大作战 | 拖走挡路的克隆弹窗，点击底下隐藏的强杀开关 |
| 09 | AI 觉醒与情感绑架 | 阅读源码漏洞，Prompt 注入或激怒 Vim-GPT |
| 10 | 终极决战：物理拔电源 | 拖出 220V 电源插头 + 复古 CRT 关机特效 |

## 🚀 本地运行 & 部署到 GitHub Pages

### 本地试玩
直接双击打开 `index.html`，或者启动任意静态服务器：

```bash
npx serve .
# 或
python -m http.server 8080
```

### 一键部署 GitHub Pages
1. 将本项目推送到你的 GitHub 仓库。
2. 进入仓库 **Settings → Pages**。
3. Source 选择 **Deploy from a branch** → 选择 `main` 分支 `/ (root)` → 点击 **Save**。
4. 等待约 1 分钟，即可获得全球可访问的在线试玩链接！

## 📜 License

MIT
