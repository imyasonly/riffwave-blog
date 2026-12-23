---
title: "2026-12-22 开发实录：对标 DSH / Winc / Rebased，重写 AI Agent、代码工作台与 Git 交互"
description: "总结 12 月 22 日 RiffWave 桌面端的全天对话与重构：取消割裂的 Vibe/Pro 双模式，落地 Native Agent、ACP 与 MCP 插件体系，对标 Winc 重做 Code & Diff，按 Rebased 粒度用 Rust 重构 Git Pro 交互布局。"
pubDate: 2026-12-22
series: "RiffWave 架构连载"
tags: ["Rust", "Tauri", "AI-Agent", "Git", "RiffWave", "开发日志"]
---

## 一、把“能跑的半成品”推向生产级工作台

v0.1 把 6 个 Safe Rust 内核和 50 条 IPC 跑通之后，真正每天打开桌面端用起来，立刻就暴露出一个残酷事实：**能跑通功能，和“好用、顺手、敢拿来写生产项目”，中间还隔着一条巨大的鸿沟。**

12 月 22 日这一整天，我们围绕三条核心主线对 `desktop` 做了一次伤筋动骨的重构：

1. **AI Studio（对标 DeepSeek Harness）**：从单纯的 CLI/网关转发壳，进化为具备 Native Agent 执行循环、ACP 协议、MCP/Skills 插件连接器与 AI 一键生成启动脚本的完整编码工作室；
2. **Code & Diff（对标 Winc）**：把割裂的文件树、全文搜索、阅读器、编辑器和难用的文本对比彻底合一，引入 Monaco 编辑器、统一富预览与 IDEA 风格可自定义快捷键；
3. **Git Pro（对标 Rebased + Winc）**：用 Rust 重写细粒度 Git 能力，并推翻反人类旧布局，重构为左侧“分支/引用 + 提交记录”、右侧“左右分栏 Diff + 差异上下跳转与替换箭头”的直觉化工作流。

顺带做了一个关键的产品减法：**取消顶部割裂的 Vibe / Pro 双模式开关**。面向现代开发者与 Vibe Coder，真正好的设计不是把功能拆成两套界面让你选，而是默认把界面做得足够清爽、把高级能力自然地折叠在需要的地方。

---

## 二、`core-harness`：对标 DeepSeek Harness，补齐 Native Agent 与插件体系

在 `D:\Desktop\riffwave\other` 里拉取并研读 DeepSeek Harness（DSH）及其 CLI 插件源码后，我们把 `core-harness` 升级到了一个更完整的多 Agent 编排层：

- **Native Agent 执行引擎**（`agent/` 模块）：
  - `loop_runner.rs`：完整的推理—工具调用—结果回填执行循环；
  - `tools.rs`：内建文件读取、编辑、写入、搜索与命令执行等编码核心工具；
  - `session.rs` & `guard.rs`：会话状态管理与工具执行边界守卫；
- **ACP 协议与多 CLI/SDK 切换**（`acp.rs`、`cmd_resolve.rs`）：不仅内置 Agent 可直接读写改项目，也能无缝切换到本机已安装的 Claude Code、Codex、WorkBuddy 等主流 Agent CLI/SDK 在同一套界面里跑任务；
- **插件、连接器与 Skills**（`plugins/mcp.rs`、`plugins/connectors.rs`、`plugins/skills.rs`）：为后续扩展外部工具链、自定义技能与连接器打好可扩展骨架；
- **AI 一键生成启动脚本**（`launch_scripts.rs`）：扫描项目目录并借助 AI 自动推荐/生成启动配置，省去每次切到新仓库都要猜启动命令的麻烦。

---

## 三、`core-code`：对标 Winc，合并阅读、编辑、搜索与对比

之前的代码模块有几个让人用两分钟就想关掉的槽点：文件树和全文搜索分成了两个独立 Tab、阅读器和编辑器强行分开、文本 Diff 难用、文件树切个 Tab 回来就重置成默认展开状态。

今天对着 Winc 的设计逐项重做：

- **文件树 + 全文搜索合一**：左侧栏统一承载项目浏览与快速检索，修复了「全部折叠 / 全部展开」的状态 Bug，补上 **Tab 切换状态记忆**，默认不再一股脑全部展开；
- **去掉多余的 `.gitignore` 开关**：把“是否含 `.gitignore`”这种属于 Git 语义的负担从 Code 视图里拿掉，界面更纯净；
- **统一代码编辑器与富预览**：基于 Monaco 打造 `UnifiedCodeEditor`、`MonacoCodeEditor`、`MonacoDiffView` 与 `RichPreviewPane`，读改一体、原地保存，新增 Quick Open 与 Find in Files 弹窗；
- **Rust 侧能力补强**：在 `core-code` 新增 `format.rs`、`fs_ops.rs`、`inspect.rs`、`symbols.rs`，支持更丰富的文件格式解析、格式化与符号浏览，目标是在体量与响应速度上比 Winc 更轻快；
- **快捷键系统**：新增 `KeymapContext` 与快捷键设置弹窗，默认采用 **IDEA 风格**键位，并支持用户完全自定义。

---

## 四、`core-git`：从“功能堆砌”回归“人眼一眼看懂”

Git 模块是今天推翻重来次数最多、也是收获最大的一块。

最初对标 Rebased 补齐了 `history.rs`、`ops.rs`、`worktree.rs` 后，功能粒度是有了，但第一版布局被自己当场否决：**面板碎、术语密、看 Diff 反人类，连开发者自己第一眼都要愣两秒，更别提 Vibe Coder。**

经过几轮直接围绕使用动线的讨论和重写，最终确定了结合 **Winc + Rebased 优点** 的布局：

1. **顶部统一切换分支/引用**，过滤上下文清晰收敛；
2. **左侧合并分支/引用与提交历史**，选中任一提交或未提交文件立即在右侧联动；
3. **右侧以左右分栏 Diff 作为绝对主视图**，补齐了 Rebased/Winc 最刚需的两个效率按钮：
   - **差异上下箭头跳转**（快速在所有变更块间穿梭）；
   - **差异块应用/替换箭头**（在工作区改动与历史对比中一键采纳或撤回）；
4. **工作区未提交文件与 Commit 面板直达**：修改了哪些文件、改了哪一行、提交说明写在哪，全部在同一动线里闭环。

---

## 五、晚间收尾与下一站

傍晚，基于重构后的新功能底座，我们又启动了一轮新的前端 UI/UX 全面打磨方案——对标 Apple / Google 的主流设计美学、字体层级、对比度与动效语言，重点梳理 AI Studio 与 Code & Diff 的视觉秩序。

这部分将在 12 月 23 日继续落地，包括更关键的 **智能护盾（错误分类 / Key 级熔断 / 可逆隐私脱敏）**、**全新品牌 Logo 与 6 套自定义图标主题**，以及 **Windows 右键关联打开文件**。
